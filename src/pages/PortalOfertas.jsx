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

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
      {/* Header */}
      <nav
        style={{
          backgroundColor: 'var(--navy-900, #0a1628)',
          padding: '1rem 2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Link to="/portal" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
          <img src={logo} alt="AquaChile" style={{ height: '36px' }} />
          <div>
            <div style={{ color: '#fff', fontWeight: 700, fontSize: '1.1rem' }}>AquaChile</div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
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
          padding: '3rem 1rem 2.5rem',
        }}
      >
        <h1 style={{ fontWeight: 800, fontSize: '2rem', marginBottom: '0.5rem' }}>
          <i className="bi bi-water me-2" />
          Únete a AquaChile
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.7)', maxWidth: '600px', margin: '0 auto 1.5rem' }}>
          Encuentra tu próxima oportunidad en la industria salmonera más importante de Chile.
        </p>

        {/* Barra de búsqueda */}
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <div className="input-group input-group-lg">
            <span className="input-group-text bg-white border-0"><i className="bi bi-search text-muted" /></span>
            <input
              type="text"
              className="form-control border-0"
              placeholder="Buscar por cargo, ubicación..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Filtros + Ofertas */}
      <div className="container py-4" style={{ maxWidth: '960px' }}>
        <div className="d-flex flex-wrap gap-2 mb-4 align-items-center">
          <select className="form-select form-select-sm" style={{ maxWidth: '220px' }} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todas las categorías</option>
            {categoriasUnicas.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select className="form-select form-select-sm" style={{ maxWidth: '180px' }} value={modalidad} onChange={(e) => setModalidad(e.target.value)}>
            <option value="">Toda modalidad</option>
            <option value="PRESENCIAL">Presencial</option>
            <option value="HIBRIDA">Híbrida</option>
            <option value="REMOTA">Remota</option>
          </select>
          <span className="text-muted ms-auto" style={{ fontSize: '0.85rem' }}>
            {ofertas.length} oferta{ofertas.length !== 1 ? 's' : ''} disponible{ofertas.length !== 1 ? 's' : ''}
          </span>
        </div>

        {loading ? (
          <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
        ) : ofertas.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-inbox" style={{ fontSize: '3rem' }} />
            <p className="mt-2">No se encontraron ofertas laborales con esos filtros.</p>
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {ofertas.map((oferta) => (
              <div key={oferta.id} className="card border-0 shadow-sm" style={{ borderRadius: '12px' }}>
                <div className="card-body p-4">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                      <h5 className="fw-bold mb-1" style={{ color: 'var(--navy-900, #0a1628)' }}>{oferta.cargo}</h5>
                      <div className="d-flex flex-wrap gap-2 mb-2">
                        <span className="badge" style={{ backgroundColor: 'var(--salmon-100, #fde8e0)', color: 'var(--salmon-700, #c43e14)' }}>
                          {oferta.categoria}
                        </span>
                        <span className="badge bg-light text-dark">
                          <i className="bi bi-geo-alt me-1" />{oferta.ubicacion}
                        </span>
                        <span className="badge bg-light text-dark">
                          <i className="bi bi-laptop me-1" />{MODALIDAD_LABELS[oferta.modalidad] || oferta.modalidad}
                        </span>
                        <span className="badge bg-light text-dark">
                          <i className="bi bi-people me-1" />{oferta.cupos} cupo{oferta.cupos !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <p className="text-muted mb-0" style={{ fontSize: '0.9rem' }}>{oferta.descripcion}</p>
                    </div>
                    <div className="text-end" style={{ minWidth: '150px' }}>
                      <div className="fw-bold" style={{ color: 'var(--teal-600, #0d9488)', fontSize: '0.95rem' }}>
                        {oferta.sueldoRango}
                      </div>
                      <Link
                        to={`/portal/oferta/${oferta.id}`}
                        className="btn btn-sm mt-2"
                        style={{ backgroundColor: 'var(--salmon-500, #e95420)', color: '#fff', fontWeight: 600, borderRadius: '8px' }}
                      >
                        Ver detalle y postular <i className="bi bi-arrow-right ms-1" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
