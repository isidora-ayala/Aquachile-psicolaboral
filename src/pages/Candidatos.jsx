import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { candidatoService } from '../services/candidatoService';
import { iaService } from '../services/iaService';
import Formulario from '../components/Formulario/formulario';
import { cargos } from '../data/mock';

export default function Candidatos() {
  const [candidatos, setCandidatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [seleccionadoId, setSeleccionadoId] = useState(null);

  // Modal de edición rápida
  const [candidatoEditando, setCandidatoEditando] = useState(null);
  const [formEdit, setFormEdit] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    cargoId: '',
  });
  const [guardandoEdit, setGuardandoEdit] = useState(false);

  const cargarCandidatos = async () => {
    try {
      setLoading(true);
      const data = await candidatoService.getAll();
      const enriquecidos = data.map((c) => {
        const ia = iaService.calcularScoreCandidato
          ? iaService.calcularScoreCandidato(c, c.cargoPostula || '')
          : { score: Math.min(95, 55 + (Number(c.aniosExperiencia) || 2) * 5) };
        const estadoSol = c.solicitudes?.[0]?.estado || 'Pendiente';
        return {
          ...c,
          scoreIA: ia.score || 74,
          estadoProceso: estadoSol === 'En proceso' ? 'En_Proceso' : estadoSol,
        };
      });
      setCandidatos(enriquecidos);
      if (enriquecidos.length > 0) {
        setSeleccionadoId((prev) => prev || enriquecidos[0].id);
      }
    } catch (error) {
      console.error('Error al cargar candidatos:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarCandidatos();
    const handleActualizacion = () => cargarCandidatos();
    window.addEventListener('candidatos_actualizados', handleActualizacion);
    window.addEventListener('storage', handleActualizacion);
    return () => {
      window.removeEventListener('candidatos_actualizados', handleActualizacion);
      window.removeEventListener('storage', handleActualizacion);
    };
  }, []);

  const abrirEdicion = (c) => {
    setCandidatoEditando(c);
    setFormEdit({
      nombre: c.nombre || '',
      correo: c.correo || '',
      telefono: c.telefono || '',
      cargoId: c.cargoId || '',
    });
  };

  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!candidatoEditando) return;
    setGuardandoEdit(true);
    try {
      await candidatoService.update(candidatoEditando.id, {
        nombre: formEdit.nombre,
        correo: formEdit.correo,
        telefono: formEdit.telefono,
        cargoId: Number(formEdit.cargoId),
      });
      setCandidatoEditando(null);
      await cargarCandidatos();
    } catch (err) {
      console.error('Error al actualizar candidato:', err);
    } finally {
      setGuardandoEdit(false);
    }
  };

  const handleEliminar = async (c) => {
    if (!window.confirm(`¿Eliminar al candidato "${c.nombre}" (${c.rut || c.correo})? Esto permitirá volver a registrarlo.`)) return;
    try {
      await candidatoService.delete(c.id);
      if (seleccionadoId === c.id) setSeleccionadoId(null);
      await cargarCandidatos();
    } catch (err) {
      alert(err?.message || 'No se pudo eliminar el candidato.');
    }
  };

  const filtrados = useMemo(() => {
    return candidatos.filter((c) => {
      if (filtroEstado === 'en_proceso' && c.estadoProceso !== 'En_Proceso' && c.estadoProceso !== 'Pendiente') return false;
      if (filtroEstado === 'finalizados' && c.estadoProceso !== 'Finalizada') return false;
      if (filtroEstado === 'puntaje_70' && (c.scoreIA || 0) < 70) return false;
      const q = busqueda.toLowerCase().trim();
      if (!q) return true;
      return (
        (c.nombre && c.nombre.toLowerCase().includes(q)) ||
        (c.correo && c.correo.toLowerCase().includes(q)) ||
        (c.telefono && c.telefono.toLowerCase().includes(q)) ||
        (c.cargoPostula && c.cargoPostula.toLowerCase().includes(q))
      );
    });
  }, [candidatos, filtroEstado, busqueda]);

  const seleccionado = filtrados.find((c) => c.id === seleccionadoId) || filtrados[0] || null;

  const iniciales = (nombre = 'C') =>
    nombre
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <div className="container-fluid">
      {/* Cabecera */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h1 className="page-title mb-1">Candidatos</h1>
          <p className="page-subtitle mb-0">Gestión y registro de postulantes ({candidatos.length})</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <a
            href="https://drive.google.com/drive/u/0/my-drive?authuser=aquachile548@gmail.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline-secondary d-flex align-items-center gap-2"
            title="Abrir Google Drive de aquachile548@gmail.com"
          >
            <i className="bi bi-folder2-open text-warning" /> Abrir Drive
          </a>
          <button className="btn btn-primary d-flex align-items-center gap-2" onClick={() => setShowModal(true)}>
            <i className="bi bi-person-plus-fill" /> Nuevo Candidato
          </button>
        </div>
      </div>

      {/* Buscador + Filtros rápidos */}
      <div className="d-flex flex-wrap gap-2 align-items-center mb-4">
        <div className="input-group input-group-sm" style={{ maxWidth: '280px' }}>
          <span className="input-group-text bg-white border-end-0">
            <i className="bi bi-search text-muted" />
          </span>
          <input
            type="text"
            className="form-control border-start-0"
            placeholder="Buscar candidato..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="d-flex flex-wrap gap-2">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'en_proceso', label: 'En proceso' },
            { id: 'finalizados', label: 'Finalizados' },
            { id: 'puntaje_70', label: 'Puntaje 70+' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`btn btn-sm rounded-pill ${filtroEstado === f.id ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
              onClick={() => setFiltroEstado(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Maestro-Detalle */}
      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm" style={{ borderRadius: '12px' }}>
            <div className="card-body p-0">
              {loading ? (
                <div className="p-4 text-center text-muted">Cargando candidatos...</div>
              ) : filtrados.length === 0 ? (
                <div className="p-5 text-center text-muted">
                  <i className="bi bi-people fs-1 d-block mb-2" />
                  No se encontraron candidatos con esos filtros.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Candidato</th>
                        <th>Cargo</th>
                        <th>Estado</th>
                        <th>IA</th>
                        <th className="text-end">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtrados.map((c) => {
                        const activo = seleccionado?.id === c.id;
                        return (
                          <tr
                            key={c.id}
                            onClick={() => setSeleccionadoId(c.id)}
                            className={activo ? 'table-active' : ''}
                            style={{ cursor: 'pointer' }}
                          >
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <span
                                  className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
                                  style={{ width: '34px', height: '34px', fontSize: '0.75rem', backgroundColor: 'var(--salmon-500, #e95420)' }}
                                >
                                  {iniciales(c.nombre)}
                                </span>
                                <div>
                                  <div className="fw-bold text-dark small">{c.nombre}</div>
                                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>{c.aniosExperiencia} años exp.</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="badge bg-light text-dark border">{c.cargoPostula}</span>
                            </td>
                            <td>
                              <span className={`badge ${c.estadoProceso === 'Finalizada' ? 'bg-success' : c.estadoProceso === 'En_Proceso' ? 'bg-info text-dark' : 'bg-secondary'}`}>
                                {c.estadoProceso === 'En_Proceso' ? 'En Proceso' : c.estadoProceso}
                              </span>
                            </td>
                            <td className="fw-bold small">{c.scoreIA}</td>
                            <td className="text-end" onClick={(e) => e.stopPropagation()}>
                              <a
                                href={`/cvs/${c.cvNombre || `CV_${(c.nombre || 'Candidato').replace(/\s+/g, '_')}.pdf`}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-sm btn-outline-danger me-1"
                                title="Ver CV en PDF"
                              >
                                <i className="bi bi-file-earmark-pdf" />
                              </a>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => handleEliminar(c)}
                                title="Eliminar candidato"
                              >
                                <i className="bi bi-trash" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Panel Lateral de Detalle */}
        <div className="col-lg-5">
          {seleccionado ? (
            <div className="card border-0 shadow-sm sticky-top" style={{ top: '20px', borderRadius: '14px' }}>
              <div className="card-body p-4">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <span
                    className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
                    style={{ width: '52px', height: '52px', fontSize: '1.1rem', backgroundColor: 'var(--salmon-500, #e95420)' }}
                  >
                    {iniciales(seleccionado.nombre)}
                  </span>
                  <div className="min-w-0">
                    <h5 className="fw-bold mb-0 text-dark">{seleccionado.nombre}</h5>
                    <div className="small text-muted">{seleccionado.cargoPostula}</div>
                  </div>
                </div>

                <div className="d-flex flex-column gap-2 small mb-3">
                  <div><i className="bi bi-envelope text-muted me-2" />{seleccionado.correo || '-'}</div>
                  <div><i className="bi bi-telephone text-muted me-2" />{seleccionado.telefono || '-'}</div>
                  <div>
                    <i className="bi bi-folder2-open text-warning me-2" />
                    <a
                      href={seleccionado.carpetaUrl || 'https://drive.google.com/drive/u/0/my-drive?authuser=aquachile548@gmail.com'}
                      target="_blank"
                      rel="noreferrer"
                      className="text-decoration-none"
                    >
                      {seleccionado.carpetaNombre || 'Carpeta Drive'}
                    </a>
                  </div>
                  <div><i className="bi bi-calendar3 text-muted me-2" />Registrado el {seleccionado.fechaRegistro}</div>
                </div>

                <hr />

                <h6 className="fw-bold small text-uppercase text-muted mb-2">Línea de tiempo</h6>
                <ul className="list-unstyled small d-flex flex-column gap-2 mb-4">
                  <li>
                    <i className="bi bi-check-circle-fill text-success me-2" />
                    Registrado en sistema · {seleccionado.fechaRegistro}
                  </li>
                  <li>
                    <i className="bi bi-check-circle-fill text-success me-2" />
                    CV analizado con IA ({seleccionado.scoreIA}% afinidad)
                  </li>
                  <li>
                    <i className={`bi ${seleccionado.estadoProceso === 'Finalizada' ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted'} me-2`} />
                    Entrevista y evaluación: {seleccionado.estadoProceso === 'Finalizada' ? 'Finalizada' : 'Pendiente / En curso'}
                  </li>
                </ul>

                <div className="d-flex gap-2">
                  <Link to="/solicitudes" className="btn btn-primary flex-grow-1">
                    <i className="bi bi-calendar-plus me-1" /> Agendar entrevista
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => abrirEdicion(seleccionado)}
                  >
                    Editar
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="card border-0 shadow-sm p-4 text-center text-muted" style={{ borderRadius: '14px' }}>
              Selecciona un candidato para ver su detalle.
            </div>
          )}
        </div>
      </div>

      {/* Modal Nuevo Candidato */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-white border-bottom">
                <h5 className="modal-title fw-bold text-dark">Registrar Nuevo Candidato</h5>
                <button type="button" className="btn-close" aria-label="Cerrar" onClick={() => setShowModal(false)} />
              </div>
              <div className="modal-body p-4">
                <Formulario
                  onSuccess={() => {
                    setShowModal(false);
                    cargarCandidatos();
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edición Rápida */}
      {candidatoEditando && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-white border-bottom">
                <h5 className="modal-title fw-bold text-dark">Editar Candidato</h5>
                <button type="button" className="btn-close" aria-label="Cerrar" onClick={() => setCandidatoEditando(null)} />
              </div>
              <form onSubmit={handleGuardarEdicion}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Nombre completo</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formEdit.nombre}
                      onChange={(e) => setFormEdit((prev) => ({ ...prev, nombre: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Correo electrónico</label>
                    <input
                      type="email"
                      className="form-control"
                      value={formEdit.correo}
                      onChange={(e) => setFormEdit((prev) => ({ ...prev, correo: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Teléfono</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formEdit.telefono}
                      onChange={(e) => setFormEdit((prev) => ({ ...prev, telefono: e.target.value }))}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Cargo al que postula</label>
                    <select
                      className="form-select"
                      value={formEdit.cargoId}
                      onChange={(e) => setFormEdit((prev) => ({ ...prev, cargoId: e.target.value }))}
                      required
                    >
                      <option value="">Seleccione un cargo...</option>
                      {cargos.map((cargo) => (
                        <option key={cargo.id} value={cargo.id}>{cargo.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setCandidatoEditando(null)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={guardandoEdit}>
                    {guardandoEdit ? 'Guardando...' : 'Guardar cambios'}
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
