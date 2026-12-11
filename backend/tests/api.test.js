import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

// Mock de Prisma en memoria para pruebas unitarias y de integración sin depender de red
const mockState = {
  usuarios: [],
  familias: [{ id: 1, nombre: 'Operaciones Acuícolas' }],
  cargos: [
    {
      id: 1,
      nombre: 'Jefe de Centro de Cultivo',
      familiaId: 1,
      competenciasClave: ['Liderazgo en terreno', 'Bioseguridad'],
      descripcion: 'Liderar centro',
    },
  ],
  ofertas: [],
  candidatos: [],
  postulaciones: [],
  solicitudes: [],
  evaluaciones: [],
};

let seq = 10;
const nextId = () => ++seq;

vi.mock('../src/config/prisma.js', () => {
  return {
    prisma: {
      usuario: {
        findUnique: vi.fn(async ({ where }) => {
          if (where.email) return mockState.usuarios.find((u) => u.email === where.email) || null;
          if (where.id) return mockState.usuarios.find((u) => u.id === where.id) || null;
          return null;
        }),
        findFirst: vi.fn(async () => mockState.usuarios[0] || null),
        findMany: vi.fn(async () => mockState.usuarios.filter((u) => u.activo)),
        create: vi.fn(async ({ data }) => {
          const item = { id: nextId(), activo: true, createdAt: new Date(), ...data };
          mockState.usuarios.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }) => {
          const idx = mockState.usuarios.findIndex((u) => u.id === where.id);
          if (idx === -1) throw new Error('Not found');
          mockState.usuarios[idx] = { ...mockState.usuarios[idx], ...data };
          return mockState.usuarios[idx];
        }),
      },
      cargo: {
        findMany: vi.fn(async () =>
          mockState.cargos.map((c) => ({
            ...c,
            familia: mockState.familias.find((f) => f.id === c.familiaId),
          }))
        ),
      },
      ofertaLaboral: {
        findMany: vi.fn(async ({ where } = {}) => {
          let res = [...mockState.ofertas];
          if (where?.publicada !== undefined) res = res.filter((o) => o.publicada === where.publicada);
          if (where?.categoria) res = res.filter((o) => o.categoria === where.categoria);
          if (where?.modalidad) res = res.filter((o) => o.modalidad === where.modalidad);
          if (where?.OR) {
            const q = where.OR[0].cargo.contains.toLowerCase();
            res = res.filter(
              (o) =>
                o.cargo.toLowerCase().includes(q) ||
                o.ubicacion.toLowerCase().includes(q) ||
                o.descripcion.toLowerCase().includes(q)
            );
          }
          return res.map((o) => ({
            ...o,
            _count: { postulaciones: mockState.postulaciones.filter((p) => p.ofertaId === o.id).length },
          }));
        }),
        findFirst: vi.fn(async ({ where }) => {
          return (
            mockState.ofertas.find(
              (o) =>
                o.id === where.id &&
                (where.publicada === undefined || o.publicada === where.publicada)
            ) || null
          );
        }),
        count: vi.fn(async ({ where } = {}) => {
          if (where?.publicada !== undefined) {
            return mockState.ofertas.filter((o) => o.publicada === where.publicada).length;
          }
          return mockState.ofertas.length;
        }),
        create: vi.fn(async ({ data }) => {
          const item = { id: nextId(), ...data, createdAt: new Date(), updatedAt: new Date() };
          mockState.ofertas.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }) => {
          const idx = mockState.ofertas.findIndex((o) => o.id === where.id);
          if (idx === -1) {
            const err = new Error('Not found');
            err.code = 'P2025';
            throw err;
          }
          mockState.ofertas[idx] = { ...mockState.ofertas[idx], ...data };
          return mockState.ofertas[idx];
        }),
        delete: vi.fn(async ({ where }) => {
          const idx = mockState.ofertas.findIndex((o) => o.id === where.id);
          if (idx === -1) {
            const err = new Error('Not found');
            err.code = 'P2025';
            throw err;
          }
          return mockState.ofertas.splice(idx, 1)[0];
        }),
      },
      candidato: {
        findMany: vi.fn(async ({ where } = {}) => {
          if (!where?.OR) return [...mockState.candidatos];
          const q = where.OR[0].nombre.contains.toLowerCase();
          return mockState.candidatos.filter(
            (c) => c.nombre.toLowerCase().includes(q) || c.rut.toLowerCase().includes(q)
          );
        }),
        count: vi.fn(async () => mockState.candidatos.length),
        create: vi.fn(async ({ data }) => {
          if (mockState.candidatos.some((c) => c.rut === data.rut)) {
            const err = new Error('Unique');
            err.code = 'P2002';
            throw err;
          }
          const item = { id: nextId(), ...data, createdAt: new Date() };
          mockState.candidatos.push(item);
          return item;
        }),
        upsert: vi.fn(async ({ where, update, create }) => {
          const existing = mockState.candidatos.find((c) => c.rut === where.rut);
          if (existing) {
            Object.assign(existing, update);
            return existing;
          }
          const item = { id: nextId(), ...create, createdAt: new Date() };
          mockState.candidatos.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }) => {
          const item = mockState.candidatos.find((c) => c.id === where.id);
          if (!item) {
            const err = new Error('Not found');
            err.code = 'P2025';
            throw err;
          }
          Object.assign(item, data);
          return item;
        }),
        delete: vi.fn(async ({ where }) => {
          const idx = mockState.candidatos.findIndex((c) => c.id === where.id);
          if (idx === -1) {
            const err = new Error('Not found');
            err.code = 'P2025';
            throw err;
          }
          return mockState.candidatos.splice(idx, 1)[0];
        }),
      },
      postulacion: {
        findMany: vi.fn(async ({ where } = {}) => {
          let res = [...mockState.postulaciones];
          if (where?.ofertaId) res = res.filter((p) => p.ofertaId === where.ofertaId);
          return res.map((p) => ({
            ...p,
            oferta: mockState.ofertas.find((o) => o.id === p.ofertaId),
            candidato: mockState.candidatos.find((c) => c.id === p.candidatoId),
          }));
        }),
        findUnique: vi.fn(async ({ where }) => {
          return mockState.postulaciones.find((p) => p.id === where.id) || null;
        }),
        count: vi.fn(async () => mockState.postulaciones.length),
        create: vi.fn(async ({ data }) => {
          const item = { id: nextId(), ...data, createdAt: new Date() };
          mockState.postulaciones.push(item);
          return {
            ...item,
            oferta: mockState.ofertas.find((o) => o.id === item.ofertaId),
            candidato: mockState.candidatos.find((c) => c.id === item.candidatoId),
          };
        }),
        update: vi.fn(async ({ where, data }) => {
          const item = mockState.postulaciones.find((p) => p.id === where.id);
          if (!item) {
            const err = new Error('Not found');
            err.code = 'P2025';
            throw err;
          }
          Object.assign(item, data);
          return item;
        }),
      },
      solicitudEvaluacion: {
        findMany: vi.fn(async ({ where } = {}) => {
          let res = [...mockState.solicitudes];
          if (where?.estado) res = res.filter((s) => s.estado === where.estado);
          if (where?.cargoId) res = res.filter((s) => s.cargoId === where.cargoId);
          return res.map((s) => ({
            ...s,
            candidato: mockState.candidatos.find((c) => c.id === s.candidatoId),
            cargo: mockState.cargos.find((c) => c.id === s.cargoId),
            responsable: mockState.usuarios.find((u) => u.id === s.responsableId),
            evaluacion: mockState.evaluaciones.find((e) => e.solicitudId === s.id) || null,
          }));
        }),
        findUnique: vi.fn(async ({ where }) => {
          const s = mockState.solicitudes.find((item) => item.id === where.id);
          if (!s) return null;
          return {
            ...s,
            candidato: mockState.candidatos.find((c) => c.id === s.candidatoId),
            cargo: mockState.cargos.find((c) => c.id === s.cargoId),
            responsable: mockState.usuarios.find((u) => u.id === s.responsableId),
            evaluacion: mockState.evaluaciones.find((e) => e.solicitudId === s.id) || null,
          };
        }),
        create: vi.fn(async ({ data }) => {
          const item = { id: nextId(), ...data, createdAt: new Date() };
          mockState.solicitudes.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }) => {
          const item = mockState.solicitudes.find((s) => s.id === where.id);
          if (!item) {
            const err = new Error('Not found');
            err.code = 'P2025';
            throw err;
          }
          Object.assign(item, data);
          return item;
        }),
      },
      evaluacionPsicolaboral: {
        findMany: vi.fn(async () => [...mockState.evaluaciones]),
        upsert: vi.fn(async ({ where, update, create }) => {
          const existing = mockState.evaluaciones.find((e) => e.solicitudId === where.solicitudId);
          if (existing) {
            Object.assign(existing, update);
            return existing;
          }
          const item = { id: nextId(), ...create };
          mockState.evaluaciones.push(item);
          return item;
        }),
      },
    },
  };
});

import { createApp } from '../src/app.js';

const app = createApp();

describe('AquaChile Backend REST API (EA3)', () => {
  let tokenAnalista;
  let tokenEvaluador;

  beforeEach(async () => {
    const hash = await bcrypt.hash('AquaChile2026!', 4);
    mockState.usuarios = [
      { id: 1, nombre: 'Analista Demo', email: 'analista@aquachile-demo.cl', passwordHash: hash, rol: 'ANALISTA', activo: true },
      { id: 2, nombre: 'Evaluador Demo', email: 'evaluador@aquachile-demo.cl', passwordHash: hash, rol: 'EVALUADOR', activo: true },
    ];
    mockState.ofertas = [
      {
        id: 1,
        cargo: 'Jefe de Centro de Cultivo',
        categoria: 'Operaciones Acuícolas',
        ubicacion: 'Chiloé',
        modalidad: 'PRESENCIAL',
        cupos: 2,
        descripcion: 'Liderar operación diaria de centro de cultivo en Chiloé.',
        funciones: 'Supervisar equipo y bioseguridad',
        requisitos: 'Ingeniero en Acuicultura',
        beneficios: 'Seguro y traslado',
        sueldoRango: '$2.000.000',
        publicada: true,
        fechaPublicacion: new Date(),
      },
      {
        id: 2,
        cargo: 'Borrador Oculto',
        categoria: 'Planta de Procesos',
        ubicacion: 'Quellón',
        modalidad: 'HIBRIDA',
        cupos: 1,
        descripcion: 'Oferta no publicada aún.',
        funciones: 'Control',
        requisitos: 'Media',
        beneficios: 'Casino',
        sueldoRango: '$800.000',
        publicada: false,
        fechaPublicacion: new Date(),
      },
    ];
    mockState.candidatos = [];
    mockState.postulaciones = [];
    mockState.solicitudes = [];
    mockState.evaluaciones = [];

    const resA = await request(app)
      .post('/api/auth/login')
      .send({ email: 'analista@aquachile-demo.cl', password: 'AquaChile2026!' });
    tokenAnalista = resA.body.token;

    const resE = await request(app)
      .post('/api/auth/login')
      .send({ email: 'evaluador@aquachile-demo.cl', password: 'AquaChile2026!' });
    tokenEvaluador = resE.body.token;
  });

  it('responde health check y swagger json', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);

    const swagger = await request(app).get('/api-docs.json');
    expect(swagger.status).toBe(200);
    expect(swagger.body.openapi).toBe('3.0.3');
  });

  it('autentica con JWT, rechaza credenciales inválidas y respeta logout', async () => {
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'analista@aquachile-demo.cl', password: 'wrong' });
    expect(bad.status).toBe(401);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(me.status).toBe(200);
    expect(me.body.usuario.rol).toBe('ANALISTA');

    const logout = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(logout.status).toBe(200);

    const meAfterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(meAfterLogout.status).toBe(401);
  });

  it('permite consultar portal público sin login y oculta ofertas no publicadas', async () => {
    const res = await request(app).get('/api/ofertas/publicas?search=Chiloé&categoria=Operaciones Acuícolas');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].cargo).toBe('Jefe de Centro de Cultivo');

    const hidden = await request(app).get('/api/ofertas/publicas/2');
    expect(hidden.status).toBe(404);
  });

  it('protege rutas administrativas de ofertas con JWT y roles', async () => {
    const noAuth = await request(app).get('/api/ofertas');
    expect(noAuth.status).toBe(401);

    const forbidden = await request(app)
      .post('/api/ofertas')
      .set('Authorization', `Bearer ${tokenEvaluador}`)
      .send({ cargo: 'Test' });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/ofertas')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({
        cargo: 'Supervisor de Calidad',
        categoria: 'Planta de Procesos',
        ubicacion: 'Puerto Montt',
        modalidad: 'PRESENCIAL',
        cupos: 1,
        descripcion: 'Supervisar cumplimiento de estándares HACCP en planta.',
        funciones: 'Auditorías de línea y reportes.',
        requisitos: 'Ingeniería en Alimentos',
        beneficios: 'Buses y casino',
        sueldoRango: '$1.300.000',
        publicada: false,
      });
    expect(created.status).toBe(201);

    const pub = await request(app)
      .patch(`/api/ofertas/${created.body.id}/publicacion`)
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ publicada: true });
    expect(pub.status).toBe(200);
    expect(pub.body.publicada).toBe(true);

    const del = await request(app)
      .delete(`/api/ofertas/${created.body.id}`)
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(del.status).toBe(204);
  });

  it('registra postulación pública con CV en carpeta privada y exige JWT para descargarlo', async () => {
    const sinCv = await request(app)
      .post('/api/postulaciones')
      .field('ofertaId', '1')
      .field('nombre', 'María Demo');
    expect(sinCv.status).toBe(400);

    const pdfBuffer = Buffer.from('%PDF-1.4\n%Demo CV contenido ficticio', 'utf8');
    const postRes = await request(app)
      .post('/api/postulaciones')
      .field('ofertaId', '1')
      .field('nombre', 'María Demo')
      .field('rut', '17.111.222-3')
      .field('email', 'maria.demo@ejemplo.cl')
      .field('telefono', '+56999887766')
      .field('ciudad', 'Puerto Varas')
      .field('experienciaAnios', '4')
      .attach('cv', pdfBuffer, { filename: 'cv_maria.pdf', contentType: 'application/pdf' });

    expect(postRes.status).toBe(201);
    expect(postRes.body.postulacion.carpetaPrivada).toContain('maria_demo_');

    const postId = postRes.body.postulacion.id;
    const cvNoAuth = await request(app).get(`/api/postulaciones/${postId}/cv`);
    expect(cvNoAuth.status).toBe(401);

    const cvAuth = await request(app)
      .get(`/api/postulaciones/${postId}/cv`)
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(cvAuth.status).toBe(200);
    expect(cvAuth.headers['content-type']).toContain('application/pdf');
  });

  it('ejecuta flujo completo de candidatos, solicitudes, evaluación e IA con revisión humana obligatoria', async () => {
    const cand = await request(app)
      .post('/api/candidatos')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({
        nombre: 'Pedro Prueba',
        rut: '16.222.333-k',
        email: 'pedro@ejemplo.cl',
        ciudad: 'Castro',
        experienciaAnios: 5,
      });
    expect(cand.status).toBe(201);

    const sol = await request(app)
      .post('/api/solicitudes')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({
        candidatoId: cand.body.id,
        cargoId: 1,
        responsableId: 2,
        estado: 'Pendiente',
      });
    expect(sol.status).toBe(201);

    const iaRes = await request(app)
      .post('/api/evaluaciones/ia/apoyo-entrevista')
      .set('Authorization', `Bearer ${tokenEvaluador}`)
      .send({
        cargoNombre: 'Jefe de Centro de Cultivo',
        competenciasClave: ['Liderazgo', 'Bioseguridad'],
        resumenPerfil: 'Liderazgo en centros y bioseguridad.',
        experienciaAnios: 5,
      });
    expect(iaRes.status).toBe(200);
    expect(iaRes.body.revisionHumanaObligatoria).toBe(true);
    expect(iaRes.body.criteriosUsados.length).toBeGreaterThan(0);

    const failFinalize = await request(app)
      .put(`/api/evaluaciones/solicitud/${sol.body.id}`)
      .set('Authorization', `Bearer ${tokenEvaluador}`)
      .send({
        notasEntrevista: 'Buena entrevista',
        resultadoCategoria: 'Recomendable',
        revisionHumanaConfirmada: false,
        finalizada: true,
      });
    expect(failFinalize.status).toBe(400);

    const okFinalize = await request(app)
      .put(`/api/evaluaciones/solicitud/${sol.body.id}`)
      .set('Authorization', `Bearer ${tokenEvaluador}`)
      .send({
        notasEntrevista: 'Buena entrevista y liderazgo comprobado.',
        resultadoCategoria: 'Recomendable',
        revisionHumanaConfirmada: true,
        finalizada: true,
      });
    expect(okFinalize.status).toBe(200);
    expect(okFinalize.body.finalizada).toBe(true);

    const metricas = await request(app)
      .get('/api/solicitudes/dashboard/metricas')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(metricas.status).toBe(200);
    expect(metricas.body.finalizadas).toBe(1);
  });

  it('devuelve 404 para rutas inexistentes', async () => {
    const res = await request(app).get('/api/no-existe');
    expect(res.status).toBe(404);
  });

  it('cubre endpoints de edición, búsqueda, cargos, borrador IA y validaciones de error', async () => {
    // Listar usuarios internos
    const users = await request(app)
      .get('/api/auth/usuarios')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(users.status).toBe(200);
    expect(users.body.length).toBe(2);

    // Detalle público de oferta y edición interna
    const pubDetail = await request(app).get('/api/ofertas/publicas/1');
    expect(pubDetail.status).toBe(200);

    const allOfertas = await request(app)
      .get('/api/ofertas')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(allOfertas.status).toBe(200);

    const editOferta = await request(app)
      .put('/api/ofertas/1')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ cupos: 4 });
    expect(editOferta.status).toBe(200);
    expect(editOferta.body.cupos).toBe(4);

    // Error de validación Zod en oferta
    const badOferta = await request(app)
      .post('/api/ofertas')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ cargo: 'A' });
    expect(badOferta.status).toBe(400);

    // Error 404 P2025 al eliminar oferta inexistente
    const delMissing = await request(app)
      .delete('/api/ofertas/9999')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(delMissing.status).toBe(404);

    // Candidatos: crear, buscar, duplicado (409), editar y eliminar
    const c1 = await request(app)
      .post('/api/candidatos')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ nombre: 'Laura Test', rut: '15.000.111-0', email: 'laura@ejemplo.cl' });
    expect(c1.status).toBe(201);

    const dup = await request(app)
      .post('/api/candidatos')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ nombre: 'Laura Test 2', rut: '15.000.111-0', email: 'laura2@ejemplo.cl' });
    expect(dup.status).toBe(409);

    const searchCand = await request(app)
      .get('/api/candidatos?search=Laura')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(searchCand.status).toBe(200);
    expect(searchCand.body).toHaveLength(1);

    const updCand = await request(app)
      .put(`/api/candidatos/${c1.body.id}`)
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ ciudad: 'Puerto Montt' });
    expect(updCand.status).toBe(200);

    // Cargos, solicitudes y estados
    const cargos = await request(app)
      .get('/api/solicitudes/cargos')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(cargos.status).toBe(200);

    const sol = await request(app)
      .post('/api/solicitudes')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ candidatoId: c1.body.id, cargoId: 1, responsableId: 2, estado: 'Pendiente' });
    expect(sol.status).toBe(201);

    const listSol = await request(app)
      .get('/api/solicitudes?estado=Pendiente')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(listSol.status).toBe(200);

    const patchSol = await request(app)
      .patch(`/api/solicitudes/${sol.body.id}/estado`)
      .set('Authorization', `Bearer ${tokenEvaluador}`)
      .send({ estado: 'En proceso' });
    expect(patchSol.status).toBe(200);

    // Evaluacion get + borrador IA
    const getEval = await request(app)
      .get(`/api/evaluaciones/solicitud/${sol.body.id}`)
      .set('Authorization', `Bearer ${tokenEvaluador}`);
    expect(getEval.status).toBe(200);

    const borrador = await request(app)
      .post('/api/evaluaciones/ia/borrador-informe')
      .set('Authorization', `Bearer ${tokenEvaluador}`)
      .send({
        candidatoNombre: 'Laura Test',
        cargoNombre: 'Jefe de Centro de Cultivo',
        notasEntrevista: 'Candidata demuestra liderazgo y foco en seguridad operacional durante toda la entrevista.',
      });
    expect(borrador.status).toBe(200);
    expect(borrador.body.revisionHumanaObligatoria).toBe(true);

    // Postulación: formato inválido + listar + actualizar estado
    const badMime = await request(app)
      .post('/api/postulaciones')
      .field('ofertaId', '1')
      .field('nombre', 'Bad File')
      .field('rut', '11.222.333-4')
      .field('email', 'bad@ejemplo.cl')
      .field('telefono', '9999999')
      .field('ciudad', 'Castro')
      .attach('cv', Buffer.from('hola'), { filename: 'cv.txt', contentType: 'text/plain' });
    expect(badMime.status).toBe(400);

    const okPost = await request(app)
      .post('/api/postulaciones')
      .field('ofertaId', '1')
      .field('nombre', 'Carlos Demo')
      .field('rut', '12.345.678-9')
      .field('email', 'carlos@ejemplo.cl')
      .field('telefono', '988776655')
      .field('ciudad', 'Ancud')
      .attach('cv', Buffer.from('%PDF-1.4\n%Test'), { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(okPost.status).toBe(201);

    const listPost = await request(app)
      .get('/api/postulaciones')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(listPost.status).toBe(200);

    const updPost = await request(app)
      .patch(`/api/postulaciones/${okPost.body.postulacion.id}/estado`)
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ estado: 'EN_REVISION' });
    expect(updPost.status).toBe(200);

    const delCand = await request(app)
      .delete(`/api/candidatos/${c1.body.id}`)
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(delCand.status).toBe(204);
  });

  it('permite renovar JWT, cambiar contraseña y gestionar usuarios como ADMIN', async () => {
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toBeTruthy();

    const passErr = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ currentPassword: 'wrong', newPassword: 'NewPassword2026!' });
    expect(passErr.status).toBe(400);

    const passOk = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ currentPassword: 'AquaChile2026!', newPassword: 'AquaChile2026!' });
    expect(passOk.status).toBe(200);

    const listUsers = await request(app)
      .get('/api/auth/usuarios')
      .set('Authorization', `Bearer ${tokenAnalista}`);
    expect(listUsers.status).toBe(200);

    const forbiddenCreate = await request(app)
      .post('/api/auth/usuarios')
      .set('Authorization', `Bearer ${tokenAnalista}`)
      .send({ nombre: 'Nuevo User', email: 'nuevo@aquachile-demo.cl', rol: 'JEFATURA' });
    expect(forbiddenCreate.status).toBe(403);
  });
});
