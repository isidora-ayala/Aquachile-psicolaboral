/**
 * oneDriveService.js (Módulo Asignado a: Compañera)
 * 
 * Responsabilidades del módulo:
 * 1. Crear la estructura de carpeta digital del postulante (OneDrive/AquaChile/Reclutamiento/{Candidato})
 * 2. Guardar y vincular el archivo de CV subido en el formulario
 * 3. Gestionar las plantillas Word de entrevistas según familia de cargo
 * 4. Almacenar el Informe Psicolaboral Final generado post-evaluación
 */

export const oneDriveService = {
  /**
   * TODO (Compañera): Implementar creación de carpeta digital para el candidato
   * Debe retornar la ruta o ID de la carpeta creada.
   */
  crearCarpetaCandidato: async ({ candidatoId, candidatoNombre, cargoNombre }) => {
    const nombreLimpio = (candidatoNombre || 'Candidato').trim().replace(/\s+/g, '_');
    const ruta = `OneDrive/AquaChile/Reclutamiento/${nombreLimpio}`;
    
    // Retorno base seguro para que el resto de la app funcione mientras completas tu lógica:
    return Promise.resolve({
      folderId: `folder_${candidatoId}`,
      candidatoId,
      ruta,
      driveUrl: `https://onedrive.live.com/?id=${candidatoId}`,
      archivos: []
    });
  },

  /**
   * TODO (Compañera): Implementar almacenamiento del archivo CV
   */
  guardarCV: async ({ candidatoId, candidatoNombre, archivoNombre }) => {
    return Promise.resolve({
      id: `cv_${candidatoId}`,
      nombre: archivoNombre || 'CV_Candidato.pdf',
      tipo: 'PDF',
      categoria: 'Curriculum Vitae',
      fechaSubida: new Date().toISOString()
    });
  },

  /**
   * TODO (Compañera): Implementar guardado del Informe Psicolaboral Final (.docx)
   */
  guardarInformeFinal: async ({ candidatoId, candidatoNombre, categoria, evaluacionData }) => {
    return Promise.resolve({
      id: `informe_${candidatoId}`,
      nombre: `Informe_Final_${(candidatoNombre || 'Candidato').replace(/\s+/g, '_')}.docx`,
      tipo: 'DOCX',
      categoria: 'Informe Psicolaboral Final',
      url: `OneDrive/AquaChile/Reclutamiento/Informe_Final.docx`,
      fechaSubida: new Date().toISOString()
    });
  },

  /**
   * TODO (Compañera): Obtener lista de archivos del candidato para el modal del tablero
   */
  getCarpetaPorCandidato: async (candidatoId) => {
    return Promise.resolve(null);
  }
};

// Alias para compatibilidad con imports existentes
export const googleDriveService = oneDriveService;
export default oneDriveService;
