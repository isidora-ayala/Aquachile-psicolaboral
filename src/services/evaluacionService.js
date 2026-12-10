import { mockData } from '../data/mock';
import { formatDateISO } from '../utils/helpers';
import { solicitudService } from './solicitudService';
import { apiClient, getStoredToken } from './apiClient';

const mapCategoriaToBackend = (cat) => {
  if (cat === 'RECOMENDADO') return 'Recomendable';
  if (cat === 'RECOMENDADO_CON_OBSERVACIONES') return 'Recomendable con observaciones';
  if (cat === 'NO_RECOMENDADO') return 'No recomendable';
  return cat || 'Pendiente';
};

const mapCategoriaFromBackend = (cat) => {
  if (cat === 'Recomendable') return 'RECOMENDADO';
  if (cat === 'Recomendable con observaciones') return 'RECOMENDADO_CON_OBSERVACIONES';
  if (cat === 'No recomendable') return 'NO_RECOMENDADO';
  return 'RECOMENDADO';
};

const STORAGE_KEY = 'aquachile_evaluaciones_db';

const obtenerEvaluaciones = () => {
  try {
    const dataGuardada = localStorage.getItem(STORAGE_KEY);
    if (dataGuardada) {
      return JSON.parse(dataGuardada);
    }
  } catch (error) {
    console.error('Error al leer evaluaciones de localStorage:', error);
  }
  return [...mockData.evaluaciones];
};

const guardarEvaluaciones = (lista) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('evaluaciones_actualizadas'));
      window.dispatchEvent(new Event('storage'));
    }
  } catch (error) {
    console.error('Error al guardar evaluaciones en localStorage:', error);
  }
};

export const evaluacionService = {
  getAll: async () => {
    return Promise.resolve(obtenerEvaluaciones());
  },

  getById: async (id) => {
    const evaluaciones = obtenerEvaluaciones();
    const e = evaluaciones.find(x => Number(x.id) === Number(id));
    return Promise.resolve(e || null);
  },

  getBySolicitudId: async (solicitudId) => {
    if (getStoredToken()) {
      try {
        const res = await apiClient.getEvaluacionPorSolicitud(solicitudId);
        const ev = res?.evaluacion || (res?.informeIA !== undefined ? res : null);
        if (ev) {
          return {
            ...ev,
            fechaEvaluacion: ev.fechaEvaluacion ? String(ev.fechaEvaluacion).split('T')[0] : formatDateISO(new Date()),
            resultado: ev.informeIA || '',
            observaciones: ev.observaciones || '',
            categoria: mapCategoriaFromBackend(ev.resultadoCategoria),
            notasEntrevista: ev.notasEntrevista || '',
            estado: ev.finalizada ? 'FINALIZADA' : 'EN_PROCESO',
          };
        }
        return null;
      } catch {
        // Fallback a localStorage si aún no existe en backend
      }
    }
    const evaluaciones = obtenerEvaluaciones();
    const e = evaluaciones.find(x => Number(x.solicitudId) === Number(solicitudId));
    return Promise.resolve(e || null);
  },

  createOrUpdate: async (solicitudId, data, finalizar = false) => {
    if (getStoredToken()) {
      try {
        const saved = await apiClient.guardarEvaluacion(solicitudId, {
          notasEntrevista: data.notasEntrevista || '',
          informeIA: data.resultado || '',
          criteriosIA: ['Competencias clave del cargo', 'Experiencia declarada', 'Notas de entrevista'],
          revisionHumanaConfirmada: true,
          resultadoCategoria: mapCategoriaToBackend(data.categoria),
          fechaEvaluacion: data.fechaEvaluacion || formatDateISO(new Date()),
          finalizada: Boolean(finalizar),
        });
        if (finalizar) {
          await solicitudService.cambiarEstado(solicitudId, 'Finalizada');
        }
        return {
          ...saved,
          categoria: mapCategoriaFromBackend(saved.resultadoCategoria),
          resultado: saved.informeIA || data.resultado || '',
          estado: saved.finalizada ? 'FINALIZADA' : 'EN_PROCESO',
        };
      } catch (err) {
        console.warn('No se pudo guardar evaluación en backend, usando respaldo local:', err);
      }
    }
    const evaluaciones = obtenerEvaluaciones();
    const idx = evaluaciones.findIndex(x => Number(x.solicitudId) === Number(solicitudId));
    let resultadoObj;

    if (idx >= 0) {
      evaluaciones[idx] = {
        ...evaluaciones[idx],
        ...data,
        estado: finalizar ? 'FINALIZADA' : (data.estado || 'EN_PROCESO'),
        fechaEvaluacion: data.fechaEvaluacion || formatDateISO(new Date())
      };
      resultadoObj = evaluaciones[idx];
    } else {
      const nuevoId = evaluaciones.length > 0 ? Math.max(...evaluaciones.map(e => Number(e.id) || 0)) + 1 : 1;
      resultadoObj = {
        id: nuevoId,
        solicitudId: Number(solicitudId),
        fechaEvaluacion: data.fechaEvaluacion || formatDateISO(new Date()),
        resultado: data.resultado || '',
        categoria: data.categoria || 'RECOMENDADO',
        observaciones: data.observaciones || '',
        estado: finalizar ? 'FINALIZADA' : 'EN_PROCESO',
        ...data
      };
      evaluaciones.push(resultadoObj);
    }

    guardarEvaluaciones(evaluaciones);

    // Si se finaliza, sincronizar el estado de la solicitud en el flujo
    if (finalizar) {
      await solicitudService.cambiarEstado(solicitudId, 'Finalizada');
    }

    return Promise.resolve(resultadoObj);
  },

  create: async (data) => {
    const evaluaciones = obtenerEvaluaciones();
    const nuevoId = evaluaciones.length > 0 ? Math.max(...evaluaciones.map(e => Number(e.id) || 0)) + 1 : 1;
    const nuevo = {
      id: nuevoId,
      fechaRegistro: formatDateISO(new Date()),
      estado: data.estado || 'EN_PROCESO',
      ...data
    };
    evaluaciones.push(nuevo);
    guardarEvaluaciones(evaluaciones);
    return Promise.resolve(nuevo);
  },

  update: async (id, data) => {
    const evaluaciones = obtenerEvaluaciones();
    const idx = evaluaciones.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('No encontrado'));
    evaluaciones[idx] = { ...evaluaciones[idx], ...data };
    guardarEvaluaciones(evaluaciones);
    return Promise.resolve(evaluaciones[idx]);
  },

  delete: async (id) => {
    const evaluaciones = obtenerEvaluaciones();
    const idx = evaluaciones.findIndex(x => Number(x.id) === Number(id));
    if (idx === -1) return Promise.reject(new Error('No encontrado'));
    evaluaciones.splice(idx, 1);
    guardarEvaluaciones(evaluaciones);
    return Promise.resolve(true);
  }
};
