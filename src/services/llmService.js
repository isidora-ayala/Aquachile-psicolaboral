/**
 * llmService.js - Servicio de Inteligencia Artificial para AquaChile
 * 
 * Cumple con la especificación de arquitectura:
 * 1. calcularScore / preFiltro (compatibilidad con cargo)
 * 2. generarBriefingPrevio (Informe Previo para el psicólogo antes de la entrevista)
 * 3. redactarInformeFinal / copilot (asistente de redacción post-entrevista)
 */

import { llmProvider } from './llmProvider';

// Función para formatear el prompt de scoring
const formatPromptScoring = (candidato, cargoNombre) => {
  return `Eres un evaluador psicolaboral experto en selección de personal para AquaChile.

Candidato:
- Nombre: ${candidato.nombre || 'No especificado'}
- Años de experiencia: ${candidato.aniosExperiencia || 'No especificado'}
- CV adjunto: ${candidato.cvNombre || candidato.cvFile ? 'Sí' : 'No'}
- Correo: ${candidato.correo || 'No especificado'}
- Teléfono: ${candidato.telefono || 'No especificado'}

Cargo: ${cargoNombre}

Analiza la compatibilidad del candidato con el cargo y devuelve un JSON con:
- score: número entre 0 y 100
- recomendacionIA: "Prioridad Alta (Top Candidato)", "Apto (Evaluación Regular)" o "Baja Compatibilidad (Filtro Previo)"
- razones: array de strings explicando los puntos a favor/desfavor

Ejemplo de respuesta:
{
  "score": 85,
  "recomendacionIA": "Prioridad Alta (Top Candidato)",
  "razones": [
    "+25 pts: Amplia trayectoria comprobable (+5 años)",
    "+15 pts: Curriculum Vitae completo adjunto"
  ]
}`;
};

// Función para formatear el prompt del briefing previo
const formatPromptBriefing = (candidato, solicitud) => {
  return `Eres un psicólogo clínico senior especializado en selección de personal para AquaChile.

Candidato:
- Nombre: ${candidato.nombre}
- Experiencia: ${candidato.aniosExperiencia || 'No especificado'} años
- CV: ${candidato.cvNombre || 'No adjuntado'}
- Contacto: ${candidato.correo || 'No especificado'} | ${candidato.telefono || 'No especificado'}

Solicitud:
- Cargo: ${solicitud.cargoNombre}
- Familia: ${solicitud.familiaCargo || 'Profesional'}
- OneDrive: ${solicitud.oneDrivePath || 'No especificado'}

Genera un briefing previo para la entrevista con:
1. ¿Quién es el candidato? (resumen de trayectoria y contacto)
2. ¿Por qué fue seleccionado para este cargo? (justificación del puntaje)
3. Preguntas clínicas sugeridas para indagar en la entrevista (máximo 3 preguntas)

Ejemplo de respuesta:
{
  "candidatoNombre": "Nombre del candidato",
  "cargoNombre": "Nombre del cargo",
  "quienEs": "Descripción del candidato",
  "porQueFueElegido": "Justificación",
  "preguntasSugeridas": ["Pregunta 1", "Pregunta 2", "Pregunta 3"]
}`;
};

// Función para formatear el prompt del informe final
const formatPromptInformeFinal = (params) => {
  return `Eres un psicólogo laboral experto en redacción de informes para AquaChile.

Datos del candidato:
- Nombre: ${params.candidatoNombre || 'Candidato'}
- Cargo: ${params.cargoNombre || 'Cargo general'}
- Familia: ${params.familiaCargo || 'Profesional'}
- Notas de la entrevista: ${params.notasEntrevista || 'No hay notas'}

Redacta un informe psicolaboral formal con:
- resultado: Síntesis del ajuste competencial
- observaciones: Recomendaciones para contratación
- categoria: "RECOMENDADO", "RECOMENDADO_CON_OBSERVACIONES" o "NO_RECOMENDADO"

Ejemplo de respuesta:
{
  "resultado": "Síntesis del ajuste competencial",
  "observaciones": "Recomendaciones",
  "categoria": "RECOMENDADO"
}`;
};

export const llmService = {
  // 1. Scoring y Clasificación con LLM
  calcularScore: async (candidato, cargoNombre = '') => {
    const prompt = formatPromptScoring(candidato, cargoNombre);
    const response = await llmProvider.completar({
      system: 'Eres un evaluador psicolaboral experto.',
      prompt,
      temperature: 0.3,
      maxTokens: 500,
      responseFormat: 'json'
    });
    return JSON.parse(response);
  },

  filtrarYRankearPorCargo: async (candidatos, solicitudes, cargoId = null) => {
    let filtrados = [...solicitudes];
    if (candidatos.length === 0) return [];

    if (cargoId) {
      filtrados = filtrados.filter(s => Number(s.cargoId) === Number(cargoId));
    }

    const resultados = [];
    for (const sol of filtrados) {
      const cand = candidatos.find(c => Number(c.id) === Number(sol.candidatoId)) || {
        nombre: sol.candidatoNombre,
        aniosExperiencia: sol.aniosExperiencia || 2,
        cvNombre: sol.candidatoCv,
        correo: sol.candidatoCorreo,
        telefono: sol.candidatoTelefono
      };

      const evaluacionIA = await llmService.calcularScore(cand, sol.cargoNombre);

      resultados.push({
        ...sol,
        candidato: cand,
        scoreIA: evaluacionIA.score,
        recomendacionIA: evaluacionIA.recomendacionIA,
        badgeColorIA: evaluacionIA.score >= 75 ? 'success' : evaluacionIA.score >= 60 ? 'primary' : 'secondary',
        razonesIA: evaluacionIA.razones
      });
    }

    return resultados.sort((a, b) => b.scoreIA - a.scoreIA);
  },

  // 2. Informe Previo (Briefing para el psicólogo)
  generarBriefingPrevio: async (candidato, solicitud) => {
    const prompt = formatPromptBriefing(candidato, solicitud);
    const response = await llmProvider.completar({
      system: 'Eres un psicólogo clínico senior.',
      prompt,
      temperature: 0.5,
      maxTokens: 1000,
      responseFormat: 'json'
    });
    return JSON.parse(response);
  },

  // 3. Asistente Copilot para informe final
  redactarInformeFinal: async (params) => {
    const prompt = formatPromptInformeFinal(params);
    const response = await llmProvider.completar({
      system: 'Eres un psicólogo laboral experto.',
      prompt,
      temperature: 0.4,
      maxTokens: 1000,
      responseFormat: 'json'
    });
    return JSON.parse(response);
  }
};

export default llmService;
