import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = Router();

const candidatoSchema = z.object({
  nombre: z.string().min(3, 'El nombre es obligatorio.'),
  rut: z.string().min(7, 'El RUT es obligatorio.'),
  email: z.string().email('Correo inválido.'),
  telefono: z.string().optional().default(''),
  ciudad: z.string().optional().default(''),
  resumenPerfil: z.string().optional().default(''),
  experienciaAnios: z.coerce.number().int().min(0).max(60).default(0),
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const q = String(search).trim();
    const where = q
      ? {
          OR: [
            { nombre: { contains: q, mode: 'insensitive' } },
            { rut: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { ciudad: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {};

    const candidatos = await prisma.candidato.findMany({
      where,
      include: {
        solicitudes: {
          include: { cargo: { include: { familiaCargo: true } } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        postulaciones: {
          include: { oferta: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(candidatos);
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const data = candidatoSchema.parse(req.body);
    const creado = await prisma.candidato.create({
      data: {
        ...data,
        email: data.email.toLowerCase().trim(),
      },
    });
    return res.status(201).json(creado);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', requireRole('ADMIN', 'ANALISTA', 'EVALUADOR'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de candidato inválido.');

    const data = candidatoSchema.partial().parse(req.body);
    const actualizado = await prisma.candidato.update({
      where: { id },
      data,
    });
    return res.json(actualizado);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de candidato inválido.');

    await prisma.candidato.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
