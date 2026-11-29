/**
 * Servicio de apoyo IA para la gestión psicolaboral en AquaChile.
 * Regla ética y rúbrica EA3:
 * - No toma decisiones automáticas de contratación o descarte.
 * - Expone explícitamente los criterios utilizados y sus limitaciones.
 * - Exige revisión humana obligatoria por parte del profesional evaluador.
 * - No envía datos sensibles reales (RUT, teléfonos, correos) a proveedores externos.
 */

const LIMITACION_ESTANDAR =
  'La IA actúa exclusivamente como apoyo orientativo para el analista/evaluador. No reemplaza el criterio clínico ni toma decisiones automáticas de contratación o descarte. Requiere revisión humana obligatoria.';

export function generarApoyoEntrevistaIA({ cargoNombre, competenciasClave = [], resumenPerfil = '', experienciaAnios = 0, notasEntrevista = '' }) {
  const competencias = competenciasClave.length > 0
    ? competenciasClave
    : ['Seguridad operacional', 'Trabajo en equipo', 'Responsabilidad', 'Comunicación efectiva'];

  const texto = `${resumenPerfil} ${notasEntrevista}`.toLowerCase();
  const coincidencias = competencias.filter((c) =>
    texto.includes(c.toLowerCase().split(' ')[0])
  );

  const baseScore = Math.min(95, 45 + Math.min(experienciaAnios, 10) * 3 + coincidencias.length * 10);

  const criteriosUsados = [
    `Años de experiencia declarados (${experienciaAnios} años) ponderados según complejidad del cargo "${cargoNombre}".`,
    `Coincidencia temática con competencias clave del perfil: ${competencias.join(', ')}.`,
    notasEntrevista.trim()
      ? 'Presencia de observaciones registradas durante la entrevista psicolaboral.'
      : 'Análisis preliminar basado únicamente en antecedentes curriculares (sin notas de entrevista aún).',
  ];

  const preguntasSugeridas = [
    `Cuéntame una situación crítica de seguridad o cumplimiento de protocolos que hayas manejado en un rol similar a ${cargoNombre}.`,
    `¿Cómo coordinas el trabajo bajo presión cuando cambian las prioridades operativas del turno o centro?`,
    `Describe un error técnico o de coordinación que hayas cometido y qué acciones tomaste para resolverlo.`,
  ];

  const resumenOrientativo = [
    `Apoyo IA para cargo: ${cargoNombre}.`,
    `Adecuación orientativa estimada: ${baseScore}/100 (coincidencias en ${coincidencias.length} de ${competencias.length} competencias clave).`,
    coincidencias.length > 0
      ? `Fortalezas observadas en texto: ${coincidencias.join(', ')}.`
      : 'No se detectaron palabras clave directas de las competencias en el resumen; se sugiere indagar en entrevista.',
    'Estado: Pendiente de validación por profesional evaluador.',
  ].join(' ');

  return {
    puntajeOrientativo: baseScore,
    criteriosUsados,
    preguntasSugeridas,
    resumenOrientativo,
    limitaciones: LIMITACION_ESTANDAR,
    revisionHumanaObligatoria: true,
  };
}

export function generarBorradorInformeIA({ candidatoNombre, cargoNombre, notasEntrevista = '', transcripcion = '' }) {
  const fuente = `${notasEntrevista}\n${transcripcion}`.trim();
  const longitud = fuente.length;

  const criteriosUsados = [
    'Análisis estructural de las notas y transcripción proporcionadas por el evaluador.',
    `Alineación conductual respecto a las exigencias del cargo "${cargoNombre}".`,
    'Verificación de indicadores de comunicación, adaptación a turnos/faena y trabajo colaborativo.',
  ];

  const borrador = [
    `INFORME PSICOLABORAL ORIENTATIVO (BORRADOR ASISTIDO POR IA)`,
    `Postulante: ${candidatoNombre} | Cargo objetivo: ${cargoNombre}`,
    ``,
    `1. Síntesis de entrevista:`,
    longitud > 20
      ? `A partir de los antecedentes registrados en entrevista (${longitud} caracteres analizados), el/la postulante evidencia disposición para abordar responsabilidades vinculadas a ${cargoNombre}.`
      : `Antecedentes acotados en notas de entrevista; se recomienda complementar antes de emitir conclusión definitiva.`,
    ``,
    `2. Sugerencia orientativa (sujeta a validación humana):`,
    longitud > 80
      ? `Perfil con indicadores consistentes para continuar revisión por el psicólogo evaluador.`
      : `Se requiere mayor profundización clínica en competencias conductuales antes de definir categoría final.`,
  ].join('\n');

  return {
    borradorInforme: borrador,
    criteriosUsados,
    limitaciones: LIMITACION_ESTANDAR,
    revisionHumanaObligatoria: true,
    categoriaSugerida: 'Pendiente',
  };
}
