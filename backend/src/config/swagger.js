export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'AquaChile Psicolaboral API',
    version: '1.0.0',
    description:
      'API REST monolítica para el MVP de Reclutamiento, Portal Público de Ofertas, Postulación con CV privado y Evaluación Psicolaboral de AquaChile (EA3 - Duoc UC).',
  },
  servers: [
    { url: 'http://localhost:4000', description: 'Servidor local de desarrollo' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', example: 'analista@aquachile-demo.cl' },
          password: { type: 'string', example: 'AquaChile2026!' },
        },
      },
      OfertaInput: {
        type: 'object',
        required: ['cargo', 'categoria', 'ubicacion', 'modalidad', 'cupos', 'descripcion', 'funciones', 'requisitos', 'beneficios', 'sueldoRango'],
        properties: {
          cargo: { type: 'string', example: 'Jefe de Centro de Cultivo' },
          categoria: { type: 'string', example: 'Operaciones Acuícolas' },
          ubicacion: { type: 'string', example: 'Puerto Montt, Región de Los Lagos' },
          modalidad: { type: 'string', enum: ['PRESENCIAL', 'HIBRIDA', 'REMOTA'], example: 'PRESENCIAL' },
          cupos: { type: 'integer', example: 2 },
          descripcion: { type: 'string', example: 'Liderar operación productiva y sanitaria del centro de cultivo.' },
          funciones: { type: 'string', example: 'Supervisar equipo operativo, controlar biomasa y seguridad.' },
          requisitos: { type: 'string', example: 'Ingeniería en Acuicultura o afín, 3+ años de experiencia.' },
          beneficios: { type: 'string', example: 'Seguro complementario, traslado y bonos por desempeño.' },
          sueldoRango: { type: 'string', example: '$1.800.000 - $2.300.000 líquido' },
          publicada: { type: 'boolean', example: true },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Error de validación en los datos enviados.' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Estado del servidor backend',
        responses: { 200: { description: 'Backend operativo' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión con JWT',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          200: { description: 'Token JWT emitido y perfil de usuario' },
          401: { description: 'Credenciales inválidas' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Autenticación'],
        summary: 'Obtener perfil de usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Usuario actual' },
          401: { description: 'No autenticado' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Autenticación'],
        summary: 'Cerrar sesión e invalidar JWT',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Sesión cerrada' } },
      },
    },
    '/api/ofertas/publicas': {
      get: {
        tags: ['Portal Público'],
        summary: 'Listar ofertas publicadas (sin login)',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'categoria', in: 'query', schema: { type: 'string' } },
          { name: 'modalidad', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Lista de ofertas publicadas' } },
      },
    },
    '/api/ofertas/publicas/{id}': {
      get: {
        tags: ['Portal Público'],
        summary: 'Detalle de oferta publicada (sin login)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detalle de oferta' }, 404: { description: 'No encontrada' } },
      },
    },
    '/api/ofertas': {
      get: {
        tags: ['Ofertas (Admin)'],
        summary: 'Listar todas las ofertas internas',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Listado completo' } },
      },
      post: {
        tags: ['Ofertas (Admin)'],
        summary: 'Crear una nueva oferta laboral',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/OfertaInput' } } },
        },
        responses: { 201: { description: 'Oferta creada' }, 400: { description: 'Error de validación' } },
      },
    },
    '/api/ofertas/{id}/publicacion': {
      patch: {
        tags: ['Ofertas (Admin)'],
        summary: 'Publicar o despublicar oferta laboral',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Estado de publicación actualizado' } },
      },
    },
    '/api/postulaciones': {
      post: {
        tags: ['Portal Público'],
        summary: 'Enviar postulación pública con CV adjunto (crea carpeta privada)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['ofertaId', 'nombre', 'rut', 'email', 'telefono', 'ciudad', 'cv'],
                properties: {
                  ofertaId: { type: 'integer' },
                  nombre: { type: 'string' },
                  rut: { type: 'string' },
                  email: { type: 'string' },
                  telefono: { type: 'string' },
                  ciudad: { type: 'string' },
                  experienciaAnios: { type: 'integer' },
                  cv: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Postulación y CV guardados' }, 400: { description: 'Validación fallida' } },
      },
      get: {
        tags: ['Postulaciones (Interno)'],
        summary: 'Consultar postulaciones recibidas',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Listado de postulaciones' } },
      },
    },
    '/api/postulaciones/{id}/cv': {
      get: {
        tags: ['Postulaciones (Interno)'],
        summary: 'Recuperar CV desde carpeta privada (requiere JWT)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Archivo binario del CV' }, 401: { description: 'No autorizado' } },
      },
    },
    '/api/candidatos': {
      get: {
        tags: ['Candidatos'],
        summary: 'Listar candidatos',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de candidatos' } },
      },
      post: {
        tags: ['Candidatos'],
        summary: 'Crear candidato',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Candidato creado' } },
      },
    },
    '/api/solicitudes': {
      get: {
        tags: ['Solicitudes y Evaluaciones'],
        summary: 'Listar solicitudes de evaluación psicolaboral',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Listado de solicitudes' } },
      },
      post: {
        tags: ['Solicitudes y Evaluaciones'],
        summary: 'Crear solicitud de evaluación',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Solicitud creada' } },
      },
    },
    '/api/evaluaciones/ia/apoyo-entrevista': {
      post: {
        tags: ['IA Psicolaboral'],
        summary: 'Generar apoyo explicable de entrevista (criterios + limitaciones + revisión humana)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Sugerencias y puntaje orientativo' } },
      },
    },
  },
};
