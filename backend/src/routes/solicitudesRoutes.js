import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = Router();

const solicitudSchema = z.object({
  candidatoId: z.coerce.number().int().positive(),
  cargoId: z.coerce.number().int().positive(),
  postulacionId: z.coerce.number().int().positive().nullable().optional(),
  responsableId: z.coerce.number().int().positive(),
  estado: z.enum(['Pendiente', 'En proceso', 'Finalizada']).default('Pendiente'),
  fechaLimite: z.string().nullable().optional(),
  observaciones: z.string().optional().default(''),
});

router.use(requireAuth);

router.get('/cargos', async (_req, res, next) => {
  try {
    const cargos = await prisma.cargo.findMany({
      include: { familia: true },
      orderBy: { nombre: 'asc' },
    });
    return res.json(cargos);
  } catch (err) {
    return next(err);
  }
});

router.get('/dashboard/metricas', async (_req, res, next) => {
  try {
    const [solicitudes, ofertasPublicadas, postulacionesTotal, candidatosTotal, evaluaciones] =
      await Promise.all([
        prisma.solicitudEvaluacion.findMany({ include: { cargo: true } }),
        prisma.ofertaLaboral.count({ where: { publicada: true } }),
        prisma.postulacion.count(),
        prisma.candidato.count(),
        prisma.evaluacionPsicolaboral.findMany(),
      ]);

    const total = solicitudes.length;
    const pendientes = solicitudes.filter((s) => s.estado === 'Pendiente').length;
    const enProceso = solicitudes.filter((s) => s.estado === 'En proceso').length;
    const finalizadas = solicitudes.filter((s) => s.estado === 'Finalizada').length;

    const distribucionResultados = {
      Recomendable: evaluaciones.filter((e) => e.resultadoCategoria === 'Recomendable').length,
      'Recomendable con observaciones': evaluaciones.filter(
        (e) => e.resultadoCategoria === 'Recomendable con observaciones'
      ).length,
      'No recomendable': evaluaciones.filter((e) => e.resultadoCategoria === 'No recomendable').length,
      Pendiente: evaluaciones.filter((e) => e.resultadoCategoria === 'Pendiente').length,
    };

    return res.json({
      totalSolicitudes: total,
      pendientes,
      enProceso,
      finalizadas,
      ofertasPublicadas,
      postulacionesTotal,
      candidatosTotal,
      distribucionResultados,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { estado = '', cargoId = '' } = req.query;
    const where = {};
    if (estado && ['Pendiente', 'En proceso', 'Finalizada'].includes(String(estado))) {
      where.estado = String(estado);
    }
    if (cargoId && Number.isInteger(Number(cargoId))) {
      where.cargoId = Number(cargoId);
    }

    const solicitudes = await prisma.solicitudEvaluacion.findMany({
      where,
      include: {
        candidato: true,
        cargo: { include: { familia: true } },
        responsable: { select: { id: true, nombre: true, email: true, rol: true } },
        postulacion: {
          select: { id: true, carpetaPrivada: true, cvNombreArchivo: true, estado: true },
        },
        evaluacion: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(solicitudes);
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const data = solicitudSchema.parse(req.body);
    const creada = await prisma.solicitudEvaluacion.create({
      data: {
        ...data,
        fechaLimite: data.fechaLimite ? new Date(data.fechaLimite) : null,
      },
      include: {
        candidato: true,
        cargo: { include: { familia: true } },
        responsable: { select: { id: true, nombre: true, email: true, rol: true } },
      },
    });
    return res.status(201).json(creada);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/estado', requireRole('ADMIN', 'ANALISTA', 'EVALUADOR'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de solicitud inválido.');

    const { estado, observaciones } = z
      .object({
        estado: z.enum(['Pendiente', 'En proceso', 'Finalizada']),
        observaciones: z.string().optional(),
      })
      .parse(req.body);

    const actualizada = await prisma.solicitudEvaluacion.update({
      where: { id },
      data: {
        estado,
        ...(observaciones !== undefined ? { observaciones } : {}),
      },
    });
    return res.json(actualizada);
  } catch (err) {
    return next(err);
  }
});

export default router;
