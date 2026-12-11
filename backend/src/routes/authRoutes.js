import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireRole, revokeToken, signAccessToken } from '../middleware/auth.js';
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
      select: { id: true, nombre: true, email: true, rol: true, activo: true, createdAt: true },
    });
    if (!usuario) {
      throw new HttpError(404, 'Usuario no encontrado.');
    }
    return res.json({ usuario });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', requireAuth, async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.user.id },
    });
    if (!usuario || !usuario.activo) {
      throw new HttpError(401, 'Usuario inactivo o no encontrado.');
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

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, 'Contraseña actual requerida.'),
  newPassword: z.string().min(6, 'La nueva contraseña debe tener al menos 6 caracteres.'),
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const usuario = await prisma.usuario.findUnique({ where: { id: req.user.id } });
    if (!usuario) throw new HttpError(404, 'Usuario no encontrado.');

    const ok = await bcrypt.compare(currentPassword, usuario.passwordHash);
    if (!ok) {
      throw new HttpError(400, 'La contraseña actual no coincide.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.usuario.update({
      where: { id: req.user.id },
      data: { passwordHash },
    });
    return res.json({ message: 'Contraseña actualizada correctamente.' });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', requireAuth, (req, res) => {
  revokeToken(req.token);
  return res.json({ message: 'Sesión cerrada correctamente.' });
});

router.get('/usuarios', requireAuth, async (req, res, next) => {
  try {
    const where = req.user.rol === 'ADMIN' ? {} : { activo: true };
    const usuarios = await prisma.usuario.findMany({
      where,
      select: { id: true, nombre: true, email: true, rol: true, activo: true, createdAt: true },
      orderBy: { nombre: 'asc' },
    });
    return res.json(usuarios);
  } catch (err) {
    return next(err);
  }
});

const createUsuarioSchema = z.object({
  nombre: z.string().min(3, 'Nombre requerido.'),
  email: z.string().email('Correo inválido.'),
  password: z.string().min(6, 'Contraseña mínima de 6 caracteres.').default('AquaChile2026!'),
  rol: z.enum(['ADMIN', 'ANALISTA', 'EVALUADOR', 'JEFATURA']).default('ANALISTA'),
});

router.post('/usuarios', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = createUsuarioSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();
    const existe = await prisma.usuario.findUnique({ where: { email } });
    if (existe) throw new HttpError(409, 'Ya existe un usuario con ese correo.');

    const passwordHash = await bcrypt.hash(data.password, 10);
    const creado = await prisma.usuario.create({
      data: {
        nombre: data.nombre,
        email,
        passwordHash,
        rol: data.rol,
      },
      select: { id: true, nombre: true, email: true, rol: true, activo: true, createdAt: true },
    });
    return res.status(201).json(creado);
  } catch (err) {
    return next(err);
  }
});

const updateUsuarioSchema = z.object({
  rol: z.enum(['ADMIN', 'ANALISTA', 'EVALUADOR', 'JEFATURA']).optional(),
  activo: z.boolean().optional(),
});

router.patch('/usuarios/:id', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, 'ID inválido.');
    const data = updateUsuarioSchema.parse(req.body);
    const actualizado = await prisma.usuario.update({
      where: { id },
      data,
      select: { id: true, nombre: true, email: true, rol: true, activo: true, createdAt: true },
    });
    return res.json(actualizado);
  } catch (err) {
    return next(err);
  }
});

export default router;
