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
    try {
      const todas = await apiClient.getSolicitudes();
      if (Array.isArray(todas) && todas.length > 0) {
        const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const conteo = new Map();
        todas.forEach((s) => {
          const d = new Date(s.fechaSolicitud || s.createdAt);
          if (Number.isNaN(d.getTime())) return;
          const key = `${meses[d.getMonth()]} ${d.getFullYear()}`;
          const cur = conteo.get(key) || { mes: key, total: 0, finalizadas: 0 };
          cur.total += 1;
          if (s.estado === 'Finalizada') cur.finalizadas += 1;
          conteo.set(key, cur);
        });
        if (conteo.size > 0) return Array.from(conteo.values());
      }
    } catch {
      // Fallback
    }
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
