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

  // Abrir modal de agendamiento (Etapa 3)
  const abrirModalAgendar = (sol) => {
    setSolicitudSeleccionada(sol);
    setModalAgendarOpen(true);
  };

  // Confirmar agendamiento: Calendar + Resend + Mover en Tablero
  const handleConfirmarAgendamiento = async (e) => {
    e.preventDefault();
    if (!solicitudSeleccionada) return;

    setAgendando(true);
    try {
      // 1. Etapa 3: calendarService (Agenda cita + Link Meet)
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

      // 2. Etapa 3: resendService (Envía citación con link al candidato)
      await resendService.enviarCitacionCandidato({
        candidatoCorreo: solicitudSeleccionada.candidatoCorreo,
        candidatoNombre: solicitudSeleccionada.candidatoNombre,
        cargoNombre: solicitudSeleccionada.cargoNombre,
        fechaCorta: eventoCalendar.fechaCorta,
        horaCorta: eventoCalendar.horaCorta,
        meetLink: eventoCalendar.meetLink,
        psicologoNombre: formAgendar.psicologoNombre
      });

      // 3. Etapa 3: Mover tarjeta en Tablero a 'Entrevista Agendada' (En_Proceso)
      await solicitudService.cambiarEstado(solicitudSeleccionada.id, 'En_Proceso');

      setMensajeAlerta(`¡Entrevista agendada con éxito para ${solicitudSeleccionada.candidatoNombre}! Enlace Google Meet generado y citación enviada por correo.`);
      setModalAgendarOpen(false);
      setSolicitudSeleccionada(null);
      await cargarDatos();
      setTimeout(() => setMensajeAlerta(''), 6000);
    } catch (err) {
      console.error('Error al agendar entrevista:', err);
    } finally {
      setAgendando(false);
    }
  };

  // Abrir Asistente Diario
  const abrirAsistenteDiario = async () => {
    try {
      const balance = await asistenteDiarioService.obtenerBalanceDiario();
      setBalanceDiario(balance);
      setModalAsistenteOpen(true);
    } catch (err) {
      console.error('Error al obtener balance del día:', err);
    }
  };

  // Enviar resumen diario a Gmail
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

  // Aplicar Filtro IA (Top 3 por cargo) o filtro normal
  let listaProcesada = [...solicitudes];
  if (filtroCargo) {
    listaProcesada = listaProcesada.filter(s => s.cargoNombre === filtroCargo);
  }

  if (activarFiltroIA) {
    // Clasifica mediante iaService
    const rankeados = iaService.filtrarYRankearPorCargo(candidatos, listaProcesada);
    // Aisla los 3 mejores por cargo
    const grupos = {};
    rankeados.forEach(item => {
      const cargo = item.cargoNombre || 'General';
      if (!grupos[cargo]) grupos[cargo] = [];
      if (grupos[cargo].length < 3) {
        grupos[cargo].push(item);
      }
    });
    listaProcesada = Object.values(grupos).flat();
  }

  // Columnas Kanban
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
          <h1 className="page-title mb-1">Tablero de Solicitudes y Flujo Psicolaboral</h1>
          <p className="page-subtitle mb-0">Gestión integrada: Postulaciones, Filtro IA, Agendamiento Meet y Cierre</p>
        </div>

        {/* Acciones de Cabecera */}
        <div className="d-flex flex-wrap align-items-center gap-2">
          {/* Botón Asistente Diario IA */}
          <button
            type="button"
            className="btn btn-outline-primary d-flex align-items-center gap-2"
            onClick={abrirAsistenteDiario}
          >
            <i className="bi bi-robot text-primary fs-5" />
            <span>Asistente Diario IA (Gmail)</span>
          </button>

          {/* Selector de vista: Kanban / Tabla */}
          <div className="btn-group" role="group">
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

      {/* Alerta de notificación flotante */}
      {mensajeAlerta && (
        <div className="alert alert-success alert-dismissible fade show d-flex align-items-center mb-3" role="alert">
          <i className="bi bi-check-circle-fill fs-5 me-2" />
          <div className="flex-grow-1">{mensajeAlerta}</div>
          <button type="button" className="btn-close" onClick={() => setMensajeAlerta('')} />
        </div>
      )}

      {/* Barra de Filtros y Filtro IA */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body py-2 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div className="d-flex flex-wrap align-items-center gap-3">
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="filtro-cargo-select" className="small fw-bold text-muted mb-0">Filtrar por Cargo:</label>
              <select
                id="filtro-cargo-select"
                aria-label="Filtrar por cargo"
                className="form-select form-select-sm"
                style={{ width: '220px' }}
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

          {/* Switch Filtro IA Top 3 */}
          <div className="d-flex align-items-center gap-2 p-2 rounded bg-light border">
            <i className="bi bi-stars text-warning fs-5" />
            <div className="form-check form-switch mb-0">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="switchFiltroIA"
                checked={activarFiltroIA}
                onChange={(e) => setActivarFiltroIA(e.target.checked)}
              />
              <label className="form-check-label fw-bold small ms-1" htmlFor="switchFiltroIA">
                Filtro IA: Visualizar Top 3 por Cargo
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* VISTA KANBAN (TABLERO TRELLO / PLANNER) */}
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
                  <div className="card-body p-2 d-flex flex-column gap-2" style={{ minHeight: '400px' }}>
                    {loading ? (
                      <div className="text-center py-4 text-muted small">Cargando tablero...</div>
                    ) : solicitudesCol.length === 0 ? (
                      <div className="text-center py-4 text-muted small border border-dashed rounded bg-white">
                        Sin solicitudes en esta etapa
                      </div>
                    ) : (
                      solicitudesCol.map(sol => (
                        <div key={sol.id} className="card border shadow-sm p-3 bg-white">
                          <div className="d-flex justify-content-between align-items-start mb-2">
                            <div>
                              <h6 className="fw-bold mb-0 text-primary">{sol.candidatoNombre}</h6>
                              <span className="badge bg-light text-dark border mt-1" style={{ fontSize: '11px' }}>
                                {sol.cargoNombre}
                              </span>
                            </div>
                            <span className="small text-muted" style={{ fontSize: '11px' }}>
                              #{sol.id}
                            </span>
                          </div>

                          <div className="small text-muted mb-2">
                            <div><i className="bi bi-envelope me-1" />{sol.candidatoCorreo || 'Sin correo'}</div>
                            <div><i className="bi bi-calendar3 me-1" />{formatDateDDMMYYYY(sol.fechaSolicitud)}</div>
                          </div>

                          {/* Acciones según la columna */}
                          <div className="mt-2 pt-2 border-top d-flex flex-wrap gap-1 justify-content-between align-items-center">
                            {col.id === 'Pendiente' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary w-100 d-flex align-items-center justify-content-center gap-1"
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
                                  className="btn btn-sm btn-primary flex-grow-1 d-flex align-items-center justify-content-center gap-1"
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
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* VISTA TABLA CLÁSICA */
        <div className="card border-0 shadow-sm">
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Candidato</th>
                    <th>Cargo</th>
                    <th>Fecha Solicitud</th>
                    <th>Estado</th>
                    <th>Acción Inmediata</th>
                  </tr>
                </thead>
                <tbody>
                  {listaProcesada.map(s => (
                    <tr key={s.id}>
                      <td className="text-muted small">#{s.id}</td>
                      <td className="fw-bold">{s.candidatoNombre}</td>
                      <td>{s.cargoNombre}</td>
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ETAPA 3: AGENDAMIENTO CALENDAR + LINK MEET + RESEND */}
      {modalAgendarOpen && solicitudSeleccionada && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header bg-primary text-white">
                <h5 className="modal-title fs-6 fw-bold">
                  <i className="bi bi-calendar-event me-2" />
                  Agendar Entrevista Clínica (Google Calendar + Meet)
                </h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setModalAgendarOpen(false)} />
              </div>

              <form onSubmit={handleConfirmarAgendamiento}>
                <div className="modal-body">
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

      {/* MODAL ASISTENTE DIARIO IA (REUNIONES POR DÍA + GMAIL) */}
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
                {/* Resumen métrico superior */}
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

                {/* Calificación de la IA */}
                <div className="p-3 mb-3 rounded border bg-light-subtle">
                  <h6 className="fw-bold text-dark d-flex align-items-center gap-2">
                    <i className="bi bi-award text-warning" />
                    Calificación de la Jornada por IA:
                    <span className="badge bg-success ms-2">{balanceDiario.calificacionIA}</span>
                  </h6>
                  <p className="small text-muted mb-0">{balanceDiario.resumenEjecutivo}</p>
                </div>

                {/* Lista de Reuniones del Día */}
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
                <button type="button" className="btn btn-outline-secondary" onClick={() => setModalAsistenteOpen(false)}>
                  Cerrar
                </button>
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
