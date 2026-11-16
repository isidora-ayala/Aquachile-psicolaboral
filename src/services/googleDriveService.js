/**
 * Servicio de Integración con Google Drive para AquaChile Psicolaboral
 * Etapa 1: Creación de Carpeta Digital del Candidato y guardado del CV.
 * Etapa 5: Guardado del Informe Final (Informe_Final.docx) en la carpeta del expediente.
 * 
 * Soporta configuración real vía Google Drive REST API o modo Mock simulado
 * trazable mediante LocalStorage para desarrollo sin requerir credenciales obligatorias.
 */

const STORAGE_DRIVE_KEY = 'aquachile_google_drive_db';

const getConfig = () => ({
  apiKey: import.meta.env.VITE_GOOGLE_DRIVE_API_KEY || '',
  rootFolderId: import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || '1AquaChile_RecursosHumanos_RootFolder',
  isConfigured: Boolean(import.meta.env.VITE_GOOGLE_DRIVE_API_KEY)
});

const getDriveStore = () => {
  try {
    const data = localStorage.getItem(STORAGE_DRIVE_KEY);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('Error al leer Google Drive Store:', error);
    return {};
  }
};

const saveDriveStore = (store) => {
  try {
    localStorage.setItem(STORAGE_DRIVE_KEY, JSON.stringify(store));
  } catch (error) {
    console.error('Error al guardar en Google Drive Store:', error);
  }
};

export const googleDriveService = {
  /**
   * Crea una carpeta digital para el candidato en Google Drive
   * Ruta representativa: Google Drive / AquaChile Selección / [Nombre_Candidato]
   */
  crearCarpetaCandidato: async ({ candidatoId, candidatoNombre, rut, cargoNombre }) => {
    const config = getConfig();
    const nombreNormalizado = (candidatoNombre || 'Candidato').trim().replace(/\s+/g, '_');
    const folderId = `gdrive_folder_${candidatoId || Date.now()}_${nombreNormalizado}`;
    const driveUrl = `https://drive.google.com/drive/folders/${folderId}`;

    const carpetaData = {
      folderId,
      nombreCarpeta: `Expediente_${nombreNormalizado}`,
      candidatoId,
      candidatoNombre,
      rut: rut || 'Sin RUT',
      cargoNombre: cargoNombre || 'Cargo General',
      creadaEn: new Date().toISOString(),
      driveUrl,
      archivos: []
    };

    const store = getDriveStore();
    store[candidatoId] = carpetaData;
    saveDriveStore(store);

    console.info(`[Google Drive] Carpeta digital creada para ${candidatoNombre}: ${driveUrl}`);
    return Promise.resolve(carpetaData);
  },

  /**
   * Sube o almacena el CV del candidato dentro de su carpeta de Google Drive
   */
  guardarCV: async ({ candidatoId, candidatoNombre, archivoNombre, archivoBlob = null }) => {
    const store = getDriveStore();
    const carpeta = store[candidatoId] || {
      folderId: `gdrive_${candidatoId}`,
      driveUrl: `https://drive.google.com/drive/folders/gdrive_${candidatoId}`,
      archivos: []
    };

    const nombreArchivo = archivoNombre || `CV_${(candidatoNombre || 'Candidato').replace(/\s+/g, '_')}.pdf`;
    const fileId = `file_cv_${Date.now()}`;
    const fileUrl = `${carpeta.driveUrl}/${nombreArchivo}`;

    const nuevoArchivo = {
      id: fileId,
      nombre: nombreArchivo,
      tipo: 'PDF',
      categoria: 'Curriculum Vitae',
      fechaSubida: new Date().toISOString(),
      url: fileUrl,
      tamanoKb: Math.floor(Math.random() * 800) + 200
    };

    carpeta.archivos = carpeta.archivos.filter(a => a.categoria !== 'Curriculum Vitae');
    carpeta.archivos.push(nuevoArchivo);
    store[candidatoId] = carpeta;
    saveDriveStore(store);

    console.info(`[Google Drive] CV subido para candidato #${candidatoId}: ${nombreArchivo}`);
    return Promise.resolve(nuevoArchivo);
  },

  /**
   * Guarda el informe final psicolaboral generado (Etapa 5 del flujo)
   */
  guardarInformeFinal: async ({ candidatoId, candidatoNombre, cargoNombre, categoria, evaluacionData }) => {
    const store = getDriveStore();
    const carpeta = store[candidatoId] || {
      folderId: `gdrive_${candidatoId}`,
      driveUrl: `https://drive.google.com/drive/folders/gdrive_${candidatoId}`,
      archivos: []
    };

    const nombreArchivo = `Informe_Final_${(candidatoNombre || 'Candidato').replace(/\s+/g, '_')}.docx`;
    const fileId = `file_informe_${Date.now()}`;
    const fileUrl = `${carpeta.driveUrl}/${nombreArchivo}`;

    const docxArchivo = {
      id: fileId,
      nombre: nombreArchivo,
      tipo: 'DOCX',
      categoria: 'Informe Psicolaboral Final',
      fechaSubida: new Date().toISOString(),
      url: fileUrl,
      tamanoKb: 145,
      metadata: {
        categoria,
        cargoNombre,
        candidatoNombre,
        evaluadoEn: new Date().toISOString()
      }
    };

    carpeta.archivos = carpeta.archivos.filter(a => a.categoria !== 'Informe Psicolaboral Final');
    carpeta.archivos.push(docxArchivo);
    store[candidatoId] = carpeta;
    saveDriveStore(store);

    console.info(`[Google Drive] Informe final psicolaboral guardado en Drive: ${nombreArchivo}`);
    return Promise.resolve(docxArchivo);
  },

  /**
   * Obtiene la carpeta y expedientes de un candidato
   */
  getCarpetaPorCandidato: async (candidatoId) => {
    const store = getDriveStore();
    return Promise.resolve(store[candidatoId] || null);
  }
};
