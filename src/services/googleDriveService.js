/**
 * googleDriveService.js
 * Servicio de integración con Google Drive para expedientes de candidatos AquaChile.
 * Mantiene compatibilidad con el nombre exportado `googleDriveService` usado en Evaluacion.jsx.
 */

const DRIVE_API_URL = import.meta.env.VITE_GOOGLE_DRIVE_API_URL || '';
const DRIVE_ROOT_FOLDER_ID = import.meta.env.VITE_GOOGLE_DRIVE_ROOT_FOLDER_ID || '';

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
      folderUrl: `https://drive.google.com/drive/folders/${fallbackId}`,
      driveUrl: `https://drive.google.com/drive/folders/${fallbackId}`,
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
    const nombreArchivo = `Informe_Final_${nombreLimpio}.docx`;
    const rutaFallback = `GoogleDrive/AquaChile/Reclutamiento/${candidatoId}_${nombreLimpio}/${nombreArchivo}`;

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

export default googleDriveService;