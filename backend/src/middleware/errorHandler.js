import { ZodError } from 'zod';
import multer from 'multer';

export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Error de validación en los datos enviados.',
      details: err.errors.map((e) => ({
        campo: e.path.join('.'),
        mensaje: e.message,
      })),
    });
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo CV excede el tamaño máximo permitido (5 MB).'
        : `Error al adjuntar archivo: ${err.message}`;
    return res.status(400).json({ error: msg });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({
      error: 'Ya existe un registro con ese identificador único (RUT o correo).',
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'El registro solicitado no existe.' });
  }

  console.error('[API Error]', err);
  return res.status(500).json({
    error: 'Error interno del servidor.',
  });
}
