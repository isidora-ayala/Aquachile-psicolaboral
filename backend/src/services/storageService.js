import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads_privados');
const DEFAULT_BUCKET = process.env.SUPABASE_CV_BUCKET || 'cvs';

let supabaseAdmin = null;
function getSupabaseAdmin() {
  if (supabaseAdmin) return supabaseAdmin;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key && process.env.NODE_ENV !== 'test') {
    supabaseAdmin = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseAdmin;
}

/**
 * Normaliza el nombre del postulante y genera un nombre de carpeta privado único.
 */
export function buildPrivateFolderName(nombrePostulante) {
  const slug = String(nombrePostulante || 'postulante')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const uid = crypto.randomUUID().slice(0, 8);
  return `${slug || 'postulante'}_${uid}`;
}

async function ensurePrivateBucket(client, bucketName) {
  const { data: buckets } = await client.storage.listBuckets();
  const exists = (buckets || []).some((b) => b.name === bucketName);
  if (!exists) {
    await client.storage.createBucket(bucketName, {
      public: false,
      fileSizeLimit: 5 * 1024 * 1024,
      allowedMimeTypes: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
    });
  }
}

/**
 * Almacena el CV en Supabase Storage privado dentro de una carpeta única del postulante.
 * En modo test o sin credenciales Supabase activas, guarda en carpeta privada local.
 */
export async function storeCandidateCv({ nombrePostulante, file }) {
  const carpetaPrivada = buildPrivateFolderName(nombrePostulante);
  const safeFileName = path.basename(file.originalname || 'cv.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const rutaPrivada = `${carpetaPrivada}/${safeFileName}`;

  const client = getSupabaseAdmin();
  if (client) {
    try {
      await ensurePrivateBucket(client, DEFAULT_BUCKET);
      const { error } = await client.storage
        .from(DEFAULT_BUCKET)
        .upload(rutaPrivada, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });
      if (!error) {
        return {
          carpetaPrivada,
          cvNombreArchivo: safeFileName,
          cvRutaPrivada: rutaPrivada,
          proveedor: 'supabase_storage',
        };
      }
    } catch {
      // Fallback controlado a almacenamiento privado local si Storage falla por red
    }
  }

  const targetDir = path.join(LOCAL_UPLOAD_DIR, carpetaPrivada);
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, safeFileName), file.buffer);

  return {
    carpetaPrivada,
    cvNombreArchivo: safeFileName,
    cvRutaPrivada: rutaPrivada,
    proveedor: 'local_privado',
  };
}

/**
 * Recupera el archivo CV desde el almacenamiento privado (solo para usuarios internos autenticados).
 */
export async function retrieveCandidateCv(cvRutaPrivada) {
  const client = getSupabaseAdmin();
  if (client) {
    const { data, error } = await client.storage.from(DEFAULT_BUCKET).download(cvRutaPrivada);
    if (!error && data) {
      const arrayBuffer = await data.arrayBuffer();
      return Buffer.from(arrayBuffer);
    }
  }

  const safeRelative = path.normalize(cvRutaPrivada).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(LOCAL_UPLOAD_DIR, safeRelative);
  return fs.readFile(fullPath);
}
