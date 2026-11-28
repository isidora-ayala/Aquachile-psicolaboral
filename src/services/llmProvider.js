// Configuración de proveedores LLM
const proveedores = {
  openrouter: {
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey: import.meta.env.VITE_OPENROUTER_API_KEY,
    modelo: import.meta.env.VITE_OPENROUTER_MODEL || 'qwen/qwen-2.5-72b-instruct:free'
  },
  gemini: {
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
    apiKey: import.meta.env.VITE_GEMINI_API_KEY
  }
};

// Configuración del proveedor activo (openrouter o gemini)
const PROVIDER = import.meta.env.VITE_LLM_PROVIDER || 'gemini';

// Función para obtener el proveedor activo
const getProvider = () => proveedores[PROVIDER];

// Función para completar la solicitud con el proveedor activo
const completar = async ({ system, prompt, temperature = 0.5, maxTokens = 500, responseFormat }) => {
  try {
    if (PROVIDER === 'openrouter') {
      return await _llamarOpenRouter({ system, prompt, temperature, maxTokens, responseFormat });
    } else if (PROVIDER === 'gemini') {
      return await _llamarGemini({ system, prompt, temperature, maxTokens, responseFormat });
    } else {
      throw new Error('Proveedor no configurado');
    }
  } catch (error) {
    console.error(`Error en ${PROVIDER}:`, error);
    // Fallback a heurístico
    return _fallbackHeuristico({ system, prompt });
  }
};

// Método para llamar a OpenRouter
const _llamarOpenRouter = async ({ system, prompt, temperature, maxTokens, responseFormat }) => {
  const provider = getProvider();
  if (!provider.apiKey) throw new Error('API Key de OpenRouter no configurada');

  const response = await fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: provider.modelo,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt }
      ],
      temperature,
      max_tokens: maxTokens,
      response_format: responseFormat === 'json' ? { type: 'json_object' } : undefined
    })
  });

  if (!response.ok) {
    throw new Error(`Error de OpenRouter: ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || null;
};

// Método para llamar a Gemini
const _llamarGemini = async ({ system, prompt, temperature, maxTokens, responseFormat }) => {
  const provider = getProvider();
  if (!provider.apiKey) throw new Error('API Key de Gemini no configurada');

  const url = `${provider.endpoint}?key=${provider.apiKey}`;
  const contents = [];
  if (system) {
    contents.push({ role: 'user', parts: [{ text: `[Instrucción del sistema]: ${system}` }] });
  }
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
        responseMimeType: responseFormat === 'json' ? 'application/json' : undefined
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error de Gemini API: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
};

// Fallback heurístico (mismo que el actual)
const _fallbackHeuristico = ({ system, prompt }) => {
  // Lógica de scoring rule-based actual
  const candidato = JSON.parse(prompt.match(/Candidato: (.*)/)?.[1] || '{}');
  const cargo = prompt.match(/Cargo: (.*)/)?.[1] || '';

  let score = 50;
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

  // Puntos por tener CV cargado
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

// Exportar funciones
export const llmProvider = {
  completar,
  getProvider
};

// Exportar proveedor activo
export const currentProvider = PROVIDER;