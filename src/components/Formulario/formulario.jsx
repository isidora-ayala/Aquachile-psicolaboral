import { useState, useEffect } from 'react';
import { candidatoService } from '../../services/candidatoService';
import { solicitudService } from '../../services/solicitudService';
import { googleDriveService } from '../../services/googleDriveService';
import { resendService } from '../../services/resendService';
import { cargos as mockCargos, familiasCargo as mockFamilias } from '../../data/mock';
import { cloudStorageService } from '../../services/cloudStorageService';
import { apiClient, getStoredToken } from '../../services/apiClient';

function FormularioCandidato({ onSuccess }) {
  const [cargos, setCargos] = useState(mockCargos);
  const [familias, setFamilias] = useState(mockFamilias);
  const [formData, setFormData] = useState({
    nombre: '',
    rut: '',
    correo: '',
    telefono: '',
    familiaCargoId: '',
    cargoId: '',
    aniosExperiencia: 2,
    cvFile: null
  });
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [infoPostulacion, setInfoPostulacion] = useState(null);

  useEffect(() => {
    if (!getStoredToken()) return;
    apiClient
      .getCargos()
      .then((lista) => {
        if (!Array.isArray(lista) || lista.length === 0) return;
        const cargosMapeados = lista.map((c) => ({
          id: c.id,
          nombre: c.nombre,
          familiaCargoId: c.familiaId || c.familia?.id || 1,
        }));
        const famMap = new Map();
        lista.forEach((c) => {
          const fId = c.familiaId || c.familia?.id;
          const fNombre = c.familia?.nombre;
          if (fId && fNombre && !famMap.has(fId)) {
            famMap.set(fId, { id: fId, nombre: fNombre });
          }
        });
        setCargos(cargosMapeados);
        if (famMap.size > 0) {
          setFamilias(Array.from(famMap.values()));
        }
      })
      .catch(() => {
        // Mantiene cargos mock si no responde
      });
  }, []);

  // Cargos filtrados según la familia seleccionada
  const cargosFiltrados = formData.familiaCargoId
    ? cargos.filter(c => c.familiaCargoId === Number(formData.familiaCargoId))
    : cargos;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'familiaCargoId') {
      setFormData(prev => ({ ...prev, familiaCargoId: value, cargoId: '' }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setFormData(prev => ({ ...prev, cvFile: file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const cargoSeleccionado = cargos.find(c => c.id === Number(formData.cargoId));
      const cvNombre = formData.cvFile ? formData.cvFile.name : `CV_${formData.nombre.replace(/\s+/g, '_')}.pdf`;

      // 1. Crear Candidato
      const nuevoCandidato = await candidatoService.create({
        nombre: formData.nombre,
        rut: formData.rut,
        correo: formData.correo,
        telefono: formData.telefono,
        cargoId: Number(formData.cargoId),
        aniosExperiencia: Number(formData.aniosExperiencia) || 2,
        cvNombre
      });

      // 2. Crear Solicitud vinculada
      const nuevaSolicitud = await solicitudService.create({
        candidatoId: nuevoCandidato.id,
        cargoId: Number(formData.cargoId),
        estado: 'Pendiente', // Bandeja de entrada / Solicitudes
        observaciones: 'Postulación ingresada vía Formulario Web'
      });
      const nombreFamilia =
          familias.find(f => f.id === Number(formData.familiaCargoId))?.nombre || 'General';

      const carpetaExpediente = await cloudStorageService.provisionarExpedienteCandidato({
        candidato: nuevoCandidato,
        solicitud: nuevaSolicitud,
        cargoNombre: cargoSeleccionado?.nombre || 'Cargo Operativo',
        familiaCargo: nombreFamilia,
        cvFile: formData.cvFile
      });

      // 3. Etapa 1: Google Drive Service (Crea Carpeta Digital + Guarda CV)
      const carpetaDrive = await googleDriveService.crearCarpetaCandidato({
        candidatoId: nuevoCandidato.id,
        candidatoNombre: nuevoCandidato.nombre,
        cargoNombre: cargoSeleccionado?.nombre || 'Cargo Operativo'
      });
      await googleDriveService.guardarCV({
        candidatoId: nuevoCandidato.id,
        candidatoNombre: nuevoCandidato.nombre,
        archivoNombre: cvNombre
      });

      // 4. Etapa 1: Resend Service (Notifica por correo a la Psicóloga)
      await resendService.notificarNuevaPostulacion({
        candidatoNombre: nuevoCandidato.nombre,
        cargoNombre: cargoSeleccionado?.nombre || 'Cargo Operativo',
        driveUrl: carpetaDrive.driveUrl,
        cvNombre
      });

      setInfoPostulacion({
        candidato: nuevoCandidato,
        solicitud: nuevaSolicitud,
        driveUrl: carpetaDrive.driveUrl
      });
      setEnviado(true);
      setFormData({
        nombre: '',
        rut: '',
        correo: '',
        telefono: '',
        familiaCargoId: '',
        cargoId: '',
        aniosExperiencia: 2,
        cvFile: null
      });
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Error al registrar postulación y ejecutar Etapa 1:', err);
      alert(err?.message || 'No se pudo registrar el candidato. Verifica que el RUT no esté duplicado.');
    } finally {
      setLoading(false);
    }
  };

  if (enviado) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: 'var(--success-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1rem',
          fontSize: '2rem',
          color: 'var(--success)'
        }}>
          ✓
        </div>
        <h3 style={{ color: 'var(--navy-900)', fontWeight: 700 }}>¡Postulación Registrada Exitosamente!</h3>
        <p style={{ color: 'var(--gray-600)', margin: '0.5rem 0 1rem' }}>
          La información ha sido procesada conforme al flujo de reclutamiento de AquaChile.
        </p>

        <div style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          padding: '1rem',
          textAlign: 'left',
          maxWidth: '480px',
          margin: '0 auto 1.5rem',
          fontSize: '0.9rem'
        }}>
          <div className="mb-2"><strong>Flujo automático ejecutado:</strong></div>
          <div style={{ color: '#16a34a' }}>✓ Candidato y Solicitud creados en sistema</div>
          <div style={{ color: '#16a34a' }}>✓ Carpeta digital creada en Google Drive</div>
          <div style={{ color: '#16a34a' }}>✓ Notificación de alerta enviada al correo de la Psicóloga</div>
        </div>

        <button
          className="btn-primary"
          onClick={() => setEnviado(false)}
          style={{ padding: '0.75rem 2rem' }}
        >
          Registrar otra postulación
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Nombre */}
      <div>
        <label className="form-label" htmlFor="nombre">Nombre Completo</label>
        <input
          type="text"
          id="nombre"
          name="nombre"
          className="form-control"
          value={formData.nombre}
          onChange={handleChange}
          placeholder="Ej: Juan Pérez"
          required
        />
      </div>

      {/* RUT */}
      <div>
        <label className="form-label" htmlFor="rut">RUT</label>
        <input
          type="text"
          id="rut"
          name="rut"
          className="form-control"
          value={formData.rut}
          onChange={handleChange}
          placeholder="Ej: 18.234.567-8"
          minLength={7}
          required
        />
      </div>

      {/* Correo */}
      <div>
        <label className="form-label" htmlFor="correo">Correo Electrónico</label>
        <input
          type="email"
          id="correo"
          name="correo"
          className="form-control"
          value={formData.correo}
          onChange={handleChange}
          placeholder="correo@ejemplo.cl"
          required
        />
      </div>

      {/* Teléfono */}
      <div>
        <label className="form-label" htmlFor="telefono">Teléfono</label>
        <input
          type="tel"
          id="telefono"
          name="telefono"
          className="form-control"
          value={formData.telefono}
          onChange={handleChange}
          placeholder="+56 9 XXXX XXXX"
          required
        />
      </div>

      {/* Años de Experiencia */}
      <div>
        <label className="form-label" htmlFor="aniosExperiencia">Años de Experiencia Laboral</label>
        <input
          type="number"
          id="aniosExperiencia"
          name="aniosExperiencia"
          className="form-control"
          min="0"
          max="40"
          value={formData.aniosExperiencia}
          onChange={handleChange}
          required
        />
      </div>

      {/* Familia de cargo */}
      <div>
        <label className="form-label" htmlFor="familiaCargoId">Área de Interés</label>
        <select
          id="familiaCargoId"
          name="familiaCargoId"
          className="form-select"
          value={formData.familiaCargoId}
          onChange={handleChange}
          required
        >
          <option value="">Seleccionar área</option>
          {familias.map(f => (
            <option key={f.id} value={f.id}>{f.nombre}</option>
          ))}
        </select>
      </div>

      {/* Cargo */}
      <div>
        <label className="form-label" htmlFor="cargoId">Cargo al que Postula</label>
        <select
          id="cargoId"
          name="cargoId"
          className="form-select"
          value={formData.cargoId}
          onChange={handleChange}
          required
          disabled={!formData.familiaCargoId}
        >
          <option value="">
            {formData.familiaCargoId ? 'Seleccionar cargo' : 'Primero seleccione un área'}
          </option>
          {cargosFiltrados.map(c => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>
      </div>

      {/* CV */}
      <div>
        <label className="form-label" htmlFor="cvFile">Curriculum Vitae (PDF/Word)</label>
        <input
          type="file"
          id="cvFile"
          name="cvFile"
          className="form-control"
          accept=".pdf,.doc,.docx"
          onChange={handleFileChange}
        />
      </div>

      <button
        type="submit"
        className="btn-primary"
        disabled={loading}
        style={{ marginTop: '0.5rem', padding: '0.875rem', width: '100%' }}
      >
        {loading ? 'Procesando en Google Drive y enviando...' : 'Enviar Postulación'}
      </button>
    </form>
  );
}

export default FormularioCandidato;
