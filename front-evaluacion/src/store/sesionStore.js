import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

// Store para manejar la sesión de usuario con persistencia
// El token JWT se guarda en cookie httpOnly (no accesible desde JS).
// Solo se guarda (también en localStorage) lo que la interfaz necesita: nunca email ni
// cédula, que la API guarda cifrados y que quedarían legibles en el navegador.
const CAMPOS_SESION = ['id', 'nombre_usuario', 'nombre', 'apellido', 'id_rol', 'id_departamento', 'departamento']

const datosSesion = (user) => user
  ? Object.fromEntries(CAMPOS_SESION.filter(campo => campo in user).map(campo => [campo, user[campo]]))
  : null

export const useSesionStore = create(
  persist(
    (set, get) => ({
      // Datos iniciales
      usuario: null,
      isAuthenticated: false,

      // Método para iniciar sesión (ya no recibe token, viene en cookie)
      login: (response) => {
        const userData = response.data;

        set({
          usuario: datosSesion(userData),
          isAuthenticated: true
        });
      },

      // Método para cerrar sesión
      logout: () => set({
        usuario: null,
        isAuthenticated: false,
      }),

      // Método para actualizar datos del usuario
      updateUsuario: (userData) => set({
        usuario: datosSesion({
          ...get().usuario,
          ...userData
        })
      }),

      // Método para verificar si el usuario está autenticado
      checkAuth: () => {
        return get().isAuthenticated && get().usuario !== null;
      },

      // Método para obtener información del usuario
      getUsuario: () => get().usuario,

    }),
    {
      name: 'sesion-storage',
      storage: createJSONStorage(() => localStorage),
      // v1: limpia las sesiones guardadas por versiones anteriores (incluían email y cédula)
      version: 1,
      migrate: (persisted) => ({
        usuario: datosSesion(persisted?.usuario),
        isAuthenticated: !!persisted?.isAuthenticated,
      }),
      partialize: (state) => ({
        usuario: state.usuario,
        isAuthenticated: state.isAuthenticated
      }),
    }
  )
)
