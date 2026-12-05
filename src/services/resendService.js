import { Resend } from "resend";
import { template } from "../templates";
import { getGoogleAccessToken } from "./calendarService";

// Instanciamos el cliente oficial de Resend usando la variable inyectada por vite.config.js
// y el proxy /resend-api configurado para evitar errores de CORS en el navegador.
const resendApiKey = (typeof process !== 'undefined' && process.env?.RESEND_API_KEY) || import.meta.env?.VITE_RESEND_API_KEY || '';

// Inicializamos el cliente oficial de Resend (según la pauta de las imágenes del profesor)
let resendClient = null;
try {
  if (resendApiKey) {
    resendClient = new Resend(resendApiKey);
  }
} catch (e) {
  console.warn('[Resend SDK] Inicialización estándar en cliente:', e);
}

/**
 * Función oficial requerida por el profesor (Parte 6 de 9)
 * Exporta enviarPostulacion() con { data } o { error }
 */
const DEFAULT_AQUACHILE_EMAIL = 'aquachile548@gmail.com';

export async function enviarPostulacion(destinatarioPersonalizado = null) {
  const correoDestino = destinatarioPersonalizado ||
    (typeof process !== 'undefined' && process.env?.CORREO_PRUEBA) ||
    DEFAULT_AQUACHILE_EMAIL;

  try {
    // Si tenemos el cliente oficial de Resend disponible
    if (resendClient) {
      const { data, error } = await resendClient.emails.send({
        from: "AquaChile <onboarding@resend.dev>",
        to: [correoDestino],
        subject: "Confirmación de postulación - AquaChile",
        html: template,
      });

      if (error) {
        console.warn('[Resend SDK] Error en emails.send:', error);
        // Fallback a través del proxy /resend-api configurado en vite.config.js para evitar CORS
        return await enviarViaProxy({ to: correoDestino, html: template });
      }

      registrarEnOutbox({
        id: data?.id || `resend_${Date.now()}`,
        to: correoDestino,
        from: "AquaChile <onboarding@resend.dev>",
        subject: "Confirmación de postulación - AquaChile",
        html: template,
        fechaEnvio: new Date().toISOString(),
        categoria: 'POSTULACION_OFICIAL'
      });

      return { data };
    }

    // Fallback a fetch directo mediante proxy
    return await enviarViaProxy({ to: correoDestino, html: template });
  } catch (error) {
    console.error("[Resend] Excepción al enviar postulación:", error);
    return { error };
  }
}

/**
 * Envío HTTP vía proxy Vite (/resend-api) para garantizar funcionamiento 100% libre de CORS
 */
function encodeBase64UrlUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function enviarViaGmailApi({ to, subject, html, categoria = 'GMAIL_API' }) {
  const token = getGoogleAccessToken();
  if (!token) return null;

  const destino = Array.isArray(to) ? to.join(', ') : to;
  const subjectEncoded = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
  const rawEmail = [
    `To: ${destino}`,
    `Subject: ${subjectEncoded}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    '',
    html,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodeBase64UrlUtf8(rawEmail) }),
  });

  if (!res.ok) {
    console.warn('Gmail API devolvió error:', await res.text());
    return null;
  }

  const json = await res.json();
  registrarEnOutbox({
    id: json?.id || `gmail_${Date.now()}`,
    to: destino,
    from: DEFAULT_AQUACHILE_EMAIL,
    subject,
    html,
    fechaEnvio: new Date().toISOString(),
    categoria: `${categoria}_GMAIL`,
  });

  return { data: { ...json, mode: 'gmail_api' } };
}

async function enviarViaProxy({ to, html, subject = "Confirmación de postulación - AquaChile", categoria = 'POSTULACION_PROXY' }) {
  try {
    const gmailRes = await enviarViaGmailApi({ to, subject, html, categoria });
    if (gmailRes) {
      return gmailRes;
    }
  } catch (err) {
    console.warn('Error al intentar enviar vía Gmail API:', err);
  }

  if (!resendApiKey) {
    const mockId = `outbox_${Date.now()}`;
    registrarEnOutbox({
      id: mockId,
      to,
      from: "AquaChile <onboarding@resend.dev>",
      subject,
      html,
      fechaEnvio: new Date().toISOString(),
      categoria: `${categoria}_LOCAL`
    });
    return { data: { id: mockId, mode: 'local_outbox' } };
  }

  try {
    const res = await fetch('/resend-api/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: "AquaChile <onboarding@resend.dev>",
        to: Array.isArray(to) ? to : [to],
        subject,
        html
      })
    });

    const json = await res.json();
    if (!res.ok) {
      return { error: json };
    }

    registrarEnOutbox({
      id: json?.id || `resend_${Date.now()}`,
      to,
      from: "AquaChile <onboarding@resend.dev>",
      subject,
      html,
      fechaEnvio: new Date().toISOString(),
      categoria: 'POSTULACION_PROXY'
    });

    return { data: json };
  } catch (err) {
    return { error: err };
  }
}

// =============================================================================
// Persistencia en Outbox local para auditoría en el Dashboard / Interfaz
// =============================================================================
const STORAGE_OUTBOX_KEY = 'aquachile_resend_outbox';

const getOutbox = () => {
  try {
    const data = localStorage.getItem(STORAGE_OUTBOX_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

const registrarEnOutbox = (emailObj) => {
  try {
    const outbox = getOutbox();
    outbox.unshift(emailObj);
    localStorage.setItem(STORAGE_OUTBOX_KEY, JSON.stringify(outbox.slice(0, 100)));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('resend_email_enviado', { detail: emailObj }));
    }
  } catch (error) {
    console.error('Error al guardar en Outbox:', error);
  }
};

// =============================================================================
// Servicios adicionales integrados al flujo de negocio (Evaluación y Asistente)
// =============================================================================
export const resendService = {
  // Función principal solicitada por el profesor
  enviarPostulacion,

  // Notificación al analista cuando finaliza la evaluación psicológica
  notificarInformeCompletado: async ({ analistaEmail, candidatoNombre, cargo, resultado, categoria, timingDias, driveLink }) => {
    const to = analistaEmail || (typeof process !== 'undefined' && process.env?.CORREO_PRUEBA) || DEFAULT_AQUACHILE_EMAIL;
    const subject = `Informe Psicolaboral Listo: ${candidatoNombre} — ${cargo} (${categoria})`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e1e8ed; border-radius: 8px;">
        <h2 style="color: #0f1e3c;">AquaChile &bull; Reclutamiento y Selección</h2>
        <p>Estimado/a Analista,</p>
        <p>Se ha completado la evaluación del candidato <strong>${candidatoNombre}</strong> para el cargo de <strong>${cargo}</strong>.</p>
        <div style="background: #f8f9fa; padding: 14px; border-left: 4px solid #198754; margin: 15px 0;">
          <div><strong>Dictamen Clínico:</strong> ${categoria}</div>
          <div><strong>Tiempo de Respuesta (Timing):</strong> ${timingDias || 1} día(s)</div>
        </div>
        <p><strong>Síntesis:</strong> ${resultado}</p>
        ${driveLink ? `<p><a href="${driveLink}" style="color: #0d6efd;">Abrir Expediente en Google Drive</a></p>` : ''}
      </div>
    `;

    return enviarViaProxy({ to, html, subject, categoria: 'INFORME_FINAL' });
  },

  enviarInformeFinalAlAnalista: async ({ candidatoNombre, cargoNombre, categoria, resumenResultado, driveInformeUrl, analistaEmail }) => {
    return resendService.notificarInformeCompletado({
      analistaEmail,
      candidatoNombre,
      cargo: cargoNombre,
      resultado: resumenResultado,
      categoria,
      driveLink: driveInformeUrl,
    });
  },

  enviarCitacionCandidato: async ({ candidatoCorreo, candidatoNombre, cargoNombre, fechaCorta, horaCorta, meetLink, psicologoNombre }) => {
    const to = candidatoCorreo || DEFAULT_AQUACHILE_EMAIL;
    const subject = `Citación Entrevista Psicolaboral AquaChile: ${cargoNombre}`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e1e8ed; border-radius: 8px;">
        <h2 style="color: #0f1e3c;">AquaChile &bull; Citación a Entrevista</h2>
        <p>Hola <strong>${candidatoNombre}</strong>,</p>
        <p>Te invitamos a tu entrevista psicolaboral para el cargo <strong>${cargoNombre}</strong>.</p>
        <ul>
          <li><strong>Fecha:</strong> ${fechaCorta}</li>
          <li><strong>Hora:</strong> ${horaCorta} hrs</li>
          <li><strong>Evaluador:</strong> ${psicologoNombre}</li>
          <li><strong>Google Meet:</strong> <a href="${meetLink}">${meetLink}</a></li>
        </ul>
      </div>
    `;
    return enviarViaProxy({ to, html, subject, categoria: 'CITACION_ENTREVISTA' });
  },

  // Notificación de resumen diario de reuniones
  notificarResumenDiarioGmail: async (payload) => {
    const to = payload.to || payload.destinatarioEmail || (typeof process !== 'undefined' && process.env?.CORREO_PRUEBA) || DEFAULT_AQUACHILE_EMAIL;
    const subject = `Resumen Diario de Evaluaciones AquaChile - ${payload.fecha || new Date().toLocaleDateString()}`;
    const html = `
      <div style="font-family: sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #0f1e3c;">AquaChile &bull; Resumen de Gestión Diaria</h2>
        <p>Total de reuniones: <strong>${payload.totalReuniones || 0}</strong> | Completadas: <strong>${payload.completadas || 0}</strong></p>
        <p>${payload.resumenEjecutivo || 'Jornada procesada exitosamente con el Asistente IA.'}</p>
      </div>
    `;

    return enviarViaProxy({ to, html, subject, categoria: 'RESUMEN_DIARIO' });
  },

  enviarResumenDiarioGmail: async (payload) => {
    return resendService.notificarResumenDiarioGmail(payload);
  },

  notificarNuevaPostulacion: async ({ candidatoNombre, cargoNombre, driveUrl, cvNombre, destinatarioEmail }) => {
    const to = destinatarioEmail || DEFAULT_AQUACHILE_EMAIL;
    const subject = `Nuevo Candidato Registrado: ${candidatoNombre} — ${cargoNombre}`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e1e8ed; border-radius: 8px;">
        <h2 style="color: #0f1e3c;">AquaChile &bull; Nuevo Candidato / Postulación</h2>
        <p>Se ha registrado a <strong>${candidatoNombre}</strong> para el cargo <strong>${cargoNombre}</strong>.</p>
        <p><strong>CV:</strong> ${cvNombre || 'Adjunto'}</p>
        ${driveUrl ? `<p><a href="${driveUrl}" style="color: #0d6efd;">Abrir Carpeta en Google Drive (aquachile548@gmail.com)</a></p>` : ''}
      </div>
    `;
    return enviarViaProxy({ to, html, subject, categoria: 'NUEVO_CANDIDATO' });
  },

  getHistorialEnviados: () => getOutbox()
};

export default resendService;
