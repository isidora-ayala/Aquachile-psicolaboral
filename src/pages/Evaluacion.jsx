import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { evaluacionService } from '../services/evaluacionService';
import { solicitudService } from '../services/solicitudService';
import { candidatoService } from '../services/candidatoService';
import { iaService } from '../services/iaService';
import { googleDriveService } from '../services/googleDriveService';
import { resendService } from '../services/resendService';
import { calendarService } from '../services/calendarService';
import { formatDateDDMMYYYY, formatDateISO, getEstadoBadgeClass, getEstadoLabel } from '../utils/helpers';

export default function Evaluacion() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [solicitud, setSolicitud] = useState(null);
  const [candidato, setCandidato] = useState(null);
  const [informePrevio, setInformePrevio] = useState(null);
  const [evaluacion, setEvaluacion] = useState(null);
  const [tabActiva, setTabActiva] = useState('previo'); // 'previo' o 'final'

  const [formData, setFormData] = useState({
    fechaEvaluacion: formatDateISO(new Date()),
    resultado: '',
    observaciones: '',
    categoria: 'RECOMENDADO',
    notasEntrevista: ''
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [procesandoIA, setProcesandoIA] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [sol, ev] = await Promise.all([
          solicitudService.getById(id),
          evaluacionService.getBySolicitudId(id)
        ]);
        setSolicitud(sol);

        if (sol) {
          const cand = await candidatoService.getById(sol.candidatoId);
          setCandidato(cand);
          if (cand) {
            // Generar informe previo a la entrevista con IA
            const previo = iaService.generarInformePrevio(cand, sol);
            setInformePrevio(previo);
          }
        }

        if (ev) {
          setEvaluacion(ev);
          setFormData({
            fechaEvaluacion: ev.fechaEvaluacion || formatDateISO(new Date()),
            resultado: ev.resultado || '',
            observaciones: ev.observaciones || '',
            categoria: ev.categoria || 'RECOMENDADO',
            notasEntrevista: ev.notasEntrevista || ''
          });
        }
      } catch (error) {
        console.error('Error al cargar evaluación:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleGenerarConIA = async () => {
    try {
      setProcesandoIA(true);
      const resIA = await iaService.generarInformePsicolaboral({
        candidatoNombre: solicitud.candidatoNombre,
        cargoNombre: solicitud.cargoNombre,
        familiaCargo: solicitud.familiaCargo,
        notasEntrevista: formData.notasEntrevista
      });

      setFormData(prev => ({
        ...prev,
        resultado: resIA.resultado,
        observaciones: resIA.observaciones,
        categoria: resIA.categoria
      }));
    } catch (err) {
      console.error('Error al generar con IA:', err);
    } finally {
      setProcesandoIA(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // 1. Guardar evaluación en el sistema local
      await evaluacionService.createOrUpdate(id, formData, true);

      // 2. Etapa 5: Guardar Informe_Final.docx en Google Drive
      const archivoDocx = await googleDriveService.guardarInformeFinal({
        candidatoId: solicitud.candidatoId,
        candidatoNombre: solicitud.candidatoNombre,
        cargoNombre: solicitud.cargoNombre,
        categoria: formData.categoria,
        evaluacionData: formData
      });

      // 3. Etapa 5: Enviar informe por correo al Analista de Atracción del Talento
      const mailRes = await resendService.enviarInformeFinalAlAnalista({
        candidatoNombre: solicitud.candidatoNombre,
        cargoNombre: solicitud.cargoNombre,
        categoria: formData.categoria,
        resumenResultado: formData.resultado,
        driveInformeUrl: archivoDocx.url
      });

      // 4. Actualizar estado de la solicitud a Finalizada en Supabase/local
      await solicitudService.cambiarEstado(id, 'Finalizada');

      const esReal = archivoDocx?.origen === 'google_drive' || mailRes?.data?.mode === 'gmail_api';
      setMensajeExito(
        esReal
          ? '¡Evaluación guardada con éxito! Informe creado en Google Drive real y enviado por Gmail real.'
          : '¡Evaluación guardada con éxito! (Conecta Google para subir el informe a Drive real y enviarlo por Gmail).'
      );
      setTimeout(() => {
        navigate('/solicitudes');
      }, 1500);
    } catch (error) {
      console.error('Error al guardar evaluación y cerrar Etapa 5:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
        <div className="container-fluid text-center p-5">
          <div className="spinner-border text-primary mb-2" role="status" />
          <p className="text-muted">Cargando expediente e Informe Previo IA...</p>
        </div>
    );
  }

  if (!solicitud) {
    return (
        <div className="container-fluid text-center py-5">
          <h4>Solicitud no encontrada</h4>
          <Link to="/solicitudes" className="btn btn-primary mt-2">Volver al Tablero</Link>
        </div>
    );
  }

  return (
      <div className="container-fluid">
        {/* Encabezado */}
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-3 gap-2">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <h1 className="page-title mb-0">Evaluación Psicolaboral</h1>
              <span className={`badge ${getEstadoBadgeClass(solicitud.estado)}`}>
              {getEstadoLabel(solicitud.estado)}
            </span>
            </div>
            <p className="page-subtitle mb-0">
              Candidato: <strong>{solicitud.candidatoNombre}</strong> — Cargo: <strong>{solicitud.cargoNombre}</strong>
            </p>
          </div>
          <div className="d-flex gap-2">
            {calendarService.isGoogleConfigured() && !calendarService.isGoogleConnected() && (
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={async () => {
                  try {
                    await calendarService.conectarGoogleCalendar();
                    setMensajeExito('Google conectado (Drive + Gmail + Calendar listos).');
                  } catch (err) {
                    alert(err.message || 'No se pudo conectar Google.');
                  }
                }}
              >
                <i className="bi bi-google text-danger me-1" /> Conectar Google
              </button>
            )}
            <Link to="/solicitudes" className="btn btn-secondary">
              <i className="bi bi-arrow-left me-1" /> Volver al Tablero
            </Link>
          </div>
        </div>

        {mensajeExito && (
            <div className="alert alert-success d-flex align-items-center mb-3" role="alert">
              <i className="bi bi-check-circle-fill me-2 fs-5" />
              <div>{mensajeExito}</div>
            </div>
        )}

        {/* Navegación por pestañas: Previo a la entrevista vs Informe de Evaluación */}
        <ul className="nav nav-pills mb-4 gap-2">
          <li className="nav-item">
            <button
                type="button"
                className={`nav-link ${tabActiva === 'previo' ? 'active' : 'bg-white border'}`}
                onClick={() => setTabActiva('previo')}
            >
              <i className="bi bi-file-earmark-person me-2 text-primary" />
              1. Informe Previo a la Entrevista (Briefing IA)
            </button>
          </li>
          <li className="nav-item">
            <button
                type="button"
                className={`nav-link ${tabActiva === 'final' ? 'active' : 'bg-white border'}`}
                onClick={() => setTabActiva('final')}
            >
              <i className="bi bi-clipboard2-check me-2 text-success" />
              2. Realizar Entrevista y Redactar Informe Final
            </button>
          </li>
        </ul>

        {/* PESTAÑA 1: INFORME PREVIO A LA ENTREVISTA (BRIEFING IA) */}
        {tabActiva === 'previo' && informePrevio && (
            <div className="row g-4">
              <div className="col-12 col-lg-8">
                <div className="card border-0 shadow-sm mb-4">
                  <div className="card-header bg-primary text-white py-3 d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 fw-bold">
                      <i className="bi bi-robot me-2" />
                      Informe Previo a la Entrevista (Generado por IA)
                    </h5>
                    <span className="badge bg-warning text-dark fs-6">
                  Compatibilidad: {informePrevio.scoreIA}%
                </span>
                  </div>
                  <div className="card-body p-4">
                    {/* 1. ¿Quién es el candidato? */}
                    <div className="mb-4">
                      <h6 className="fw-bold text-primary">
                        <i className="bi bi-person-badge me-2" />
                        1. ¿Quién es el Candidato?
                      </h6>
                      <p className="p-3 bg-light rounded text-dark mb-0" style={{ lineHeight: '1.6' }}>
                        {informePrevio.quienEs}
                      </p>
                    </div>

                    {/* 2. ¿Por qué fue elegido como el mejor candidato para este cargo? */}
                    <div className="mb-4">
                      <h6 className="fw-bold text-success">
                        <i className="bi bi-award me-2" />
                        2. ¿Por qué fue pre-seleccionado para este cargo?
                      </h6>
                      <div className="p-3 bg-success-subtle border border-success rounded text-dark">
                        <p className="mb-2"><strong>Clasificación:</strong> {informePrevio.recomendacionIA}</p>
                        <p className="mb-0" style={{ lineHeight: '1.6' }}>{informePrevio.porQueFueElegido}</p>
                      </div>
                    </div>

                    {/* 3. Preguntas clave sugeridas para el psicólogo */}
                    <div className="mb-4">
                      <h6 className="fw-bold text-dark">
                        <i className="bi bi-patch-question me-2 text-warning" />
                        3. Preguntas Clínico-Técnicas Sugeridas para la Entrevista
                      </h6>
                      <ul className="list-group">
                        {informePrevio.preguntasSugeridas.map((preg, idx) => (
                            <li key={idx} className="list-group-item d-flex align-items-start gap-2">
                              <span className="badge bg-primary rounded-pill mt-1">{idx + 1}</span>
                              <span>{preg}</span>
                            </li>
                        ))}
                      </ul>
                    </div>

                    <div className="d-flex justify-content-end">
                      <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => setTabActiva('final')}
                      >
                        Proceder a Entrevistar al Candidato <i className="bi bi-arrow-right ms-1" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-4">
                <div className="card border-0 shadow-sm">
                  <div className="card-header bg-white py-3 fw-bold">
                    <i className="bi bi-folder-check text-warning me-2" />
                    Carpeta Digital (Google Drive)
                  </div>
                  {/* AGREGADO: Se reemplazó el card-body estático para mostrar la carpeta individual del candidato, su ruta, enlace y ficha JSON */}
                  <div className="card-body">
                    <div className="mb-3 p-2 bg-light rounded border small">
                      <div className="fw-bold text-dark">
                        <i className="bi bi-folder2-open text-warning me-1" />
                        {candidato?.carpetaNombre || 'Expediente Candidato'}
                      </div>
                      <div className="text-muted text-break mt-1" style={{ fontSize: '11px' }}>
                        {candidato?.oneDriveFolder || 'GoogleDrive/AquaChile (aquachile548@gmail.com)'}
                      </div>
                      <div className="mt-2">
                        <a
                            href={candidato?.carpetaUrl || 'https://drive.google.com/drive/u/0/my-drive?authuser=aquachile548@gmail.com'}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm btn-outline-primary w-100"
                        >
                          <i className="bi bi-box-arrow-up-right me-1" />
                          Abrir Drive (aquachile548@gmail.com)
                        </a>
                      </div>
                    </div>

                    <ul className="list-unstyled mb-0 d-flex flex-column gap-2 small">
                      <li className="p-2 border rounded d-flex justify-content-between align-items-center">
                        <a
                          href={`/cvs/${informePrevio.cvNombre}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-decoration-none text-dark d-flex align-items-center"
                          title="Clic para ver o descargar el CV"
                        >
                          <i className="bi bi-file-earmark-pdf text-danger me-2 fs-6" />
                          <span className="fw-500">{informePrevio.cvNombre}</span>
                        </a>
                        <a
                          href={`/cvs/${informePrevio.cvNombre}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-xs btn-outline-danger py-0 px-2 small"
                          style={{ fontSize: '11px' }}
                        >
                          <i className="bi bi-eye me-1" /> Ver PDF
                        </a>
                      </li>
                      <li className="p-2 border rounded d-flex justify-content-between align-items-center">
                        <span><i className="bi bi-file-earmark-code text-info me-2" />ficha_candidato.json</span>
                        <span className="badge bg-light text-dark border">Datos</span>
                      </li>
                      <li className="p-2 border rounded d-flex justify-content-between align-items-center">
                        <span><i className="bi bi-file-earmark-word text-primary me-2" />Pauta_{solicitud.familiaCargo}.docx</span>
                        <span className="badge bg-secondary">Plantilla</span>
                      </li>
                    </ul>
                  </div>
                  {/* FIN AGREGADO */}
                </div>
              </div>
            </div>
        )}

        {/* PESTAÑA 2: REALIZAR ENTREVISTA Y REDACTAR INFORME FINAL */}
        {tabActiva === 'final' && (
            <div className="row g-4">
              <div className="col-12 col-lg-4">
                <div className="card shadow-sm border-0 mb-3">
                  <div className="card-header bg-white py-3 fw-bold">
                    <i className="bi bi-person-lines-fill me-2 text-primary" />
                    Resumen del Postulante
                  </div>
                  <div className="card-body small">
                    <p className="mb-1"><strong>Candidato:</strong> {solicitud.candidatoNombre}</p>
                    <p className="mb-1"><strong>Cargo:</strong> {solicitud.cargoNombre}</p>
                    <p className="mb-1"><strong>Familia:</strong> {solicitud.familiaCargo}</p>
                    <p className="mb-1"><strong>Fecha Solicitud:</strong> {formatDateDDMMYYYY(solicitud.fechaSolicitud)}</p>
                    <button
                        type="button"
                        className="btn btn-sm btn-link p-0 mt-2"
                        onClick={() => setTabActiva('previo')}
                    >
                      ← Ver Informe Previo de IA
                    </button>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-8">
                <div className="card shadow-sm border-0">
                  <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 fw-bold">
                      <i className="bi bi-clipboard2-check me-2 text-success" />
                      Informe Clínico de Evaluación Final
                    </h5>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-warning text-dark fw-bold"
                        onClick={handleGenerarConIA}
                        disabled={procesandoIA}
                    >
                      <i className="bi bi-robot me-1" />
                      {procesandoIA ? 'Redactando con IA...' : 'Asistente Copilot / IA'}
                    </button>
                  </div>
                  <div className="card-body p-4">
                    <form onSubmit={handleSubmit}>
                      <div className="row g-3">
                        <div className="col-12 col-md-6">
                          <label className="form-label fw-bold small">Fecha de Entrevista Clínica *</label>
                          <input
                              type="date"
                              className="form-control"
                              name="fechaEvaluacion"
                              value={formData.fechaEvaluacion}
                              onChange={handleChange}
                              required
                          />
                        </div>

                        <div className="col-12 col-md-6">
                          <label className="form-label fw-bold small">Categoría del Evaluado *</label>
                          <select
                              className="form-select fw-semibold"
                              name="categoria"
                              value={formData.categoria}
                              onChange={handleChange}
                              required
                          >
                            <option value="RECOMENDADO" className="text-success">✔ Recomendado</option>
                            <option value="RECOMENDADO_CON_OBSERVACIONES" className="text-warning">⚠ Recomendado con observaciones</option>
                            <option value="NO_RECOMENDADO" className="text-danger">✖ No recomendado</option>
                          </select>
                        </div>

                        <div className="col-12">
                          <label className="form-label fw-bold small">
                            Apuntes de Entrevista (o notas de Teams)
                          </label>
                          <textarea
                              className="form-control"
                              name="notasEntrevista"
                              rows="2"
                              value={formData.notasEntrevista}
                              onChange={handleChange}
                              placeholder="Escriba notas breves y presione 'Asistente Copilot / IA' para que redacte el informe completo..."
                          />
                        </div>

                        <div className="col-12">
                          <label className="form-label fw-bold small">Resultado / Síntesis Psicolaboral *</label>
                          <textarea
                              className="form-control"
                              name="resultado"
                              rows="4"
                              value={formData.resultado}
                              onChange={handleChange}
                              placeholder="Detalle del ajuste y competencias evaluadas..."
                              required
                          />
                        </div>

                        <div className="col-12">
                          <label className="form-label fw-bold small">Observaciones e Indicaciones</label>
                          <textarea
                              className="form-control"
                              name="observaciones"
                              rows="2"
                              value={formData.observaciones}
                              onChange={handleChange}
                              placeholder="Observaciones para la jefatura o inducción..."
                          />
                        </div>

                        <div className="col-12">
                          <div className="alert alert-info mb-2" style={{ fontSize: '0.85rem' }}>
                            <div className="fw-bold mb-1">
                              <i className="bi bi-robot me-1" />Criterios y limitaciones del apoyo IA
                            </div>
                            <ul className="mb-1 ps-3">
                              <li><strong>Criterios evaluados:</strong> competencias clave del cargo, años de experiencia declarados y notas de entrevista.</li>
                              <li><strong>Limitación:</strong> la IA entrega un apoyo orientativo y <strong>no toma decisiones automáticas</strong> de contratación o descarte.</li>
                            </ul>
                            <div className="form-check mt-2">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id="checkRevisionHumana"
                                required
                              />
                              <label className="form-check-label fw-semibold" htmlFor="checkRevisionHumana">
                                Confirmo revisión humana obligatoria: he validado este informe psicolaboral con criterio profesional.
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-2 border-top d-flex justify-content-end gap-2">
                        <Link to="/solicitudes" className="btn btn-outline-secondary">Cancelar</Link>
                        <button type="submit" className="btn btn-success px-4" disabled={saving}>
                          <i className="bi bi-send-check me-1" />
                          {saving ? 'Guardando...' : 'Finalizar y Enviar Informe'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}