import { mockData } from '../data/mock';

// Función para obtener las solicitudes actualizadas desde localStorage o mock
const obtenerSolicitudes = () => {
    try {
        const data = localStorage.getItem('aquachile_solicitudes_db');
        if (data) return JSON.parse(data);
    } catch (e) {
        console.error('Error al leer solicitudes para métricas:', e);
    }
    return [...mockData.solicitudes];
};

const obtenerCandidatos = () => {
    try {
        const data = localStorage.getItem('aquachile_candidatos_db');
        if (data) return JSON.parse(data);
    } catch (e) {
        console.error('Error al leer candidatos para métricas:', e);
    }
    return [...mockData.candidatos];
};

const obtenerEvaluaciones = () => {
    try {
        const data = localStorage.getItem('aquachile_evaluaciones_db');
        if (data) return JSON.parse(data);
    } catch (e) {
        console.error('Error al leer evaluaciones para métricas:', e);
    }
    return [...mockData.evaluaciones];
};

export const calcularResumen = () => {
    const solicitudes = obtenerSolicitudes();
    const candidatos = obtenerCandidatos();
    const totalCandidatos = candidatos.length;
    const totalSolicitudes = solicitudes.length;
    const pendientes = solicitudes.filter(s => s.estado === 'Pendiente').length;
    const enProceso = solicitudes.filter(s => s.estado === 'En_Proceso' || s.estado === 'Entrevista_Agendada').length;
    const finalizadas = solicitudes.filter(s => s.estado === 'Finalizada').length;
    const tiempoPromedio = calcularTiempoPromedio();
    return { totalCandidatos, totalSolicitudes, pendientes, enProceso, finalizadas, tiempoPromedio };
};

export const calcularPorEstado = () => {
    const solicitudes = obtenerSolicitudes();
    const conteo = solicitudes.reduce((acc, s) => {
        acc[s.estado] = (acc[s.estado] || 0) + 1;
        return acc;
    }, {});

    const labelMap = {
        'Pendiente': 'Evaluación Recibida',
        'Entrevista_Agendada': 'Entrevista Agendada',
        'En_Proceso': 'Entrevista Realizada',
        'Finalizada': 'Informe Enviado'
    };

    return Object.keys(conteo).map(estado => ({
        name: labelMap[estado] || estado,
        value: conteo[estado]
    }));
};

// Calcula la cantidad de solicitudes por familia de cargo
export const calcularPorFamilia = () => {
    const solicitudes = obtenerSolicitudes();
    const { cargos, familiasCargo } = mockData;
    const conteo = {};
    solicitudes.forEach(s => {
        const cargo = cargos.find(c => c.id === Number(s.cargoId));
        if (!cargo) return;
        const familia = familiasCargo.find(f => f.id === cargo.familiaCargoId);
        if (familia) {
            conteo[familia.nombre] = (conteo[familia.nombre] || 0) + 1;
        }
    });
    return Object.keys(conteo).map(nombre => ({ familiaCargo: nombre, total: conteo[nombre] }));
};

// Calcular las solicitudes por mes
export const calcularPorMes = () => {
    const solicitudes = obtenerSolicitudes();
    const conteo = {};
    solicitudes.forEach(s => {
        const mes = (s.fechaSolicitud || '').substring(0, 7);
        if (mes) {
            conteo[mes] = (conteo[mes] || 0) + 1;
        }
    });
    return Object.keys(conteo)
        .sort()
        .map(mes => ({ mes, total: conteo[mes] }));
};

// Calcular cantidad de evaluaciones por categoria
export const calcularResultados = () => {
    const evaluaciones = obtenerEvaluaciones();
    const conteo = evaluaciones.reduce((acc, e) => {
        if (e.categoria) {
            acc[e.categoria] = (acc[e.categoria] || 0) + 1;
        }
        return acc;
    }, {});
    return Object.keys(conteo).map(categoria => ({ categoria, total: conteo[categoria] }));
};

// Calcular tiempo promedio de evaluación (en días)
export const calcularTiempoPromedio = () => {
    const solicitudes = obtenerSolicitudes();
    const evaluaciones = obtenerEvaluaciones();
    const finalizadas = solicitudes.filter(s => s.estado === 'Finalizada');
    if (finalizadas.length === 0) return 0;
    const totalDias = finalizadas.reduce((acc, s) => {
        const evaluacion = evaluaciones.find(e => Number(e.solicitudId) === Number(s.id));
        if (!evaluacion || !evaluacion.fechaEvaluacion) return acc;
        const diff = new Date(evaluacion.fechaEvaluacion) - new Date(s.fechaSolicitud);
        return acc + diff / (1000 * 60 * 60 * 24);
    }, 0);
    return Math.round(totalDias / finalizadas.length);
};
