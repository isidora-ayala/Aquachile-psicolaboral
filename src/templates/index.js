export const datosFake = {
  nombre: "Alexis Mansilla",
  correo: "alexis.mansilla@ejemplo.com",
  cargo: "Full-stack",
};

export const template = `
<div style="max-width: 520px; padding: 24px; border: 1px solid #dee2e6; font-family: sans-serif;">
  <h2 style="color: #0f1e3c;">AquaChile — Confirmación de Postulación</h2>
  <p>Hola <strong>\${datosFake.nombre}</strong>,</p>
  <p>Correo: \${datosFake.correo} · Cargo: \${datosFake.cargo}</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 16px 0;" />
  <p style="font-size: 13px; color: #666;">
    Tu postulación ha sido registrada exitosamente en el sistema de selección de AquaChile y sincronizada con el expediente digital.
  </p>
</div>
`;

/**
 * Función generadora dinámica para cualquier candidato del flujo real
 */
export const generarTemplatePostulacion = ({ nombre, correo, cargo }) => {
  return `
<div style="max-width: 520px; padding: 24px; border: 1px solid #dee2e6; font-family: sans-serif; border-radius: 8px;">
  <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
    <h2 style="color: #0f1e3c; margin: 0;">AquaChile — Confirmación de Postulación</h2>
  </div>
  <p>Hola <strong>${nombre || datosFake.nombre}</strong>,</p>
  <p>Hemos recibido correctamente tu postulación para el cargo de <strong>${cargo || datosFake.cargo}</strong>.</p>
  <p style="font-size: 14px; color: #444;">
    <strong>Correo registrado:</strong> ${correo || datosFake.correo}
  </p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 16px 0;" />
  <p style="font-size: 12px; color: #777;">
    Equipo de Reclutamiento y Selección — AquaChile S.A.
  </p>
</div>
`;
};
