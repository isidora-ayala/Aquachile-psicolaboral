import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, revokeToken, signAccessToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Correo inválido.'),
  password: z.string().min(4, 'Contraseña requerida.'),
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const usuario = await prisma.usuario.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!usuario || !usuario.activo) {
      throw new HttpError(401, 'Credenciales inválidas o usuario inactivo.');
    }

    const ok = await bcrypt.compare(password, usuario.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'Credenciales inválidas o usuario inactivo.');
    }

    const token = signAccessToken(usuario);
    return res.json({
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.user.id },
      select: { id: true, nombre: true, email: true, rol: true, activo: true },
    });
    if (!usuario) {
      throw new HttpError(404, 'Usuario no encontrado.');
    }
    return res.json({ usuario });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', requireAuth, (req, res) => {
  revokeToken(req.token);
  return res.json({ message: 'Sesión cerrada correctamente.' });
});

router.get('/usuarios', requireAuth, async (_req, res, next) => {
  try {
    const usuarios = await prisma.usuario.findMany({
      where: { activo: true },
      select: { id: true, nombre: true, email: true, rol: true },
      orderBy: { nombre: 'asc' },
    });
    return res.json(usuarios);
  } catch (err) {
    return next(err);
  }
});

export default router;
