import { mockData } from '../data/mock';
import { formatDateISO } from '../utils/helpers';
import { apiClient, getStoredToken } from './apiClient';

const STORAGE_KEY = 'aquachile_solicitudes_db';

const obtenerSolicitudes = () => {
  try {
    const dataGuardada = localStorage.getItem(STORAGE_KEY);
    if (dataGuardada) {
      return JSON.parse(dataGuardada);
    }
  } catch (error) {
    console.error('Error al leer solicitudes de localStorage:', error);
  }
  return [...mockData.solicitudes];
};

const guardarSolicitudes = (lista) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('solicitudes_actualizadas'));
      window.dispatchEvent(new Event('storage'));
    }
  } catch (error) {
    console.error('Error al guardar solicitudes en localStorage:', error);
  }
};

const enriquecerSolicitud = (s) => {
  let candidatos = mockData.candidatos;
  try {
    const candGuardados = localStorage.getItem('aquachile_candidatos_db');
    if (candGuardados) candidatos = JSON.parse(candGuardados);
  } catch { /* fallback */ }

  const { cargos, familiasCargo } = mockData;
  const candidato = candidatos.find(c => Number(c.id) === Number(s.candidatoId));
  const cargo = cargos.find(c => Number(c.id) === Number(s.cargoId));
  const familia = cargo ? familiasCargo.find(f => f.id === cargo.familiaCargoId) : null;

  const nombreCandLimpio = (candidato?.nombre || 'Candidato').replace(/\s+/g, '_');

  return {
    ...s,
    candidatoNombre: candidato?.nombre || 'Desconocido',
    candidatoCorreo: candidato?.correo || '',
    candidatoTelefono: candidato?.telefono || '',
    candidatoCv: candidato?.cvNombre || `CV_${nombreCandLimpio}.pdf`,
    aniosExperiencia: candidato?.aniosExperiencia || 2,
    cargoNombre: cargo?.nombre || 'Desconocido',
    familiaCargo: familia?.nombre || 'General',
    familiaCargoId: cargo?.familiaCargoId || null,
    ubicacion: s.ubicacion || 'Planta Puerto Montt',
    unidad: s.unidad || 'Reclutamiento y Selección',
    ceco: s.ceco || '4170001001',
    // Conexión trazable OneDrive
    oneDrivePath: `OneDrive/AquaChile/Reclutamiento/${nombreCandLimpio}`,
    oneDriveArchivos: [
      { nombre: candidato?.cvNombre || `CV_${nombreCandLimpio}.pdf`, tipo: 'PDF', rol: 'Currículum Vitae' },
      { nombre: `Pauta_Entrevista_${familia?.nombre || 'General'}.docx`, tipo: 'Word', rol: 'Pauta de Preguntas' },
      { nombre: `Informe_Psicolaboral_${nombreCandLimpio}.docx`, tipo: 'Word', rol: 'Plantilla de Informe' },
      { nombre: 'Excel_Maestro_Candidatos.xlsx', tipo: 'Excel', rol: 'Registro General CECO' }
    ]
  };
};

const mapSolicitudBackend = (s) => {
  const nombreCandLimpio = (s.candidato?.nombre || 'Candidato').replace(/\s+/g, '_');
  return {
    ...s,
    estado: s.estado === 'En proceso' ? 'En_Proceso' : s.estado,
    candidatoNombre: s.candidato?.nombre || 'Desconocido',
    candidatoCorreo: s.candidato?.email || '',
    candidatoTelefono: s.candidato?.telefono || '',
    candidatoCv:
      s.postulacion?.cvNombreArchivo ||
      (s.candidato?.cvRutaPrivada ? s.candidato.cvRutaPrivada.split('/').pop() : `CV_${nombreCandLimpio}.pdf`),
    aniosExperiencia: s.candidato?.experienciaAnios ?? 0,
    cargoNombre: s.cargo?.nombre || 'Desconocido',
    familiaCargo: s.cargo?.familia?.nombre || 'General',
    fechaSolicitud: s.fechaSolicitud ? String(s.fechaSolicitud).split('T')[0] : formatDateISO(new Date()),
    oneDrivePath: `GoogleDrive/AquaChile (aquachile548@gmail.com)/Reclutamiento/${nombreCandLimpio}`,
  };
};

export const solicitudService = {
  getAll: async () => {
    if (getStoredToken()) {
      try {
        const list = await apiClient.getSolicitudes();
        return list.map(mapSolicitudBackend);
      } catch {
        // Fallback a localStorage si el backend no responde
      }
    }
    const solicitudes = obtenerSolicitudes();
    return Promise.resolve(solicitudes.map(enriquecerSolicitud));
  },

  getById: async (id) => {
    const solicitudes = await solicitudService.getAll();
    return solicitudes.find(x => Number(x.id) === Number(id)) || null;
  },

  create: async (data) => {
    if (getStoredToken()) {
      try {
        const creada = await apiClient.crearSolicitud({
          candidatoId: Number(data.candidatoId),
          cargoId: Number(data.cargoId),
          responsableId: Number(data.responsableId || 1),
          estado: data.estado === 'En_Proceso' ? 'En proceso' : (data.estado || 'Pendiente'),
          observaciones: data.observaciones || 'Postulación ingresada vía web',
        });
        return mapSolicitudBackend(creada);
      } catch {
        // Fallback si el cargoId mock no existe en Supabase
      }
    }
    const solicitudes = obtenerSolicitudes();
    const nuevoId = solicitudes.length > 0 ? Math.max(...solicitudes.map(s => Number(s.id) || 0)) + 1 : 1;
    const nuevo = {
      id: nuevoId,
      estado: data.estado || 'Pendiente', // Evaluación Recibida
      fechaSolicitud: formatDateISO(new Date()),
      observaciones: data.observaciones || 'Postulación ingresada vía web',
      evaluadorId: data.evaluadorId || null,
      analistaId: 1,
      ubicacion: data.ubicacion || 'Planta Puerto Montt',
      unidad: data.unidad || 'Reclutamiento y Selección',
      ceco: data.ceco || '4170001001',
      ...data
    };
    solicitudes.unshift(nuevo);
    guardarSolicitudes(solicitudes);
    return Promise.resolve(enriquecerSolicitud(nuevo));
  },

  update: async (id, data) => {
    const solicitudes = obtenerSolicitudes();
    const idx = solicitudes.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Solicitud no encontrada'));
    solicitudes[idx] = { ...solicitudes[idx], ...data };
    guardarSolicitudes(solicitudes);
    return Promise.resolve(enriquecerSolicitud(solicitudes[idx]));
  },

  delete: async (id) => {
    const solicitudes = obtenerSolicitudes();
    const idx = solicitudes.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Solicitud no encontrada'));
    solicitudes.splice(idx, 1);
    guardarSolicitudes(solicitudes);
    return Promise.resolve(true);
  },

  cambiarEstado: async (id, estado) => {
    if (getStoredToken()) {
      try {
        const estadoApi = estado === 'En_Proceso' ? 'En proceso' : estado;
        const act = await apiClient.cambiarEstadoSolicitud(id, estadoApi);
        return mapSolicitudBackend(act);
      } catch {
        // Fallback
      }
    }
    const solicitudes = obtenerSolicitudes();
    const idx = solicitudes.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Solicitud no encontrada'));
    solicitudes[idx] = { ...solicitudes[idx], estado };
    guardarSolicitudes(solicitudes);
    return Promise.resolve(enriquecerSolicitud(solicitudes[idx]));
  }
};
