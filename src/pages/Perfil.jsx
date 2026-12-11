import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient, getStoredToken, setStoredSession } from '../services/apiClient';

const MATRIZ_PERMISOS = [
  { modulo: 'Dashboard / Inicio', ADMIN: true, ANALISTA: true, EVALUADOR: true, JEFATURA: true },
  { modulo: 'Ofertas Laborales', ADMIN: true, ANALISTA: true, EVALUADOR: false, JEFATURA: false },
  { modulo: 'Candidatos', ADMIN: true, ANALISTA: true, EVALUADOR: false, JEFATURA: false },
  { modulo: 'Descarga de CVs Privados', ADMIN: true, ANALISTA: true, EVALUADOR: false, JEFATURA: false },
  { modulo: 'Solicitudes y Agenda Meet', ADMIN: true, ANALISTA: true, EVALUADOR: true, JEFATURA: false },
  { modulo: 'Evaluación con IA', ADMIN: true, ANALISTA: false, EVALUADOR: true, JEFATURA: false },
  { modulo: 'Gestión de Usuarios', ADMIN: true, ANALISTA: false, EVALUADOR: false, JEFATURA: false },
];

const AREA_POR_ROL = {
  ADMIN: 'Administración de Plataforma',
  ANALISTA: 'Atracción del Talento',
  EVALUADOR: 'Evaluación Psicolaboral',
  JEFATURA: 'Jefatura de Área (Consulta)',
};

function decodeJwtPayload(token) {
  try {
    if (!token || !token.includes('.')) return null;
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

function formatCountdown(expSec) {
  if (!expSec) return 'Sesión local';
  const diff = Math.max(0, expSec * 1000 - Date.now());
  if (diff === 0) return 'Expirado';
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export default function Perfil() {
  const { user, logout, hasRole } = useAuth();
  const [tab, setTab] = useState('resumen');
  const [perfilApi, setPerfilApi] = useState(null);
  const [equipo, setEquipo] = useState([]);
  const [metricas, setMetricas] = useState({ ofertas: 0, candidatos: 0, postulaciones: 0, solicitudes: 0 });
  const [actividad, setActividad] = useState([]);
  const [auditoria, setAuditoria] = useState([]);
  const [cargando, setCargando] = useState(true);

  // Avatar personalizado en localStorage
  const avatarKey = `aquachile_avatar_${user?.email || 'demo'}`;
  const [avatarUrl, setAvatarUrl] = useState(() => localStorage.getItem(avatarKey) || '');

  // Seguridad: JWT countdown, refresh, password
  const [tokenActual, setTokenActual] = useState(() => getStoredToken());
  const jwtPayload = useMemo(() => decodeJwtPayload(tokenActual), [tokenActual]);
  const [countdown, setCountdown] = useState(() => formatCountdown(jwtPayload?.exp));
  const [renovando, setRenovando] = useState(false);
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [secMsg, setSecMsg] = useState({ type: '', text: '' });

  // Preferencias en localStorage
  const prefKey = `aquachile_prefs_${user?.email || 'demo'}`;
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(prefKey);
      return saved
        ? JSON.parse(saved)
        : {
            notifPostulantes: true,
            notifIaLista: true,
            notifEntrevistas: true,
            idioma: 'es-CL',
            zonaHoraria: 'America/Santiago',
            tema: 'claro',
            vistaInicio: '/',
          };
    } catch {
      return {
        notifPostulantes: true,
        notifIaLista: true,
        notifEntrevistas: true,
        idioma: 'es-CL',
        zonaHoraria: 'America/Santiago',
        tema: 'claro',
        vistaInicio: '/',
      };
    }
  });
  const [prefSaved, setPrefSaved] = useState(false);

  // Admin Usuarios
  const [busqUsuario, setBusqUsuario] = useState('');
  const [filtroRol, setFiltroRol] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ nombre: '', email: '', rol: 'ANALISTA', password: '' });
  const [userMsg, setUserMsg] = useState('');

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(formatCountdown(jwtPayload?.exp));
    }, 1000);
    return () => clearInterval(id);
  }, [jwtPayload]);

  const cargarDatos = async () => {
    if (!getStoredToken()) {
      setCargando(false);
      return;
    }
    try {
      const [meRes, usuariosRes, dashRes, solsRes, ofertasRes] = await Promise.all([
        apiClient.me().catch(() => null),
        apiClient.getUsuarios().catch(() => []),
        apiClient.getDashboardMetricas().catch(() => null),
        apiClient.getSolicitudes().catch(() => []),
        hasRole(['ADMIN', 'ANALISTA']) ? apiClient.getOfertasAdmin().catch(() => []) : Promise.resolve([]),
      ]);

      if (meRes?.usuario) setPerfilApi(meRes.usuario);
      if (Array.isArray(usuariosRes)) setEquipo(usuariosRes);

      setMetricas({
        ofertas: dashRes?.ofertasPublicadas ?? ofertasRes.filter((o) => o.publicada).length,
        candidatos: dashRes?.candidatosTotal ?? 0,
        postulaciones: dashRes?.postulacionesTotal ?? 0,
        solicitudes: dashRes?.totalSolicitudes ?? (Array.isArray(solsRes) ? solsRes.length : 0),
      });

      const eventosActividad = [];
      if (Array.isArray(ofertasRes)) {
        ofertasRes.slice(0, 2).forEach((o) => {
          eventosActividad.push({
            icono: 'bi-briefcase',
            texto: `Oferta "${o.cargo}" ${o.publicada ? 'publicada en portal' : 'guardada en borrador'}`,
            tiempo: o.createdAt ? new Date(o.createdAt).toLocaleDateString('es-CL') : 'Reciente',
          });
        });
      }
      if (Array.isArray(solsRes)) {
        solsRes.slice(0, 3).forEach((s) => {
          eventosActividad.push({
            icono: 'bi-clipboard2-check',
            texto: `Solicitud de ${s.candidato?.nombre || 'Candidato'} (${s.cargo?.nombre || 'Cargo'}) — ${s.estado}`,
            tiempo: s.createdAt ? new Date(s.createdAt).toLocaleDateString('es-CL') : 'Reciente',
          });
        });
      }
      setActividad(eventosActividad.slice(0, 5));

      const logAuditoria = [
        ...(Array.isArray(solsRes)
          ? solsRes.slice(0, 5).map((s) => ({
              usuario: s.responsable?.nombre || 'Analista R&S',
              accion: `Gestionó solicitud #${s.id} (${s.candidato?.nombre || 'Candidato'})`,
              modulo: 'Solicitudes',
              fecha: s.updatedAt ? new Date(s.updatedAt).toLocaleString('es-CL') : 'Reciente',
            }))
          : []),
        ...(Array.isArray(ofertasRes)
          ? ofertasRes.slice(0, 3).map((o) => ({
              usuario: meRes?.usuario?.nombre || user?.nombre || 'Analista',
              accion: `Actualizó oferta "${o.cargo}"`,
              modulo: 'Ofertas',
              fecha: o.updatedAt ? new Date(o.updatedAt).toLocaleString('es-CL') : 'Reciente',
            }))
          : []),
      ];
      setAuditoria(logAuditoria);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const datos = perfilApi || user || {};
  const iniciales = (datos.nombre || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setAvatarUrl(result);
      try {
        localStorage.setItem(avatarKey, result);
      } catch {
        // ignore quota errors
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRenovarJwt = async () => {
    setRenovando(true);
    setSecMsg({ type: '', text: '' });
    try {
      const res = await apiClient.refreshToken();
      if (res?.token) {
        setStoredSession(res.token, res.usuario || datos);
        setTokenActual(res.token);
        setSecMsg({ type: 'success', text: 'Token JWT renovado por 8 horas más.' });
      }
    } catch (err) {
      setSecMsg({ type: 'danger', text: err.message || 'No se pudo renovar el token.' });
    } finally {
      setRenovando(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSecMsg({ type: '', text: '' });
    if (passForm.newPassword !== passForm.confirmPassword) {
      setSecMsg({ type: 'danger', text: 'La nueva contraseña y su confirmación no coinciden.' });
      return;
    }
    try {
      const res = await apiClient.changePassword(passForm.currentPassword, passForm.newPassword);
      setSecMsg({ type: 'success', text: res?.message || 'Contraseña actualizada.' });
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setSecMsg({ type: 'danger', text: err.message || 'No se pudo cambiar la contraseña.' });
    }
  };

  const handleGuardarPrefs = (e) => {
    e.preventDefault();
    try {
      localStorage.setItem(prefKey, JSON.stringify(prefs));
      setPrefSaved(true);
      setTimeout(() => setPrefSaved(false), 3000);
    } catch {
      // ignore
    }
  };

  const handleCambiarRolUsuario = async (usuarioId, nuevoRol) => {
    try {
      await apiClient.actualizarUsuario(usuarioId, { rol: nuevoRol });
      setUserMsg('Rol actualizado en Supabase.');
      await cargarDatos();
      setTimeout(() => setUserMsg(''), 3000);
    } catch (err) {
      setUserMsg(err.message || 'No se pudo actualizar el rol.');
    }
  };

  const handleToggleActivoUsuario = async (u) => {
    try {
      await apiClient.actualizarUsuario(u.id, { activo: !u.activo });
      setUserMsg(`Usuario ${u.activo ? 'desactivado' : 'activado'}.`);
      await cargarDatos();
      setTimeout(() => setUserMsg(''), 3000);
    } catch (err) {
      setUserMsg(err.message || 'No se pudo cambiar el estado.');
    }
  };

  const handleInvitarUsuario = async (e) => {
    e.preventDefault();
    try {
      await apiClient.crearUsuario({
        nombre: inviteForm.nombre,
        email: inviteForm.email,
        rol: inviteForm.rol,
        ...(inviteForm.password ? { password: inviteForm.password } : {}),
      });
      setInviteOpen(false);
      setInviteForm({ nombre: '', email: '', rol: 'ANALISTA', password: '' });
      setUserMsg('Usuario creado en Supabase.');
      await cargarDatos();
      setTimeout(() => setUserMsg(''), 3000);
    } catch (err) {
      alert(err.message || 'No se pudo crear el usuario.');
    }
  };

  const equipoFiltrado = equipo.filter((u) => {
    if (filtroRol && u.rol !== filtroRol) return false;
    const q = busqUsuario.toLowerCase().trim();
    if (!q) return true;
    return u.nombre?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
  });

  const miembroDesde = datos.createdAt
    ? new Date(datos.createdAt).toLocaleDateString('es-CL', { month: 'short', year: 'numeric' })
    : 'mar 2026';

  const tabs = [
    { id: 'resumen', label: 'Resumen', icon: 'bi-person-badge' },
    { id: 'seguridad', label: 'Seguridad', icon: 'bi-shield-lock' },
    { id: 'permisos', label: 'Permisos', icon: 'bi-key' },
    { id: 'preferencias', label: 'Preferencias', icon: 'bi-sliders' },
    ...(hasRole('ADMIN') ? [{ id: 'usuarios', label: 'Usuarios', icon: 'bi-people' }] : []),
    { id: 'auditoria', label: 'Auditoría', icon: 'bi-journal-text' },
  ];

  return (
    <div className="container-fluid">
      {/* Cabecera enriquecida */}
      <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: '14px' }}>
        <div className="card-body p-4 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="position-relative">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={datos.nombre}
                  style={{ width: '68px', height: '68px', borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    background: 'var(--salmon-500, #ff7a45)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1.4rem',
                  }}
                >
                  {iniciales}
                </div>
              )}
              <label
                htmlFor="avatar-upload"
                title="Cambiar foto de perfil"
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: '#fff',
                  border: '1px solid #dee2e6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                }}
              >
                <i className="bi bi-camera text-dark" />
              </label>
              <input id="avatar-upload" type="file" accept="image/*" className="d-none" onChange={handleAvatarChange} />
            </div>

            <div>
              <h1 className="h4 fw-bold mb-1 text-dark">{datos.nombre || 'Usuario'}</h1>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="badge bg-primary">{datos.rol || 'SIN ROL'}</span>
                <span className="badge bg-success-subtle text-success border border-success-subtle">
                  {datos.activo === false ? 'Inactiva' : 'Cuenta Activa'}
                </span>
                <span className="small text-muted">
                  {AREA_POR_ROL[datos.rol] || 'AquaChile'} · Miembro desde {miembroDesde}
                </span>
              </div>
              <div className="small text-muted mt-1">{datos.email || '-'}</div>
            </div>
          </div>

          <button type="button" className="btn btn-outline-danger" onClick={logout}>
            <i className="bi bi-box-arrow-right me-2" />
            Cerrar sesión
          </button>
        </div>

        {/* Navegación por pestañas */}
        <div className="card-footer bg-white border-top px-4 pt-2 pb-0">
          <ul className="nav nav-tabs border-0 gap-1">
            {tabs.map((t) => (
              <li key={t.id} className="nav-item">
                <button
                  type="button"
                  className={`nav-link border-0 ${tab === t.id ? 'active fw-bold text-primary border-bottom border-primary border-2' : 'text-muted'}`}
                  onClick={() => setTab(t.id)}
                >
                  <i className={`bi ${t.icon} me-1`} />
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* TAB 1: RESUMEN */}
      {tab === 'resumen' && (
        <div className="row g-4">
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="small text-muted">Ofertas publicadas</div>
                <div className="fs-3 fw-bold text-dark">{metricas.ofertas}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="small text-muted">Candidatos registrados</div>
                <div className="fs-3 fw-bold text-primary">{metricas.candidatos}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="small text-muted">Postulaciones con CV</div>
                <div className="fs-3 fw-bold text-success">{metricas.postulaciones}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="small text-muted">Solicitudes y Evaluaciones</div>
                <div className="fs-3 fw-bold text-warning">{metricas.solicitudes}</div>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white py-3 fw-bold">
                <i className="bi bi-clock-history text-primary me-2" />
                Mi actividad reciente
              </div>
              <div className="card-body">
                {cargando ? (
                  <div className="text-muted small">Cargando actividad...</div>
                ) : actividad.length === 0 ? (
                  <div className="text-muted small">Sin actividad registrada aún.</div>
                ) : (
                  <ul className="list-unstyled mb-0 d-flex flex-column gap-3">
                    {actividad.map((item, idx) => (
                      <li key={idx} className="d-flex align-items-start gap-2">
                        <i className={`bi ${item.icono} text-primary mt-1`} />
                        <div>
                          <div className="small fw-semibold text-dark">{item.texto}</div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>{item.tiempo}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <span className="fw-bold">
                  <i className="bi bi-shield-check text-primary me-2" />
                  Resumen de permisos ({datos.rol})
                </span>
                <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setTab('permisos')}>
                  Ver matriz completa
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Módulo</th>
                      <th className="text-center">Tu rol ({datos.rol})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MATRIZ_PERMISOS.map((row) => (
                      <tr key={row.modulo}>
                        <td className="small">{row.modulo}</td>
                        <td className="text-center">
                          {row[datos.rol] ? (
                            <span className="text-success fw-bold">✓</span>
                          ) : (
                            <span className="text-muted">✗</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SEGURIDAD */}
      {tab === 'seguridad' && (
        <div className="row g-4">
          {secMsg.text && (
            <div className="col-12">
              <div className={`alert alert-${secMsg.type} mb-0`}>{secMsg.text}</div>
            </div>
          )}

          <div className="col-lg-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white py-3 fw-bold">
                <i className="bi bi-key-fill text-primary me-2" />
                Estado de Sesión JWT
              </div>
              <div className="card-body">
                <div className="list-group list-group-flush mb-3">
                  <div className="list-group-item px-0 d-flex justify-content-between">
                    <span className="text-muted">Estado</span>
                    <span className="badge bg-success-subtle text-success">
                      {tokenActual ? 'JWT Verificado (Backend)' : 'Sin token activo'}
                    </span>
                  </div>
                  <div className="list-group-item px-0 d-flex justify-content-between">
                    <span className="text-muted">Expira en</span>
                    <span className="fw-bold text-primary">{countdown}</span>
                  </div>
                  <div className="list-group-item px-0 d-flex justify-content-between">
                    <span className="text-muted">ID Token (JTI)</span>
                    <span className="small text-muted">{jwtPayload?.jti ? `${jwtPayload.jti.slice(0, 12)}...` : '-'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleRenovarJwt}
                  disabled={renovando || !tokenActual}
                >
                  <i className="bi bi-arrow-clockwise me-1" />
                  {renovando ? 'Renovando...' : 'Renovar sesión (+8h)'}
                </button>

                <hr className="my-4" />
                <h6 className="fw-bold mb-2">Sesión actual</h6>
                <div className="p-2 rounded bg-light border small d-flex justify-content-between align-items-center">
                  <div>
                    <div className="fw-semibold">Navegador Web Actual</div>
                    <div className="text-muted">Activa ahora · {datos.email}</div>
                  </div>
                  <button type="button" className="btn btn-xs btn-outline-danger" onClick={logout}>
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white py-3 fw-bold">
                <i className="bi bi-lock-fill text-primary me-2" />
                Cambiar Contraseña
              </div>
              <div className="card-body">
                <form onSubmit={handleChangePassword}>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Contraseña actual</label>
                    <input
                      type="password"
                      className="form-control"
                      value={passForm.currentPassword}
                      onChange={(e) => setPassForm((p) => ({ ...p, currentPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Nueva contraseña</label>
                    <input
                      type="password"
                      className="form-control"
                      minLength={6}
                      value={passForm.newPassword}
                      onChange={(e) => setPassForm((p) => ({ ...p, newPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Confirmar nueva contraseña</label>
                    <input
                      type="password"
                      className="form-control"
                      minLength={6}
                      value={passForm.confirmPassword}
                      onChange={(e) => setPassForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Actualizar contraseña
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MATRIZ DE PERMISOS */}
      {tab === 'permisos' && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 fw-bold">
            <i className="bi bi-shield-check text-primary me-2" />
            Matriz de Permisos por Rol (Tu rol: {datos.rol})
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Módulo / Capacidad</th>
                  {['ADMIN', 'ANALISTA', 'EVALUADOR', 'JEFATURA'].map((r) => (
                    <th key={r} className={`text-center ${datos.rol === r ? 'table-primary' : ''}`}>
                      {r} {datos.rol === r && <span className="badge bg-primary ms-1">Tú</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIZ_PERMISOS.map((row) => (
                  <tr key={row.modulo}>
                    <td className="fw-semibold">{row.modulo}</td>
                    {['ADMIN', 'ANALISTA', 'EVALUADOR', 'JEFATURA'].map((r) => (
                      <td key={r} className={`text-center ${datos.rol === r ? 'table-primary' : ''}`}>
                        {row[r] ? (
                          <span className="text-success fw-bold fs-5">✓</span>
                        ) : (
                          <span className="text-muted">✗</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PREFERENCIAS */}
      {tab === 'preferencias' && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 fw-bold">
            <i className="bi bi-sliders text-primary me-2" />
            Preferencias de Cuenta y Notificaciones
          </div>
          <div className="card-body">
            {prefSaved && <div className="alert alert-success py-2">Preferencias guardadas correctamente.</div>}
            <form onSubmit={handleGuardarPrefs} className="row g-3">
              <div className="col-md-6">
                <h6 className="fw-bold mb-2">Notificaciones por correo</h6>
                <div className="form-check form-switch mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="prefPost"
                    checked={prefs.notifPostulantes}
                    onChange={(e) => setPrefs((p) => ({ ...p, notifPostulantes: e.target.checked }))}
                  />
                  <label className="form-check-label" htmlFor="prefPost">Nuevos postulantes en ofertas</label>
                </div>
                <div className="form-check form-switch mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="prefIa"
                    checked={prefs.notifIaLista}
                    onChange={(e) => setPrefs((p) => ({ ...p, notifIaLista: e.target.checked }))}
                  />
                  <label className="form-check-label" htmlFor="prefIa">Evaluación de IA lista para revisión</label>
                </div>
                <div className="form-check form-switch">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="prefEnt"
                    checked={prefs.notifEntrevistas}
                    onChange={(e) => setPrefs((p) => ({ ...p, notifEntrevistas: e.target.checked }))}
                  />
                  <label className="form-check-label" htmlFor="prefEnt">Recordatorio de entrevistas Meet</label>
                </div>
              </div>

              <div className="col-md-6">
                <div className="mb-3">
                  <label className="form-label small fw-bold">Zona horaria</label>
                  <select
                    className="form-select form-select-sm"
                    value={prefs.zonaHoraria}
                    onChange={(e) => setPrefs((p) => ({ ...p, zonaHoraria: e.target.value }))}
                  >
                    <option value="America/Santiago">America/Santiago (Chile Continental)</option>
                    <option value="Pacific/Easter">Pacific/Easter (Isla de Pascua)</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-bold">Vista por defecto al iniciar sesión</label>
                  <select
                    className="form-select form-select-sm"
                    value={prefs.vistaInicio}
                    onChange={(e) => setPrefs((p) => ({ ...p, vistaInicio: e.target.value }))}
                  >
                    <option value="/">Inicio (Dashboard)</option>
                    <option value="/solicitudes">Tablero de Solicitudes</option>
                    {hasRole(['ANALISTA', 'ADMIN']) && <option value="/ofertas">Ofertas Laborales</option>}
                  </select>
                </div>
              </div>

              <div className="col-12">
                <button type="submit" className="btn btn-primary btn-sm">Guardar preferencias</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 5: GESTIÓN DE USUARIOS (ADMIN) */}
      {tab === 'usuarios' && hasRole('ADMIN') && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <h6 className="mb-0 fw-bold">
              <i className="bi bi-people-fill text-primary me-2" />
              Gestión de Usuarios Internos ({equipoFiltrado.length})
            </h6>
            <div className="d-flex flex-wrap gap-2">
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ width: '180px' }}
                placeholder="Buscar usuario..."
                value={busqUsuario}
                onChange={(e) => setBusqUsuario(e.target.value)}
              />
              <select
                className="form-select form-select-sm"
                style={{ width: '140px' }}
                value={filtroRol}
                onChange={(e) => setFiltroRol(e.target.value)}
              >
                <option value="">Todos los roles</option>
                <option value="ADMIN">ADMIN</option>
                <option value="ANALISTA">ANALISTA</option>
                <option value="EVALUADOR">EVALUADOR</option>
                <option value="JEFATURA">JEFATURA</option>
              </select>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setInviteOpen(true)}>
                <i className="bi bi-person-plus me-1" /> Invitar
              </button>
            </div>
          </div>

          {userMsg && <div className="alert alert-info m-3 mb-0 py-2 small">{userMsg}</div>}

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th className="text-end">Acción</th>
                </tr>
              </thead>
              <tbody>
                {equipoFiltrado.map((u) => (
                  <tr key={u.id}>
                    <td className="fw-semibold">
                      {u.nombre}
                      {u.id === datos.id && <span className="badge bg-info-subtle text-info ms-2">Tú</span>}
                    </td>
                    <td className="text-muted small">{u.email}</td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '135px' }}
                        value={u.rol}
                        disabled={u.id === datos.id}
                        onChange={(e) => handleCambiarRolUsuario(u.id, e.target.value)}
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="ANALISTA">ANALISTA</option>
                        <option value="EVALUADOR">EVALUADOR</option>
                        <option value="JEFATURA">JEFATURA</option>
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.activo ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>
                        {u.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="text-end">
                      {u.id !== datos.id && (
                        <button
                          type="button"
                          className={`btn btn-sm ${u.activo ? 'btn-outline-warning' : 'btn-outline-success'}`}
                          onClick={() => handleToggleActivoUsuario(u)}
                        >
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: AUDITORÍA */}
      {tab === 'auditoria' && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 fw-bold">
            <i className="bi bi-journal-text text-primary me-2" />
            Registro de Auditoría del Sistema
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Módulo</th>
                  <th>Fecha / Hora</th>
                </tr>
              </thead>
              <tbody>
                {auditoria.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-4 text-muted">Sin eventos de auditoría recientes.</td>
                  </tr>
                ) : (
                  auditoria.map((a, idx) => (
                    <tr key={idx}>
                      <td className="fw-semibold">{a.usuario}</td>
                      <td>{a.accion}</td>
                      <td><span className="badge bg-light text-dark border">{a.modulo}</span></td>
                      <td className="small text-muted">{a.fecha}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Invitar Usuario */}
      {inviteOpen && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-white border-bottom">
                <h5 className="modal-title fw-bold">Invitar Nuevo Usuario Interno</h5>
                <button type="button" className="btn-close" onClick={() => setInviteOpen(false)} />
              </div>
              <form onSubmit={handleInvitarUsuario}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Nombre completo</label>
                    <input
                      type="text"
                      className="form-control"
                      value={inviteForm.nombre}
                      onChange={(e) => setInviteForm((p) => ({ ...p, nombre: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Correo corporativo</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="nombre@aquachile-demo.cl"
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Rol</label>
                    <select
                      className="form-select"
                      value={inviteForm.rol}
                      onChange={(e) => setInviteForm((p) => ({ ...p, rol: e.target.value }))}
                    >
                      <option value="ANALISTA">ANALISTA</option>
                      <option value="EVALUADOR">EVALUADOR</option>
                      <option value="JEFATURA">JEFATURA</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-bold">Contraseña inicial (opcional, defecto: AquaChile2026!)</label>
                    <input
                      type="password"
                      className="form-control"
                      minLength={6}
                      value={inviteForm.password}
                      onChange={(e) => setInviteForm((p) => ({ ...p, password: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setInviteOpen(false)}>Cancelar</button>
                  <button type="submit" className="btn btn-primary">Crear usuario</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
