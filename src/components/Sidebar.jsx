import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logoAquaChile.webp';

export default function Sidebar() {
  const { user, logout, hasRole } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  if (!user) return null;

  const closeMenu = () => setMobileOpen(false);

  return (
    <>
      {/* Barra superior en pantallas medianas y móviles (< 992px) */}
      <header className="mobile-topbar d-lg-none">
        <button
          type="button"
          className="btn btn-link text-white p-0 d-flex align-items-center gap-2 text-decoration-none"
          onClick={() => setMobileOpen(true)}
          aria-label="Abrir menú"
        >
          <i className="bi bi-list fs-3 lh-1" />
          <span className="bg-white rounded px-2 py-1 d-inline-flex align-items-center">
            <img src={logo} alt="AquaChile" style={{ height: '26px' }} />
          </span>
        </button>
        <span className="small text-white-50 text-uppercase fw-semibold" style={{ letterSpacing: '0.5px' }}>
          Psicolaboral
        </span>
      </header>

      {/* Barra superior compacta en escritorio cuando el sidebar está guardado */}
      {desktopCollapsed && (
        <div
          className="d-none d-lg-flex align-items-center gap-2 px-3 py-2"
          style={{
            position: 'fixed',
            top: '12px',
            left: '16px',
            zIndex: 1035,
            backgroundColor: 'var(--navy-900)',
            borderRadius: '12px',
            boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
          }}
        >
          <button
            type="button"
            className="btn btn-link text-white p-0 d-flex align-items-center gap-2 text-decoration-none"
            onClick={() => setDesktopCollapsed(false)}
            title="Mostrar menú"
            aria-label="Mostrar menú"
          >
            <i className="bi bi-list fs-4 lh-1" />
            <span className="bg-white rounded px-2 py-1 d-inline-flex align-items-center">
              <img src={logo} alt="AquaChile" style={{ height: '24px' }} />
            </span>
          </button>
        </div>
      )}

      {/* Fondo oscuro al abrir menú hamburguesa */}
      {mobileOpen && (
        <div
          className="sidebar-backdrop d-lg-none"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''} ${desktopCollapsed ? 'sidebar-collapsed-desktop' : ''}`} style={{
        width: '260px',
        minWidth: '260px',
        height: '100vh',
        position: 'sticky',
        top: 0,
        backgroundColor: 'var(--navy-900)',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        padding: '1.5rem 1rem',
        zIndex: 1050
      }}>
        {/* ── Parte Superior: Logo + Menú ── */}
        <div>
          {/* Logo AquaChile + Botón guardar/cerrar */}
          <div className="d-flex align-items-center justify-content-between" style={{ marginBottom: '2rem', padding: '0 0.25rem' }}>
            <Link
              to="/"
              onClick={closeMenu}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                textDecoration: 'none',
              }}
            >
              <span
                style={{
                  backgroundColor: '#ffffff',
                  padding: '5px 10px',
                  borderRadius: '8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                }}
              >
                <img src={logo} alt="AquaChile" style={{ height: '32px' }} />
              </span>
            </Link>
            <button
              type="button"
              className="btn btn-link text-white d-none d-lg-inline-flex p-1 fs-5 lh-1"
              title="Guardar menú"
              aria-label="Guardar menú"
              onClick={() => setDesktopCollapsed(true)}
            >
              <i className="bi bi-list" />
            </button>
            <button
              type="button"
              className="btn btn-link text-white d-lg-none p-1 fs-4 lh-1"
              aria-label="Cerrar menú"
              onClick={closeMenu}
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>

        {/* Etiqueta de Sección */}
        <div style={{
          fontSize: '0.7rem',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '1px',
          color: 'rgba(255,255,255,0.4)',
          marginBottom: '0.75rem',
          paddingLeft: '0.75rem'
        }}>
          Navegación
        </div>

        {/* Menú de Navegación */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <NavLink
            to="/"
            end
            onClick={closeMenu}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              textDecoration: 'none',
              fontSize: '0.9rem',
              fontWeight: isActive ? 600 : 500,
              color: isActive ? '#fff' : 'rgba(255,255,255,0.75)',
              backgroundColor: isActive ? 'var(--salmon-500)' : 'transparent',
              transition: 'all 0.2s ease',
            })}
          >
            <i className="bi bi-grid-1x2-fill" style={{ fontSize: '1.1rem' }} />
            <span>Inicio</span>
          </NavLink>

          {hasRole(['ANALISTA', 'ADMIN']) && (
            <NavLink
              to="/ofertas"
              onClick={closeMenu}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: '10px',
                textDecoration: 'none',
                fontSize: '0.9rem',
                fontWeight: isActive ? 600 : 500,
                color: isActive ? '#fff' : 'rgba(255,255,255,0.75)',
                backgroundColor: isActive ? 'var(--salmon-500)' : 'transparent',
                transition: 'all 0.2s ease',
              })}
            >
              <i className="bi bi-briefcase-fill" style={{ fontSize: '1.1rem' }} />
              <span>Ofertas</span>
            </NavLink>
          )}

          {hasRole(['ANALISTA', 'ADMIN']) && (
            <NavLink
              to="/candidatos"
              onClick={closeMenu}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: '10px',
                textDecoration: 'none',
                fontSize: '0.9rem',
                fontWeight: isActive ? 600 : 500,
                color: isActive ? '#fff' : 'rgba(255,255,255,0.75)',
                backgroundColor: isActive ? 'var(--salmon-500)' : 'transparent',
                transition: 'all 0.2s ease',
              })}
            >
              <i className="bi bi-people-fill" style={{ fontSize: '1.1rem' }} />
              <span>Candidatos</span>
            </NavLink>
          )}

          {hasRole(['ANALISTA', 'EVALUADOR', 'ADMIN']) && (
            <NavLink
              to="/solicitudes"
              onClick={closeMenu}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: '10px',
                textDecoration: 'none',
                fontSize: '0.9rem',
                fontWeight: isActive ? 600 : 500,
                color: isActive ? '#fff' : 'rgba(255,255,255,0.75)',
                backgroundColor: isActive ? 'var(--salmon-500)' : 'transparent',
                transition: 'all 0.2s ease',
              })}
            >
              <i className="bi bi-file-earmark-text-fill" style={{ fontSize: '1.1rem' }} />
              <span>Solicitudes</span>
            </NavLink>
          )}
        </nav>
      </div>

      {/* ── Parte Inferior: Perfil de Usuario + Cerrar Sesión ── */}
      <div style={{
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        padding: '0.875rem'
      }}>
        {/* Usuario info (clic abre /perfil) */}
        <NavLink
          to="/perfil"
          onClick={closeMenu}
          title="Ver mi perfil"
          style={({ isActive }) => ({
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '0.75rem',
            padding: '0.35rem',
            borderRadius: '8px',
            textDecoration: 'none',
            backgroundColor: isActive ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
            transition: 'background-color 0.2s ease',
          })}
        >
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            background: 'var(--salmon-500)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '0.85rem',
            flexShrink: 0
          }}>
            {user.nombre.split(' ').map(n => n[0]).join('').slice(0, 2)}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontWeight: 600,
              fontSize: '0.85rem',
              color: '#fff',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}>
              {user.nombre}
            </div>
            <span style={{
              display: 'inline-block',
              fontSize: '0.65rem',
              fontWeight: 600,
              padding: '0.15rem 0.45rem',
              borderRadius: '4px',
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
              color: 'var(--salmon-300)',
              textTransform: 'uppercase'
            }}>
              {user.rol}
            </span>
          </div>
        </NavLink>

        {/* Botón Logout */}
        <button
          onClick={logout}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            padding: '0.5rem',
            background: 'transparent',
            border: '1px solid rgba(220, 53, 69, 0.3)',
            borderRadius: '8px',
            color: '#ff8a8a',
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(220, 53, 69, 0.15)';
            e.currentTarget.style.color = '#ff6b6b';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = '#ff8a8a';
          }}
        >
          <i className="bi bi-box-arrow-right" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>
    </>
  );
}

