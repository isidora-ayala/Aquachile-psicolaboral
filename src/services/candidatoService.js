import { mockData } from '../data/mock';
import { formatDateISO } from '../utils/helpers';

const STORAGE_KEY = 'aquachile_candidatos_db';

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

const enriquecerCandidato = (c) => {
  const { cargos, familiasCargo } = mockData;
  const cargo = cargos.find(x => x.id === Number(c.cargoId));
  const familia = cargo ? familiasCargo.find(f => f.id === cargo.familiaCargoId) : null;
  const nombreLimpio = (c.nombre || 'Candidato').replace(/\s+/g, '_');

  return {
    ...c,
    cargoPostula: cargo?.nombre || 'Desconocido',
    familiaCargo: familia?.nombre || 'General',
    fechaRegistro: c.creadoEn || formatDateISO(new Date()),
    cvNombre: c.cvNombre || `CV_${nombreLimpio}.pdf`,
    aniosExperiencia: Number(c.aniosExperiencia) || 2,
    oneDriveFolder: `OneDrive/AquaChile/Reclutamiento/${nombreLimpio}`
  };
};

export const candidatoService = {
  getAll: async () => {
    const candidatos = obtenerCandidatos();
    return Promise.resolve(candidatos.map(enriquecerCandidato));
  },

  getById: async (id) => {
    const candidatos = obtenerCandidatos();
    const c = candidatos.find(x => Number(x.id) === Number(id));
    if (!c) return Promise.resolve(null);
    return Promise.resolve(enriquecerCandidato(c));
  },

  create: async (data) => {
    const candidatos = obtenerCandidatos();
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
    const candidatos = obtenerCandidatos();
    const idx = candidatos.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Candidato no encontrado'));
    candidatos[idx] = { ...candidatos[idx], ...data };
    guardarCandidatos(candidatos);
    return Promise.resolve(enriquecerCandidato(candidatos[idx]));
  },

  delete: async (id) => {
    const candidatos = obtenerCandidatos();
    const idx = candidatos.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('Candidato no encontrado'));
    candidatos.splice(idx, 1);
    guardarCandidatos(candidatos);
    return Promise.resolve(true);
  }
};
