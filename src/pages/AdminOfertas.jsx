import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../services/apiClient';

const EMPTY_FORM = {
  cargo: '',
  categoria: 'Operaciones Acuícolas',
  ubicacion: '',
  modalidad: 'PRESENCIAL',
  cupos: 1,
  descripcion: '',
  funciones: '',
  requisitos: '',
  beneficios: '',
  sueldoRango: '',
  publicada: true,
};

const PLANTILLAS_OFERTA = [
  {
    etiqueta: 'Asistente de Centro de Cultivo',
    datos: {
      cargo: 'Asistente de Centro de Cultivo',
      categoria: 'Operaciones Acuícolas',
      ubicacion: 'Chiloé, Región de Los Lagos',
      modalidad: 'PRESENCIAL',
      cupos: 2,
      sueldoRango: '$1.100.000 - $1.350.000 líquido',
      descripcion: 'Apoyar la operación diaria del centro de cultivo marino asegurando bienestar animal, alimentación y bioseguridad.',
      funciones: 'Control de parámetros ambientales, supervisión de alimentación automatizada y registro de bitácora diaria.',
      requisitos: 'Técnico o Ingeniero en Acuicultura, experiencia mínima de 1 año en centros de mar.',
      beneficios: 'Traslado marítimo/terrestre, alimentación en centro, seguro complementario y bono de desempeño.',
      publicada: true,
    },
  },
  {
    etiqueta: 'Supervisor de Calidad HACCP',
    datos: {
      cargo: 'Supervisor de Calidad HACCP',
      categoria: 'Planta de Procesos',
      ubicacion: 'Quellón, Región de Los Lagos',
      modalidad: 'PRESENCIAL',
      cupos: 1,
      sueldoRango: '$1.350.000 - $1.600.000 líquido',
      descripcion: 'Velar por el cumplimiento de estándares de inocuidad y trazabilidad en líneas de proceso primario.',
      funciones: 'Auditorías internas de línea, liberación de lotes, capacitación en BPM y gestión de no conformidades.',
      requisitos: 'Ingeniero/a en Alimentos o carrera afín, 2+ años en plantas procesadoras y certificación HACCP.',
      beneficios: 'Buses de acercamiento, casino, aguinaldos y seguro de salud.',
      publicada: true,
    },
  },
  {
    etiqueta: 'Psicólogo/a de Selección',
    datos: {
      cargo: 'Psicólogo/a de Selección',
      categoria: 'Personas y Gestión',
      ubicacion: 'Puerto Varas / Híbrido',
      modalidad: 'HIBRIDA',
      cupos: 1,
      sueldoRango: '$1.450.000 - $1.750.000 líquido',
      descripcion: 'Ejecutar evaluaciones psicolaborales por competencias y acompañar procesos de reclutamiento regional.',
      funciones: 'Entrevistas por competencias, aplicación de pruebas proyectivas/psicométricas y emisión de informes.',
      requisitos: 'Título de Psicólogo/a, 2+ años en evaluación psicolaboral industrial o acuícola.',
      beneficios: 'Modalidad híbrida, día libre de cumpleaños y seguro complementario.',
      publicada: true,
    },
  },
];

export default function AdminOfertas() {
  const [ofertas, setOfertas] = useState([]);
  const [postulaciones, setPostulaciones] = useState([]);
  const [ofertaSeleccionada, setOfertaSeleccionada] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroModalidad, setFiltroModalidad] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [seleccionadas, setSeleccionadas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const cargarOfertas = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getOfertasAdmin();
      setOfertas(data);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las ofertas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarOfertas();
  }, [cargarOfertas]);

  const abrirCrear = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const abrirEditar = (oferta) => {
    setEditingId(oferta.id);
    setForm({
      cargo: oferta.cargo,
      categoria: oferta.categoria,
      ubicacion: oferta.ubicacion,
      modalidad: oferta.modalidad,
      cupos: oferta.cupos,
      descripcion: oferta.descripcion,
      funciones: oferta.funciones,
      requisitos: oferta.requisitos,
      beneficios: oferta.beneficios,
      sueldoRango: oferta.sueldoRango,
      publicada: oferta.publicada,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...form, cupos: Number(form.cupos) };
      if (editingId) {
        await apiClient.actualizarOferta(editingId, payload);
      } else {
        await apiClient.crearOferta(payload);
      }
      setShowModal(false);
      await cargarOfertas();
    } catch (err) {
      setError(err.message || 'Error al guardar la oferta.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublicacion = async (oferta) => {
    try {
      await apiClient.cambiarPublicacionOferta(oferta.id, !oferta.publicada);
      await cargarOfertas();
    } catch (err) {
      setError(err.message || 'No se pudo cambiar el estado de publicación.');
    }
  };

  const eliminarOferta = async (oferta) => {
    if (!window.confirm(`¿Eliminar la oferta "${oferta.cargo}"?`)) return;
    try {
      await apiClient.eliminarOferta(oferta.id);
      await cargarOfertas();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar la oferta.');
    }
  };

  const duplicarOferta = async (oferta) => {
    try {
      await apiClient.crearOferta({
        cargo: `${oferta.cargo} (Copia)`,
        categoria: oferta.categoria,
        ubicacion: oferta.ubicacion,
        modalidad: oferta.modalidad,
        cupos: oferta.cupos,
        descripcion: oferta.descripcion,
        funciones: oferta.funciones,
        requisitos: oferta.requisitos,
        beneficios: oferta.beneficios,
        sueldoRango: oferta.sueldoRango,
        publicada: false,
      });
      await cargarOfertas();
    } catch (err) {
      setError(err.message || 'No se pudo duplicar la oferta.');
    }
  };

  const toggleSeleccion = (id) => {
    setSeleccionadas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const despublicarSeleccionadas = async () => {
    try {
      await Promise.all(seleccionadas.map((id) => apiClient.cambiarPublicacionOferta(id, false)));
      setSeleccionadas([]);
      await cargarOfertas();
    } catch (err) {
      setError(err.message || 'Error al despublicar selección.');
    }
  };

  const exportarCsv = () => {
    const rows = [['Cargo', 'Categoria', 'Ubicacion', 'Modalidad', 'Cupos', 'Estado', 'Postulaciones']];
    ofertasFiltradas.forEach((o) => {
      rows.push([o.cargo, o.categoria, o.ubicacion, o.modalidad, o.cupos, o.publicada ? 'Publicada' : 'Borrador', o._count?.postulaciones ?? 0]);
    });
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ofertas_aquachile.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPublicadas = ofertas.filter((o) => o.publicada).length;
  const totalBorradores = ofertas.length - totalPublicadas;
  const totalPostulaciones = ofertas.reduce((acc, o) => acc + (o._count?.postulaciones ?? 0), 0);
  const categoriasUnicas = [...new Set(ofertas.map((o) => o.categoria).filter(Boolean))].sort();

  const ofertasFiltradas = ofertas.filter((o) => {
    if (filtroEstado === 'publicadas' && !o.publicada) return false;
    if (filtroEstado === 'borradores' && o.publicada) return false;
    if (filtroCategoria && o.categoria !== filtroCategoria) return false;
    if (filtroModalidad && o.modalidad !== filtroModalidad) return false;
    const q = busqueda.toLowerCase().trim();
    if (!q) return true;
    return (
      o.cargo?.toLowerCase().includes(q) ||
      o.categoria?.toLowerCase().includes(q) ||
      o.ubicacion?.toLowerCase().includes(q)
    );
  });

  const verPostulaciones = async (oferta) => {
    setOfertaSeleccionada(oferta);
    try {
      const data = await apiClient.getPostulaciones(oferta.id);
      setPostulaciones(data);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las postulaciones.');
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h1 className="page-title">Administración de Ofertas Laborales</h1>
          <p className="page-subtitle">Publica vacantes en el portal público y gestiona postulaciones con CV privado</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <a
            href="/portal"
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline-primary d-flex align-items-center gap-2"
          >
            <i className="bi bi-globe" />
            <span>Ver Portal Público</span>
            <i className="bi bi-box-arrow-up-right small" />
          </a>
          <button
            className="btn"
            style={{ backgroundColor: 'var(--salmon-500, #e95420)', color: '#fff', fontWeight: 600 }}
            onClick={abrirCrear}
          >
            <i className="bi bi-plus-lg me-2" />Nueva Oferta
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* KPIs de Ofertas */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body py-3">
              <div className="small text-muted">Total Ofertas</div>
              <div className="fs-4 fw-bold text-dark">{ofertas.length}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body py-3">
              <div className="small text-muted">Publicadas en Portal</div>
              <div className="fs-4 fw-bold text-success">{totalPublicadas}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body py-3">
              <div className="small text-muted">Borradores</div>
              <div className="fs-4 fw-bold text-secondary">{totalBorradores}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm h-100" style={{ borderRadius: '12px' }}>
            <div className="card-body py-3">
              <div className="small text-muted">Postulaciones Recibidas</div>
              <div className="fs-4 fw-bold text-primary">{totalPostulaciones}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Buscador y Filtros */}
      <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: '12px' }}>
        <div className="card-body py-2 px-3 d-flex flex-wrap gap-2 align-items-center">
          <div className="input-group input-group-sm" style={{ maxWidth: '280px' }}>
            <span className="input-group-text bg-white border-end-0"><i className="bi bi-search text-muted" /></span>
            <input
              type="text"
              className="form-control border-start-0"
              placeholder="Cargo, categoría o ubicación..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
          >
            <option value="">Categoría: Todas</option>
            {categoriasUnicas.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={filtroModalidad}
            onChange={(e) => setFiltroModalidad(e.target.value)}
          >
            <option value="">Modalidad: Todas</option>
            <option value="PRESENCIAL">Presencial</option>
            <option value="HIBRIDA">Híbrida</option>
            <option value="REMOTA">Remota</option>
          </select>
          <div className="btn-group btn-group-sm ms-auto">
            <button type="button" className={`btn ${filtroEstado === 'todas' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setFiltroEstado('todas')}>
              Todas ({ofertas.length})
            </button>
            <button type="button" className={`btn ${filtroEstado === 'publicadas' ? 'btn-success' : 'btn-outline-secondary'}`} onClick={() => setFiltroEstado('publicadas')}>
              Publicadas ({totalPublicadas})
            </button>
            <button type="button" className={`btn ${filtroEstado === 'borradores' ? 'btn-secondary' : 'btn-outline-secondary'}`} onClick={() => setFiltroEstado('borradores')}>
              Borradores ({totalBorradores})
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
      ) : (
        <div className="card border-0 shadow-sm" style={{ borderRadius: '12px' }}>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: '36px' }}>
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={ofertasFiltradas.length > 0 && seleccionadas.length === ofertasFiltradas.length}
                      onChange={(e) => setSeleccionadas(e.target.checked ? ofertasFiltradas.map((o) => o.id) : [])}
                    />
                  </th>
                  <th>Cargo</th>
                  <th>Categoría</th>
                  <th>Ubicación / Modalidad</th>
                  <th>Postulaciones / Cupos</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {ofertasFiltradas.map((o) => {
                  const postCount = o._count?.postulaciones ?? 0;
                  const pct = Math.min(100, Math.round((postCount / Math.max(1, o.cupos || 1)) * 100));
                  return (
                  <tr key={o.id}>
                    <td>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={seleccionadas.includes(o.id)}
                        onChange={() => toggleSeleccion(o.id)}
                      />
                    </td>
                    <td>
                      <div className="fw-semibold">{o.cargo}</div>
                      <small className="text-muted">{o.sueldoRango}</small>
                    </td>
                    <td><span className="badge bg-light text-dark">{o.categoria}</span></td>
                    <td>
                      <div>{o.ubicacion}</div>
                      <small className="text-muted">{o.modalidad}</small>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <div className="progress flex-grow-1" style={{ height: '7px', minWidth: '70px' }}>
                          <div className="progress-bar bg-success" style={{ width: `${pct}%` }} />
                        </div>
                        <button
                          className="btn btn-sm btn-outline-primary py-0 px-2"
                          onClick={() => verPostulaciones(o)}
                        >
                          <i className="bi bi-people me-1" />
                          {postCount} ver
                        </button>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${o.publicada ? 'bg-success' : 'bg-secondary'}`}>
                        {o.publicada ? 'Publicada' : 'Borrador'}
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button className="btn btn-outline-secondary" onClick={() => abrirEditar(o)} title="Editar">
                          <i className="bi bi-pencil" />
                        </button>
                        <button className="btn btn-outline-secondary" onClick={() => duplicarOferta(o)} title="Duplicar">
                          <i className="bi bi-files" />
                        </button>
                        <button
                          className={`btn ${o.publicada ? 'btn-outline-warning' : 'btn-outline-success'}`}
                          onClick={() => togglePublicacion(o)}
                          title={o.publicada ? 'Despublicar' : 'Publicar'}
                        >
                          <i className={`bi ${o.publicada ? 'bi-eye-slash' : 'bi-eye'}`} />
                        </button>
                        <button
                          className="btn btn-outline-danger"
                          onClick={() => eliminarOferta(o)}
                          title="Eliminar"
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );})}
                {ofertasFiltradas.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-4 text-muted">No hay ofertas registradas.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="card-footer bg-white d-flex justify-content-between align-items-center small text-muted py-2 px-3">
            <span>{seleccionadas.length} seleccionadas</span>
            <div className="d-flex gap-3">
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none"
                disabled={seleccionadas.length === 0}
                onClick={despublicarSeleccionadas}
              >
                Despublicar
              </button>
              <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none" onClick={exportarCsv}>
                Exportar CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel de postulaciones de la oferta seleccionada */}
      {ofertaSeleccionada && (
        <div className="card border-0 shadow-sm mt-4" style={{ borderRadius: '12px' }}>
          <div className="card-header bg-white d-flex justify-content-between align-items-center">
            <h5 className="mb-0 fw-bold">
              Postulaciones para: {ofertaSeleccionada.cargo}
            </h5>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => setOfertaSeleccionada(null)}>
              Cerrar
            </button>
          </div>
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Postulante</th>
                  <th>RUT / Email</th>
                  <th>Carpeta privada</th>
                  <th>Archivo CV</th>
                  <th>Estado</th>
                  <th className="text-end">CV</th>
                </tr>
              </thead>
              <tbody>
                {postulaciones.map((p) => (
                  <tr key={p.id}>
                    <td className="fw-semibold">{p.candidato?.nombre}</td>
                    <td>
                      <div>{p.candidato?.rut}</div>
                      <small className="text-muted">{p.candidato?.email}</small>
                    </td>
                    <td><code>{p.carpetaPrivada}</code></td>
                    <td>{p.cvNombreArchivo}</td>
                    <td><span className="badge bg-info text-dark">{p.estado}</span></td>
                    <td className="text-end">
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => apiClient.descargarCvPrivado(p.id, p.cvNombreArchivo)}
                      >
                        <i className="bi bi-file-earmark-pdf me-1" />Descargar CV
                      </button>
                    </td>
                  </tr>
                ))}
                {postulaciones.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-3 text-muted">Aún no hay postulaciones para esta oferta.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Oferta */}
      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', overflowY: 'auto' }}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <form onSubmit={handleSave} className="d-flex flex-column overflow-hidden h-100">
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">
                    {editingId ? 'Editar Oferta Laboral' : 'Nueva Oferta Laboral'}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
                  {!editingId && (
                    <div className="mb-3 p-2 bg-light rounded border d-flex flex-wrap align-items-center gap-2">
                      <small className="text-muted fw-semibold me-1">
                        <i className="bi bi-lightning-charge-fill text-warning me-1" />
                        Completado rápido:
                      </small>
                      {PLANTILLAS_OFERTA.map((tpl) => (
                        <button
                          key={tpl.etiqueta}
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => setForm(tpl.datos)}
                        >
                          {tpl.etiqueta}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Cargo *</label>
                      <input className="form-control" required value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Categoría / Familia *</label>
                      <input className="form-control" required value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} />
                    </div>
                    <div className="col-md-5">
                      <label className="form-label fw-semibold">Ubicación *</label>
                      <input className="form-control" required value={form.ubicacion} onChange={(e) => setForm({ ...form, ubicacion: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Modalidad *</label>
                      <select className="form-select" value={form.modalidad} onChange={(e) => setForm({ ...form, modalidad: e.target.value })}>
                        <option value="PRESENCIAL">Presencial</option>
                        <option value="HIBRIDA">Híbrida</option>
                        <option value="REMOTA">Remota</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-semibold">Cupos *</label>
                      <input type="number" min={1} className="form-control" required value={form.cupos} onChange={(e) => setForm({ ...form, cupos: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Sueldo o rango salarial *</label>
                      <input className="form-control" required placeholder="$1.200.000 - $1.500.000" value={form.sueldoRango} onChange={(e) => setForm({ ...form, sueldoRango: e.target.value })} />
                    </div>
                    <div className="col-md-6 d-flex align-items-end">
                      <div className="form-check form-switch mb-2">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id="checkPublicada"
                          checked={form.publicada}
                          onChange={(e) => setForm({ ...form, publicada: e.target.checked })}
                        />
                        <label className="form-check-label fw-semibold" htmlFor="checkPublicada">
                          Publicar en el portal público
                        </label>
                      </div>
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold">Descripción *</label>
                      <textarea className="form-control" rows={2} required value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold">Funciones principales *</label>
                      <textarea className="form-control" rows={2} required value={form.funciones} onChange={(e) => setForm({ ...form, funciones: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold">Requisitos *</label>
                      <textarea className="form-control" rows={2} required value={form.requisitos} onChange={(e) => setForm({ ...form, requisitos: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold">Beneficios *</label>
                      <textarea className="form-control" rows={2} required value={form.beneficios} onChange={(e) => setForm({ ...form, beneficios: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)} disabled={saving}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Guardando...' : 'Guardar Oferta'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
