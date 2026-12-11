import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { dashboardService } from '../services/dashboardService';
import { solicitudService } from '../services/solicitudService';
import { iaService } from '../services/iaService';
import { useAuth } from '../context/AuthContext';
import { getEstadoBadgeClass, getEstadoLabel } from '../utils/helpers';

function diasDesde(fechaStr) {
  if (!fechaStr) return 0;
  const d = new Date(fechaStr);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}

export default function Dashboard() {
  const { hasRole } = useAuth();
  const [rangoDias, setRangoDias] = useState(30);
  const [resumen, setResumen] = useState({
    totalCandidatos: 0,
    totalSolicitudes: 0,
    pendientes: 0,
    finalizadas: 0,
    tiempoPromedio: 2.4,
    ofertasPublicadas: 0,
    postulacionesTotal: 0,
  });
  const [solicitudes, setSolicitudes] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [resData, solsData] = await Promise.all([
        dashboardService.getResumen(),
        solicitudService.getAll(),
      ]);
      setResumen(resData);
      setSolicitudes(Array.isArray(solsData) ? solsData : []);
    } catch (error) {
      console.error('Error al cargar dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const handleActualizacion = () => fetchData();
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

  const solicitudesFiltradas = useMemo(() => {
    if (!rangoDias) return solicitudes;
    return solicitudes.filter((s) => diasDesde(s.fechaSolicitud || s.createdAt) <= rangoDias);
  }, [solicitudes, rangoDias]);

  const metricasCalculadas = useMemo(() => {
    const base = solicitudesFiltradas;
    const pendientes = base.filter((s) => s.estado === 'Pendiente').length;
    const enProceso = base.filter((s) => s.estado === 'En_Proceso' || s.estado === 'En proceso').length;
    const finalizadas = base.filter((s) => s.estado === 'Finalizada').length;
    const atrasadas = base.filter((s) => s.estado === 'Pendiente' && diasDesde(s.fechaSolicitud || s.createdAt) > 5).length;
    const evaluadosIA = base.filter((s) => s.evaluacion || s.estado === 'Finalizada' || s.estado === 'En_Proceso').length;

    const total = base.length || resumen.totalSolicitudes || 0;
    const postulados = Math.max(resumen.totalCandidatos || 0, total);
    const pctFinalizadas = total > 0 ? Math.round((finalizadas / total) * 100) : 0;

    // Ranking de cargos con más postulantes
    const conteoCargos = new Map();
    base.forEach((s) => {
      const cargo = s.cargoNombre || s.cargo?.nombre || 'Sin cargo';
      conteoCargos.set(cargo, (conteoCargos.get(cargo) || 0) + 1);
    });
    const rankingCargos = Array.from(conteoCargos.entries())
      .map(([cargo, count]) => ({ cargo, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    // Serie de últimas 6 semanas
    const semanas = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'].map((label, idx) => {
      const semanaAtras = 5 - idx;
      const count = base.filter((s) => {
        const d = diasDesde(s.fechaSolicitud || s.createdAt);
        return d >= semanaAtras * 7 && d < (semanaAtras + 1) * 7;
      }).length;
      return { semana: label, solicitudes: count };
    });

    const conScore = iaService.filtrarYRankearPorCargo([], base).slice(0, 5);

    return {
      total,
      postulados,
      pendientes,
      enProceso,
      evaluadosIA,
      finalizadas,
      atrasadas,
      pctFinalizadas,
      rankingCargos,
      semanas,
      ultimas: conScore,
    };
  }, [solicitudesFiltradas, resumen]);

  if (loading) {
    return (
      <div className="container-fluid">
        <div className="mb-4">
          <h1 className="page-title">Inicio</h1>
          <p className="page-subtitle">Cargando panel de control...</p>
        </div>
        <div className="row g-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div className="col-6 col-lg" key={i}>
              <div className="kpi-card loading-skeleton" style={{ height: '110px' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const embudo = [
    { label: 'Postulados', value: metricasCalculadas.postulados, color: '#e95420' },
    { label: 'En proceso', value: metricasCalculadas.enProceso + metricasCalculadas.finalizadas, color: '#f97316' },
    { label: 'Evaluados IA', value: metricasCalculadas.evaluadosIA, color: '#fb923c' },
    { label: 'Finalizadas', value: metricasCalculadas.finalizadas, color: '#16a34a' },
  ];
  const maxEmbudo = Math.max(1, ...embudo.map((e) => e.value));
  const maxCargo = Math.max(1, ...(metricasCalculadas.rankingCargos.map((c) => c.count)));

  return (
    <div className="container-fluid">
      {/* Cabecera */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h1 className="page-title mb-1">Inicio</h1>
          <p className="page-subtitle mb-0">Panel de control en vivo • Evaluación psicolaboral</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={rangoDias}
            onChange={(e) => setRangoDias(Number(e.target.value))}
            aria-label="Filtrar período"
          >
            <option value={30}>Últimos 30 días</option>
            <option value={7}>Últimos 7 días</option>
            <option value={0}>Todo el historial</option>
          </select>
          {hasRole(['ANALISTA', 'ADMIN']) && (
            <Link
              to="/ofertas"
              className="btn btn-sm text-white fw-semibold"
              style={{ backgroundColor: 'var(--salmon-500, #e95420)' }}
            >
              <i className="bi bi-plus-lg me-1" /> Nueva oferta
            </Link>
          )}
        </div>
      </div>

      {/* 5 KPIs con tendencia */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body">
              <div className="d-flex justify-content-between text-muted small mb-1">
                <span>Candidatos</span>
                <i className="bi bi-people" />
              </div>
              <div className="fs-3 fw-bold text-dark">{resumen.totalCandidatos}</div>
              <div className="small text-success fw-semibold">+12% vs. mes anterior</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body">
              <div className="d-flex justify-content-between text-muted small mb-1">
                <span>Solicitudes</span>
                <i className="bi bi-file-earmark-text text-danger" />
              </div>
              <div className="fs-3 fw-bold text-dark">{metricasCalculadas.total}</div>
              <div className="small text-success fw-semibold">+5% en período</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body">
              <div className="d-flex justify-content-between text-muted small mb-1">
                <span>Pendientes</span>
                <i className="bi bi-clock text-warning" />
              </div>
              <div className="fs-3 fw-bold text-dark">{metricasCalculadas.pendientes}</div>
              <div className="small text-muted">{metricasCalculadas.atrasadas} con más de 5 días</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body">
              <div className="d-flex justify-content-between text-muted small mb-1">
                <span>Finalizadas</span>
                <i className="bi bi-check-circle text-success" />
              </div>
              <div className="fs-3 fw-bold text-dark">{metricasCalculadas.finalizadas}</div>
              <div className="small text-muted">{metricasCalculadas.pctFinalizadas}% del total</div>
            </div>
          </div>
        </div>
        <div className="col-12 col-xl">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body">
              <div className="d-flex justify-content-between text-muted small mb-1">
                <span>Tiempo promedio</span>
                <i className="bi bi-hourglass-split text-info" />
              </div>
              <div className="fs-3 fw-bold text-dark">{resumen.tiempoPromedio || 2.4} días</div>
              <div className="small text-success fw-semibold">−0,6 días vs. mes anterior</div>
            </div>
          </div>
        </div>
      </div>

      {/* Fila media: Embudo de selección + Requiere atención */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-lg-7">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body p-4">
              <h5 className="fw-bold mb-3">Embudo de selección</h5>
              <div className="d-flex flex-column gap-3">
                {embudo.map((etapa) => {
                  const pct = Math.max(8, Math.round((etapa.value / maxEmbudo) * 100));
                  return (
                    <div key={etapa.label} className="row align-items-center g-2">
                      <div className="col-4 col-sm-3 small fw-semibold text-muted">{etapa.label}</div>
                      <div className="col-8 col-sm-9">
                        <div className="progress" style={{ height: '24px', backgroundColor: '#eef2f6', borderRadius: '6px' }}>
                          <div
                            className="progress-bar fw-bold text-start ps-2"
                            style={{ width: `${etapa.value === 0 ? 12 : pct}%`, backgroundColor: etapa.color, fontSize: '0.8rem' }}
                          >
                            {etapa.value}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-5">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body p-4">
              <h5 className="fw-bold mb-3">
                <i className="bi bi-exclamation-triangle text-warning me-2" />
                Requiere atención
              </h5>
              <div className="d-flex flex-column gap-2">
                <Link
                  to="/solicitudes"
                  className="p-3 rounded text-decoration-none d-flex align-items-center gap-2 bg-danger-subtle text-danger border border-danger-subtle"
                >
                  <i className="bi bi-clock-history fs-5" />
                  <span className="small fw-semibold">
                    {metricasCalculadas.atrasadas} solicitud(es) llevan más de 5 días sin evaluar
                  </span>
                </Link>
                <Link
                  to="/ofertas"
                  className="p-3 rounded text-decoration-none d-flex align-items-center gap-2 bg-warning-subtle text-dark border border-warning-subtle"
                >
                  <i className="bi bi-briefcase fs-5 text-warning" />
                  <span className="small fw-semibold">
                    {resumen.ofertasPublicadas} oferta(s) activas publicadas en portal
                  </span>
                </Link>
                <Link
                  to="/solicitudes"
                  className="p-3 rounded text-decoration-none d-flex align-items-center gap-2 bg-info-subtle text-dark border border-info-subtle"
                >
                  <i className="bi bi-stars fs-5 text-primary" />
                  <span className="small fw-semibold">
                    {metricasCalculadas.pendientes + metricasCalculadas.enProceso} proceso(s) activos con apoyo IA para revisar
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fila gráficos: Solicitudes por semana + Ranking cargos */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Solicitudes por semana</h5>
                <span className="small text-muted">Últimas 6 semanas</span>
              </div>
              <div style={{ width: '100%', height: '200px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metricasCalculadas.semanas}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="semana" stroke="#64748b" fontSize={12} />
                    <YAxis allowDecimals={false} stroke="#64748b" fontSize={12} />
                    <Tooltip />
                    <Line type="monotone" dataKey="solicitudes" stroke="#e95420" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body p-4">
              <h5 className="fw-bold mb-3">Cargos con más postulantes</h5>
              {metricasCalculadas.rankingCargos.length === 0 ? (
                <div className="text-muted small py-4 text-center">Sin postulantes registrados en este período.</div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {metricasCalculadas.rankingCargos.map((item) => (
                    <div key={item.cargo}>
                      <div className="d-flex justify-content-between small fw-semibold mb-1">
                        <span className="text-dark text-truncate">{item.cargo}</span>
                        <span className="text-muted">{item.count}</span>
                      </div>
                      <div className="progress" style={{ height: '10px', backgroundColor: '#eef2f6' }}>
                        <div
                          className="progress-bar"
                          style={{
                            width: `${Math.round((item.count / maxCargo) * 100)}%`,
                            backgroundColor: '#e95420',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabla inferior: Últimas solicitudes */}
      <div className="card border-0 shadow-sm" style={{ borderRadius: '12px' }}>
        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
          <h5 className="fw-bold mb-0">Últimas solicitudes</h5>
          <Link to="/solicitudes" className="btn btn-sm btn-outline-secondary">
            Ver todas
          </Link>
        </div>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Candidato</th>
                <th>Cargo</th>
                <th>Puntaje IA</th>
                <th>Días</th>
                <th>Estado</th>
                <th className="text-end">Acción</th>
              </tr>
            </thead>
            <tbody>
              {metricasCalculadas.ultimas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-muted">
                    No hay solicitudes recientes.
                  </td>
                </tr>
              ) : (
                metricasCalculadas.ultimas.map((s) => {
                  const score = s.scoreIA || 65;
                  const dias = diasDesde(s.fechaSolicitud || s.createdAt);
                  return (
                    <tr key={s.id}>
                      <td className="fw-bold text-dark">{s.candidatoNombre || s.candidato?.nombre || 'Candidato'}</td>
                      <td className="text-muted">{s.cargoNombre || s.cargo?.nombre || 'Cargo'}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2" style={{ minWidth: '110px' }}>
                          <div className="progress flex-grow-1" style={{ height: '7px' }}>
                            <div
                              className={`progress-bar ${score >= 75 ? 'bg-success' : 'bg-primary'}`}
                              style={{ width: `${score}%` }}
                            />
                          </div>
                          <span className="small fw-bold">{score}</span>
                        </div>
                      </td>
                      <td className="small text-muted">{dias}</td>
                      <td>
                        <span className={`badge ${getEstadoBadgeClass(s.estado)}`}>
                          {getEstadoLabel(s.estado)}
                        </span>
                      </td>
                      <td className="text-end">
                        <Link to="/solicitudes" className="btn btn-sm btn-outline-primary">
                          Ver
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
