/**
 * Servicio de Integración con Google Calendar para AquaChile Psicolaboral
 * Soporta conexión real vía Google Identity Services (OAuth 2.0 en navegador)
 * con respaldo local en localStorage cuando no hay sesión Google activa.
 */

const STORAGE_CALENDAR_KEY = 'aquachile_calendar_events_db';
const TOKEN_STORAGE_KEY = 'aquachile_gcal_access_token';
const TOKEN_EXP_STORAGE_KEY = 'aquachile_gcal_token_exp';
const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/gmail.send',
].join(' ');

const getClientId = () => import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID || '';

export const getGoogleAccessToken = () => {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const exp = Number(sessionStorage.getItem(TOKEN_EXP_STORAGE_KEY) || 0);
    if (!token || Date.now() >= exp) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(TOKEN_EXP_STORAGE_KEY);
      return null;
    }
    return token;
  } catch {
    return null;
  }
};
const getStoredGoogleToken = getGoogleAccessToken;

const saveGoogleToken = (token, expiresInSec = 3500) => {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    sessionStorage.setItem(TOKEN_EXP_STORAGE_KEY, String(Date.now() + expiresInSec * 1000));
  } catch {
    // ignore storage errors
  }
};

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

// Generador de código aleatorio estilo Google Meet para respaldo local
const generarGoogleMeetLink = () => {
  const parte = (len) => Math.random().toString(36).substring(2, 2 + len);
  return `https://meet.google.com/${parte(3)}-${parte(4)}-${parte(3)}`;
};

export const calendarService = {
  isGoogleConfigured: () => Boolean(getClientId()),

  isGoogleConnected: () => Boolean(getStoredGoogleToken()),

  /**
   * Inicia flujo OAuth 2.0 en el navegador usando Google Identity Services.
   */
  conectarGoogleCalendar: () =>
    new Promise((resolve, reject) => {
      const clientId = getClientId();
      if (!clientId) {
        reject(new Error('Falta configurar VITE_GOOGLE_CALENDAR_CLIENT_ID en .env'));
        return;
      }
      if (typeof window === 'undefined' || !window.google?.accounts?.oauth2) {
        reject(new Error('El script de Google Identity Services aún no ha cargado. Recarga la página.'));
        return;
      }

      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GOOGLE_SCOPES,
        callback: (resp) => {
          if (resp?.error) {
            reject(new Error(resp.error_description || resp.error));
            return;
          }
          if (!resp?.access_token) {
            reject(new Error('Google no devolvió token de acceso.'));
            return;
          }
          saveGoogleToken(resp.access_token, Number(resp.expires_in || 3500));
          resolve(resp.access_token);
        },
      });

      tokenClient.requestAccessToken({ prompt: 'consent' });
    }),

  desconectarGoogleCalendar: () => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        sessionStorage.removeItem(TOKEN_EXP_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  },

  /**
   * Agenda una entrevista en Google Calendar real (si está conectado) o en respaldo local.
   */
  agendarEntrevista: async ({
    solicitudId,
    candidatoId,
    candidatoNombre,
    candidatoCorreo,
    cargoNombre,
    fechaHora,
    duracionMinutos = 45,
    psicologoNombre = 'Psicóloga Encargada AquaChile',
  }) => {
    const fechaInicio = fechaHora ? new Date(fechaHora) : new Date(Date.now() + 86400000);
    const fechaFin = new Date(fechaInicio.getTime() + duracionMinutos * 60000);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Santiago';

    const titulo = `Entrevista Psicolaboral: ${candidatoNombre} — ${cargoNombre}`;
    const descripcion = `Evaluación clínica y competencial para vacante en AquaChile.\nPsicólogo: ${psicologoNombre}\nCandidato: ${candidatoNombre} (${candidatoCorreo || 'Sin correo'})`;

    let meetLink = generarGoogleMeetLink();
    let eventId = `gcal_evt_${Date.now()}`;
    let htmlLink = null;
    let origen = 'local';

    const accessToken = getStoredGoogleToken();
    if (accessToken) {
      try {
        const body = {
          summary: titulo,
          description: descripcion,
          start: { dateTime: fechaInicio.toISOString(), timeZone },
          end: { dateTime: fechaFin.toISOString(), timeZone },
          conferenceData: {
            createRequest: {
              requestId: `aq-${Date.now()}`,
              conferenceSolutionKey: { type: 'hangoutsMeet' },
            },
          },
          ...(candidatoCorreo && candidatoCorreo.includes('@')
            ? { attendees: [{ email: candidatoCorreo }] }
            : {}),
        };

        const res = await fetch(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
          }
        );

        if (res.ok) {
          const created = await res.json();
          eventId = created.id || eventId;
          meetLink =
            created.hangoutLink ||
            created.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === 'video')?.uri ||
            meetLink;
          htmlLink = created.htmlLink || null;
          origen = 'google_calendar';
        } else {
          console.warn('Google Calendar API devolvió error, usando respaldo local:', await res.text());
        }
      } catch (err) {
        console.warn('No se pudo conectar a Google Calendar API, usando respaldo local:', err);
      }
    }

    const evento = {
      id: eventId,
      solicitudId: Number(solicitudId),
      candidatoId: Number(candidatoId),
      titulo,
      descripcion,
      candidatoNombre,
      candidatoCorreo,
      cargoNombre,
      fechaHoraInicio: fechaInicio.toISOString(),
      fechaHoraFin: fechaFin.toISOString(),
      fechaCorta: fechaInicio.toISOString().split('T')[0],
      horaCorta: fechaInicio.toTimeString().substring(0, 5),
      duracionMinutos,
      meetLink,
      htmlLink,
      origen,
      estado: 'CONFIRMADA',
      creadoEn: new Date().toISOString(),
    };

    const eventos = getEventsStore();
    const filtrados = eventos.filter((e) => Number(e.solicitudId) !== Number(solicitudId));
    filtrados.push(evento);
    saveEventsStore(filtrados);

    return evento;
  },

  getEventoPorSolicitud: async (solicitudId) => {
    const eventos = getEventsStore();
    const ev = eventos.find((e) => Number(e.solicitudId) === Number(solicitudId));
    return Promise.resolve(ev || null);
  },

  obtenerReunionesDelDia: async (fecha = null) => {
    const fechaFiltro = fecha || new Date().toISOString().split('T')[0];
    const locales = getEventsStore().filter((e) => e.fechaCorta === fechaFiltro);

    const accessToken = getStoredGoogleToken();
    if (!accessToken) {
      return locales;
    }

    try {
      const timeMin = `${fechaFiltro}T00:00:00Z`;
      const timeMax = `${fechaFiltro}T23:59:59Z`;
      const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
        timeMin
      )}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime`;

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return locales;

      const data = await res.json();
      const remotos = (data.items || []).map((ev) => {
        const startIso = ev.start?.dateTime || `${fechaFiltro}T09:00:00`;
        const d = new Date(startIso);
        return {
          id: ev.id,
          titulo: ev.summary || 'Reunión Google Calendar',
          fechaCorta: fechaFiltro,
          horaCorta: d.toTimeString().substring(0, 5),
          meetLink: ev.hangoutLink || ev.htmlLink || '',
          htmlLink: ev.htmlLink || null,
          origen: 'google_calendar',
          estado: 'CONFIRMADA',
        };
      });

      const ids = new Set(remotos.map((r) => r.id));
      return [...remotos, ...locales.filter((l) => !ids.has(l.id))];
    } catch {
      return locales;
    }
  },

  getAllEventos: async () => {
    return Promise.resolve(getEventsStore());
  },
};
