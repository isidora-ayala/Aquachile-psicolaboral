import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient, getStoredToken } from '../services/apiClient';

const PERMISOS_POR_ROL = {
  ADMIN: [
    'Acceso total a Dashboard y métricas en tiempo real',
    'Crear, editar, publicar y despublicar ofertas laborales',
    'Descargar CVs desde carpetas privadas de postulantes',
    'Gestionar candidatos, solicitudes y evaluaciones con IA',
  ],
  ANALISTA: [
    'Visualizar Dashboard y métricas de reclutamiento',
    'Crear, editar, publicar y despublicar ofertas laborales',
    'Revisar postulaciones y descargar CVs privados',
    'Registrar y gestionar candidatos y solicitudes',
  ],
  EVALUADOR: [
    'Visualizar Dashboard y solicitudes asignadas',
    'Realizar evaluaciones psicolaborales y registrar hallazgos',
    'Usar Asistente IA (preguntas y borrador) con revisión humana obligatoria',
  ],
};

export default function Perfil() {
  const { user, logout, hasRole } = useAuth();
  const [perfilApi, setPerfilApi] = useState(null);
  const [equipo, setEquipo] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      if (!getStoredToken()) {
        if (activo) setCargando(false);
        return;
      }
      try {
        const [meRes, usuariosRes] = await Promise.all([
          apiClient.me().catch(() => null),
          apiClient.getUsuarios().catch(() => []),
        ]);
        if (!activo) return;
        if (meRes?.usuario) setPerfilApi(meRes.usuario);
        if (Array.isArray(usuariosRes)) setEquipo(usuariosRes);
      } finally {
        if (activo) setCargando(false);
      }
    };
    cargar();
    return () => {
      activo = false;
    };
  }, []);

  const datos = perfilApi || user || {};
  const iniciales = (datos.nombre || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const permisos = PERMISOS_POR_ROL[datos.rol] || [];

  return (
    <div className="container-fluid">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h1 className="page-title mb-1">Mi Perfil</h1>
          <p className="page-subtitle mb-0">Información de cuenta, rol JWT y permisos en AquaChile</p>
        </div>
        <button type="button" className="btn btn-outline-danger" onClick={logout}>
          <i className="bi bi-box-arrow-right me-2" />
          Cerrar sesión
        </button>
      </div>

      <div className="row g-4">
        {/* Tarjeta principal de usuario */}
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body p-4">
              <div className="d-flex align-items-center gap-3 mb-4">
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: 'var(--salmon-500, #ff7a45)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1.35rem',
                    flexShrink: 0,
                  }}
                >
                  {iniciales}
                </div>
                <div className="min-w-0">
                  <h4 className="fw-bold mb-1 text-dark">{datos.nombre || 'Usuario'}</h4>
                  <span className="badge bg-primary me-2">{datos.rol || 'SIN ROL'}</span>
                  <span className="badge bg-success-subtle text-success">
                    {datos.activo === false ? 'Inactiva' : 'Cuenta Activa'}
                  </span>
                </div>
              </div>

              <div className="list-group list-group-flush">
                <div className="list-group-item px-0 d-flex justify-content-between">
                  <span className="text-muted">Correo</span>
                  <span className="fw-semibold">{datos.email || '-'}</span>
                </div>
                <div className="list-group-item px-0 d-flex justify-content-between">
                  <span className="text-muted">ID Usuario</span>
                  <span className="fw-semibold">#{datos.id ?? '-'}</span>
                </div>
                <div className="list-group-item px-0 d-flex justify-content-between">
                  <span className="text-muted">Autenticación</span>
                  <span className="badge bg-light text-dark border">
                    {getStoredToken() ? 'JWT Verificado (Backend)' : 'Sesión Local'}
                  </span>
                </div>
              </div>

              {cargando && (
                <div className="mt-3 small text-muted">Verificando sesión con el servidor...</div>
              )}
            </div>
          </div>
        </div>

        {/* Permisos y accesos rápidos */}
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-3">
                <i className="bi bi-shield-check text-primary me-2" />
                Permisos habilitados para {datos.rol}
              </h5>
              <ul className="list-unstyled mb-4">
                {permisos.map((permiso) => (
                  <li key={permiso} className="mb-2 d-flex align-items-start gap-2">
                    <i className="bi bi-check-circle-fill text-success mt-1" />
                    <span>{permiso}</span>
                  </li>
                ))}
              </ul>

              <h6 className="fw-bold text-muted mb-2">Accesos rápidos</h6>
              <div className="d-flex flex-wrap gap-2">
                <Link to="/" className="btn btn-sm btn-outline-primary">
                  <i className="bi bi-grid-1x2 me-1" /> Dashboard
                </Link>
                {hasRole(['ANALISTA', 'ADMIN']) && (
                  <>
                    <Link to="/ofertas" className="btn btn-sm btn-outline-primary">
                      <i className="bi bi-briefcase me-1" /> Ofertas
                    </Link>
                    <Link to="/candidatos" className="btn btn-sm btn-outline-primary">
                      <i className="bi bi-people me-1" /> Candidatos
                    </Link>
                  </>
                )}
                <Link to="/solicitudes" className="btn btn-sm btn-outline-primary">
                  <i className="bi bi-file-earmark-text me-1" /> Solicitudes
                </Link>
                <Link to="/portal" className="btn btn-sm btn-outline-secondary" target="_blank" rel="noreferrer">
                  <i className="bi bi-box-arrow-up-right me-1" /> Portal Público
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Equipo activo en Supabase */}
        {equipo.length > 0 && (
          <div className="col-12">
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-3">
                <h6 className="mb-0 fw-bold">
                  <i className="bi bi-people-fill text-primary me-2" />
                  Usuarios internos activos ({equipo.length})
                </h6>
              </div>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Nombre</th>
                      <th>Correo</th>
                      <th>Rol</th>
                    </tr>
                  </thead>
                  <tbody>
                    {equipo.map((u) => (
                      <tr key={u.id}>
                        <td className="fw-semibold">
                          {u.nombre}
                          {u.id === datos.id && (
                            <span className="badge bg-info-subtle text-info ms-2">Tú</span>
                          )}
                        </td>
                        <td className="text-muted">{u.email}</td>
                        <td>
                          <span className="badge bg-secondary-subtle text-secondary">{u.rol}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
