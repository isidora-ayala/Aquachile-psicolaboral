import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { retrieveCandidateCv, storeCandidateCv } from '../services/storageService.js';

const router = Router();

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new HttpError(400, 'Formato de CV inválido. Solo se permite PDF, DOC o DOCX.'));
    }
    return cb(null, true);
  },
});

const postulacionSchema = z.object({
  ofertaId: z.coerce.number().int().positive('Oferta inválida.'),
  nombre: z.string().min(3, 'El nombre completo es obligatorio.'),
  rut: z.string().min(7, 'El RUT o identificador es obligatorio.'),
  email: z.string().email('El correo electrónico no es válido.'),
  telefono: z.string().min(6, 'El teléfono es obligatorio.'),
  ciudad: z.string().min(2, 'La ciudad es obligatoria.'),
  experienciaAnios: z.coerce.number().int().min(0).max(60).default(0),
  resumenPerfil: z.string().optional().default(''),
  notasPostulacion: z.string().optional().default(''),
});

// ========================
// RUTA PÚBLICA: POSTULAR + SUBIR CV A CARPETA PRIVADA
// ========================
router.post('/', upload.single('cv'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, 'Debe adjuntar su CV en formato PDF, DOC o DOCX (máx 5 MB).');
    }

    const parsed = postulacionSchema.parse(req.body);

    const oferta = await prisma.ofertaLaboral.findFirst({
      where: { id: parsed.ofertaId, publicada: true },
    });
    if (!oferta) {
      throw new HttpError(404, 'La oferta laboral seleccionada no existe o no está publicada.');
    }

    const stored = await storeCandidateCv({
      nombrePostulante: parsed.nombre,
      file: req.file,
    });

    const candidato = await prisma.candidato.upsert({
      where: { rut: parsed.rut.trim() },
      update: {
        nombre: parsed.nombre.trim(),
        email: parsed.email.trim().toLowerCase(),
        telefono: parsed.telefono.trim(),
        ciudad: parsed.ciudad.trim(),
        experienciaAnios: parsed.experienciaAnios,
        resumenPerfil: parsed.resumenPerfil,
        carpetaPrivada: stored.carpetaPrivada,
        cvRutaPrivada: stored.cvRutaPrivada,
      },
      create: {
        nombre: parsed.nombre.trim(),
        rut: parsed.rut.trim(),
        email: parsed.email.trim().toLowerCase(),
        telefono: parsed.telefono.trim(),
        ciudad: parsed.ciudad.trim(),
        experienciaAnios: parsed.experienciaAnios,
        resumenPerfil: parsed.resumenPerfil,
        carpetaPrivada: stored.carpetaPrivada,
        cvRutaPrivada: stored.cvRutaPrivada,
      },
    });

    const postulacion = await prisma.postulacion.create({
      data: {
        ofertaId: oferta.id,
        candidatoId: candidato.id,
        estado: 'RECIBIDA',
        carpetaPrivada: stored.carpetaPrivada,
        cvNombreArchivo: stored.cvNombreArchivo,
        cvRutaPrivada: stored.cvRutaPrivada,
        cvMimeType: req.file.mimetype,
        cvTamanoBytes: req.file.size,
        notasPostulacion: parsed.notasPostulacion,
      },
      include: {
        oferta: { select: { id: true, cargo: true, categoria: true } },
        candidato: { select: { id: true, nombre: true, email: true, rut: true } },
      },
    });

    // Crear SolicitudEvaluacion vinculada para que aparezca en Tablero de Solicitudes e Inicio
    try {
      let cargoIdDestino = oferta.cargoId;
      if (!cargoIdDestino && typeof prisma.cargo?.findMany === 'function') {
        const cargosDb = await prisma.cargo.findMany({ select: { id: true, nombre: true } });
        const cargoMatch = cargosDb.find((c) =>
          String(c.nombre || '').toLowerCase().includes(String(oferta.cargo || '').toLowerCase())
        );
        cargoIdDestino = cargoMatch?.id || cargosDb[0]?.id || null;
      }
      const responsable =
        typeof prisma.usuario?.findFirst === 'function'
          ? await prisma.usuario.findFirst({
              where: { activo: true, rol: { in: ['ANALISTA', 'ADMIN'] } },
              select: { id: true },
            })
          : null;
      if (cargoIdDestino && responsable?.id && typeof prisma.solicitudEvaluacion?.create === 'function') {
        await prisma.solicitudEvaluacion.create({
          data: {
            candidatoId: candidato.id,
            cargoId: cargoIdDestino,
            postulacionId: postulacion.id,
            responsableId: responsable.id,
            estado: 'Pendiente',
            observaciones: `Postulación vía Portal Público a "${oferta.cargo}"`,
          },
        });
      }
    } catch {
      // No bloquear la postulación si falla la creación automática de solicitud
    }

    return res.status(201).json({
      message: 'Postulación registrada y CV almacenado en carpeta privada.',
      postulacion,
    });
  } catch (err) {
    return next(err);
  }
});

// ========================
// RUTAS INTERNAS (JWT)
// ========================
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { ofertaId } = req.query;
    const where = ofertaId ? { ofertaId: Number(ofertaId) } : {};
    const postulaciones = await prisma.postulacion.findMany({
      where,
      include: {
        oferta: { select: { id: true, cargo: true, categoria: true, ubicacion: true } },
        candidato: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(postulaciones);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/cv', requireAuth, requireRole('ADMIN', 'ANALISTA', 'EVALUADOR'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de postulación inválido.');

    const postulacion = await prisma.postulacion.findUnique({ where: { id } });
    if (!postulacion) throw new HttpError(404, 'Postulación no encontrada.');

    const fileBuffer = await retrieveCandidateCv(postulacion.cvRutaPrivada);
    res.setHeader('Content-Type', postulacion.cvMimeType || 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${postulacion.cvNombreArchivo}"`);
    return res.send(fileBuffer);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/estado', requireAuth, requireRole('ADMIN', 'ANALISTA', 'EVALUADOR'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID de postulación inválido.');

    const { estado } = z
      .object({
        estado: z.enum(['RECIBIDA', 'EN_REVISION', 'EN_EVALUACION', 'FINALIZADA', 'DESCARTADA']),
      })
      .parse(req.body);

    const actualizada = await prisma.postulacion.update({
      where: { id },
      data: { estado },
    });
    return res.json(actualizada);
  } catch (err) {
    return next(err);
  }
});

export default router;
