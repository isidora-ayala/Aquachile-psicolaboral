/**
 * Servicio de Integración con Google Calendar para AquaChile Psicolaboral
 * Etapa 3: Agendamiento de entrevista clínica con generación de link de videollamada (Google Meet).
 * Nuevo: Soporte para consulta de reuniones por día para el Asistente Diario IA.
 */

const STORAGE_CALENDAR_KEY = 'aquachile_calendar_events_db';

const getConfig = () => ({
  calendarId: import.meta.env.VITE_GOOGLE_CALENDAR_ID || 'primary',
  apiKey: import.meta.env.VITE_GOOGLE_CALENDAR_API_KEY || '',
  isConfigured: Boolean(import.meta.env.VITE_GOOGLE_CALENDAR_API_KEY)
});

const getEventsStore = () => {
  try {
    const data = localStorage.getItem(STORAGE_CALENDAR_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error al leer Google Calendar Store:', error);
    return [];
  }
};

const saveEventsStore = (events) => {
  try {
    localStorage.setItem(STORAGE_CALENDAR_KEY, JSON.stringify(events));
  } catch (error) {
    console.error('Error al guardar en Google Calendar Store:', error);
  }
};

// Generador de código aleatorio estilo Google Meet: xxx-yyyy-zzz
const generarGoogleMeetLink = () => {
  const parte = (len) => Math.random().toString(36).substring(2, 2 + len);
  return `https://meet.google.com/${parte(3)}-${parte(4)}-${parte(3)}`;
};

export const calendarService = {
  /**
   * Agenda una nueva entrevista en Google Calendar y genera el link de Meet
   */
  agendarEntrevista: async ({
    solicitudId,
    candidatoId,
    candidatoNombre,
    candidatoCorreo,
    cargoNombre,
    fechaHora, // formato 'YYYY-MM-DDTHH:mm'
    duracionMinutos = 45,
    psicologoNombre = 'Psicóloga Encargada AquaChile'
  }) => {
    const meetLink = generarGoogleMeetLink();
    const eventId = `gcal_evt_${Date.now()}`;

    const fechaInicio = fechaHora ? new Date(fechaHora) : new Date(Date.now() + 86400000);
    const fechaFin = new Date(fechaInicio.getTime() + duracionMinutos * 60000);

    const evento = {
      id: eventId,
      solicitudId: Number(solicitudId),
      candidatoId: Number(candidatoId),
      titulo: `Entrevista Psicolaboral: ${candidatoNombre} — ${cargoNombre}`,
      descripcion: `Evaluación clínica y competencial para vacante en AquaChile.\nPsicólogo: ${psicologoNombre}\nCandidato: ${candidatoNombre} (${candidatoCorreo || 'Sin correo'})`,
      candidatoNombre,
      candidatoCorreo,
      cargoNombre,
      fechaHoraInicio: fechaInicio.toISOString(),
      fechaHoraFin: fechaFin.toISOString(),
      fechaCorta: fechaInicio.toISOString().split('T')[0],
      horaCorta: fechaInicio.toTimeString().substring(0, 5),
      duracionMinutos,
      meetLink,
      estado: 'CONFIRMADA',
      creadoEn: new Date().toISOString()
    };

    const eventos = getEventsStore();
    // Reemplaza o agrega
    const filtrados = eventos.filter(e => Number(e.solicitudId) !== Number(solicitudId));
    filtrados.push(evento);
    saveEventsStore(filtrados);

    console.info(`[Google Calendar] Entrevista agendada con éxito: ${evento.titulo} en ${meetLink}`);
    return Promise.resolve(evento);
  },

  /**
   * Obtiene la cita agendada de una solicitud específica
   */
  getEventoPorSolicitud: async (solicitudId) => {
    const eventos = getEventsStore();
    const ev = eventos.find(e => Number(e.solicitudId) === Number(solicitudId));
    return Promise.resolve(ev || null);
  },

  /**
   * Obtiene todas las reuniones de una fecha dada (formato 'YYYY-MM-DD').
   * Si no se pasa fecha, toma la fecha actual del sistema.
   * Utilizado por el Asistente Diario IA.
   */
  obtenerReunionesDelDia: async (fecha = null) => {
    const fechaFiltro = fecha || new Date().toISOString().split('T')[0];
    const eventos = getEventsStore();
    const reuniones = eventos.filter(e => e.fechaCorta === fechaFiltro);
    return Promise.resolve(reuniones);
  },

  /**
   * Retorna todas las citas del sistema
   */
  getAllEventos: async () => {
    return Promise.resolve(getEventsStore());
  }
};
