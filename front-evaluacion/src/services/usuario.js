import { authFetch } from "@/services/authFetch"

/**
 * Crea un nuevo usuario
 * @param {object} userData - Datos del usuario a crear
 * @returns {Promise<object>} - Usuario creado
 */
export const crearUsuario = async (userData) => {
  try {
    const res = await authFetch('/usuarios', {
      method: 'POST',
      body: JSON.stringify(userData),
    })
    const result = await res.json()

    if (!res.ok) {
      throw new Error(result.message || 'Error al crear usuario')
    }
    return result.data
  } catch (error) {
    console.error('Error al crear usuario:', error)
    throw error
  }
}

/**
 * Aprueba una cuenta creada desde el registro público
 * @param {number} id - ID del usuario
 * @returns {Promise<object>} - Usuario actualizado
 */
export const aprobarUsuario = async (id) => {
  const res = await authFetch(`/usuarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ aprobado: true }),
  })
  const result = await res.json()
  if (!res.ok) {
    throw new Error(result.message || 'Error al aprobar usuario')
  }
  return result.data
}
