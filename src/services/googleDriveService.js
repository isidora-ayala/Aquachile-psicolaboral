/**
 * googleDriveService.js
 * Servicio de integración con Google Drive para expedientes de candidatos AquaChile.
 * Mantiene compatibilidad con el nombre exportado `googleDriveService` usado en Evaluacion.jsx.
 */

import { getGoogleAccessToken } from './calendarService';

const DRIVE_API_URL = import.meta.env.VITE_GOOGLE_DRIVE_API_URL || '';
const DRIVE_ROOT_FOLDER_ID = import.meta.env.VITE_GOOGLE_DRIVE_ROOT_FOLDER_ID || '';
export const AQUACHILE_DRIVE_URL = 'https://drive.google.com/drive/u/0/my-drive?authuser=aquachile548@gmail.com';

async function crearCarpetaEnDriveReal(nombreCarpeta, parentId = null) {
  const token = getGoogleAccessToken();
  if (!token) return null;

  const metadata = {
    name: nombreCarpeta,
    mimeType: 'application/vnd.google-apps.folder',
    ...(parentId ? { parents: [parentId] } : {}),
  };

  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });

  if (!res.ok) return null;
  return res.json();
}

async function subirArchivoTextoEnDriveReal({ nombreArchivo, contenido, mimeDestino = 'application/vnd.google-apps.document', parentId = null }) {
  const token = getGoogleAccessToken();
  if (!token) return null;

  const metadata = {
    name: nombreArchivo,
    mimeType: mimeDestino,
    ...(parentId ? { parents: [parentId] } : {}),
  };

  const boundary = 'aquachile_drive_boundary_' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/plain; charset=UTF-8\r\n\r\n` +
    `${contenido}\r\n` +
    `--${boundary}--`;

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) return null;
  return res.json();
}

const normalizarNombre = (nombre = 'Candidato') =>
    String(nombre)
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_-]/g, '');

// AGREGADO: Helper para llamar al endpoint real de Google Drive evitando preflight CORS
async function llamarApiGoogleDrive(payload) {
  if (!DRIVE_API_URL) {
    return null;
  }

  // AGREGADO: 'text/plain;charset=utf-8' evita que el navegador dispare OPTIONS preflight hacia Apps Script
  const respuesta = await fetch(DRIVE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({
      rootFolderId: DRIVE_ROOT_FOLDER_ID,
      ...payload
    })
  });

  if (!respuesta.ok) {
    const textoError = await respuesta.text();
    throw new Error(`Error en API de Google Drive (${respuesta.status}): ${textoError}`);
  }

  return respuesta.json();
}
// FIN AGREGADO

export const googleDriveService = {
  /**
   * Crea la carpeta digital individual del postulante en Google Drive.
   */
  crearCarpetaCandidato: async ({ candidatoId, candidatoNombre, cargoNombre, carpetaNombre }) => {
    const nombreLimpio = normalizarNombre(candidatoNombre);
    const nombreCarpetaFinal = carpetaNombre || `${candidatoId}_${nombreLimpio}`;
    const ruta = `GoogleDrive/AquaChile/Reclutamiento/${nombreCarpetaFinal}`;

    try {
      const carpetaReal = await crearCarpetaEnDriveReal(`AquaChile_${nombreCarpetaFinal}`);
      if (carpetaReal?.id) {
        const url = carpetaReal.webViewLink || `https://drive.google.com/drive/folders/${carpetaReal.id}`;
        return {
          folderId: carpetaReal.id,
          candidatoId,
          carpetaNombre: carpetaReal.name || nombreCarpetaFinal,
          ruta,
          folderUrl: url,
          driveUrl: url,
          origen: 'google_drive',
          archivos: [],
        };
      }
    } catch (error) {
      console.warn('No se pudo crear carpeta en Google Drive OAuth:', error);
    }

    // AGREGADO: Intento de creación real en Google Drive vía API backend
    try {
      const dataReal = await llamarApiGoogleDrive({
        action: 'crearCarpetaCandidato',
        candidatoId,
        candidatoNombre,
        cargoNombre,
        carpetaNombre: nombreCarpetaFinal,
        ruta
      });

      if (dataReal && (dataReal.folderId || dataReal.id)) {
        const folderId = dataReal.folderId || dataReal.id;
        return {
          folderId,
          candidatoId,
          carpetaNombre: dataReal.carpetaNombre || nombreCarpetaFinal,
          ruta: dataReal.ruta || ruta,
          folderUrl: dataReal.folderUrl || dataReal.url || `https://drive.google.com/drive/folders/${folderId}`,
          driveUrl: dataReal.driveUrl || dataReal.folderUrl || dataReal.url || `https://drive.google.com/drive/folders/${folderId}`,
          archivos: Array.isArray(dataReal.archivos) ? dataReal.archivos : []
        };
      }
    } catch (error) {
      console.warn('No se pudo crear carpeta en Google Drive API, usando respaldo local:', error);
    }
    // FIN AGREGADO

    const fallbackId = `gdrive_${candidatoId || Date.now()}`;
    return {
      folderId: fallbackId,
      candidatoId,
      carpetaNombre: nombreCarpetaFinal,
      ruta,
      folderUrl: AQUACHILE_DRIVE_URL,
      driveUrl: AQUACHILE_DRIVE_URL,
      archivos: []
    };
  },

  /**
   * Registra o sube el CV del candidato en su carpeta de Google Drive.
   */
  guardarCV: async ({ candidatoId, candidatoNombre, archivoNombre, carpetaId, archivoBase64, mimeType }) => {
    const nombreArchivo = archivoNombre || 'CV_Candidato.pdf';

    // AGREGADO: Intento de subida real de CV a Google Drive vía API backend
    try {
      const dataReal = await llamarApiGoogleDrive({
        action: 'guardarCV',
        candidatoId,
        candidatoNombre,
        carpetaId,
        archivoNombre: nombreArchivo,
        archivoBase64,
        mimeType: mimeType || 'application/pdf'
      });

      if (dataReal && (dataReal.id || dataReal.fileId)) {
        return {
          id: dataReal.id || dataReal.fileId,
          nombre: dataReal.nombre || nombreArchivo,
          tipo: 'PDF',
          categoria: 'Curriculum Vitae',
          url: dataReal.url || dataReal.webViewLink || '',
          fechaSubida: dataReal.fechaSubida || new Date().toISOString()
        };
      }
    } catch (error) {
      console.warn('No se pudo subir CV a Google Drive API, usando registro local:', error);
    }
    // FIN AGREGADO

    return {
      id: `cv_${candidatoId || Date.now()}`,
      nombre: nombreArchivo,
      tipo: 'PDF',
      categoria: 'Curriculum Vitae',
      fechaSubida: new Date().toISOString()
    };
  },

  /**
   * Guarda el Informe Psicolaboral Final en la carpeta de Google Drive del candidato.
   */
  guardarInformeFinal: async ({ candidatoId, candidatoNombre, cargoNombre, categoria, evaluacionData, carpetaId }) => {
    const nombreLimpio = normalizarNombre(candidatoNombre);
    const nombreArchivo = `Informe_Final_${nombreLimpio}`;
    const rutaFallback = `GoogleDrive/AquaChile/Reclutamiento/${candidatoId}_${nombreLimpio}/${nombreArchivo}.docx`;

    try {
      let targetFolderId = carpetaId && !String(carpetaId).startsWith('gdrive_') ? carpetaId : null;
      if (!targetFolderId && getGoogleAccessToken()) {
        const carpeta = await crearCarpetaEnDriveReal(`AquaChile_${candidatoId || ''}_${nombreLimpio}`);
        if (carpeta?.id) targetFolderId = carpeta.id;
      }

      const contenidoInforme = [
        `AQUACHILE - INFORME PSICOLABORAL FINAL`,
        `=====================================`,
        `Candidato: ${candidatoNombre}`,
        `Cargo: ${cargoNombre}`,
        `Fecha de Evaluación: ${evaluacionData?.fechaEvaluacion || new Date().toISOString().split('T')[0]}`,
        `Categoría / Dictamen: ${categoria}`,
        ``,
        `Síntesis Psicolaboral:`,
        `${evaluacionData?.resultado || 'Sin síntesis registrada.'}`,
        ``,
        `Observaciones e Indicaciones:`,
        `${evaluacionData?.observaciones || 'Sin observaciones adicionales.'}`,
        ``,
        `Notas de Entrevista:`,
        `${evaluacionData?.notasEntrevista || 'Sin notas registradas.'}`,
      ].join('\n');

      const docReal = await subirArchivoTextoEnDriveReal({
        nombreArchivo,
        contenido: contenidoInforme,
        mimeDestino: 'application/vnd.google-apps.document',
        parentId: targetFolderId,
      });

      if (docReal?.id) {
        return {
          id: docReal.id,
          nombre: docReal.name || nombreArchivo,
          tipo: 'Google Doc',
          categoria: 'Informe Psicolaboral Final',
          url: docReal.webViewLink || `https://docs.google.com/document/d/${docReal.id}/edit`,
          origen: 'google_drive',
          fechaSubida: new Date().toISOString(),
        };
      }
    } catch (error) {
      console.warn('No se pudo guardar Informe Final en Google Drive OAuth:', error);
    }

    // AGREGADO: Intento de guardado real del Informe Final en Google Drive vía API backend
    try {
      const dataReal = await llamarApiGoogleDrive({
        action: 'guardarInformeFinal',
        candidatoId,
        candidatoNombre,
        cargoNombre,
        categoria,
        evaluacionData,
        carpetaId,
        archivoNombre: nombreArchivo
      });

      if (dataReal && (dataReal.id || dataReal.fileId || dataReal.url)) {
        return {
          id: dataReal.id || dataReal.fileId || `informe_${candidatoId || Date.now()}`,
          nombre: dataReal.nombre || nombreArchivo,
          tipo: 'DOCX',
          categoria: 'Informe Psicolaboral Final',
          url: dataReal.url || dataReal.webViewLink || rutaFallback,
          fechaSubida: dataReal.fechaSubida || new Date().toISOString()
        };
      }
    } catch (error) {
      console.warn('No se pudo guardar Informe Final en Google Drive API, usando respaldo local:', error);
    }
    // FIN AGREGADO

    return {
      id: `informe_${candidatoId || Date.now()}`,
      nombre: nombreArchivo,
      tipo: 'DOCX',
      categoria: 'Informe Psicolaboral Final',
      url: rutaFallback,
      fechaSubida: new Date().toISOString()
    };
  },

  /**
   * Obtiene información de la carpeta y archivos del candidato en Google Drive.
   */
  getCarpetaPorCandidato: async (candidatoId) => {
    // AGREGADO: Consulta de carpeta por candidato en Google Drive API si está configurada
    try {
      const dataReal = await llamarApiGoogleDrive({
        action: 'getCarpetaPorCandidato',
        candidatoId
      });
      if (dataReal) {
        return dataReal;
      }
    } catch (error) {
      console.warn('No se pudo consultar carpeta en Google Drive API:', error);
    }
    // FIN AGREGADO

    return null;
  }
};

export const oneDriveService = googleDriveService;
export default googleDriveService;