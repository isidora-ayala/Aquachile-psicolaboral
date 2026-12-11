import { mockData } from '../data/mock';
import { formatDateISO } from '../utils/helpers';
import { apiClient, getStoredToken } from './apiClient';

const STORAGE_KEY = 'aquachile_candidatos_db';
const CARPETAS_STORAGE_KEY = 'aquachile_candidatos_carpetas_db';

// Función para obtener candidatos desde localStorage o inicializar con mockData
const obtenerCandidatos = () => {
  try {
    const dataGuardada = localStorage.getItem(STORAGE_KEY);
    if (dataGuardada) {
      return JSON.parse(dataGuardada);
    }
  } catch (error) {
    console.error('Error al leer candidatos de localStorage:', error);
  }
  return [...mockData.candidatos];
};

// Guardar en localStorage y notificar a la app
const guardarCandidatos = (lista) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('candidatos_actualizados'));
      window.dispatchEvent(new Event('storage'));
    }
  } catch (error) {
    console.error('Error al guardar candidatos en localStorage:', error);
  }
};

// Leer expediente de carpeta individual guardado por cloudStorageService
const obtenerExpedienteGuardado = (candidatoId) => {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(CARPETAS_STORAGE_KEY);
    if (!raw) return null;
    const mapa = JSON.parse(raw);
    return mapa[candidatoId] || null;
  } catch (error) {
    console.error('Error al leer expediente de carpeta del candidato:', error);
    return null;
  }
};

const enriquecerCandidato = (c) => {
  const { cargos, familiasCargo } = mockData;
  const cargo = cargos.find(x => x.id === Number(c.cargoId));
  const familia = cargo ? familiasCargo.find(f => f.id === cargo.familiaCargoId) : null;
  const nombreLimpio = (c.nombre || 'Candidato').replace(/\s+/g, '_');
  const expediente = obtenerExpedienteGuardado(c.id);

  return {
    ...c,
    cargoPostula: cargo?.nombre || 'Desconocido',
    familiaCargo: familia?.nombre || 'General',
    fechaRegistro: c.creadoEn || formatDateISO(new Date()),
    cvNombre: c.cvNombre || `CV_${nombreLimpio}.pdf`,
    aniosExperiencia: Number(c.aniosExperiencia) || 2,
    oneDriveFolder: expediente?.rutaRelativa || `GoogleDrive/AquaChile (aquachile548@gmail.com)/Reclutamiento/${nombreLimpio}`,
    carpetaNombre: expediente?.folderName || `${c.id}_${nombreLimpio}`,
    carpetaUrl: expediente?.folderUrl || 'https://drive.google.com/drive/u/0/my-drive?authuser=aquachile548@gmail.com',
    expedienteCloud: expediente || null
  };
};

export const candidatoService = {
  getAll: async () => {
    if (getStoredToken()) {
      try {
        const list = await apiClient.getCandidatos();
        return list.map((c) => {
          const ultimaSolicitud = c.solicitudes?.[0];
          const ultimaPostulacion = c.postulaciones?.[0];
          const expedienteRaw = obtenerExpedienteGuardado(c.id);
          const expediente =
            expedienteRaw && (!expedienteRaw.candidatoNombre || expedienteRaw.candidatoNombre === c.nombre)
              ? expedienteRaw
              : null;
          const fechaIso = c.createdAt ? String(c.createdAt).split('T')[0] : formatDateISO(new Date());
          const nombreLimpio = (c.nombre || 'Candidato').replace(/\s+/g, '_');

          return {
            ...c,
            correo: c.email,
            aniosExperiencia: c.experienciaAnios ?? 0,
            perfil: c.resumenPerfil || '',
            cargoPostula:
              ultimaSolicitud?.cargo?.nombre ||
              ultimaPostulacion?.oferta?.cargo ||
              'Por asignar',
            familiaCargo:
              ultimaSolicitud?.cargo?.familia?.nombre ||
              ultimaPostulacion?.oferta?.categoria ||
              'General',
            fechaRegistro: fechaIso,
            carpetaNombre:
              ultimaPostulacion?.carpetaPrivada ||
              expediente?.folderName ||
              `${c.id}_${nombreLimpio}`,
            oneDriveFolder:
              expediente?.rutaRelativa ||
              `GoogleDrive/AquaChile (aquachile548@gmail.com)/Reclutamiento/${ultimaPostulacion?.carpetaPrivada || `${c.id}_${nombreLimpio}`}`,
            carpetaUrl:
              expediente?.folderUrl ||
              'https://drive.google.com/drive/u/0/my-drive?authuser=aquachile548@gmail.com',
            cvNombre: c.cvRutaPrivada
              ? c.cvRutaPrivada.split('/').pop()
              : ultimaPostulacion?.cvNombreArchivo ||
                `CV_${(c.nombre || 'Candidato').replace(/\s+/g, '_')}.pdf`,
          };
        });
      } catch {
        // Fallback a localStorage si el backend no responde
      }
    }
    const candidatos = obtenerCandidatos();
    return Promise.resolve(candidatos.map(enriquecerCandidato));
  },

  getById: async (id) => {
    const candidatos = await candidatoService.getAll();
    return candidatos.find((x) => Number(x.id) === Number(id)) || null;
  },

  create: async (data) => {
    if (getStoredToken()) {
      const creado = await apiClient.crearCandidato({
        nombre: data.nombre,
        rut: data.rut,
        email: data.correo || data.email,
        telefono: data.telefono || '',
        ciudad: data.ciudad || '',
        resumenPerfil: data.perfil || data.resumenPerfil || '',
        experienciaAnios: Number(data.aniosExperiencia || data.experienciaAnios || 0),
      });
      return { ...creado, correo: creado.email, aniosExperiencia: creado.experienciaAnios };
    }
    const candidatos = obtenerCandidatos();
    const rutNorm = String(data.rut || '').replace(/[^0-9kK]/g, '').toLowerCase();
    const emailNorm = String(data.correo || data.email || '').trim().toLowerCase();
    const existe = candidatos.some(
      (c) =>
        (rutNorm && String(c.rut || '').replace(/[^0-9kK]/g, '').toLowerCase() === rutNorm) ||
        (emailNorm && String(c.correo || c.email || '').trim().toLowerCase() === emailNorm)
    );
    if (existe) {
      throw new Error('Ya existe un candidato registrado con ese RUT o correo electrónico.');
    }
    const nuevoId = candidatos.length > 0 ? Math.max(...candidatos.map(c => Number(c.id) || 0)) + 1 : 1;
    const nuevo = {
      id: nuevoId,
      creadoEn: formatDateISO(new Date()),
      cvNombre: data.cvNombre || `CV_${(data.nombre || 'Candidato').replace(/\s+/g, '_')}.pdf`,
      aniosExperiencia: Number(data.aniosExperiencia) || 2,
      ...data
    };
    candidatos.unshift(nuevo);
    guardarCandidatos(candidatos);
    return Promise.resolve(enriquecerCandidato(nuevo));
  },

  update: async (id, data) => {
    if (getStoredToken()) {
      try {
        const act = await apiClient.actualizarCandidato(id, {
          ...(data.nombre ? { nombre: data.nombre } : {}),
          ...(data.correo || data.email ? { email: data.correo || data.email } : {}),
          ...(data.telefono !== undefined ? { telefono: data.telefono } : {}),
          ...(data.ciudad !== undefined ? { ciudad: data.ciudad } : {}),
          ...(data.aniosExperiencia !== undefined ? { experienciaAnios: Number(data.aniosExperiencia) } : {}),
        });
        return { ...act, correo: act.email, aniosExperiencia: act.experienciaAnios };
      } catch {
        // Fallback
      }
    }
    const candidatos = obtenerCandidatos();
    const idx = candidatos.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Candidato no encontrado'));
    candidatos[idx] = { ...candidatos[idx], ...data };
    guardarCandidatos(candidatos);
    return Promise.resolve(enriquecerCandidato(candidatos[idx]));
  },

  delete: async (id) => {
    if (getStoredToken()) {
      try {
        await apiClient.eliminarCandidato(id);
        return true;
      } catch {
        // Fallback
      }
    }
    const candidatos = obtenerCandidatos();
    const idx = candidatos.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Candidato no encontrado'));
    candidatos.splice(idx, 1);
    guardarCandidatos(candidatos);
    return Promise.resolve(true);
  }
};