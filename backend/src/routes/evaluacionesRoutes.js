import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { generarApoyoEntrevistaIA, generarBorradorInformeIA } from '../services/iaBackendService.js';

const router = Router();

router.use(requireAuth);

const evaluacionSchema = z.object({
  notasEntrevista: z.string().optional().default(''),
  transcripcion: z.string().optional().default(''),
  informeIA: z.string().optional().default(''),
  criteriosIA: z.array(z.string()).optional().default([]),
  limitacionesIA: z.string().optional(),
  revisionHumanaConfirmada: z.boolean().default(false),
  resultadoCategoria: z
    .enum(['Recomendable', 'Recomendable con observaciones', 'No recomendable', 'Pendiente'])
    .default('Pendiente'),
  puntajeOrientativo: z.number().int().min(0).max(100).nullable().optional(),
  finalizada: z.boolean().default(false),
});

router.get('/solicitud/:solicitudId', async (req, res, next) => {
  try {
    const solicitudId = Number(req.params.solicitudId);
    if (!Number.isInteger(solicitudId)) throw new HttpError(400, 'ID de solicitud inválido.');

    const solicitud = await prisma.solicitudEvaluacion.findUnique({
      where: { id: solicitudId },
      include: {
        candidato: true,
        cargo: { include: { familia: true } },
        responsable: { select: { id: true, nombre: true, email: true, rol: true } },
        postulacion: true,
        evaluacion: true,
      },
    });
    if (!solicitud) throw new HttpError(404, 'Solicitud de evaluación no encontrada.');
    return res.json(solicitud);
  } catch (err) {
    return next(err);
  }
});

router.put(
  '/solicitud/:solicitudId',
  requireRole('ADMIN', 'EVALUADOR', 'ANALISTA'),
  async (req, res, next) => {
    try {
      const solicitudId = Number(req.params.solicitudId);
      if (!Number.isInteger(solicitudId)) throw new HttpError(400, 'ID de solicitud inválido.');

      const data = evaluacionSchema.parse(req.body);
      if (data.finalizada && !data.revisionHumanaConfirmada) {
        throw new HttpError(
          400,
          'Debe confirmar la revisión humana obligatoria antes de finalizar la evaluación.'
        );
      }

      const solicitud = await prisma.solicitudEvaluacion.findUnique({
        where: { id: solicitudId },
      });
      if (!solicitud) throw new HttpError(404, 'Solicitud no encontrada.');

      const evaluacion = await prisma.evaluacionPsicolaboral.upsert({
        where: { solicitudId },
        update: {
          ...data,
          evaluadorId: req.user.id,
          fechaEvaluacion: data.finalizada ? new Date() : null,
        },
        create: {
          solicitudId,
          evaluadorId: req.user.id,
          ...data,
          fechaEvaluacion: data.finalizada ? new Date() : null,
        },
      });

      await prisma.solicitudEvaluacion.update({
        where: { id: solicitudId },
        data: { estado: data.finalizada ? 'Finalizada' : 'En proceso' },
      });

      return res.json(evaluacion);
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/ia/apoyo-entrevista', async (req, res, next) => {
  try {
    const schema = z.object({
      cargoNombre: z.string().min(2),
      competenciasClave: z.array(z.string()).optional().default([]),
      resumenPerfil: z.string().optional().default(''),
      experienciaAnios: z.coerce.number().int().min(0).default(0),
      notasEntrevista: z.string().optional().default(''),
    });
    const input = schema.parse(req.body);
    return res.json(generarApoyoEntrevistaIA(input));
  } catch (err) {
    return next(err);
  }
});

router.post('/ia/borrador-informe', async (req, res, next) => {
  try {
    const schema = z.object({
      candidatoNombre: z.string().min(2),
      cargoNombre: z.string().min(2),
      notasEntrevista: z.string().optional().default(''),
      transcripcion: z.string().optional().default(''),
    });
    const input = schema.parse(req.body);
    return res.json(generarBorradorInformeIA(input));
  } catch (err) {
    return next(err);
  }
});

export default router;
