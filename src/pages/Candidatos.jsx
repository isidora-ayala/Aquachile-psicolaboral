import { useState, useEffect } from 'react';
import { candidatoService } from '../services/candidatoService';
import Formulario from '../components/Formulario/formulario';
import { cargos } from '../data/mock';

export default function Candidatos() {
  const [candidatos, setCandidatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [busqueda, setBusqueda] = useState('');

  // Modal de edición rápida
  const [candidatoEditando, setCandidatoEditando] = useState(null);
  const [formEdit, setFormEdit] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    cargoId: ''
  });
  const [guardandoEdit, setGuardandoEdit] = useState(false);

  const cargarCandidatos = async () => {
    try {
      setLoading(true);
      const data = await candidatoService.getAll();
      setCandidatos(data);
    } catch (error) {
      console.error('Error al cargar candidatos:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarCandidatos();

    const handleActualizacion = () => {
      cargarCandidatos();
    };

    window.addEventListener('candidatos_actualizados', handleActualizacion);
    window.addEventListener('storage', handleActualizacion);

    return () => {
      window.removeEventListener('candidatos_actualizados', handleActualizacion);
      window.removeEventListener('storage', handleActualizacion);
    };
  }, []);

  // Abrir modal de edición rápida
  const abrirEdicion = (c) => {
    setCandidatoEditando(c);
    setFormEdit({
      nombre: c.nombre || '',
      correo: c.correo || '',
      telefono: c.telefono || '',
      cargoId: c.cargoId || ''
    });
  };

  // Guardar cambios rápidos
  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!candidatoEditando) return;

    setGuardandoEdit(true);
    try {
      await candidatoService.update(candidatoEditando.id, {
        nombre: formEdit.nombre,
        correo: formEdit.correo,
        telefono: formEdit.telefono,
        cargoId: Number(formEdit.cargoId)
      });
      setCandidatoEditando(null);
      await cargarCandidatos();
    } catch (err) {
      console.error('Error al actualizar candidato:', err);
    } finally {
      setGuardandoEdit(false);
    }
  };

  // Filtrado por buscador de texto
  const filtrados = candidatos.filter(c => {
    const q = busqueda.toLowerCase().trim();
    if (!q) return true;
    return (
      (c.nombre && c.nombre.toLowerCase().includes(q)) ||
      (c.correo && c.correo.toLowerCase().includes(q)) ||
      (c.telefono && c.telefono.toLowerCase().includes(q)) ||
      (c.cargoPostula && c.cargoPostula.toLowerCase().includes(q))
    );
  });

  return (
    <div className="container-fluid">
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
            <i className="bi bi-folder2-open text-warning" /> Abrir Drive AquaChile
          </a>
          <button className="btn btn-primary d-flex align-items-center gap-2" onClick={() => setShowModal(true)}>
            <i className="bi bi-person-plus-fill" /> Nuevo Candidato
          </button>
        </div>
      </div>

      {/* Barra de Búsqueda por Texto */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body py-3">
          <div className="input-group">
            <span className="input-group-text bg-white border-end-0">
              <i className="bi bi-search text-muted" />
            </span>
            <input
              type="text"
              className="form-control border-start-0"
              placeholder="Buscar candidato por nombre, correo, teléfono o cargo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            {busqueda && (
              <button
                className="btn btn-outline-secondary border-start-0"
                type="button"
                onClick={() => setBusqueda('')}
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabla de Candidatos */}
      <div className="card border-0 shadow-sm">
        <div className="card-body p-0">
          {loading ? (
            <div className="p-4 text-center">
              <p className="text-muted">Cargando candidatos...</p>
            </div>
          ) : filtrados.length > 0 ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Nombre</th>
                    <th>Contacto</th>
                    <th>Cargo Postula</th>
                    <th>Familia</th>
                    <th>Carpeta</th>
                    <th>Exp. (Años)</th>
                    <th>Fecha Registro</th>
                    <th className="text-end">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map(c => (
                    <tr key={c.id}>
                      <td className="fw-bold text-dark">{c.nombre}</td>
                      <td>
                        <div className="small text-muted"><i className="bi bi-envelope me-1" />{c.correo}</div>
                        <div className="small text-muted"><i className="bi bi-telephone me-1" />{c.telefono}</div>
                      </td>
                      <td>
                        <span className="badge bg-light text-dark border">
                          {c.cargoPostula}
                        </span>
                      </td>
                      <td><span className="badge bg-secondary-subtle text-secondary">{c.familiaCargo}</span></td>
                      <td>
                        {c.carpetaUrl ? (
                            <a
                                href={c.carpetaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="small text-decoration-none d-inline-flex align-items-center gap-1"
                                title={c.oneDriveFolder || c.carpetaNombre}
                            >
                              <i className="bi bi-folder2-open text-warning" />
                              <span>{c.carpetaNombre}</span>
                            </a>
                        ) : (
                            <span className="small text-muted">
      <i className="bi bi-folder me-1" />
                              {c.carpetaNombre || 'Sin carpeta'}
    </span>
                        )}
                      </td>
                      <td>{c.aniosExperiencia} años</td>
                      <td className="small text-muted">{c.fechaRegistro}</td>
                      <td className="text-end">
                        <a
                          href={`/cvs/${c.cvNombre || `CV_${(c.nombre || 'Candidato').replace(/\s+/g, '_')}.pdf`}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm btn-outline-danger me-1"
                          title="Ver Curriculum Vitae en PDF"
                        >
                          <i className="bi bi-file-earmark-pdf" /> CV
                        </a>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => abrirEdicion(c)}
                        >
                          <i className="bi bi-pencil-square me-1" /> Editar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state p-5 text-center">
              <i className="bi bi-person-x fs-1 text-muted mb-2" />
              <p className="empty-state-title fw-bold">No se encontraron candidatos</p>
              <p className="empty-state-text text-muted">
                {busqueda ? 'No hay resultados que coincidan con la búsqueda.' : 'Comience registrando un nuevo candidato.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* MODAL NUEVO CANDIDATO */}
      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', overflowY: 'auto' }} tabIndex="-1">
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content shadow">
              <div className="modal-header bg-white border-bottom">
                <h5 className="modal-title fs-6 fw-bold text-dark">
                  <i className="bi bi-person-plus me-2 text-primary" />
                  Registrar Nuevo Candidato
                </h5>
                <button type="button" className="btn-close" aria-label="Cerrar" onClick={() => setShowModal(false)} />
              </div>
              <div className="modal-body p-4" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                <Formulario onSuccess={() => {
                  cargarCandidatos();
                  setShowModal(false);
                }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDICIÓN RÁPIDA (ITEM 4) */}
      {candidatoEditando && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header bg-dark text-white">
                <h5 className="modal-title fs-6 fw-bold">
                  <i className="bi bi-pencil-square me-2" />
                  Edición Rápida de Candidato #{candidatoEditando.id}
                </h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setCandidatoEditando(null)} />
              </div>
              <form onSubmit={handleGuardarEdicion}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Nombre Completo</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formEdit.nombre}
                      onChange={(e) => setFormEdit(prev => ({ ...prev, nombre: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Correo Electrónico</label>
                    <input
                      type="email"
                      className="form-control"
                      value={formEdit.correo}
                      onChange={(e) => setFormEdit(prev => ({ ...prev, correo: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Teléfono</label>
                    <input
                      type="tel"
                      className="form-control"
                      value={formEdit.telefono}
                      onChange={(e) => setFormEdit(prev => ({ ...prev, telefono: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Cargo</label>
                    <select
                      className="form-select"
                      value={formEdit.cargoId}
                      onChange={(e) => setFormEdit(prev => ({ ...prev, cargoId: e.target.value }))}
                      required
                    >
                      <option value="">Seleccionar cargo</option>
                      {cargos.map(c => (
                        <option key={c.id} value={c.id}>{c.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setCandidatoEditando(null)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={guardandoEdit}>
                    {guardandoEdit ? 'Guardando...' : 'Guardar Cambios'}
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
