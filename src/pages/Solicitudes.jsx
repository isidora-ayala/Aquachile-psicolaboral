import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { solicitudService } from '../services/solicitudService';
import { candidatoService } from '../services/candidatoService';
import { calendarService } from '../services/calendarService';
import { resendService } from '../services/resendService';
import { iaService } from '../services/iaService';
import { asistenteDiarioService } from '../services/asistenteDiarioService';
import { getEstadoBadgeClass, getEstadoLabel, formatDateDDMMYYYY } from '../utils/helpers';

export default function Solicitudes() {
  const [solicitudes, setSolicitudes] = useState([]);
  const [candidatos, setCandidatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vista, setVista] = useState('kanban'); // 'kanban' o 'tabla'
  const [filtroCargo, setFiltroCargo] = useState('');
  const [busquedaTexto, setBusquedaTexto] = useState('');
  const [activarFiltroIA, setActivarFiltroIA] = useState(false);

  // Estado para Modal de Agendamiento (Etapa 3)
  const [modalAgendarOpen, setModalAgendarOpen] = useState(false);
  const [solicitudSeleccionada, setSolicitudSeleccionada] = useState(null);
  const [agendando, setAgendando] = useState(false);
  const [formAgendar, setFormAgendar] = useState({
    fechaHora: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    duracionMinutos: 45,
    psicologoNombre: 'Psicóloga Encargada AquaChile'
  });

  // Estado para Asistente Diario de Reuniones
  const [modalAsistenteOpen, setModalAsistenteOpen] = useState(false);
  const [balanceDiario, setBalanceDiario] = useState(null);
  const [enviandoGmail, setEnviandoGmail] = useState(false);
  const [mensajeAlerta, setMensajeAlerta] = useState('');
  const [ultimoEventoLink, setUltimoEventoLink] = useState('');
  const [gcalConectado, setGcalConectado] = useState(() => calendarService.isGoogleConnected());

  const handleConectarGoogleCalendar = async () => {
    try {
      await calendarService.conectarGoogleCalendar();
      setGcalConectado(true);
      setMensajeAlerta('Google Calendar conectado correctamente. Las próximas entrevistas se crearán en tu calendario con Meet real.');
      setTimeout(() => setMensajeAlerta(''), 6000);
    } catch (err) {
      alert(err.message || 'No se pudo conectar con Google Calendar.');
    }
  };

  const handleDesconectarGoogleCalendar = () => {
    calendarService.desconectarGoogleCalendar();
    setGcalConectado(false);
  };

  const cargarDatos = async () => {
    try {
      setLoading(true);
      const [sols, cands] = await Promise.all([
        solicitudService.getAll(),
        candidatoService.getAll()
      ]);
      setSolicitudes(sols);
      setCandidatos(cands);
    } catch (error) {
      console.error('Error al cargar solicitudes y candidatos:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const cambiarEstado = async (id, nuevoEstado) => {
    try {
      await solicitudService.cambiarEstado(id, nuevoEstado);
      setSolicitudes(prev => prev.map(s => s.id === id ? { ...s, estado: nuevoEstado } : s));
    } catch (error) {
      console.error('Error al cambiar estado:', error);
    }
  };

  const abrirModalAgendar = (sol) => {
    setSolicitudSeleccionada(sol);
    setModalAgendarOpen(true);
  };

  const handleConfirmarAgendamiento = async (e) => {
    e.preventDefault();
    if (!solicitudSeleccionada) return;

    setAgendando(true);
    try {
      const eventoCalendar = await calendarService.agendarEntrevista({
        solicitudId: solicitudSeleccionada.id,
        candidatoId: solicitudSeleccionada.candidatoId,
        candidatoNombre: solicitudSeleccionada.candidatoNombre,
        candidatoCorreo: solicitudSeleccionada.candidatoCorreo,
        cargoNombre: solicitudSeleccionada.cargoNombre,
        fechaHora: formAgendar.fechaHora,
        duracionMinutos: Number(formAgendar.duracionMinutos),
        psicologoNombre: formAgendar.psicologoNombre
      });

      await resendService.enviarCitacionCandidato({
        candidatoCorreo: solicitudSeleccionada.candidatoCorreo,
        candidatoNombre: solicitudSeleccionada.candidatoNombre,
        cargoNombre: solicitudSeleccionada.cargoNombre,
        fechaCorta: eventoCalendar.fechaCorta,
        horaCorta: eventoCalendar.horaCorta,
        meetLink: eventoCalendar.meetLink,
        psicologoNombre: formAgendar.psicologoNombre
      });

      await solicitudService.cambiarEstado(solicitudSeleccionada.id, 'En_Proceso');

      setUltimoEventoLink(eventoCalendar.htmlLink || '');
      setMensajeAlerta(
        eventoCalendar.origen === 'google_calendar'
          ? `¡Entrevista agendada en tu Google Calendar real para ${solicitudSeleccionada.candidatoNombre}! Meet: ${eventoCalendar.meetLink}`
          : `¡Entrevista agendada (modo local) para ${solicitudSeleccionada.candidatoNombre}! Meet generado: ${eventoCalendar.meetLink}`
      );
      setModalAgendarOpen(false);
      setSolicitudSeleccionada(null);
      await cargarDatos();
      setTimeout(() => {
        setMensajeAlerta('');
        setUltimoEventoLink('');
      }, 10000);
    } catch (err) {
      console.error('Error al agendar entrevista:', err);
    } finally {
      setAgendando(false);
    }
  };

  const abrirAsistenteDiario = async () => {
    try {
      const balance = await asistenteDiarioService.obtenerBalanceDiario();
      setBalanceDiario(balance);
      setModalAsistenteOpen(true);
    } catch (err) {
      console.error('Error al obtener balance del día:', err);
    }
  };

  const handleEnviarResumenGmail = async () => {
    setEnviandoGmail(true);
    try {
      await asistenteDiarioService.enviarResumenDiarioAGmail();
      setMensajeAlerta('¡Resumen y calificación diaria despachados con éxito a Gmail!');
      setModalAsistenteOpen(false);
      setTimeout(() => setMensajeAlerta(''), 5000);
    } catch (err) {
      console.error('Error al enviar resumen diario a Gmail:', err);
    } finally {
      setEnviandoGmail(false);
    }
  };

  // --- PROCESAMIENTO Y RANKING CON IA ---
  // Calculamos la afinidad y score para todos los postulantes
  const solicitudesConIA = iaService.filtrarYRankearPorCargo(candidatos, solicitudes);

  let listaProcesada = [...solicitudesConIA];

  // Filtro por texto (nombre, correo o cargo)
  if (busquedaTexto.trim()) {
    const q = busquedaTexto.toLowerCase().trim();
    listaProcesada = listaProcesada.filter(s =>
      (s.candidatoNombre && s.candidatoNombre.toLowerCase().includes(q)) ||
      (s.candidatoCorreo && s.candidatoCorreo.toLowerCase().includes(q)) ||
      (s.cargoNombre && s.cargoNombre.toLowerCase().includes(q))
    );
  }

  // Filtro por cargo
  if (filtroCargo) {
    listaProcesada = listaProcesada.filter(s => s.cargoNombre === filtroCargo);
  }

  // Si está activo el Filtro IA, extrae solo el Top 3 por cargo
  if (activarFiltroIA) {
    const grupos = {};
    listaProcesada.forEach(item => {
      const cargo = item.cargoNombre || 'General';
      if (!grupos[cargo]) grupos[cargo] = [];
      if (grupos[cargo].length < 3) {
        grupos[cargo].push(item);
      }
    });
    listaProcesada = Object.values(grupos).flat();
  }

  // Columnas Kanban oficiales
  const columnas = [
    {
      id: 'Pendiente',
      titulo: '1. Bandeja de Solicitudes',
      badge: 'bg-secondary',
      descripcion: 'Postulaciones ingresadas vía web'
    },
    {
      id: 'En_Proceso',
      titulo: '2. Entrevista Agendada / En Proceso',
      badge: 'bg-primary',
      descripcion: 'Citación y Google Meet programados'
    },
    {
      id: 'Finalizada',
      titulo: '3. Informe Enviado (Cierre)',
      badge: 'bg-success',
      descripcion: 'Expediente cerrado en Drive y enviado'
    }
  ];

  const cargosUnicos = [...new Set(solicitudes.map(s => s.cargoNombre).filter(Boolean))];

  return (
    <div className="container-fluid py-2">
      {/* Cabecera Principal */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-3 gap-3">
        <div>
          <div className="d-flex align-items-center gap-2">
            <h1 className="page-title mb-0">Tablero de Solicitudes y Flujo Psicolaboral</h1>
            <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
              AquaChile
            </span>
          </div>
          <p className="page-subtitle mb-0">Gestión integrada: Postulaciones, Pre-Filtro IA, Agendamiento Meet y Cierre</p>
        </div>

        {/* Acciones de Cabecera */}
        <div className="d-flex flex-wrap align-items-center gap-2">
          {calendarService.isGoogleConfigured() && (
            gcalConectado ? (
              <button
                type="button"
                className="btn btn-outline-success d-flex align-items-center gap-2 shadow-sm"
                onClick={handleDesconectarGoogleCalendar}
                title="Clic para desconectar Google Calendar"
              >
                <i className="bi bi-calendar-check-fill" />
                <span className="fw-500">Google Conectado</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline-dark d-flex align-items-center gap-2 shadow-sm"
                onClick={handleConectarGoogleCalendar}
                title="Conectar Google Calendar, Drive y Gmail"
              >
                <i className="bi bi-google text-danger" />
                <span className="fw-500">Conectar Google</span>
              </button>
            )
          )}

          <button
            type="button"
            className="btn btn-outline-primary d-flex align-items-center gap-2 shadow-sm"
            onClick={abrirAsistenteDiario}
          >
            <i className="bi bi-robot text-primary fs-5" />
            <span className="fw-500">Asistente Diario IA (Gmail)</span>
          </button>

          <a
            href="https://calendar.google.com/calendar/u/0?authuser=aquachile548@gmail.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline-secondary d-flex align-items-center gap-2 shadow-sm"
            title="Abrir Google Calendar de aquachile548@gmail.com"
          >
            <i className="bi bi-calendar3 text-primary" />
            <span className="fw-500">Calendar</span>
          </a>

          <a
            href="https://mail.google.com/mail/u/0/?authuser=aquachile548@gmail.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline-danger d-flex align-items-center gap-2 shadow-sm"
            title="Abrir Gmail de aquachile548@gmail.com"
          >
            <i className="bi bi-envelope-fill" />
            <span className="fw-500">Gmail</span>
          </a>

          <div className="btn-group shadow-sm" role="group">
            <button
              type="button"
              className={`btn btn-sm ${vista === 'kanban' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setVista('kanban')}
            >
              <i className="bi bi-kanban me-1" /> Tablero
            </button>
            <button
              type="button"
              className={`btn btn-sm ${vista === 'tabla' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setVista('tabla')}
            >
              <i className="bi bi-table me-1" /> Tabla
            </button>
          </div>
        </div>
      </div>

      {mensajeAlerta && (
        <div className="alert alert-success alert-dismissible fade show d-flex align-items-center mb-3 shadow-sm" role="alert">
          <i className="bi bi-check-circle-fill fs-5 me-2" />
          <div className="flex-grow-1">
            {mensajeAlerta}
            {ultimoEventoLink && (
              <a
                href={ultimoEventoLink}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-success ms-3"
              >
                <i className="bi bi-box-arrow-up-right me-1" />
                Ver evento en Google Calendar
              </a>
            )}
          </div>
          <button type="button" className="btn-close" onClick={() => { setMensajeAlerta(''); setUltimoEventoLink(''); }} />
        </div>
      )}

      {/* --- PANEL DE FILTROS AVANZADO CON MOTOR DE IA --- */}
      <div className="card border-0 shadow-sm mb-4 overflow-hidden">
        <div className="card-body p-3">
          <div className="row g-3 align-items-center">
            {/* Buscador Rápido */}
            <div className="col-12 col-md-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white border-end-0">
                  <i className="bi bi-search text-muted" />
                </span>
                <input
                  type="text"
                  className="form-control border-start-0"
                  placeholder="Buscar postulante o correo..."
                  value={busquedaTexto}
                  onChange={(e) => setBusquedaTexto(e.target.value)}
                />
                {busquedaTexto && (
                  <button className="btn btn-outline-secondary border-start-0" onClick={() => setBusquedaTexto('')}>
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* Selector de Cargo */}
            <div className="col-12 col-md-4">
              <div className="d-flex align-items-center gap-2">
                <label htmlFor="filtro-cargo-select" className="small fw-bold text-muted text-nowrap mb-0">
                  <i className="bi bi-briefcase me-1" /> Cargo:
                </label>
                <select
                  id="filtro-cargo-select"
                  aria-label="Filtrar por cargo"
                  className="form-select form-select-sm"
                  value={filtroCargo}
                  onChange={(e) => setFiltroCargo(e.target.value)}
                >
                  <option value="">Todos los cargos ({solicitudes.length})</option>
                  {cargosUnicos.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Switch / Botón del Filtro IA */}
            <div className="col-12 col-md-4">
              <div
                className={`p-2 rounded border d-flex justify-content-between align-items-center transition-all ${
                  activarFiltroIA
                    ? 'bg-primary-subtle border-primary text-primary'
                    : 'bg-light text-muted'
                }`}
                style={{ cursor: 'pointer' }}
                onClick={() => setActivarFiltroIA(!activarFiltroIA)}
              >
                <div className="d-flex align-items-center gap-2">
                  <div className={`p-1 rounded ${activarFiltroIA ? 'bg-primary text-white' : 'bg-secondary text-white'}`}>
                    <i className="bi bi-stars" />
                  </div>
                  <div>
                    <div className="fw-bold small lh-1">Filtro IA (Top 3 por Cargo)</div>
                    <small style={{ fontSize: '11px' }}>
                      {activarFiltroIA ? 'Priorizando mejores perfiles' : 'Mostrar todos los postulantes'}
                    </small>
                  </div>
                </div>

                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    checked={activarFiltroIA}
                    onChange={(e) => setActivarFiltroIA(e.target.checked)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --- BANNER INFORMATIVO CUANDO EL FILTRO IA ESTÁ ACTIVO --- */}
        {activarFiltroIA && (
          <div className="px-3 py-2 bg-gradient border-top d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2" style={{ backgroundColor: '#f0f9ff' }}>
            <div className="d-flex align-items-center gap-2 small text-primary">
              <i className="bi bi-robot fs-5" />
              <span>
                <strong>Pre-Selección Inteligente Activa:</strong> Evaluando experiencia en centros de cultivo, cursos marítimos y CVs. Se aislaron los <strong>{listaProcesada.length} mejores perfiles</strong> para evitar entrevistas manuales masivas.
              </span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-primary rounded-pill">
                <i className="bi bi-stopwatch me-1" /> ~3.5 hrs ahorradas
              </span>
              <button
                type="button"
                className="btn btn-link btn-sm text-decoration-none p-0 text-muted small"
                onClick={() => setActivarFiltroIA(false)}
              >
                Restablecer vista
              </button>
            </div>
          </div>
        )}
      </div>

      {/* --- VISTA KANBAN (TABLERO TRELLO / PLANNER) --- */}
      {vista === 'kanban' ? (
        <div className="row g-3">
          {columnas.map(col => {
            const solicitudesCol = listaProcesada.filter(s => s.estado === col.id);
            return (
              <div key={col.id} className="col-12 col-md-4">
                <div className="card h-100 border-0 shadow-sm bg-light">
                  {/* Encabezado de Columna */}
                  <div className="card-header bg-white border-bottom py-3 d-flex justify-content-between align-items-center">
                    <div>
                      <h6 className="fw-bold mb-0 text-dark">{col.titulo}</h6>
                      <small className="text-muted" style={{ fontSize: '11px' }}>{col.descripcion}</small>
                    </div>
                    <span className={`badge ${col.badge} rounded-pill`}>
                      {solicitudesCol.length}
                    </span>
                  </div>

                  {/* Cuerpo de Tarjetas */}
                  <div className="card-body p-2 d-flex flex-column gap-2" style={{ minHeight: '420px' }}>
                    {loading ? (
                      <div className="text-center py-4 text-muted small">Cargando tablero...</div>
                    ) : solicitudesCol.length === 0 ? (
                      <div className="text-center py-4 text-muted small border border-dashed rounded bg-white p-3">
                        <i className="bi bi-inbox text-muted fs-4 d-block mb-1" />
                        Sin solicitudes en esta etapa
                      </div>
                    ) : (
                      solicitudesCol.map(sol => {
                        const score = sol.scoreIA || 60;
                        const esTop = score >= 75;
                        const esApto = score >= 60 && score < 75;

                        return (
                          <div
                            key={sol.id}
                            className={`card shadow-sm p-3 bg-white border transition-all ${
                              esTop ? 'border-success-subtle' : 'border-light-subtle'
                            }`}
                            style={{
                              borderLeft: esTop ? '4px solid #16a34a' : esApto ? '4px solid #0284c7' : '4px solid #94a3b8'
                            }}
                          >
                            {/* Cabecera de la Tarjeta */}
                            <div className="d-flex justify-content-between align-items-start mb-2">
                              <div>
                                <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-1">
                                  {sol.candidatoNombre}
                                  {esTop && <i className="bi bi-star-fill text-warning" style={{ fontSize: '11px' }} title="Top Candidato IA" />}
                                </h6>
                                <span className="badge bg-light text-dark border mt-1" style={{ fontSize: '11px' }}>
                                  {sol.cargoNombre}
                                </span>
                              </div>
                              <span className="small text-muted" style={{ fontSize: '11px' }}>
                                #{sol.id}
                              </span>
                            </div>

                            {/* --- INDICADOR VISUAL DE COMPATIBILIDAD IA --- */}
                            <div className="mb-2 p-2 rounded bg-light-subtle border">
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <span className="fw-bold" style={{ fontSize: '11px', color: esTop ? '#15803d' : '#0369a1' }}>
                                  <i className="bi bi-cpu me-1" />
                                  {sol.recomendacionIA || 'Evaluación IA'}
                                </span>
                                <span className={`badge ${esTop ? 'bg-success' : esApto ? 'bg-primary' : 'bg-secondary'}`} style={{ fontSize: '10px' }}>
                                  {score}% Afin.
                                </span>
                              </div>
                              <div className="progress" style={{ height: '5px' }}>
                                <div
                                  className={`progress-bar ${esTop ? 'bg-success' : esApto ? 'bg-primary' : 'bg-secondary'}`}
                                  role="progressbar"
                                  style={{ width: `${score}%` }}
                                  aria-valuenow={score}
                                  aria-valuemin="0"
                                  aria-valuemax="100"
                                />
                              </div>
                              {sol.razonesIA && sol.razonesIA[0] && (
                                <div className="text-muted mt-1" style={{ fontSize: '10px', lineHeight: '1.2' }}>
                                  {sol.razonesIA[0]}
                                </div>
                              )}
                            </div>

                            {/* Datos del Candidato */}
                            <div className="small text-muted mb-2" style={{ fontSize: '11px' }}>
                              <div><i className="bi bi-envelope me-1" />{sol.candidatoCorreo || 'Sin correo'}</div>
                              <div className="d-flex justify-content-between">
                                <span><i className="bi bi-calendar3 me-1" />{formatDateDDMMYYYY(sol.fechaSolicitud)}</span>
                                <span><i className="bi bi-briefcase me-1" />{sol.candidato?.aniosExperiencia || 2} años exp.</span>
                              </div>
                            </div>

                            {/* Enlace directo a CV y Archivos */}
                            <div className="d-flex gap-1 mb-2">
                              <a
                                href={`/cvs/${sol.candidatoCv || `CV_${(sol.candidatoNombre || 'Candidato').replace(/\s+/g, '_')}.pdf`}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-xs btn-outline-danger w-100 py-1 d-flex align-items-center justify-content-center gap-1"
                                style={{ fontSize: '11px' }}
                                title="Ver currículum del postulante"
                              >
                                <i className="bi bi-file-earmark-pdf" />
                                <span>Ver CV (PDF)</span>
                              </a>
                            </div>

                            {/* Acciones del Flujo según Columna */}
                            <div className="pt-2 border-top d-flex flex-wrap gap-1 justify-content-between align-items-center">
                              {col.id === 'Pendiente' && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary w-100 d-flex align-items-center justify-content-center gap-1 shadow-sm"
                                  onClick={() => abrirModalAgendar(sol)}
                                >
                                  <i className="bi bi-calendar-plus" />
                                  <span>Agendar Entrevista (Meet)</span>
                                </button>
                              )}

                              {col.id === 'En_Proceso' && (
                                <div className="w-100 d-flex gap-1">
                                  <Link
                                    to={`/evaluacion/${sol.id}`}
                                    className="btn btn-sm btn-primary flex-grow-1 d-flex align-items-center justify-content-center gap-1 shadow-sm"
                                  >
                                    <i className="bi bi-clipboard2-pulse" />
                                    <span>Iniciar Evaluación</span>
                                  </Link>
                                </div>
                              )}

                              {col.id === 'Finalizada' && (
                                <div className="w-100 d-flex justify-content-between align-items-center">
                                  <span className="badge bg-success-subtle text-success border border-success">
                                    <i className="bi bi-check-all me-1" /> Informe Enviado
                                  </span>
                                  <Link
                                    to={`/evaluacion/${sol.id}`}
                                    className="btn btn-sm btn-outline-secondary"
                                  >
                                    Ver Ficha
                                  </Link>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* --- VISTA TABLA CLÁSICA ENRIQUECIDA --- */
        <div className="card border-0 shadow-sm">
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Candidato</th>
                    <th>Cargo Postula</th>
                    <th>Afinidad IA</th>
                    <th>Curriculum</th>
                    <th>Fecha Solicitud</th>
                    <th>Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {listaProcesada.map(s => {
                    const score = s.scoreIA || 60;
                    const esTop = score >= 75;
                    return (
                      <tr key={s.id}>
                        <td className="text-muted small">#{s.id}</td>
                        <td className="fw-bold">
                          {s.candidatoNombre}
                          {esTop && <span className="badge bg-success-subtle text-success ms-1">Top</span>}
                        </td>
                        <td>{s.cargoNombre}</td>
                        <td>
                          <div className="d-flex align-items-center gap-2" style={{ minWidth: '120px' }}>
                            <div className="progress flex-grow-1" style={{ height: '6px' }}>
                              <div
                                className={`progress-bar ${esTop ? 'bg-success' : 'bg-primary'}`}
                                style={{ width: `${score}%` }}
                              />
                            </div>
                            <span className="small fw-bold">{score}%</span>
                          </div>
                        </td>
                        <td>
                          <a
                            href={`/cvs/${s.candidatoCv || `CV_${(s.candidatoNombre || 'Candidato').replace(/\s+/g, '_')}.pdf`}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm btn-outline-danger py-0 px-2"
                            style={{ fontSize: '11px' }}
                          >
                            <i className="bi bi-file-earmark-pdf me-1" /> PDF
                          </a>
                        </td>
                        <td>{formatDateDDMMYYYY(s.fechaSolicitud)}</td>
                        <td>
                          <span className={`badge ${getEstadoBadgeClass(s.estado)}`}>
                            {getEstadoLabel(s.estado)}
                          </span>
                        </td>
                        <td>
                          <div className="d-flex gap-2">
                            {s.estado === 'Pendiente' ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => abrirModalAgendar(s)}
                              >
                                <i className="bi bi-calendar-plus me-1" /> Agendar
                              </button>
                            ) : (
                              <Link to={`/evaluacion/${s.id}`} className="btn btn-sm btn-primary">
                                <i className="bi bi-clipboard2-check me-1" />
                                {s.estado === 'Finalizada' ? 'Ver Informe' : 'Evaluar'}
                              </Link>
                            )}
                            <select
                              className="form-select form-select-sm"
                              style={{ width: '130px' }}
                              value={s.estado}
                              onChange={(e) => cambiarEstado(s.id, e.target.value)}
                            >
                              <option value="Pendiente">Pendiente</option>
                              <option value="En_Proceso">En Proceso</option>
                              <option value="Finalizada">Finalizada</option>
                            </select>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL AGENDAMIENTO CALENDAR + LINK MEET + RESEND --- */}
      {modalAgendarOpen && solicitudSeleccionada && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header bg-white border-bottom">
                <h5 className="modal-title fs-6 fw-bold text-dark">
                  <i className="bi bi-calendar-event me-2 text-primary" />
                  Agendar Entrevista Clínica (Google Calendar + Meet)
                </h5>
                <button type="button" className="btn-close" aria-label="Cerrar" onClick={() => setModalAgendarOpen(false)} />
              </div>

              <form onSubmit={handleConfirmarAgendamiento}>
                <div className="modal-body">
                  {calendarService.isGoogleConfigured() && (
                    <div className={`alert ${gcalConectado ? 'alert-success' : 'alert-warning'} py-2 px-3 small d-flex justify-content-between align-items-center mb-3`}>
                      <span>
                        {gcalConectado
                          ? 'Conectado a Google Calendar: se creará un evento y Meet real.'
                          : 'Modo local activo. Conecta Google para crear el evento en tu calendario.'}
                      </span>
                      {!gcalConectado && (
                        <button type="button" className="btn btn-sm btn-dark ms-2" onClick={handleConectarGoogleCalendar}>
                          Conectar
                        </button>
                      )}
                    </div>
                  )}
                  <div className="p-2 mb-3 bg-light rounded border">
                    <div className="fw-bold text-dark">{solicitudSeleccionada.candidatoNombre}</div>
                    <div className="small text-muted">Cargo: {solicitudSeleccionada.cargoNombre}</div>
                    <div className="small text-muted">Correo: {solicitudSeleccionada.candidatoCorreo || 'candidato@correo.cl'}</div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-bold">Fecha y Hora de la Entrevista</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={formAgendar.fechaHora}
                      onChange={(e) => setFormAgendar(prev => ({ ...prev, fechaHora: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="row mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-bold">Duración</label>
                      <select
                        className="form-select"
                        value={formAgendar.duracionMinutos}
                        onChange={(e) => setFormAgendar(prev => ({ ...prev, duracionMinutos: e.target.value }))}
                      >
                        <option value={30}>30 minutos</option>
                        <option value={45}>45 minutos</option>
                        <option value={60}>60 minutos</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold">Modalidad</label>
                      <input type="text" className="form-control" value="Google Meet (Auto)" disabled />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-bold">Psicólogo Evaluador Asignado</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formAgendar.psicologoNombre}
                      onChange={(e) => setFormAgendar(prev => ({ ...prev, psicologoNombre: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="small text-muted p-2 rounded bg-light border">
                    <i className="bi bi-info-circle text-primary me-1" />
                    Al hacer clic en Agendar:
                    <ul className="mb-0 ps-3 mt-1" style={{ fontSize: '11px' }}>
                      <li>Se crea el evento en Google Calendar y se genera el enlace de videollamada.</li>
                      <li>Se envía la citación formal al correo del postulante vía Resend/Gmail.</li>
                      <li>La tarjeta se desplaza automáticamente a "Entrevista Agendada".</li>
                    </ul>
                  </div>
                </div>

                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModalAgendarOpen(false)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={agendando}>
                    {agendando ? 'Agendando y Notificando...' : 'Confirmar y Agendar'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL ASISTENTE DIARIO IA --- */}
      {modalAsistenteOpen && balanceDiario && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header bg-dark text-white">
                <div className="d-flex align-items-center gap-2">
                  <i className="bi bi-robot text-info fs-5" />
                  <h5 className="modal-title fs-6 fw-bold mb-0">
                    AquaChile Asistente IA &bull; Auditoría Diaria de Reuniones
                  </h5>
                </div>
                <button type="button" className="btn-close btn-close-white" onClick={() => setModalAsistenteOpen(false)} />
              </div>

              <div className="modal-body">
                <div className="row g-2 mb-3">
                  <div className="col-4">
                    <div className="p-3 bg-light rounded text-center border">
                      <div className="fs-4 fw-bold text-primary">{balanceDiario.totalReuniones}</div>
                      <div className="small text-muted">Reuniones Programadas</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="p-3 bg-light rounded text-center border">
                      <div className="fs-4 fw-bold text-success">{balanceDiario.completadas}</div>
                      <div className="small text-muted">Entrevistas Finalizadas</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="p-3 bg-light rounded text-center border">
                      <div className="fs-4 fw-bold text-warning">{balanceDiario.pendientes}</div>
                      <div className="small text-muted">Entrevistas Pendientes</div>
                    </div>
                  </div>
                </div>

                <div className="p-3 mb-3 rounded border bg-light-subtle">
                  <h6 className="fw-bold text-dark d-flex align-items-center gap-2">
                    <i className="bi bi-award text-warning" />
                    Calificación de la Jornada por IA:
                    <span className="badge bg-success ms-2">{balanceDiario.calificacionIA}</span>
                  </h6>
                  <p className="small text-muted mb-0">{balanceDiario.resumenEjecutivo}</p>
                </div>

                <h6 className="fw-bold mb-2">Detalle de Citas en Google Calendar:</h6>
                {balanceDiario.reuniones.length === 0 ? (
                  <div className="p-3 text-center text-muted small border rounded">
                    No hay entrevistas calendarizadas para hoy.
                  </div>
                ) : (
                  <div className="list-group list-group-flush border rounded mb-3">
                    {balanceDiario.reuniones.map((r, i) => (
                      <div key={i} className="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                          <strong>{r.horaCorta} hrs</strong> — {r.candidatoNombre} ({r.cargoNombre})
                          <div>
                            <a href={r.meetLink} target="_blank" rel="noreferrer" className="small text-primary text-decoration-none">
                              <i className="bi bi-camera-video me-1" />
                              {r.meetLink}
                            </a>
                          </div>
                        </div>
                        <span className={`badge ${r.estadoReal.includes('Finalizada') ? 'bg-success' : 'bg-warning text-dark'}`}>
                          {r.estadoReal}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="modal-footer d-flex justify-content-between">
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setModalAsistenteOpen(false)}>
                    Cerrar
                  </button>
                  <a
                    href="https://mail.google.com/mail/u/0/?authuser=aquachile548@gmail.com"
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline-danger d-flex align-items-center gap-1"
                  >
                    <i className="bi bi-envelope-open" />
                    <span>Abrir Gmail (aquachile548@gmail.com)</span>
                  </a>
                </div>
                <button
                  type="button"
                  className="btn btn-primary d-flex align-items-center gap-2"
                  onClick={handleEnviarResumenGmail}
                  disabled={enviandoGmail}
                >
                  <i className="bi bi-envelope-arrow-up" />
                  <span>{enviandoGmail ? 'Enviando a Gmail...' : 'Enviar Informe Consolidado a Gmail'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
