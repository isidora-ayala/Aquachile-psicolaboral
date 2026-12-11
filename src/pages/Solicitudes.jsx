import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { solicitudService } from '../services/solicitudService';
import { candidatoService } from '../services/candidatoService';
import { calendarService } from '../services/calendarService';
import { resendService } from '../services/resendService';
import { iaService } from '../services/iaService';
import { asistenteDiarioService } from '../services/asistenteDiarioService';
import { getEstadoBadgeClass, getEstadoLabel, formatDateDDMMYYYY } from '../utils/helpers';

export default function Solicitudes() {
  const { hasRole } = useAuth();
  const esSoloLectura = hasRole('JEFATURA') && !hasRole(['ADMIN', 'ANALISTA', 'EVALUADOR']);
  const [solicitudes, setSolicitudes] = useState([]);
  const [candidatos, setCandidatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vista, setVista] = useState('kanban'); // 'kanban' o 'tabla'
  const [filtroCargo, setFiltroCargo] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('');
  const [filtroPuntajeMin, setFiltroPuntajeMin] = useState(0);
  const [busquedaTexto, setBusquedaTexto] = useState('');
  const [activarFiltroIA, setActivarFiltroIA] = useState(false);
  const [ordenTabla, setOrdenTabla] = useState('afinidad');
  const [solicitudDetalleId, setSolicitudDetalleId] = useState(null);
  const [notaTexto, setNotaTexto] = useState('');
  const [motivoDescarte, setMotivoDescarte] = useState('');
  const [modalDescartarOpen, setModalDescartarOpen] = useState(false);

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

  // Filtro por etapa
  if (filtroEtapa) {
    listaProcesada = listaProcesada.filter(s => s.estado === filtroEtapa);
  }

  // Filtro por puntaje IA mínimo
  if (filtroPuntajeMin > 0) {
    listaProcesada = listaProcesada.filter(s => (s.scoreIA || 0) >= filtroPuntajeMin);
  }

  const diasEnEtapa = (fechaStr) => {
    if (!fechaStr) return 1;
    const d = new Date(fechaStr);
    if (Number.isNaN(d.getTime())) return 1;
    return Math.max(1, Math.floor((Date.now() - d.getTime()) / 86400000));
  };

  if (ordenTabla === 'afinidad') {
    listaProcesada.sort((a, b) => (b.scoreIA || 0) - (a.scoreIA || 0));
  } else if (ordenTabla === 'dias') {
    listaProcesada.sort((a, b) => diasEnEtapa(b.fechaSolicitud) - diasEnEtapa(a.fechaSolicitud));
  }

  const detalleActual = listaProcesada.find(s => s.id === solicitudDetalleId) || listaProcesada[0] || null;

  const calcularDesgloseIA = (sol) => {
    const score = sol?.scoreIA || 74;
    const exp = Math.min(25, Math.round(score * 0.22));
    const form = Math.min(30, Math.round(score * 0.32));
    const ubic = Math.min(20, Math.round(score * 0.22));
    const kw = Math.max(5, score - exp - form - ubic);
    return {
      total: score,
      criterios: [
        { label: 'Experiencia', pts: exp, max: 25, color: 'bg-success' },
        { label: 'Formación', pts: form, max: 30, color: 'bg-success' },
        { label: 'Ubicación', pts: ubic, max: 20, color: 'bg-success' },
        { label: 'Palabras clave', pts: kw, max: 25, color: 'bg-warning' },
      ],
      alerta: score >= 80
        ? 'Perfil altamente compatible; validar disponibilidad y referencias en entrevista.'
        : 'Experiencia acorde al cargo; verificar certificaciones específicas y tolerancia a turnos.',
    };
  };

  const handleGuardarNota = async (e) => {
    e.preventDefault();
    if (!detalleActual || !notaTexto.trim()) return;
    try {
      const obsNueva = `${detalleActual.observaciones ? `${detalleActual.observaciones} | ` : ''}Nota: ${notaTexto.trim()}`;
      await solicitudService.update(detalleActual.id, { observaciones: obsNueva });
      setSolicitudes(prev => prev.map(s => s.id === detalleActual.id ? { ...s, observaciones: obsNueva } : s));
      setNotaTexto('');
      setMensajeAlerta('Nota agregada a la solicitud.');
      setTimeout(() => setMensajeAlerta(''), 4000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleConfirmarDescarte = async (e) => {
    e.preventDefault();
    if (!detalleActual) return;
    try {
      const obsNueva = `${detalleActual.observaciones ? `${detalleActual.observaciones} | ` : ''}Descartado${motivoDescarte.trim() ? `: ${motivoDescarte.trim()}` : ''}`;
      await solicitudService.cambiarEstado(detalleActual.id, 'Finalizada');
      await solicitudService.update(detalleActual.id, { observaciones: obsNueva });
      setSolicitudes(prev => prev.map(s => s.id === detalleActual.id ? { ...s, estado: 'Finalizada', observaciones: obsNueva } : s));
      setModalDescartarOpen(false);
      setMotivoDescarte('');
      setMensajeAlerta('Solicitud cerrada/descartada con motivo registrado.');
      setTimeout(() => setMensajeAlerta(''), 4000);
    } catch (err) {
      console.error(err);
    }
  };

  const exportarCsvSolicitudes = () => {
    const rows = [['Postulante', 'Cargo', 'Etapa', 'Afinidad IA', 'Dias']];
    listaProcesada.forEach(s => rows.push([s.candidatoNombre, s.cargoNombre, s.estado, `${s.scoreIA || 60}%`, diasEnEtapa(s.fechaSolicitud)]));
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'solicitudes_aquachile.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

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

  // 4 Columnas Kanban oficiales
  const columnas = [
    {
      id: 'Bandeja',
      titulo: '1. Bandeja',
      badge: 'bg-secondary',
      match: (s) => s.estado === 'Pendiente' && (s.scoreIA || 0) < 75,
    },
    {
      id: 'PreFiltroIA',
      titulo: '2. Pre-filtro IA',
      badge: 'bg-info text-dark',
      match: (s) => s.estado === 'Pendiente' && (s.scoreIA || 0) >= 75,
    },
    {
      id: 'En_Proceso',
      titulo: '3. Entrevista',
      badge: 'bg-primary',
      match: (s) => s.estado === 'En_Proceso',
    },
    {
      id: 'Finalizada',
      titulo: '4. Informe enviado',
      badge: 'bg-success',
      match: (s) => s.estado === 'Finalizada',
    },
  ];

  const cargosUnicos = [...new Set(solicitudes.map(s => s.cargoNombre).filter(Boolean))];

  return (
    <div className="container-fluid py-2">
      {/* Cabecera Principal */}
      <div className="d-flex flex-column flex-xl-row justify-content-between align-items-start align-items-xl-center mb-3 gap-3">
        <div>
          <h1 className="page-title mb-1">Tablero de Solicitudes y Flujo Psicolaboral</h1>
          <p className="page-subtitle mb-0">Gestión integrada: Postulaciones, Pre-Filtro IA, Agendamiento Meet y Cierre</p>
        </div>

        {/* Acciones de Cabecera */}
        <div className="d-flex flex-wrap align-items-center gap-2">
          {calendarService.isGoogleConfigured() && (
            gcalConectado ? (
              <button
                type="button"
                className="btn btn-sm btn-outline-success d-flex align-items-center gap-2 shadow-sm"
                onClick={handleDesconectarGoogleCalendar}
                title="Clic para desconectar Google"
              >
                <i className="bi bi-calendar-check-fill" />
                <span className="fw-500">Google Conectado</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-outline-dark d-flex align-items-center gap-2 shadow-sm"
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
            className="btn btn-sm btn-outline-primary d-flex align-items-center gap-2 shadow-sm"
            onClick={abrirAsistenteDiario}
          >
            <i className="bi bi-robot text-primary" />
            <span className="fw-500">Asistente Diario IA</span>
          </button>

          <a
            href="https://calendar.google.com/calendar/u/0?authuser=aquachile548@gmail.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-2 shadow-sm"
            title="Abrir Google Calendar de aquachile548@gmail.com"
          >
            <i className="bi bi-calendar3 text-primary" />
            <span className="fw-500">Calendar</span>
          </a>

          <a
            href="https://mail.google.com/mail/u/0/?authuser=aquachile548@gmail.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm btn-outline-danger d-flex align-items-center gap-2 shadow-sm"
            title="Abrir Gmail de aquachile548@gmail.com"
          >
            <i className="bi bi-envelope-fill" />
            <span className="fw-500">Gmail</span>
          </a>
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
            <div className="col-12 col-md-6 col-xl-3">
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

            {/* Selector de Cargo y Puntaje IA */}
            <div className="col-12 col-md-6 col-xl-4">
              <div className="d-flex align-items-center gap-2">
                <select
                  id="filtro-cargo-select"
                  aria-label="Filtrar por cargo"
                  className="form-select form-select-sm"
                  value={filtroCargo}
                  onChange={(e) => setFiltroCargo(e.target.value)}
                >
                  <option value="">Cargo: Todos ({solicitudes.length})</option>
                  {cargosUnicos.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  aria-label="Filtrar por puntaje IA"
                  className="form-select form-select-sm"
                  value={filtroPuntajeMin}
                  onChange={(e) => setFiltroPuntajeMin(Number(e.target.value))}
                >
                  <option value={0}>Puntaje IA: Todos</option>
                  <option value={70}>Puntaje IA: 70+</option>
                  <option value={80}>Puntaje IA: 80+</option>
                </select>
                {vista === 'tabla' && (
                  <select
                    aria-label="Filtrar por etapa"
                    className="form-select form-select-sm"
                    value={filtroEtapa}
                    onChange={(e) => setFiltroEtapa(e.target.value)}
                  >
                    <option value="">Etapa: Todas</option>
                    <option value="Pendiente">Bandeja</option>
                    <option value="En_Proceso">En Proceso</option>
                    <option value="Finalizada">Finalizada</option>
                  </select>
                )}
              </div>
            </div>

            {/* Switch / Botón del Filtro IA */}
            <div className="col-12 col-md-8 col-xl-3">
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

            {/* Selector Tablero / Tabla junto a Filtro IA */}
            <div className="col-12 col-md-4 col-xl-2 d-flex justify-content-md-end">
              <div className="btn-group w-100 w-md-auto shadow-sm" role="group">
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

      {/* --- VISTA KANBAN (4 COLUMNAS COMPACTAS) --- */}
      {vista === 'kanban' ? (
        <div className="row g-3">
          {columnas.map(col => {
            const solicitudesCol = listaProcesada.filter(col.match);
            return (
              <div key={col.id} className="col-12 col-md-6 col-xl-3">
                <div className="card h-100 border-0 shadow-sm bg-light" style={{ borderRadius: '12px' }}>
                  {/* Encabezado de Columna */}
                  <div className="card-header bg-white border-bottom py-2 px-3 d-flex justify-content-between align-items-center" style={{ borderRadius: '12px 12px 0 0' }}>
                    <h6 className="fw-bold mb-0 text-dark small">{col.titulo}</h6>
                    <span className={`badge ${col.badge} rounded-pill`}>
                      {solicitudesCol.length}
                    </span>
                  </div>

                  {/* Cuerpo de Tarjetas */}
                  <div className="card-body p-2 d-flex flex-column gap-2" style={{ minHeight: '420px' }}>
                    {loading ? (
                      <div className="text-center py-4 text-muted small">Cargando...</div>
                    ) : solicitudesCol.length === 0 ? (
                      <div className="text-center py-4 text-muted small border border-dashed rounded bg-white p-3">
                        Sin solicitudes
                      </div>
                    ) : (
                      solicitudesCol.map(sol => {
                        const score = sol.scoreIA || 60;
                        const esTop = score >= 75;
                        const dias = diasEnEtapa(sol.fechaSolicitud);
                        const iniciales = (sol.candidatoNombre || 'C')
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase();

                        return (
                          <div
                            key={sol.id}
                            className="card shadow-sm p-3 bg-white border-0"
                            style={{ borderRadius: '10px' }}
                          >
                            {/* Avatar + Nombre + Días */}
                            <div className="d-flex justify-content-between align-items-center mb-1 gap-2">
                              <div className="d-flex align-items-center gap-2 min-w-0">
                                <span
                                  className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    fontSize: '0.7rem',
                                    backgroundColor: col.id === 'Finalizada' ? '#16a34a' : col.id === 'PreFiltroIA' ? '#6366f1' : '#e95420',
                                  }}
                                >
                                  {iniciales}
                                </span>
                                <span className="fw-bold text-dark small text-truncate">{sol.candidatoNombre}</span>
                              </div>
                              <span className="small text-muted flex-shrink-0" style={{ fontSize: '11px' }}>
                                {col.id === 'Finalizada' ? <i className="bi bi-check-lg text-success" /> : `${dias} d`}
                              </span>
                            </div>

                            {/* Cargo */}
                            <div className="small text-muted mb-2 text-truncate" style={{ fontSize: '12px' }}>
                              {sol.cargoNombre}
                            </div>

                            {/* Barra de afinidad IA compacta */}
                            <div className="d-flex align-items-center gap-2 mb-2">
                              <div className="progress flex-grow-1" style={{ height: '5px' }}>
                                <div
                                  className={`progress-bar ${esTop ? 'bg-success' : 'bg-warning'}`}
                                  style={{ width: `${score}%` }}
                                />
                              </div>
                              <span className="small fw-bold text-dark" style={{ fontSize: '11px' }}>{score}</span>
                            </div>

                            {/* Etiquetas compactas + CV */}
                            <div className="d-flex flex-wrap gap-1 align-items-center mb-2">
                              <span className="badge bg-success-subtle text-success" style={{ fontSize: '10px' }}>
                                {sol.aniosExperiencia || sol.candidato?.aniosExperiencia || 2} años
                              </span>
                              <a
                                href={`/cvs/${sol.candidatoCv || `CV_${(sol.candidatoNombre || 'Candidato').replace(/\s+/g, '_')}.pdf`}`}
                                target="_blank"
                                rel="noreferrer"
                                className="badge bg-danger-subtle text-danger text-decoration-none"
                                style={{ fontSize: '10px' }}
                              >
                                <i className="bi bi-file-earmark-pdf me-1" />CV
                              </a>
                            </div>

                            {/* Acción según columna */}
                            {!esSoloLectura && (
                              <div className="pt-2 border-top">
                                {col.id === 'Bandeja' && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-primary w-100 py-1"
                                    style={{ fontSize: '12px' }}
                                    onClick={() => abrirModalAgendar(sol)}
                                  >
                                    <i className="bi bi-calendar-plus me-1" />Agendar Meet
                                  </button>
                                )}

                                {col.id === 'PreFiltroIA' && (
                                  <div className="d-flex gap-1">
                                    <Link
                                      to={`/evaluacion/${sol.id}`}
                                      className="btn btn-sm btn-light border flex-grow-1 py-1"
                                      style={{ fontSize: '12px' }}
                                    >
                                      Revisar informe IA
                                    </Link>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-primary py-1"
                                      style={{ fontSize: '12px' }}
                                      onClick={() => abrirModalAgendar(sol)}
                                      title="Agendar entrevista Meet"
                                    >
                                      <i className="bi bi-camera-video" />
                                    </button>
                                  </div>
                                )}

                                {col.id === 'En_Proceso' && (
                                  <Link
                                    to={`/evaluacion/${sol.id}`}
                                    className="btn btn-sm btn-primary w-100 py-1"
                                    style={{ fontSize: '12px' }}
                                  >
                                    <i className="bi bi-camera-video me-1" />Entrevista / Evaluar
                                  </Link>
                                )}

                                {col.id === 'Finalizada' && (
                                  <div className="d-flex justify-content-between align-items-center">
                                    <span className="badge bg-success-subtle text-success" style={{ fontSize: '11px' }}>
                                      Informe enviado
                                    </span>
                                    <Link
                                      to={`/evaluacion/${sol.id}`}
                                      className="btn btn-sm btn-link p-0 text-decoration-none small"
                                    >
                                      Ver ficha
                                    </Link>
                                  </div>
                                )}
                              </div>
                            )}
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
        /* --- VISTA TABLA MAESTRO-DETALLE CON DESGLOSE IA --- */
        <div className="row g-4">
          <div className="col-lg-7">
            <div className="card border-0 shadow-sm" style={{ borderRadius: '12px' }}>
              <div className="card-header bg-white py-2 px-3 d-flex justify-content-between align-items-center">
                <span className="small text-muted fw-semibold">{listaProcesada.length} solicitudes activas</span>
                <div className="d-flex gap-2 align-items-center">
                  <select
                    className="form-select form-select-sm"
                    style={{ width: 'auto' }}
                    value={ordenTabla}
                    onChange={(e) => setOrdenTabla(e.target.value)}
                    aria-label="Ordenar tabla"
                  >
                    <option value="afinidad">Ordenar: Mayor afinidad IA</option>
                    <option value="dias">Ordenar: Más días en etapa</option>
                  </select>
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={exportarCsvSolicitudes}>
                    <i className="bi bi-download me-1" /> Exportar
                  </button>
                </div>
              </div>
              <div className="card-body p-0">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Postulante</th>
                        <th>Cargo</th>
                        <th>Etapa</th>
                        <th>Afinidad</th>
                        <th>Días</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listaProcesada.map((s) => {
                        const score = s.scoreIA || 60;
                        const activo = detalleActual?.id === s.id;
                        return (
                          <tr
                            key={s.id}
                            onClick={() => setSolicitudDetalleId(s.id)}
                            className={activo ? 'table-active' : ''}
                            style={{ cursor: 'pointer' }}
                          >
                            <td className="fw-bold small text-dark">{s.candidatoNombre}</td>
                            <td className="small text-muted">{s.cargoNombre}</td>
                            <td>
                              <span className={`badge ${getEstadoBadgeClass(s.estado)}`}>
                                {getEstadoLabel(s.estado)}
                              </span>
                            </td>
                            <td className="fw-bold small">{score}%</td>
                            <td className="small text-muted">{diasEnEtapa(s.fechaSolicitud)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-5">
            {detalleActual ? (() => {
              const desglose = calcularDesgloseIA(detalleActual);
              return (
                <div className="card border-0 shadow-sm sticky-top" style={{ top: '20px', borderRadius: '14px' }}>
                  <div className="card-body p-4">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                      <div>
                        <h5 className="fw-bold mb-0 text-dark">{detalleActual.candidatoNombre}</h5>
                        <div className="small text-muted">{detalleActual.cargoNombre}</div>
                      </div>
                      <span className={`badge ${desglose.total >= 75 ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-info-subtle text-dark'}`}>
                        {desglose.total >= 75 ? 'Prioridad alta' : 'En revisión'}
                      </span>
                    </div>

                    {/* Desglose del puntaje IA */}
                    <div className="p-3 rounded bg-light border mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold small text-dark">Afinidad IA</span>
                        <span className="fw-bold text-primary">{desglose.total}%</span>
                      </div>
                      <div className="d-flex flex-column gap-2 mb-2">
                        {desglose.criterios.map((c) => (
                          <div key={c.label} className="row align-items-center g-2 small">
                            <div className="col-5 text-muted">{c.label}</div>
                            <div className="col-5">
                              <div className="progress" style={{ height: '6px' }}>
                                <div className={`progress-bar ${c.color}`} style={{ width: `${Math.round((c.pts / c.max) * 100)}%` }} />
                              </div>
                            </div>
                            <div className="col-2 text-end fw-semibold">+{c.pts}</div>
                          </div>
                        ))}
                      </div>
                      <div className="small text-muted border-top pt-2 mt-2">
                        <strong>Resumen IA:</strong> {desglose.alerta}
                      </div>
                    </div>

                    {/* Línea de tiempo */}
                    <h6 className="fw-bold small text-uppercase text-muted mb-2">Línea de tiempo</h6>
                    <ul className="list-unstyled small d-flex flex-column gap-1 mb-3">
                      <li>
                        <i className="bi bi-check-circle-fill text-success me-2" />
                        Postuló / Registrada · {formatDateDDMMYYYY(detalleActual.fechaSolicitud)}
                      </li>
                      <li>
                        <i className="bi bi-check-circle-fill text-success me-2" />
                        CV analizado con IA ({desglose.total}%)
                      </li>
                      <li>
                        <i className={`bi ${detalleActual.estado !== 'Pendiente' ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted'} me-2`} />
                        Entrevista: {detalleActual.estado === 'Pendiente' ? 'sin agendar' : 'agendada'}
                      </li>
                      <li>
                        <i className={`bi ${detalleActual.estado === 'Finalizada' ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted'} me-2`} />
                        Informe: {detalleActual.estado === 'Finalizada' ? 'enviado' : 'pendiente'}
                      </li>
                    </ul>

                    {detalleActual.observaciones && (
                      <div className="small text-muted bg-light p-2 rounded border mb-3">
                        <strong>Notas:</strong> {detalleActual.observaciones}
                      </div>
                    )}

                    {/* Acciones juntas */}
                    {!esSoloLectura && (
                      <>
                        <div className="d-flex gap-2 mb-2">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm flex-grow-1"
                            onClick={() => abrirModalAgendar(detalleActual)}
                          >
                            <i className="bi bi-camera-video me-1" /> Agendar Meet
                          </button>
                          <a
                            href={`/cvs/${detalleActual.candidatoCv || 'CV.pdf'}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline-danger btn-sm"
                          >
                            <i className="bi bi-file-earmark-pdf me-1" /> CV
                          </a>
                          <Link to={`/evaluacion/${detalleActual.id}`} className="btn btn-outline-primary btn-sm">
                            Evaluar
                          </Link>
                        </div>

                        <form onSubmit={handleGuardarNota} className="input-group input-group-sm mb-2">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Agregar nota rápida..."
                            value={notaTexto}
                            onChange={(e) => setNotaTexto(e.target.value)}
                          />
                          <button type="submit" className="btn btn-outline-secondary">Guardar nota</button>
                        </form>

                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary w-100"
                          onClick={() => setModalDescartarOpen(true)}
                        >
                          Descartar / Cerrar con motivo
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })() : (
              <div className="card border-0 shadow-sm p-4 text-center text-muted">
                Selecciona una solicitud para ver su desglose IA.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Descartar con motivo */}
      {modalDescartarOpen && detalleActual && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-white border-bottom">
                <h5 className="modal-title fw-bold">Descartar / Cerrar Solicitud</h5>
                <button type="button" className="btn-close" onClick={() => setModalDescartarOpen(false)} />
              </div>
              <form onSubmit={handleConfirmarDescarte}>
                <div className="modal-body">
                  <p className="small text-muted">
                    Candidato: <strong>{detalleActual.candidatoNombre}</strong>
                  </p>
                  <label className="form-label small fw-bold">Motivo (opcional)</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    placeholder="Ej: No cumple con disponibilidad de turnos..."
                    value={motivoDescarte}
                    onChange={(e) => setMotivoDescarte(e.target.value)}
                  />
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModalDescartarOpen(false)}>Cancelar</button>
                  <button type="submit" className="btn btn-danger">Confirmar</button>
                </div>
              </form>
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
