const STORAGE_KEY_FOLDERS = 'aquachile_candidatos_carpetas_db';

const PROVIDER = (import.meta.env.VITE_CLOUD_PROVIDER || 'mock').toLowerCase();

function sanitizarNombreCarpeta(nombre = 'Candidato') {
    return String(nombre)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9 _-]/g, '')
        .trim()
        .replace(/\s+/g, '_');
}

function leerRegistroCarpetas() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_FOLDERS);
        return raw ? JSON.parse(raw) : {};
    } catch (err) {
        console.error('Error al leer registro de carpetas:', err);
        return {};
    }
}

function guardarRegistroCarpetas(data) {
    try {
        localStorage.setItem(STORAGE_KEY_FOLDERS, JSON.stringify(data));
    } catch (err) {
        console.error('Error al guardar registro de carpetas:', err);
    }
}

function leerArchivoComoBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const resultado = String(reader.result || '');
            const base64 = resultado.includes(',') ? resultado.split(',')[1] : resultado;
            resolve(base64);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
}

// AGREGADO: Helper para codificar texto (como ficha_candidato.json) a base64 en el navegador
function textoABase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let binario = '';
    for (let i = 0; i < bytes.length; i += 1) {
        binario += String.fromCharCode(bytes[i]);
    }
    return btoa(binario);
}
// FIN AGREGADO

export const cloudStorageService = {
    /**
     * Crea una carpeta individual para el candidato y guarda su ficha de información
     * + documentación adjunta (CV y/o archivos adicionales).
     */
    async provisionarExpedienteCandidato({
                                             candidato,
                                             solicitud = null,
                                             cargoNombre = 'Cargo Operativo',
                                             familiaCargo = 'General',
                                             cvFile = null,
                                             archivosAdicionales = []
                                         }) {
        const idSeguro = candidato?.id ?? Date.now();
        const nombreLimpio = sanitizarNombreCarpeta(candidato?.nombre || 'Candidato');
        const nombreCarpeta = `${idSeguro}_${nombreLimpio}`;

        const fichaInformacion = {
            generadoEn: new Date().toISOString(),
            proveedor: PROVIDER,
            carpeta: nombreCarpeta,
            candidato: {
                id: candidato?.id,
                nombre: candidato?.nombre,
                correo: candidato?.correo,
                telefono: candidato?.telefono,
                aniosExperiencia: candidato?.aniosExperiencia ?? 0,
                cargoId: candidato?.cargoId,
                cargoNombre,
                familiaCargo,
                fechaRegistro: candidato?.fechaRegistro || candidato?.creadoEn || null
            },
            solicitud: solicitud
                ? {
                    id: solicitud.id,
                    estado: solicitud.estado,
                    observaciones: solicitud.observaciones || ''
                }
                : null
        };

        const listaArchivos = [];
        if (cvFile) {
            listaArchivos.push({
                tipo: 'CV',
                file: cvFile,
                nombreArchivo: cvFile.name
            });
        }
        for (const extra of archivosAdicionales) {
            if (extra) {
                listaArchivos.push({
                    tipo: 'ADJUNTO',
                    file: extra,
                    nombreArchivo: extra.name
                });
            }
        }

        // --- MODO REAL VÍA GOOGLE APPS SCRIPT / BACKEND ---
        // AGREGADO: Integración directa con el endpoint de Google Apps Script y subida de ficha + archivos
        if (PROVIDER === 'google_drive' || PROVIDER === 'gdrive') {
            const endpoint =
                import.meta.env.VITE_GOOGLE_DRIVE_API_URL ||
                import.meta.env.VITE_GDRIVE_UPLOAD_ENDPOINT;
            const rootFolderId =
                import.meta.env.VITE_GOOGLE_DRIVE_ROOT_FOLDER_ID ||
                import.meta.env.VITE_GDRIVE_ROOT_FOLDER_ID ||
                '';

            if (!endpoint) {
                throw new Error(
                    'Falta configurar VITE_GOOGLE_DRIVE_API_URL en tu archivo .env'
                );
            }

            // 1. Crear o recuperar la carpeta del candidato en Google Drive
            const carpetaResponse = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'crearCarpetaCandidato',
                    rootFolderId,
                    candidatoId: idSeguro,
                    candidatoNombre: candidato?.nombre || 'Candidato',
                    cargoNombre,
                    carpetaNombre: nombreCarpeta
                })
            });

            if (!carpetaResponse.ok) {
                const errorText = await carpetaResponse.text();
                throw new Error(`Error al crear carpeta en Google Drive: ${errorText}`);
            }

            const resultadoCarpeta = await carpetaResponse.json();
            if (resultadoCarpeta.ok === false) {
                throw new Error(resultadoCarpeta.error || 'Error devuelto por Google Apps Script');
            }

            const folderIdReal = resultadoCarpeta.folderId || null;
            const folderUrlReal =
                resultadoCarpeta.folderUrl ||
                resultadoCarpeta.driveUrl ||
                (folderIdReal ? `https://drive.google.com/drive/folders/${folderIdReal}` : '#');

            // 2. Subir ficha_candidato.json a la carpeta del candidato
            await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'guardarCV',
                    rootFolderId,
                    candidatoId: idSeguro,
                    candidatoNombre: candidato?.nombre || 'Candidato',
                    carpetaNombre: nombreCarpeta,
                    archivoNombre: 'ficha_candidato.json',
                    mimeType: 'application/json',
                    archivoBase64: textoABase64(JSON.stringify(fichaInformacion, null, 2))
                })
            });

            // 3. Codificar y subir CV y archivos adicionales
            const archivosCodificados = await Promise.all(
                listaArchivos.map(async (item) => {
                    const base64 = await leerArchivoComoBase64(item.file);
                    await fetch(endpoint, {
                        method: 'POST',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({
                            action: 'guardarCV',
                            rootFolderId,
                            candidatoId: idSeguro,
                            candidatoNombre: candidato?.nombre || 'Candidato',
                            carpetaNombre: nombreCarpeta,
                            archivoNombre: item.nombreArchivo,
                            mimeType: item.file.type || 'application/octet-stream',
                            archivoBase64: base64
                        })
                    });

                    return {
                        tipo: item.tipo,
                        nombreArchivo: item.nombreArchivo,
                        mimeType: item.file.type || 'application/octet-stream',
                        size: item.file.size
                    };
                })
            );

            const registro = leerRegistroCarpetas();
            const expediente = {
                candidatoId: idSeguro,
                provider: 'google_drive',
                folderName: resultadoCarpeta.carpetaNombre || nombreCarpeta,
                folderId: folderIdReal,
                folderUrl: folderUrlReal,
                rutaRelativa: resultadoCarpeta.ruta || `GoogleDrive/AquaChile/Reclutamiento/${nombreCarpeta}`,
                fichaInformacion,
                fichaArchivo: `${nombreCarpeta}/ficha_candidato.json`,
                archivosSubidos: archivosCodificados,
                creadoEn: new Date().toISOString()
            };
            registro[idSeguro] = expediente;
            guardarRegistroCarpetas(registro);
            return expediente;
        }
        // FIN AGREGADO

        // --- MODO MOCK / LOCAL FUNCIONAL (Desarrollo sin credenciales externas) ---
        const registro = leerRegistroCarpetas();
        const rutaRelativa = `OneDrive_o_Drive/AquaChile/Reclutamiento/${nombreCarpeta}`;
        const expedienteMock = {
            candidatoId: idSeguro,
            provider: 'mock',
            folderName: nombreCarpeta,
            folderId: `mock_folder_${idSeguro}`,
            folderUrl: `#expediente-${nombreCarpeta}`,
            rutaRelativa,
            fichaInformacion,
            fichaArchivo: `${rutaRelativa}/ficha_candidato.json`,
            archivosSubidos: listaArchivos.map((a) => ({
                tipo: a.tipo,
                nombreArchivo: a.nombreArchivo,
                size: a.file.size,
                mimeType: a.file.type || 'application/octet-stream'
            })),
            creadoEn: new Date().toISOString()
        };

        registro[idSeguro] = expedienteMock;
        guardarRegistroCarpetas(registro);
        return Promise.resolve(expedienteMock);
    },

    async obtenerExpedientePorCandidatoId(candidatoId) {
        const registro = leerRegistroCarpetas();
        return registro[candidatoId] || null;
    }
};