import { Resend } from "resend";
import { template } from "../templates";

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
export async function enviarPostulacion(destinatarioPersonalizado = null) {
  const correoDestino = destinatarioPersonalizado ||
    (typeof process !== 'undefined' && process.env?.CORREO_PRUEBA) ||
    "benjaminalmo943@gmail.com";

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
async function enviarViaProxy({ to, html, subject = "Confirmación de postulación - AquaChile" }) {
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
    const to = analistaEmail || (typeof process !== 'undefined' && process.env?.CORREO_PRUEBA) || "benjaminalmo943@gmail.com";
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

    return enviarViaProxy({ to, html, subject });
  },

  // Notificación de resumen diario de reuniones
  notificarResumenDiarioGmail: async (payload) => {
    const to = payload.to || (typeof process !== 'undefined' && process.env?.CORREO_PRUEBA) || "benjaminalmo943@gmail.com";
    const subject = `Resumen Diario de Evaluaciones AquaChile - ${payload.fecha || new Date().toLocaleDateString()}`;
    const html = `
      <div style="font-family: sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #0f1e3c;">AquaChile &bull; Resumen de Gestión Diaria</h2>
        <p>Total de reuniones: <strong>${payload.totalReuniones || 0}</strong> | Completadas: <strong>${payload.completadas || 0}</strong></p>
        <p>${payload.resumenEjecutivo || 'Jornada procesada exitosamente con el Asistente IA.'}</p>
      </div>
    `;

    return enviarViaProxy({ to, html, subject });
  },

  getHistorialEnviados: () => getOutbox()
};

export default resendService;
