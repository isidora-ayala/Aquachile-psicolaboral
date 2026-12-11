import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { resendService } from '../services/resendService';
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
  const [ubicacionFiltro, setUbicacionFiltro] = useState('');
  const [categoria, setCategoria] = useState('');
  const [modalidad, setModalidad] = useState('');
  const [orden, setOrden] = useState('recientes');
  const [guardadas, setGuardadas] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('aquachile_ofertas_guardadas') || '[]');
    } catch {
      return [];
    }
  });
  const [compartidaId, setCompartidaId] = useState(null);
  const [searchParams] = useSearchParams();

  // Estado del formulario rápido en 3 pasos
  const [paso, setPaso] = useState(1);
  const [ofertaRapidaId, setOfertaRapidaId] = useState('');
  const [formRapido, setFormRapido] = useState({
    nombre: '',
    rut: '',
    email: '',
    telefono: '+56 9 ',
    ciudad: '',
  });
  const [cvRapido, setCvRapido] = useState(null);
  const [enviandoRapido, setEnviandoRapido] = useState(false);
  const [errorRapido, setErrorRapido] = useState('');
  const [resultadoRapido, setResultadoRapido] = useState(null);

  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setCategoria(searchParams.get('categoria') || '');
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      apiClient
        .getOfertasPublicas({ search, categoria, modalidad })
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setOfertas(list);
          if (list.length > 0 && !ofertaRapidaId) {
            setOfertaRapidaId(String(list[0].id));
          }
        })
        .catch(() => setOfertas([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, categoria, modalidad]);

  const categoriasConConteo = useMemo(() => {
    const map = new Map();
    ofertas.forEach((o) => {
      if (o.categoria) map.set(o.categoria, (map.get(o.categoria) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [ofertas]);

  const ofertasFiltradas = useMemo(() => {
    let list = [...ofertas];
    if (ubicacionFiltro.trim()) {
      const q = ubicacionFiltro.toLowerCase().trim();
      list = list.filter((o) => o.ubicacion?.toLowerCase().includes(q));
    }
    if (orden === 'cupos') {
      list.sort((a, b) => (b.cupos || 0) - (a.cupos || 0));
    } else if (orden === 'cargo') {
      list.sort((a, b) => String(a.cargo || '').localeCompare(String(b.cargo || '')));
    } else {
      list.sort((a, b) => new Date(b.fechaPublicacion || 0) - new Date(a.fechaPublicacion || 0));
    }
    return list;
  }, [ofertas, ubicacionFiltro, orden]);

  const toggleGuardar = (id) => {
    setGuardadas((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('aquachile_ofertas_guardadas', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const compartirOferta = (id) => {
    const url = `${window.location.origin}/portal/oferta/${id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCompartidaId(id);
    setTimeout(() => setCompartidaId(null), 2000);
  };

  const handleEnviarRapido = async (e) => {
    e.preventDefault();
    setErrorRapido('');
    if (!ofertaRapidaId) {
      setErrorRapido('Selecciona una oferta.');
      return;
    }
    if (!cvRapido) {
      setErrorRapido('Adjunta tu CV en PDF, DOC o DOCX.');
      return;
    }
    setEnviandoRapido(true);
    try {
      const fd = new FormData();
      fd.append('ofertaId', String(ofertaRapidaId));
      fd.append('nombre', formRapido.nombre);
      fd.append('rut', formRapido.rut);
      fd.append('email', formRapido.email);
      fd.append('telefono', formRapido.telefono);
      fd.append('ciudad', formRapido.ciudad || 'Puerto Montt');
      fd.append('cv', cvRapido);
      const res = await apiClient.enviarPostulacion(fd);
      const ofertaSel = ofertas.find((o) => String(o.id) === String(ofertaRapidaId));
      await resendService.notificarNuevaPostulacion({
        candidatoNombre: formRapido.nombre,
        cargoNombre: ofertaSel?.cargo || 'Vacante Portal',
        cvNombre: cvRapido.name,
      }).catch(() => {});
      setResultadoRapido(res);
      setPaso(3);
    } catch (err) {
      setErrorRapido(err?.message || 'Error al enviar postulación.');
    } finally {
      setEnviandoRapido(false);
    }
  };

  const hayFiltros = Boolean(search || ubicacionFiltro || categoria || modalidad);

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
          padding: '2.75rem 1rem 2.5rem',
        }}
      >
        <h1 style={{ fontWeight: 800, fontSize: '2.1rem', marginBottom: '0.4rem' }}>
          Únete a AquaChile
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.78)', maxWidth: '620px', margin: '0 auto 1.5rem' }}>
          Encuentra tu próxima oportunidad en la industria acuícola. Postula adjuntando tu CV.
        </p>

        {/* Buscador por cargo + ubicación */}
        <div className="container" style={{ maxWidth: '780px' }}>
          <div className="row g-2">
            <div className="col-md-8">
              <div className="input-group input-group-lg shadow">
                <span className="input-group-text bg-white border-0"><i className="bi bi-search text-muted" /></span>
                <input
                  type="text"
                  className="form-control border-0"
                  placeholder="Buscar por cargo, palabra clave..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-4">
              <div className="input-group input-group-lg shadow">
                <span className="input-group-text bg-white border-0"><i className="bi bi-geo-alt text-muted" /></span>
                <input
                  type="text"
                  className="form-control border-0"
                  placeholder="Ubicación..."
                  value={ubicacionFiltro}
                  onChange={(e) => setUbicacionFiltro(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="d-flex justify-content-center flex-wrap gap-4 mt-4 small" style={{ color: 'rgba(255,255,255,0.82)' }}>
          <span><i className="bi bi-briefcase-fill text-warning me-1" /> {ofertasFiltradas.length} vacante{ofertasFiltradas.length !== 1 ? 's' : ''} activa{ofertasFiltradas.length !== 1 ? 's' : ''}</span>
          <span><i className="bi bi-shield-lock-fill text-info me-1" /> CV privado y protegido</span>
          <span><i className="bi bi-clock-fill text-success me-1" /> Respuesta en 5 días hábiles</span>
        </div>
      </div>

      {/* Filtros con contadores + Ordenar */}
      <div className="container py-4 flex-grow-1" style={{ maxWidth: '1120px' }}>
        <div className="d-flex flex-wrap gap-2 align-items-center mb-4">
          <button
            type="button"
            className={`btn btn-sm rounded-pill ${!categoria ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
            onClick={() => setCategoria('')}
          >
            Todas · {ofertas.length}
          </button>
          {categoriasConConteo.map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm rounded-pill ${categoria === cat ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
              onClick={() => setCategoria(categoria === cat ? '' : cat)}
            >
              {cat} · {count}
            </button>
          ))}

          <div className="ms-auto d-flex flex-wrap align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              style={{ width: 'auto' }}
              value={modalidad}
              onChange={(e) => setModalidad(e.target.value)}
              aria-label="Filtrar modalidad"
            >
              <option value="">Toda modalidad</option>
              <option value="PRESENCIAL">Presencial</option>
              <option value="HIBRIDA">Híbrida</option>
              <option value="REMOTA">Remota</option>
            </select>
            <select
              className="form-select form-select-sm"
              style={{ width: 'auto' }}
              value={orden}
              onChange={(e) => setOrden(e.target.value)}
              aria-label="Ordenar ofertas"
            >
              <option value="recientes">Ordenar: Más recientes</option>
              <option value="cupos">Ordenar: Más cupos</option>
              <option value="cargo">Ordenar: Alfabético</option>
            </select>
            {hayFiltros && (
              <button
                type="button"
                className="btn btn-sm btn-link text-decoration-none text-muted"
                onClick={() => { setSearch(''); setUbicacionFiltro(''); setCategoria(''); setModalidad(''); }}
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        <div className="row g-4">
          {/* Lista de ofertas */}
          <div className="col-lg-8">
            {loading ? (
              <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
            ) : ofertasFiltradas.length === 0 ? (
              <div className="card border-0 shadow-sm text-center py-5 text-muted" style={{ borderRadius: '14px' }}>
                <i className="bi bi-inbox" style={{ fontSize: '3rem' }} />
                <p className="mt-2 mb-0">No se encontraron ofertas laborales con esos filtros.</p>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {ofertasFiltradas.map((oferta, idx) => {
                  const esGuardada = guardadas.includes(oferta.id);
                  return (
                    <div
                      key={oferta.id}
                      className="card border-0 shadow-sm"
                      style={{ borderRadius: '14px', borderLeft: '4px solid var(--salmon-500, #e95420)' }}
                    >
                      <div className="card-body p-4">
                        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                          <div>
                            <h5 className="fw-bold mb-2" style={{ color: 'var(--navy-900, #0a1628)' }}>{oferta.cargo}</h5>
                            <div className="d-flex flex-wrap gap-2">
                              {idx === 0 && (
                                <span className="badge bg-success">Nueva</span>
                              )}
                              {idx <= 1 && (
                                <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                                  Cierra en 3 días
                                </span>
                              )}
                              <span className="badge bg-light text-dark border">
                                <i className="bi bi-geo-alt text-danger me-1" />{oferta.ubicacion}
                              </span>
                              <span className="badge bg-light text-dark border">
                                <i className="bi bi-laptop text-primary me-1" />{MODALIDAD_LABELS[oferta.modalidad] || oferta.modalidad}
                              </span>
                              <span className="badge bg-light text-dark border">
                                <i className="bi bi-people text-success me-1" />{oferta.cupos} cupo{oferta.cupos !== 1 ? 's' : ''}
                              </span>
                            </div>
                          </div>
                          <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-2">
                            {oferta.sueldoRango}
                          </span>
                        </div>

                        <p className="text-muted my-3" style={{ fontSize: '0.92rem' }}>{oferta.descripcion}</p>

                        <div className="pt-2 border-top d-flex justify-content-between align-items-center flex-wrap gap-2">
                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className={`btn btn-sm ${esGuardada ? 'btn-outline-primary' : 'btn-light border'}`}
                              onClick={() => toggleGuardar(oferta.id)}
                            >
                              <i className={`bi ${esGuardada ? 'bi-bookmark-fill' : 'bi-bookmark'} me-1`} />
                              {esGuardada ? 'Guardada' : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-light border"
                              onClick={() => compartirOferta(oferta.id)}
                            >
                              <i className="bi bi-share me-1" />
                              {compartidaId === oferta.id ? 'Enlace copiado' : 'Compartir'}
                            </button>
                          </div>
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
                  );
                })}
              </div>
            )}
          </div>

          {/* Tarjeta lateral: Postular en 3 pasos */}
          <div className="col-lg-4">
            <div className="card border-0 shadow-sm sticky-top" style={{ top: '20px', borderRadius: '14px' }}>
              <div className="card-body p-4">
                <h6 className="fw-bold mb-3">Postular en 3 pasos</h6>

                {/* Indicador 1 - 2 - 3 */}
                <div className="d-flex align-items-center justify-content-between mb-3 px-2">
                  {[1, 2, 3].map((n, i) => (
                    <div key={n} className="d-flex align-items-center" style={{ flex: i < 2 ? 1 : 'none' }}>
                      <span
                        className={`rounded-circle d-inline-flex align-items-center justify-content-center fw-bold ${
                          paso >= n ? 'text-white' : 'bg-light text-muted border'
                        }`}
                        style={{
                          width: '28px',
                          height: '28px',
                          fontSize: '0.8rem',
                          backgroundColor: paso >= n ? 'var(--salmon-500, #e95420)' : undefined,
                        }}
                      >
                        {n}
                      </span>
                      {i < 2 && (
                        <div className="flex-grow-1 mx-2" style={{ height: '2px', backgroundColor: paso > n ? '#e95420' : '#dee2e6' }} />
                      )}
                    </div>
                  ))}
                </div>

                {errorRapido && <div className="alert alert-danger py-2 small">{errorRapido}</div>}

                {paso === 3 && resultadoRapido ? (
                  <div className="text-center py-3">
                    <i className="bi bi-check-circle-fill text-success fs-1" />
                    <h6 className="fw-bold mt-2">¡Postulación recibida!</h6>
                    <p className="small text-muted mb-2">
                      Tu CV quedó guardado en carpeta privada:
                    </p>
                    <code className="d-block small mb-3">{resultadoRapido.postulacion?.carpetaPrivada}</code>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => {
                        setPaso(1);
                        setResultadoRapido(null);
                        setCvRapido(null);
                        setFormRapido({ nombre: '', rut: '', email: '', telefono: '+56 9 ', ciudad: '' });
                      }}
                    >
                      Postular a otra vacante
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleEnviarRapido}>
                    {paso === 1 && (
                      <div className="d-flex flex-column gap-2">
                        <select
                          className="form-select form-select-sm"
                          value={ofertaRapidaId}
                          onChange={(e) => setOfertaRapidaId(e.target.value)}
                          aria-label="Seleccionar oferta"
                        >
                          {ofertas.map((o) => (
                            <option key={o.id} value={o.id}>{o.cargo} — {o.ubicacion}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Nombre completo"
                          value={formRapido.nombre}
                          onChange={(e) => setFormRapido((p) => ({ ...p, nombre: e.target.value }))}
                          required
                        />
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="RUT (ej: 21.996.224-k)"
                          value={formRapido.rut}
                          onChange={(e) => setFormRapido((p) => ({ ...p, rut: e.target.value }))}
                          required
                        />
                        <input
                          type="email"
                          className="form-control form-control-sm"
                          placeholder="Correo electrónico"
                          value={formRapido.email}
                          onChange={(e) => setFormRapido((p) => ({ ...p, email: e.target.value }))}
                          required
                        />
                        <input
                          type="tel"
                          className="form-control form-control-sm"
                          placeholder="Teléfono (+56 9 ...)"
                          value={formRapido.telefono}
                          onChange={(e) => setFormRapido((p) => ({ ...p, telefono: e.target.value }))}
                          required
                        />
                        <button
                          type="button"
                          className="btn btn-sm text-white fw-semibold mt-1"
                          style={{ backgroundColor: 'var(--salmon-500, #e95420)' }}
                          onClick={() => {
                            if (!formRapido.nombre || !formRapido.rut || !formRapido.email) {
                              setErrorRapido('Completa nombre, RUT y correo para continuar.');
                              return;
                            }
                            setErrorRapido('');
                            setPaso(2);
                          }}
                        >
                          Siguiente: Adjuntar CV <i className="bi bi-arrow-right ms-1" />
                        </button>
                      </div>
                    )}

                    {paso === 2 && (
                      <div className="d-flex flex-column gap-2">
                        <label className="p-3 border border-dashed rounded text-center bg-light small" style={{ cursor: 'pointer' }}>
                          <i className="bi bi-upload fs-4 d-block mb-1 text-primary" />
                          <span>{cvRapido ? cvRapido.name : 'Adjuntar CV (PDF o DOCX)'}</span>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx"
                            className="d-none"
                            onChange={(e) => setCvRapido(e.target.files?.[0] || null)}
                          />
                        </label>
                        <div className="d-flex gap-2 mt-1">
                          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPaso(1)}>
                            Atrás
                          </button>
                          <button
                            type="submit"
                            className="btn btn-sm text-white fw-semibold flex-grow-1"
                            style={{ backgroundColor: 'var(--salmon-500, #e95420)' }}
                            disabled={enviandoRapido}
                          >
                            {enviandoRapido ? 'Enviando...' : 'Enviar postulación'}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                )}

                <div className="small text-muted mt-3 pt-2 border-top">
                  <i className="bi bi-lock-fill me-1" />
                  Tu CV se guarda en una carpeta privada.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="py-3 text-center text-muted small border-top bg-white mt-4">
        AquaChile • Sistema de Reclutamiento y Evaluación Psicolaboral
      </footer>
    </div>
  );
}
