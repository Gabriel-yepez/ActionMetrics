**ActionMetrics**

Bienvenido a ActionMetrics — un proyecto hecho con cariño para gestionar y evaluar objetivos, habilidades y retroalimentación en entornos educativos o de trabajo. Este repositorio contiene una API backend y una interfaz frontend moderna que, juntas, facilitan la creación, evaluación y reporte de objetivos y desempeño.

**Resumen**:
- **Proyecto**: ActionMetrics
- **Estructura**: `backend-evaluacion/` (API y procesamiento) y `front-evaluacion/` (interfaz Next.js)
- **Tono**: Documentación en español, cálida y clara para que cualquier colaborador se sienta bienvenido.

**Características principales**:
- **Gestión de usuarios**: Registro, autenticación y roles.
- **Evaluaciones**: Crear y gestionar evaluaciones por usuario y habilidad.
- **Objetivos y planes de mejora**: Definir objetivos, tipo y seguimiento.
- **Reportes en PDF**: Generación de reportes y exportación.
- **Retroalimentación**: Registro y gestión de retroalimentaciones por usuario.
- **Gráficas y dashboard**: Visualizaciones para seguimiento de progreso.

**Arquitectura**:
- Backend: Node.js + Express, Sequelize como ORM para PostgreSQL.
- Frontend: Next.js (React) con componentes reutilizables y estado manejado con `zustand`.
- Almacenamiento de archivos: en `public/document/` y `public/reports/`.
# ActionMetrics

Resumen técnico
----------------
ActionMetrics es una plataforma modular para la gestión y evaluación de objetivos, habilidades y retroalimentación, diseñada para entornos educativos y organizacionales. Este repositorio contiene dos artefactos principales:

- `backend-evaluacion/`: API RESTful (Node.js + Express) con persistencia en PostgreSQL mediante Sequelize.
- `front-evaluacion/`: aplicación cliente construida con Next.js (React) orientada a un dashboard de administración y visualización.

Objetivo del documento
----------------------
Este README está redactado desde la perspectiva de un ingeniero de sistemas con foco en:

- explicar la arquitectura y decisiones técnicas,
- describir el layout del código y los puntos de integración,
- documentar cómo desplegar, ejecutar y contribuir de forma profesional.

Visión arquitectónica
---------------------
La aplicación sigue una arquitectura monorepo con separación clara entre backend y frontend. Principios y decisiones clave:

- API RESTful con controladores por recurso (controladores → servicios → modelos).
- Persistencia relacional en PostgreSQL; Sequelize como ORM para migraciones y modelos.
- Autenticación y autorización basadas en middleware (ver `middleware/` y `auth/`).
- Exportación de reportes en PDF y manejo de archivos mediante `public/` + `multer`.
- Frontend server-side rendering y routes dinámicas con Next.js para SEO y rendimiento.

Diagrama lógico (resumido)
-------------------------

- Usuario ←→ API (Auth + Roles)
- API ←→ Base de Datos (Postgres via Sequelize)
- API ←→ Servicios (generación de PDF, AI helpers)
- Frontend ←→ API (REST calls desde `src/services`)

Stack tecnológico
-----------------

- Backend: Node.js, Express, Sequelize, PostgreSQL, Multer, pdfmake, OpenAI SDK (si aplica).
- Frontend: Next.js (React 19), Zustand (estado local), Recharts (gráficas), MUI (UI).
- Dev tools: nodemon, eslint, tailwindcss, electron (opcional para empaquetado).

Estructura del repositorio (detallada)
-------------------------------------

- `backend-evaluacion/`
  - `index.js` — punto de entrada del servidor.
  - `controllers/` — controladores por entidad (orquestan validaciones y llamadas a servicios).
  - `models/` — definiciones Sequelize (entidades principales: `usuario`, `roles`, `evaluacion`, `habilidades`, `objetivo`, `resultado_habilidad`, `retroalimentacion`, `plan_mejora`, `tipo_objetivo`).
  - `routes/` — mapeo de rutas hacia controladores.
  - `services/` — lógica de negocio independiente de HTTP (generación de PDF, composición de reportes, integraciones AI, utilidades de datos).
  - `middleware/` — middlewares de autenticación, manejo de archivos y validaciones.
  - `public/` — almacenamiento público para documentos y reportes generados.
  - `db/` — configuración de Sequelize y conexión a la base de datos.

- `front-evaluacion/`
  - `src/pages/` — páginas Next.js.
  - `src/components/` — componentes UI por dominio (dashboard, evaluaciones, formularios).
  - `src/services/` — cliente HTTP y adaptadores de dominio para llamadas a la API.
  - `src/helper/` — funciones utilitarias y validadores de formularios.

Modelado y relaciones (resumen)
------------------------------
El dominio central modela usuarios, evaluaciones y habilidades. Relaciones típicas:

- `Usuario` 1:N `Evaluacion`
- `Evaluacion` N:M `Habilidad` (resultado por habilidad)
- `Objetivo` vinculado a usuarios y evaluaciones, con estado y tipo (`tipo_objetivo`).
- `Retroalimentacion` asociada a `Usuario` y `Evaluacion`.

Pautas de diseño y convenciones
------------------------------

- Rutas REST usan nomenclatura basada en recursos: `/api/usuarios`, `/api/evaluaciones`, `/api/reportes`.
- Validaciones se realizan en backend y frontend; el backend es la fuente de verdad.
- Errores devueltos en formato JSON con campo `error` y `details` para debugging.
- Logs de acceso con `morgan`; uso de variables de entorno para configuración.

Instalación y ejecución (entorno de desarrollo)
----------------------------------------------

Requisitos mínimos:

- Node.js 22.12+ (requerido por Electron 44)
- npm o pnpm
- PostgreSQL (local o remoto)

Clonar y ejecutar:

```pwsh
git clone https://github.com/Gabriel-yepez/ActionMetrics.git
cd ActionMetrics
```

Backend (desarrollo):

```pwsh
cd backend-evaluacion
npm install
npm run dev    # inicia con nodemon
```

Frontend (desarrollo):

```pwsh
cd ../front-evaluacion
npm install
npm run dev
```

IA con varias API keys
----------------------

Los planes de mejora con IA admiten varias claves y proveedores compatibles con la API de OpenAI
(DeepSeek, Groq, Gemini, OpenRouter, Mistral, Cerebras o uno propio), configurados en el `.env`:

```bash
DEEPSEEK_API_KEYS=sk-aaa,sk-bbb       # claves separadas por coma (DEEPSEEK_API_KEY sigue funcionando)
GROQ_API_KEYS=gsk-ccc
GROQ_MODEL=llama-3.3-70b-versatile
AI_ROTATION=random                     # o round-robin
```

En cada reporte se elige una clave al azar; si falla (límite del plan gratuito, saldo agotado, clave
inválida, servicio caído) se usa otra al instante y la que falló queda en pausa, con espera creciente
si sigue fallando. Si ninguna responde se genera el análisis simulado. El super admin puede ver el
estado en `GET /api/ia/estado`. Detalles en `.env.example` y `backend-evaluacion/services/aiProviderPool.js`.

Cifrado de datos sensibles
--------------------------

Los datos personales y de desempeño se guardan **cifrados en la base de datos** (AES-256-GCM) y la API
los devuelve descifrados, así que el frontend no cambia:

| Tabla | Campos cifrados |
|---|---|
| `usuario` | `nombre`, `apellido`, `email`, `ci` |
| `evaluacion` | `comentario` |
| `resultado_habilidad` | `comentario` |
| `retroalimentacion` | `comentario` |
| `plan_mejora` | `detalles` |
| `objetivos` | `descripcion`, `estado_deseado` |

- Clave en `DATA_ENCRYPTION_KEY` (`openssl rand -base64 32`). El backend no arranca sin ella.
  **Guarda una copia segura fuera del servidor: si se pierde, los datos cifrados no se pueden recuperar.**
- Quien acceda a la base de datos o a una copia de seguridad sin la clave solo ve texto cifrado. Cada valor
  va ligado a su tabla y columna: si se modifica o se copia a otro campo, no se descifra.
- Los datos existentes se cifran con `node db/cifrar-datos.js` (también lo hacen `db/setup.js` y cada despliegue, a través de `db/migraciones.js`).
- Cambio de clave: nueva en `DATA_ENCRYPTION_KEY`, anterior en `DATA_ENCRYPTION_OLD_KEYS`, ejecutar
  `node db/cifrar-datos.js` y luego quitar la anterior.
- `nombre_usuario` no se cifra porque se usa para iniciar sesión. La búsqueda de usuarios se hace en el
  backend sobre los datos ya descifrados.
- Los PDF de reportes y documentos subidos se guardan como archivos (volumen `uploads`), no en la base de datos.

Cuentas y sesiones
------------------

- **Registro con aprobación:** cualquiera puede registrarse desde `/registro` y elegir su departamento,
  pero la cuenta queda *pendiente* (siempre como empleado) y no puede iniciar sesión hasta que el admin de
  ese departamento o el super admin la apruebe desde **Personal** (icono ✓ junto al aviso
  "Pendiente de aprobación").
- **Permisos:** un admin de departamento gestiona a los empleados de su departamento y a sí mismo, no a
  otros admins. Solo el super admin gestiona admins.
- **Contraseñas:** mínimo 8 caracteres (máximo 72 bytes, el límite de bcrypt).
- **Cerrar sesión** invalida en el servidor todas las sesiones abiertas del usuario (también las de otros
  equipos), y **cambiar la contraseña** también las cierra. Tras el primer despliegue con este cambio
  todos los usuarios deben volver a iniciar sesión una vez.
- Los nombres de usuario son únicos (índice `usuario_nombre_usuario_unico`). Si una base antigua tiene
  duplicados, `db/migraciones.js` avisa y no crea el índice hasta que se resuelvan.
- Dependencias: la CI exige 0 vulnerabilidades altas en las dependencias de producción. Quedan avisos solo
  en herramientas de desarrollo y empaquetado (`tar` vía electron-builder/node-gyp, `minimatch`, `glob`),
  que no llegan al servidor ni procesan datos de usuarios; su corrección requiere versiones mayores.

Ejecución con Docker
--------------------

Requisitos: Docker con Compose v2. Levanta PostgreSQL, el backend y el frontend:

```bash
cp .env.example .env        # completar DB_PASSWORD, JWT_SECRET (openssl rand -hex 32) y DATA_ENCRYPTION_KEY (openssl rand -base64 32)
docker compose up -d --build
docker compose run --rm backend node db/setup.js   # solo la primera vez: tablas, roles y tipos de objetivo
# Primer super admin (el registro público solo crea empleados):
docker compose run --rm -e SUPERADMIN_PASSWORD='clave-segura' backend \
  node db/crear-superadmin.js admin admin@empresa.com Nombre Apellido 12345678
```

Para ascender a super admin a un usuario ya existente: `node db/crear-superadmin.js <nombre_usuario>`.

- Frontend: http://localhost:3000 · API: http://localhost:4001/api
- Los datos de PostgreSQL y los documentos subidos persisten en los volúmenes `db-data` y `uploads`.
- `NEXT_PUBLIC_BACKEND_URL` se incrusta al compilar el frontend: si cambia, reconstruir con `docker compose build frontend`.
- Detrás de HTTPS, usar `COOKIE_SECURE=true` y ajustar `CORS_ORIGINS` / `NEXT_PUBLIC_BACKEND_URL` al dominio real.
- Comandos útiles: `docker compose logs -f backend`, `docker compose down` (conserva datos), `docker compose down -v` (borra datos).

CI/CD y monitoreo
-----------------

- **CI** (`.github/workflows/ci.yml`): en cada push a `dev` se ejecutan la auditoría de dependencias, el lint y build del frontend, las pruebas de seguridad de la API contra PostgreSQL (`backend-evaluacion/tests/security.test.mjs`), el build de las imágenes Docker y la validación de la configuración de Nginx.
- **CD** (`.github/workflows/deploy.yml`): en cada push a `main` se repite la CI, se publican las imágenes en GitHub Container Registry y se despliegan en el VPS por SSH, con rollback automático si la nueva versión no arranca.
- **Despliegue en VPS** con Nginx y HTTPS: ver [`deploy/README.md`](deploy/README.md).

- Integración en CI: lint, tests unitarios, build y despliegue automático en `main` o `release`.
- Monitoreo: logs centralizados (ELK/Graylog) y alertas para errores críticos.

Cómo contribuir profesionalmente
--------------------------------

- Abrir un issue describiendo la propuesta o incidencia.
- Crear branch con prefijo `feature/` o `fix/` y un título claro.
- Incluir pruebas unitarias o de integración para cambios funcionales.
- Añadir documentación técnica si se introduce una nueva integración o esquema de datos.

Contacto
--------

Autor: Gabriel (repositorio: `Gabriel-yepez`). Para discusiones técnicas, abrir issues o crear PRs con descripción técnica detallada.