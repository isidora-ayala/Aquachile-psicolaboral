import { apiClient } from './apiClient';
import { calcularResumen, calcularPorEstado, calcularPorMes } from '../utils/metricas';
import { solicitudService } from './solicitudService';

export const dashboardService = {
  getResumen: async () => {
    try {
      const m = await apiClient.getDashboardMetricas();
      return {
        totalCandidatos: m.candidatosTotal,
        totalSolicitudes: m.totalSolicitudes,
        pendientes: m.pendientes,
        finalizadas: m.finalizadas,
        tiempoPromedio: 2,
        ofertasPublicadas: m.ofertasPublicadas,
        postulacionesTotal: m.postulacionesTotal,
      };
    } catch {
      return calcularResumen();
    }
  },

  getPorEstado: async () => {
    try {
      const m = await apiClient.getDashboardMetricas();
      return [
        { name: 'Pendientes', value: m.pendientes, fill: '#f59e0b' },
        { name: 'En proceso', value: m.enProceso, fill: '#3b82f6' },
        { name: 'Finalizadas', value: m.finalizadas, fill: '#10b981' },
      ];
    } catch {
      return calcularPorEstado();
    }
  },

  getPorMes: async () => {
    return calcularPorMes();
  },

  getUltimasSolicitudes: async (limit = 5) => {
    try {
      const todas = await apiClient.getSolicitudes();
      return todas
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, limit)
        .map((s) => ({
          ...s,
          fechaSolicitud: s.createdAt,
          candidatoNombre: s.candidato?.nombre || 'Sin nombre',
          cargoNombre: s.cargo?.nombre || 'Sin cargo',
        }));
    } catch {
      const todas = await solicitudService.getAll();
      return [...todas]
        .sort((a, b) => new Date(b.fechaSolicitud) - new Date(a.fechaSolicitud))
        .slice(0, limit);
    }
  },
};
