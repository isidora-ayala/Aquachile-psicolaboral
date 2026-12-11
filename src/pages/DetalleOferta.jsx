import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { resendService } from '../services/resendService';
import logo from '../assets/logoAquaChile.webp';

const MODALIDAD_LABELS = {
  PRESENCIAL: 'Presencial',
  HIBRIDA: 'Híbrida',
  REMOTA: 'Remota',
};

export default function DetalleOferta() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [oferta, setOferta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Formulario de postulación
  const [form, setForm] = useState({ nombre: '', rut: '', email: '', telefono: '', ciudad: '', experienciaAnios: 0, resumenPerfil: '' });
  const [cvFile, setCvFile] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .getOfertaPublica(id)
      .then(setOferta)
      .catch(() => setOferta(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResultado(null);

    if (!cvFile) {
      setError('Debe adjuntar su CV en formato PDF, DOC o DOCX (máx 5 MB).');
      return;
    }

    setEnviando(true);
    try {
      const fd = new FormData();
      fd.append('ofertaId', String(oferta.id));
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append('cv', cvFile);

      const res = await apiClient.enviarPostulacion(fd);
      await resendService.notificarNuevaPostulacion({
        candidatoNombre: form.nombre,
        cargoNombre: oferta.cargo,
        cvNombre: cvFile.name,
      }).catch(() => {});
      setResultado(res);
      setShowForm(false);
    } catch (err) {
      setError(err.message || 'Error al enviar la postulación.');
    } finally {
      setEnviando(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  if (!oferta) {
    return (
      <div className="text-center py-5" style={{ minHeight: '100vh' }}>
        <i className="bi bi-exclamation-circle" style={{ fontSize: '3rem', color: '#ccc' }} />
        <h4 className="mt-3">Oferta no encontrada</h4>
        <Link to="/portal" className="btn btn-outline-primary mt-3">Volver al portal</Link>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
      {/* Header */}
      <nav style={{ backgroundColor: 'var(--navy-900, #0a1628)', padding: '0.75rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Link to="/portal" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
          <img src={logo} alt="AquaChile" style={{ height: '32px' }} />
          <span style={{ color: '#fff', fontWeight: 700 }}>AquaChile</span>
        </Link>
        <Link to="/portal" className="btn btn-sm btn-outline-light"><i className="bi bi-arrow-left me-1" /> Volver al portal</Link>
      </nav>

      <div className="container py-4" style={{ maxWidth: '800px' }}>
        {/* Resultado exitoso */}
        {resultado && (
          <div className="alert alert-success shadow-sm" style={{ borderRadius: '12px' }}>
            <h5 className="fw-bold"><i className="bi bi-check-circle-fill me-2" />¡Postulación enviada con éxito!</h5>
            <p className="mb-1">Tu CV ha sido almacenado en una carpeta privada vinculada a esta postulación.</p>
            <p className="mb-0 text-muted" style={{ fontSize: '0.85rem' }}>
              Carpeta: <code>{resultado.postulacion?.carpetaPrivada}</code>
            </p>
            <Link to="/portal" className="btn btn-outline-success btn-sm mt-2">Ver más ofertas</Link>
          </div>
        )}

        {/* Detalle */}
        <div className="card border-0 shadow-sm" style={{ borderRadius: '14px' }}>
          <div className="card-body p-4">
            <h3 className="fw-bold mb-2" style={{ color: 'var(--navy-900, #0a1628)' }}>{oferta.cargo}</h3>
            <div className="d-flex flex-wrap gap-2 mb-3">
              <span className="badge" style={{ backgroundColor: 'var(--salmon-100, #fde8e0)', color: 'var(--salmon-700, #c43e14)' }}>{oferta.categoria}</span>
              <span className="badge bg-light text-dark"><i className="bi bi-geo-alt me-1" />{oferta.ubicacion}</span>
              <span className="badge bg-light text-dark"><i className="bi bi-laptop me-1" />{MODALIDAD_LABELS[oferta.modalidad]}</span>
              <span className="badge bg-light text-dark"><i className="bi bi-people me-1" />{oferta.cupos} cupo{oferta.cupos !== 1 ? 's' : ''}</span>
            </div>
            <div className="fw-bold mb-3" style={{ color: 'var(--teal-600, #0d9488)', fontSize: '1.1rem' }}>{oferta.sueldoRango}</div>

            <h6 className="fw-bold mt-3">Descripción</h6>
            <p>{oferta.descripcion}</p>
            <h6 className="fw-bold">Funciones principales</h6>
            <p>{oferta.funciones}</p>
            <h6 className="fw-bold">Requisitos</h6>
            <p>{oferta.requisitos}</p>
            <h6 className="fw-bold">Beneficios</h6>
            <p>{oferta.beneficios}</p>

            {!resultado && !showForm && (
              <button
                className="btn btn-lg w-100 mt-3"
                style={{ backgroundColor: 'var(--salmon-500, #e95420)', color: '#fff', fontWeight: 700, borderRadius: '10px' }}
                onClick={() => setShowForm(true)}
              >
                <i className="bi bi-send-fill me-2" />Postular a esta oferta
              </button>
            )}
          </div>
        </div>

        {/* Formulario de postulación */}
        {showForm && !resultado && (
          <div className="card border-0 shadow-sm mt-4" style={{ borderRadius: '14px' }}>
            <div className="card-body p-4">
              <h5 className="fw-bold mb-3"><i className="bi bi-person-plus-fill me-2" />Formulario de Postulación</h5>
              {error && <div className="alert alert-danger">{error}</div>}

              <form onSubmit={handleSubmit}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Nombre completo *</label>
                    <input name="nombre" className="form-control" required minLength={3} value={form.nombre} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">RUT *</label>
                    <input name="rut" className="form-control" required placeholder="12.345.678-9" value={form.rut} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Correo electrónico *</label>
                    <input name="email" type="email" className="form-control" required value={form.email} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Teléfono *</label>
                    <input name="telefono" className="form-control" required placeholder="+56 9 1234 5678" value={form.telefono} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Ciudad *</label>
                    <input name="ciudad" className="form-control" required value={form.ciudad} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Años de experiencia</label>
                    <input name="experienciaAnios" type="number" className="form-control" min={0} max={60} value={form.experienciaAnios} onChange={handleChange} />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Resumen profesional (opcional)</label>
                    <textarea name="resumenPerfil" className="form-control" rows={2} value={form.resumenPerfil} onChange={handleChange} />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Adjuntar CV (PDF, DOC o DOCX — máx 5 MB) *</label>
                    <input
                      type="file"
                      className="form-control"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => setCvFile(e.target.files[0] || null)}
                      required
                    />
                    {cvFile && (
                      <div className="mt-1 text-muted" style={{ fontSize: '0.8rem' }}>
                        <i className="bi bi-file-earmark-pdf me-1" />{cvFile.name} ({(cvFile.size / 1024).toFixed(0)} KB)
                      </div>
                    )}
                  </div>
                </div>

                <div className="d-flex gap-2 mt-4">
                  <button type="submit" className="btn flex-fill" style={{ backgroundColor: 'var(--salmon-500, #e95420)', color: '#fff', fontWeight: 700 }} disabled={enviando}>
                    {enviando ? <><span className="spinner-border spinner-border-sm me-2" />Enviando...</> : <><i className="bi bi-send-fill me-2" />Enviar postulación</>}
                  </button>
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowForm(false)} disabled={enviando}>
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
