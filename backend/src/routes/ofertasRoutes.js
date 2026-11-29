import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = Router();

const ofertaSchema = z.object({
  cargo: z.string().min(3, 'El nombre del cargo es obligatorio.'),
  cargoId: z.number().int().positive().nullable().optional(),
  categoria: z.string().min(2, 'La categoría o familia es obligatoria.'),
  ubicacion: z.string().min(2, 'La ubicación es obligatoria.'),
  modalidad: z.enum(['PRESENCIAL', 'HIBRIDA', 'REMOTA']).default('PRESENCIAL'),
  fechaPublicacion: z.string().optional(),
  cupos: z.coerce.number().int().min(1, 'Debe haber al menos 1 cupo.').default(1),
  descripcion: z.string().min(10, 'La descripción debe tener al menos 10 caracteres.'),
  funciones: z.string().min(5, 'Las funciones principales son obligatorias.'),
  requisitos: z.string().min(5, 'Los requisitos son obligatorios.'),
  beneficios: z.string().min(3, 'Los beneficios son obligatorios.'),
  sueldoRango: z.string().min(3, 'El sueldo o rango salarial es obligatorio.'),
  publicada: z.boolean().optional().default(false),
});

// ========================
// RUTAS PÚBLICAS (SIN LOGIN)
// ========================
router.get('/publicas', async (req, res, next) => {
  try {
    const { search = '', categoria = '', modalidad = '' } = req.query;
    const where = { publicada: true };

    if (categoria && String(categoria).trim() !== '' && categoria !== 'Todas') {
      where.categoria = String(categoria).trim();
    }
    if (modalidad && ['PRESENCIAL', 'HIBRIDA', 'REMOTA'].includes(String(modalidad))) {
      where.modalidad = String(modalidad);
    }
    if (search && String(search).trim() !== '') {
      const q = String(search).trim();
      where.OR = [
        { cargo: { contains: q, mode: 'insensitive' } },
        { ubicacion: { contains: q, mode: 'insensitive' } },
        { descripcion: { contains: q, mode: 'insensitive' } },
        { categoria: { contains: q, mode: 'insensitive' } },
      ];
    }

    const ofertas = await prisma.ofertaLaboral.findMany({
      where,
      orderBy: { fechaPublicacion: 'desc' },
    });
    return res.json(ofertas);
  } catch (err) {
    return next(err);
  }
});

router.get('/publicas/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de oferta inválido.');

    const oferta = await prisma.ofertaLaboral.findFirst({
      where: { id, publicada: true },
    });
    if (!oferta) throw new HttpError(404, 'Oferta laboral no encontrada o no publicada.');
    return res.json(oferta);
  } catch (err) {
    return next(err);
  }
});

// ========================
// RUTAS INTERNAS (JWT)
// ========================
router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const ofertas = await prisma.ofertaLaboral.findMany({
      include: {
        _count: { select: { postulaciones: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(ofertas);
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const data = ofertaSchema.parse(req.body);
    const creada = await prisma.ofertaLaboral.create({
      data: {
        ...data,
        fechaPublicacion: data.fechaPublicacion ? new Date(data.fechaPublicacion) : new Date(),
      },
    });
    return res.status(201).json(creada);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', requireAuth, requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de oferta inválido.');

    const data = ofertaSchema.partial().parse(req.body);
    const actualizada = await prisma.ofertaLaboral.update({
      where: { id },
      data: {
        ...data,
        ...(data.fechaPublicacion ? { fechaPublicacion: new Date(data.fechaPublicacion) } : {}),
      },
    });
    return res.json(actualizada);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/publicacion', requireAuth, requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de oferta inválido.');

    const bodySchema = z.object({ publicada: z.boolean() });
    const { publicada } = bodySchema.parse(req.body);

    const actualizada = await prisma.ofertaLaboral.update({
      where: { id },
      data: {
        publicada,
        ...(publicada ? { fechaPublicacion: new Date() } : {}),
      },
    });
    return res.json(actualizada);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('ADMIN', 'ANALISTA'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de oferta inválido.');

    await prisma.ofertaLaboral.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
