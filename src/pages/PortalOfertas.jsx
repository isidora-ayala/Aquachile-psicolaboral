import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import logo from '../assets/logoAquaChile.webp';

const MODALIDAD_LABELS = {
  PRESENCIAL: 'Presencial',
  HIBRIDA: 'Híbrida',
  REMOTA: 'Remota',
};

export default function PortalOfertas() {
  const [ofertas, setOfertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoria, setCategoria] = useState('');
  const [modalidad, setModalidad] = useState('');
  const [searchParams] = useSearchParams();

  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setCategoria(searchParams.get('categoria') || '');
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      apiClient
        .getOfertasPublicas({ search, categoria, modalidad })
        .then((data) => setOfertas(data))
        .catch(() => setOfertas([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, categoria, modalidad]);

  const categoriasUnicas = [...new Set(ofertas.map((o) => o.categoria))].sort();
  const hayFiltros = Boolean(search || categoria || modalidad);

  const formatFecha = (iso) => {
    if (!iso) return 'Reciente';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Reciente';
    return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f4f6f9', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <nav
        style={{
          backgroundColor: 'var(--navy-900, #0a1628)',
          padding: '0.85rem 2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <Link to="/portal" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
          <span style={{ backgroundColor: '#fff', padding: '4px 10px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center' }}>
            <img src={logo} alt="AquaChile" style={{ height: '30px' }} />
          </span>
          <div>
            <div style={{ color: '#fff', fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.2 }}>Portal de Empleos</div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Trabaja con nosotros
            </div>
          </div>
        </Link>
        <Link to="/login" className="btn btn-sm" style={{ backgroundColor: 'var(--salmon-500, #e95420)', color: '#fff', fontWeight: 600 }}>
          <i className="bi bi-box-arrow-in-right me-1" /> Acceso interno
        </Link>
      </nav>

      {/* Hero */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--navy-900, #0a1628) 0%, #1a3a5c 100%)',
          color: '#fff',
          textAlign: 'center',
          padding: '3rem 1rem 2.75rem',
        }}
      >
        <span className="badge rounded-pill mb-3 px-3 py-2" style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffd1c1', fontWeight: 500 }}>
          <i className="bi bi-stars me-1" /> Selección y Talento AquaChile
        </span>
        <h1 style={{ fontWeight: 800, fontSize: '2.1rem', marginBottom: '0.5rem' }}>
          <i className="bi bi-water me-2" />
          Únete a AquaChile
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.75)', maxWidth: '620px', margin: '0 auto 1.5rem' }}>
          Encuentra tu próxima oportunidad en la industria acuícola más importante de Chile. Postula directamente adjuntando tu CV.
        </p>

        {/* Barra de búsqueda */}
        <div style={{ maxWidth: '660px', margin: '0 auto' }}>
          <div className="input-group input-group-lg shadow">
            <span className="input-group-text bg-white border-0"><i className="bi bi-search text-muted" /></span>
            <input
              type="text"
              className="form-control border-0"
              placeholder="Buscar por cargo, ubicación..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" className="btn btn-light border-0 text-muted" onClick={() => setSearch('')} aria-label="Limpiar búsqueda">
                <i className="bi bi-x-lg" />
              </button>
            )}
          </div>
        </div>

        <div className="d-flex justify-content-center flex-wrap gap-4 mt-4 small" style={{ color: 'rgba(255,255,255,0.75)' }}>
          <span><i className="bi bi-briefcase-fill text-warning me-1" /> {ofertas.length} vacante{ofertas.length !== 1 ? 's' : ''} activa{ofertas.length !== 1 ? 's' : ''}</span>
          <span><i className="bi bi-shield-lock-fill text-info me-1" /> Expediente CV privado</span>
          <span><i className="bi bi-geo-alt-fill text-danger me-1" /> Sur de Chile y Remoto</span>
        </div>
      </div>

      {/* Filtros + Ofertas */}
      <div className="container py-4 flex-grow-1" style={{ maxWidth: '1000px' }}>
        <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: '12px' }}>
          <div className="card-body p-3">
            <div className="d-flex flex-wrap gap-2 align-items-center">
              <button
                type="button"
                className={`btn btn-sm rounded-pill ${!categoria ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => setCategoria('')}
              >
                Todas
              </button>
              {categoriasUnicas.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`btn btn-sm rounded-pill ${categoria === c ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setCategoria(categoria === c ? '' : c)}
                >
                  {c}
                </button>
              ))}

              <div className="ms-auto d-flex align-items-center gap-2">
                <select className="form-select form-select-sm" style={{ minWidth: '160px' }} value={modalidad} onChange={(e) => setModalidad(e.target.value)}>
                  <option value="">Toda modalidad</option>
                  <option value="PRESENCIAL">Presencial</option>
                  <option value="HIBRIDA">Híbrida</option>
                  <option value="REMOTA">Remota</option>
                </select>
                {hayFiltros && (
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-decoration-none text-muted text-nowrap"
                    onClick={() => { setSearch(''); setCategoria(''); setModalidad(''); }}
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-center mb-3 px-1">
          <span className="fw-semibold text-dark">
            Vacantes disponibles
          </span>
          <span className="text-muted small">
            {ofertas.length} oferta{ofertas.length !== 1 ? 's' : ''} disponible{ofertas.length !== 1 ? 's' : ''}
          </span>
        </div>

        {loading ? (
          <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
        ) : ofertas.length === 0 ? (
          <div className="card border-0 shadow-sm text-center py-5 text-muted" style={{ borderRadius: '12px' }}>
            <i className="bi bi-inbox" style={{ fontSize: '3rem' }} />
            <p className="mt-2 mb-3">No se encontraron ofertas laborales con esos filtros.</p>
            {hayFiltros && (
              <div>
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => { setSearch(''); setCategoria(''); setModalidad(''); }}>
                  Ver todas las ofertas
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {ofertas.map((oferta) => (
              <div
                key={oferta.id}
                className="card border-0 shadow-sm"
                style={{ borderRadius: '14px', borderLeft: '4px solid var(--salmon-500, #e95420)' }}
              >
                <div className="card-body p-4">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                        <h5 className="fw-bold mb-0" style={{ color: 'var(--navy-900, #0a1628)' }}>{oferta.cargo}</h5>
                        <span className="badge" style={{ backgroundColor: 'var(--salmon-100, #fde8e0)', color: 'var(--salmon-700, #c43e14)' }}>
                          {oferta.categoria}
                        </span>
                      </div>
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        <span className="badge bg-light text-dark border">
                          <i className="bi bi-geo-alt text-danger me-1" />{oferta.ubicacion}
                        </span>
                        <span className="badge bg-light text-dark border">
                          <i className="bi bi-laptop text-primary me-1" />{MODALIDAD_LABELS[oferta.modalidad] || oferta.modalidad}
                        </span>
                        <span className="badge bg-light text-dark border">
                          <i className="bi bi-people text-success me-1" />{oferta.cupos} cupo{oferta.cupos !== 1 ? 's' : ''}
                        </span>
                        <span className="badge bg-light text-muted border">
                          <i className="bi bi-calendar3 me-1" />{formatFecha(oferta.fechaPublicacion)}
                        </span>
                      </div>
                    </div>
                    <div className="text-end">
                      <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-2 fs-6">
                        {oferta.sueldoRango}
                      </span>
                    </div>
                  </div>

                  <p className="text-muted my-3" style={{ fontSize: '0.92rem', lineHeight: 1.5 }}>{oferta.descripcion}</p>

                  {(oferta.requisitos || oferta.beneficios) && (
                    <div className="row g-2 mb-3 small">
                      {oferta.requisitos && (
                        <div className="col-md-6">
                          <div className="p-2 rounded bg-light h-100">
                            <span className="fw-semibold text-dark d-block mb-1">
                              <i className="bi bi-check2-circle text-primary me-1" />Requisitos clave
                            </span>
                            <span className="text-muted">
                              {oferta.requisitos.length > 110 ? `${oferta.requisitos.slice(0, 110)}...` : oferta.requisitos}
                            </span>
                          </div>
                        </div>
                      )}
                      {oferta.beneficios && (
                        <div className="col-md-6">
                          <div className="p-2 rounded bg-light h-100">
                            <span className="fw-semibold text-dark d-block mb-1">
                              <i className="bi bi-gift text-success me-1" />Beneficios
                            </span>
                            <span className="text-muted">
                              {oferta.beneficios.length > 110 ? `${oferta.beneficios.slice(0, 110)}...` : oferta.beneficios}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-top d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <span className="small text-muted">
                      <i className="bi bi-file-earmark-pdf text-danger me-1" />Postulación online con CV (PDF/DOCX)
                    </span>
                    <Link
                      to={`/portal/oferta/${oferta.id}`}
                      className="btn btn-sm px-3 py-2"
                      style={{ backgroundColor: 'var(--salmon-500, #e95420)', color: '#fff', fontWeight: 600, borderRadius: '8px' }}
                    >
                      Ver detalle y postular <i className="bi bi-arrow-right ms-1" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="py-3 text-center text-muted small border-top bg-white mt-4">
        AquaChile • Sistema de Reclutamiento y Evaluación Psicolaboral
      </footer>
    </div>
  );
}
