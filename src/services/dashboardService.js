import { calcularResumen, calcularPorEstado, calcularPorMes } from '../utils/metricas';
import { solicitudService } from './solicitudService';

export const dashboardService = {
    getResumen: async () => {
        await new Promise(r => setTimeout(r, 50));
        return calcularResumen();
    },

    getPorEstado: async () => {
        await new Promise(r => setTimeout(r, 50));
        return calcularPorEstado();
    },

    getPorMes: async () => {
        await new Promise(r => setTimeout(r, 50));
        return calcularPorMes();
    },

    getUltimasSolicitudes: async (limit = 5) => {
        const todas = await solicitudService.getAll();
        const sorted = [...todas].sort((a, b) =>
            new Date(b.fechaSolicitud) - new Date(a.fechaSolicitud)
        ).slice(0, limit);

        return sorted;
    }
};
