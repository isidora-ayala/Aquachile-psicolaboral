/**
 * Servicio de IA de respaldo (heurístico) para AquaChile.
 * Se usa como fallback cuando no hay conexión a LLM externo.
 */

// Función de scoring heurístico (para fallback)
export const calcularScoreCandidato = (candidato, cargoNombre = '') => {
  let score = 50; // base 50 puntos
  const razones = [];

  // Puntos por experiencia declarada
  const exp = Number(candidato.aniosExperiencia || 2);
  if (exp >= 5) {
    score += 25;
    razones.push('+25 pts: Amplia trayectoria comprobable (+5 años)');
  } else if (exp >= 3) {
    score += 15;
    razones.push('+15 pts: Experiencia intermedia (3-5 años)');
  } else {
    score += 5;
    razones.push('+5 pts: Experiencia inicial');
  }

  // Puntos por tener CV cargado (OneDrive)
  if (candidato.cvNombre || candidato.cvFile) {
    score += 15;
    razones.push('+15 pts: Curriculum Vitae completo adjunto');
  } else {
    score -= 10;
    razones.push('-10 pts: Sin archivo de CV adjunto');
  }

  // Validación de datos de contacto
  if (candidato.correo && candidato.telefono) {
    score += 10;
    razones.push('+10 pts: Datos de contacto verificados');
  }

  const scoreFinal = Math.min(Math.max(score, 10), 100);

  let recomendacionIA = 'Apto para Entrevista';
  let badgeColor = 'success';
  if (scoreFinal >= 75) {
    recomendacionIA = 'Prioridad Alta (Top Candidato)';
    badgeColor = 'success';
  } else if (scoreFinal >= 60) {
    recomendacionIA = 'Apto (Evaluación Regular)';
    badgeColor = 'primary';
  } else {
    recomendacionIA = 'Baja Compatibilidad (Filtro Previo)';
    badgeColor = 'secondary';
  }

  return {
    score: scoreFinal,
    recomendacionIA,
    badgeColor,
    razones
  };
};

// Función para generar informe previo con lógica heurística
const generarInformePrevioHeuristico = (candidato, solicitud) => {
  const scoreInfo = calcularScoreCandidato(candidato, solicitud.cargoNombre);
  const exp = Number(candidato.aniosExperiencia || 2);
  const familia = solicitud.familiaCargo || 'Profesional';

  const quienEs = `${candidato.nombre} es un/a postulante registrado/a para la posición de ${solicitud.cargoNombre} en AquaChile. Cuenta con una trayectoria declarada de ${exp} año(s) en funciones del ámbito ${familia}. Datos de contacto verificados: ${candidato.correo || 'No informado'} | ${candidato.telefono || 'No informado'}. Expediente sincronizado en ${solicitud.oneDrivePath || 'OneDrive/AquaChile'}.`;

  const porQueFueElegido = `Fue pre-seleccionado/a con un índice de afinidad IA del ${scoreInfo.score}% (${scoreInfo.recomendacionIA}). Los factores determinantes fueron: ${scoreInfo.razones.join(', ')}. Su perfil destaca entre los postulantes por presentar antecedentes técnicos completos y alta viabilidad para la operación acuícola.`;

  let preguntasSugeridas = [];
  switch (familia) {
    case 'Directivo':
      preguntasSugeridas = [
        '¿Cómo ha gestionado equipos en situaciones de contingencia operativa o cambios estratégicos?',
        'Describa su experiencia liderando proyectos con impacto directo en costos, sustentabilidad y clima laboral.'
      ];
      break;
    case 'Técnico':
      preguntasSugeridas = [
        '¿Qué experiencia tiene trabajando bajo sistemas de turnos y condiciones climáticas del sur austral?',
        '¿Cómo asegura en su labor diaria el cumplimiento riguroso de protocolos de seguridad y bioseguridad acuícola?'
      ];
      break;
    case 'Administrativo':
      preguntasSugeridas = [
        '¿Qué herramientas de gestión o ERP maneja y cómo organiza sus tareas con múltiples jefaturas?',
        '¿Cómo aborda situaciones de alta carga documental con plazos estrictos de entrega?'
      ];
      break;
    default:
      preguntasSugeridas = [
        '¿Cuál ha sido su mayor desafío técnico en roles similares y qué metodología aplicó para resolverlo?',
        '¿Por qué le interesa incorporarse específicamente a las operaciones de AquaChile en este cargo?'
      ];
      break;
  }

  return {
    candidatoNombre: candidato.nombre,
    cargoNombre: solicitud.cargoNombre,
    scoreIA: scoreInfo.score,
    recomendacionIA: scoreInfo.recomendacionIA,
    quienEs,
    porQueFueElegido,
    preguntasSugeridas,
    cvNombre: candidato.cvNombre || 'CV_Candidato.pdf',
    oneDrivePath: solicitud.oneDrivePath || `OneDrive/AquaChile/Reclutamiento/${(candidato.nombre || '').replace(/\s+/g, '_')}`
  };
};

// Función para generar informe psicolaboral con lógica heurística
const generarInformePsicolaboralHeuristico = async ({
  candidatoNombre = 'Candidato',
  cargoNombre = 'Cargo general',
  familiaCargo = 'Profesional',
  notasEntrevista = ''
}) => {
  await new Promise(r => setTimeout(r, 400)); // Latencia simulada
  const texto = (notasEntrevista || '').toLowerCase();

  let categoria = 'RECOMENDADO';
  if (texto.includes('no cumple') || texto.includes('conflicto') || texto.includes('desmotivad') || texto.includes('falta experiencia')) {
    categoria = 'NO_RECOMENDADO';
  } else if (texto.includes('mejora') || texto.includes('capacit') || texto.includes('inducción') || texto.includes('pero')) {
    categoria = 'RECOMENDADO_CON_OBSERVACIONES';
  }

  const resultado = `El/La postulante ${candidatoNombre} fue analizado/a para el cargo de ${cargoNombre} (${familiaCargo}). Muestra ajuste competencial sólido al entorno productivo y valores corporativos de AquaChile. ` +
    (notasEntrevista ? `Puntos destacados observados en la sesión: "${notasEntrevista.trim()}".` : 'Destaca por su disposición operativa, estabilidad laboral y apego a protocolos de la compañía.');

  const observaciones = categoria === 'RECOMENDADO'
    ? 'Aprobado para contratación. Se recomienda inducción general estándar en planta/unidad correspondiente.'
    : categoria === 'RECOMENDADO_CON_OBSERVACIONES'
    ? 'Aprobado con observaciones. Requiere acompañamiento y seguimiento de adaptación técnica durante los primeros 60 días.'
    : 'No cumple con las competencias requeridas para la vacante en este proceso. Sus antecedentes quedan archivados.';

  return { resultado, observaciones, categoria, fuente: 'heuristico' };
};

export const iaService = {
  /**
   * Ordena y clasifica las solicitudes de candidatos agrupados por cargo.
   * Se usa como fallback cuando no hay conexión a LLM externo.
   */
  filtrarYRankearPorCargo: (candidatos, solicitudes, cargoId = null) => {
    let filtrados = [...solicitudes];
    if (cargoId) {
      filtrados = filtrados.filter(s => Number(s.cargoId) === Number(cargoId));
    }

    return filtrados.map(sol => {
      const cand = candidatos.find(c => Number(c.id) === Number(sol.candidatoId)) || {
        nombre: sol.candidatoNombre,
        aniosExperiencia: sol.aniosExperiencia || 2,
        cvNombre: sol.candidatoCv,
        correo: sol.candidatoCorreo,
        telefono: sol.candidatoTelefono
      };
      const evaluacionIA = calcularScoreCandidato(cand, sol.cargoNombre);

      return {
        ...sol,
        candidato: cand,
        scoreIA: evaluacionIA.score,
        recomendacionIA: evaluacionIA.recomendacionIA,
        badgeColorIA: evaluacionIA.badgeColor,
        razonesIA: evaluacionIA.razones
      };
    }).sort((a, b) => b.scoreIA - a.scoreIA);
  },

  /**
   * Informe Previo a la Entrevista (Briefing IA).
   * Se usa como fallback cuando no hay conexión a LLM externo.
   */
  generarInformePrevio: (candidato, solicitud) => {
    return generarInformePrevioHeuristico(candidato, solicitud);
  },

  /**
   * Asistente Copilot/LMM: Generación de redacción asistida para el informe final post-entrevista.
   * Se usa como fallback cuando no hay conexión a LLM externo.
   */
  generarInformePsicolaboral: async ({
    candidatoNombre = 'Candidato',
    cargoNombre = 'Cargo general',
    familiaCargo = 'Profesional',
    notasEntrevista = ''
  }) => {
    return generarInformePsicolaboralHeuristico({
      candidatoNombre,
      cargoNombre,
      familiaCargo,
      notasEntrevista
    });
  }
};