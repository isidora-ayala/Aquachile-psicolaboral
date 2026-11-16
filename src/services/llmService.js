/**
 * llmService.js - Servicio de Inteligencia Artificial para AquaChile
 * 
 * Cumple con la especificación de arquitectura:
 * 1. calcularScore / preFiltro (compatibilidad con cargo)
 * 2. generarBriefingPrevio (Informe Previo para el psicólogo antes de la entrevista)
 * 3. redactarInformeFinal / copilot (asistente de redacción post-entrevista)
 */

import { iaService, calcularScoreCandidato } from './iaService';

export const llmService = {
  // 1. Scoring y Clasificación
  calcularScore: (candidato, cargoNombre = '') => {
    return calcularScoreCandidato(candidato, cargoNombre);
  },

  filtrarYRankearPorCargo: (candidatos, solicitudes, cargoId = null) => {
    return iaService.filtrarYRankearPorCargo(candidatos, solicitudes, cargoId);
  },

  // 2. Informe Previo (Briefing para el psicólogo)
  generarBriefingPrevio: (candidato, solicitud) => {
    return iaService.generarInformePrevio(candidato, solicitud);
  },

  // 3. Asistente Copilot para informe final
  redactarInformeFinal: async (params) => {
    return iaService.generarInformePsicolaboral(params);
  }
};

export default llmService;
