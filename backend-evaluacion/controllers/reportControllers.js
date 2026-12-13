const crypto = require('crypto');
const ReportServices = require('../services/reportServices');
const { canAccessUser } = require('../middleware/access');
const services = new ReportServices();

const accesoDenegado = (res) =>
    res.status(403).json({ ok: false, data: null, message: "Acceso denegado." });

// Almacenamiento temporal de definiciones de documentos (en producción usaría Redis).
// Cada reporte tiene un ID aleatorio y solo lo puede guardar el evaluador que lo generó
// (antes el ID era predecible: reporte_<usuario>_<fecha>, compartido entre evaluadores).
const reportCache = new Map();
const CACHE_EXPIRATION_MS = 30 * 60 * 1000; // 30 minutos
const CACHE_MAX_ENTRIES = 200;              // límite de memoria

const removeExpired = () => {
    const now = Date.now();
    for (const [key, value] of reportCache) {
        if (now - value.timestamp > CACHE_EXPIRATION_MS) reportCache.delete(key);
    }
};
setInterval(removeExpired, 15 * 60 * 1000).unref();

const cacheReport = (req, docDefinition, withAI) => {
    removeExpired();
    // Map conserva el orden de inserción: el primero es el más antiguo
    while (reportCache.size >= CACHE_MAX_ENTRIES) reportCache.delete(reportCache.keys().next().value);
    const reportId = crypto.randomUUID();
    reportCache.set(reportId, {
        docDefinition,
        reportData: req.body,
        ownerId: req.user.id,
        timestamp: Date.now(),
        withAI,
    });
    return reportId;
};

const getReport = async (req, res) => {
    try {
        // Solo reportes de usuarios a los que el evaluador tiene acceso
        if (!(await canAccessUser(req.user, req.body.id_usuario))) return accesoDenegado(res);

        // Obtener la definición del documento y guardar una copia en caché
        const { docDefinition, pdfStream } = await services.getReportWithDefinition(req.body);
        
        // Guardar la definición del documento en caché para uso posterior
        const reportId = cacheReport(req, docDefinition, false);
        
        // Configurar cabeceras con el ID del reporte para que el frontend lo capture
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('X-Report-ID', reportId); // ID para recuperar esta definición exacta
        res.setHeader('Access-Control-Expose-Headers', 'X-Report-ID');

        // Enviar el PDF como antes
        pdfStream.pipe(res);
        pdfStream.end();

    } catch (error) {
        console.error(error);
        res.status(500).json({ ok: false, data: null, message: "Error al generar el reporte" });
    }
}

const getReportWithAI = async (req, res) => {
    try {
        // Solo reportes de usuarios a los que el evaluador tiene acceso
        if (!(await canAccessUser(req.user, req.body.id_usuario))) return accesoDenegado(res);

        // Obtener la definición del documento y el stream PDF
        const { docDefinition, pdfStream } = await services.getReportWithAIAndDefinition(req.body);
        
        // Guardar la definición del documento en caché para uso posterior
        const reportId = cacheReport(req, docDefinition, true);
        
        // Configurar cabeceras con el ID del reporte para que el frontend lo capture
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('X-Report-ID', reportId); // ID para recuperar esta definición exacta
        res.setHeader('Access-Control-Expose-Headers', 'X-Report-ID');
        // Enviar el PDF como antes
        pdfStream.pipe(res);
        pdfStream.end();

    } catch (error) {
        console.error('Error al generar reporte con IA:', error);
        res.status(500).json({ ok: false, data: null, message: "Error al generar reporte con IA" });
    }
}

/** Reporte en caché generado por ese evaluador (o null si no existe, expiró o es de otro). */
const getReportDefinitionById = (reportId, userId) => {
    const cachedReport = reportCache.get(reportId);
    if (!cachedReport || cachedReport.ownerId !== userId) return null;
    if (Date.now() - cachedReport.timestamp > CACHE_EXPIRATION_MS) {
        reportCache.delete(reportId);
        return null;
    }
    return cachedReport;
};

/** Un reporte guardado como evaluación no se puede volver a guardar. */
const removeReportDefinition = (reportId) => reportCache.delete(reportId);

module.exports = {
    getReport,
    getReportWithAI,
    getReportDefinitionById,
    removeReportDefinition
};