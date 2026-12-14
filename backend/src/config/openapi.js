const response = {
  description: 'Respuesta de la API',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['success', 'message', 'data'],
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
          data: {}
        }
      }
    }
  }
};

const operation = (summary, security = false) => ({
  summary,
  ...(security ? { security: [{ bearerAuth: [] }] } : {}),
  responses: {
    '200': response,
    '400': response,
    '401': response,
    '403': response,
    '404': response,
    '409': response
  }
});

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Patitas Cerca API',
    version: '1.0.0',
    description: 'API REST para reportes, adopciones, veterinarias y productos.'
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    }
  },
  paths: {
    '/health': { get: operation('Comprobar disponibilidad de la API') },
    '/auth/register': { post: operation('Registrar ciudadano o veterinaria') },
    '/auth/login': { post: operation('Iniciar sesión') },
    '/auth/google': { post: operation('Iniciar sesión o registrarse con un token verificado de Google') },
    '/auth/logout': { post: operation('Cerrar sesión', true) },
    '/users/me': {
      get: operation('Consultar perfil propio', true),
      patch: operation('Actualizar perfil propio', true)
    },
    '/users/{id}/status': { patch: operation('Suspender o reactivar cuenta con motivo', true) },
    '/reports/mine': { get: operation('Consultar reportes propios', true) },
    '/veterinarians/mine': {
      get: operation('Consultar perfil propio de veterinaria', true),
      patch: operation('Actualizar perfil y ubicación de veterinaria', true)
    },
    '/reports': {
      get: operation('Listar y filtrar reportes'),
      post: operation('Crear reporte; genera coincidencias automáticamente', true)
    },
    '/reports/admin': { get: operation('Listar todos los reportes, incluidos los desactivados', true) },
    '/reports/admin/{id}/deactivate': {
      patch: operation('Desactivar un reporte duplicado o inválido sin borrar su historial', true)
    },
    '/reports/admin/{id}/reactivate': {
      patch: operation('Reactivar un reporte dentro de las 48 horas de desactivación', true)
    },
    '/reports/{id}': {
      get: operation('Consultar reporte'),
      put: operation('Editar reporte propio o moderado', true),
      delete: operation('Eliminar reporte propio o moderado', true)
    },
    '/reports/{id}/close': { patch: operation('Cerrar reporte con motivo obligatorio', true) },
    '/reports/{id}/matches': { get: operation('Consultar coincidencias sugeridas') },
    '/locations/nearby': { get: operation('Buscar reportes y veterinarias por radio PostGIS') },
    '/adoptions': {
      get: operation('Listar mascotas disponibles para adopción'),
      post: operation('Publicar mascota para adopción', true)
    },
    '/adoptions/mine': { get: operation('Listar publicaciones propias de adopción', true) },
    '/adoptions/admin/listings': { get: operation('Listar publicaciones de adopción de todos los estados como administrador', true) },
    '/adoptions/admin/listings/{petId}/withdraw': {
      patch: operation('Retirar una publicación disponible con motivo y auditoría como administrador', true)
    },
    '/adoptions/admin/listings/{petId}/reactivate': {
      patch: operation('Reactivar una publicación bloqueada dentro de las 48 horas', true)
    },
    '/adoptions/{petId}/reports': {
      post: operation('Reportar una publicación de adopción falsa; se oculta hasta revisión', true)
    },
    '/adoptions/admin/reports': {
      get: operation('Listar denuncias de publicaciones de adopción pendientes', true)
    },
    '/adoptions/admin/reports/{reportId}': {
      patch: operation('Bloquear publicación falsa o descartar su denuncia con motivo', true)
    },
    '/adoptions/{petId}/requests': {
      get: operation('Listar solicitudes propias de una publicación', true),
      post: operation('Solicitar adopción como ciudadano', true)
    },
    '/adoptions/requests/{requestId}': {
      patch: operation('Aprobar o rechazar solicitud; aprobación atómica', true)
    },
    '/products': {
      get: operation('Listar productos orgánicos y promocionados'),
      post: operation('Crear producto sujeto a cuota mensual', true)
    },
    '/products/quota': { get: operation('Consultar límite mensual de productos por veterinaria', true) },
    '/ratings/{productId}': {
      get: operation('Listar calificaciones'),
      post: operation('Crear o actualizar calificación de 1 a 5', true),
      delete: operation('Eliminar calificación propia', true)
    },
    '/plans': { get: operation('Consultar planes configurados') },
    '/plans/admin': { get: operation('Consultar contratos de plan como administrador', true) },
    '/plans/{id}/cancel': { patch: operation('Cancelar un contrato de plan con motivo', true) },
    '/payments/plans': { post: operation('Solicitar plan y adjuntar comprobante', true) },
    '/payments/promotions': { post: operation('Solicitar promoción y adjuntar comprobante', true) },
    '/payments/{id}/review': { patch: operation('Confirmar o rechazar pago como moderador', true) },
    '/notifications': { get: operation('Listar notificaciones propias', true) },
    '/notifications/{id}/read': { patch: operation('Marcar notificación como leída', true) }
  }
};
