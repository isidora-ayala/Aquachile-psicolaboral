import { useState, useEffect, useCallback } from 'react';
import KpiCard from '../components/dashboard/KpiCard';
import EstadoChart from '../components/dashboard/EstadoChart';
import UltimasSolicitudes from '../components/dashboard/UltimasSolicitudes';
import { dashboardService } from '../services/dashboardService';

export default function Dashboard() {
  const [data, setData] = useState({
    resumen: { totalCandidatos: 0, totalSolicitudes: 0, pendientes: 0, finalizadas: 0, tiempoPromedio: 0 },
    porEstado: [],
    ultimasSolicitudes: []
  });
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [resumen, porEstado, ultimasSolicitudes] = await Promise.all([
        dashboardService.getResumen(),
        dashboardService.getPorEstado(),
        dashboardService.getUltimasSolicitudes(5)
      ]);
      setData({ resumen, porEstado, ultimasSolicitudes });
    } catch (error) {
      console.error('Error al cargar dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    // Actualización reactiva en tiempo real ante cualquier cambio en el flujo
    const handleActualizacion = () => {
      fetchData();
    };

    window.addEventListener('solicitudes_actualizadas', handleActualizacion);
    window.addEventListener('candidatos_actualizados', handleActualizacion);
    window.addEventListener('evaluaciones_actualizadas', handleActualizacion);
    window.addEventListener('storage', handleActualizacion);

    return () => {
      window.removeEventListener('solicitudes_actualizadas', handleActualizacion);
      window.removeEventListener('candidatos_actualizados', handleActualizacion);
      window.removeEventListener('evaluaciones_actualizadas', handleActualizacion);
      window.removeEventListener('storage', handleActualizacion);
    };
  }, [fetchData]);

  if (loading) {
    return (
      <div className="container-fluid">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-subtitle">Cargando panel de control...</p>
          </div>
        </div>
        <div className="row g-4">
          {[1, 2, 3, 4, 5].map(i => (
            <div className="col-12 col-md-6 col-lg" key={i}>
              <div className="kpi-card loading-skeleton" style={{ height: '120px' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Panel de control en vivo - Evaluación Psicolaboral</p>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl">
          <KpiCard
            icon="people"
            value={data.resumen.totalCandidatos}
            label="Total Candidatos"
            color="navy"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl">
          <KpiCard
            icon="file-earmark-text"
            value={data.resumen.totalSolicitudes}
            label="Total Solicitudes"
            color="salmon"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl">
          <KpiCard
            icon="clock"
            value={data.resumen.pendientes}
            label="Pendientes"
            color="warning"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl">
          <KpiCard
            icon="check-circle"
            value={data.resumen.finalizadas}
            label="Finalizadas"
            color="success"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl">
          <KpiCard
            icon="stopwatch"
            value={`${data.resumen.tiempoPromedio || 2} días`}
            label="Timing Promedio"
            color="info"
          />
        </div>
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <EstadoChart data={data.porEstado} />
        </div>
        <div className="col-12 col-lg-6">
          <UltimasSolicitudes solicitudes={data.ultimasSolicitudes} />
        </div>
      </div>
    </div>
  );
}
