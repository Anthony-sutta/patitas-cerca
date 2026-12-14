import { api } from '../lib/api'

// Mismos módulos que el backend (src/modules/). Cada uno expone GET /api/<key>.
export const MODULES = [
  { key: 'auth', label: 'Autenticación', section: '5.1' },
  { key: 'users', label: 'Usuarios', section: '5.1' },
  { key: 'pets', label: 'Mascotas', section: '5.2' },
  { key: 'reports', label: 'Reportes', section: '5.2' },
  { key: 'matches', label: 'Coincidencias', section: '5.2' },
  { key: 'notifications', label: 'Notificaciones', section: '5.2' },
  { key: 'adoptions', label: 'Adopciones', section: '5.3' },
  { key: 'veterinarians', label: 'Veterinarias', section: '5.4' },
  { key: 'products', label: 'Productos', section: '5.4' },
  { key: 'plans', label: 'Planes de pago', section: '5.4' },
  { key: 'promotions', label: 'Promociones', section: '5.5' },
  { key: 'ratings', label: 'Calificaciones', section: '5.5' },
  { key: 'locations', label: 'Ubicaciones', section: '5.6' },
  { key: 'moderation', label: 'Moderación', section: '5.7' },
  { key: 'payments', label: 'Pagos', section: '8.3' },
] as const

export type ModuleKey = (typeof MODULES)[number]['key']
type StatusResponse = { success: boolean; message: string }

// Un servicio por módulo. Aquí se irán agregando list(), create(), update()... en las siguientes sesiones.
function createModuleService(key: ModuleKey) {
  return { status: () => api<StatusResponse>(`/${key}`) }
}

export const services = Object.fromEntries(
  MODULES.map(m => [m.key, createModuleService(m.key)]),
) as Record<ModuleKey, ReturnType<typeof createModuleService>>
