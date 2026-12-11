const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_STORAGE_KEY = 'aquachile_jwt_token';
const USER_STORAGE_KEY = 'aquachile_auth_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setStoredSession(token, usuario) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  if (usuario) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(usuario));
  } else {
    localStorage.removeItem(USER_STORAGE_KEY);
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status}`);
    }
    return response;
  }

  const data = await response.json();
  if (!response.ok) {
    const detailMsg = Array.isArray(data.details)
      ? data.details.map((d) => d.mensaje || d).join(' | ')
      : '';
    throw new Error(detailMsg ? `${data.error} (${detailMsg})` : data.error || `Error HTTP ${response.status}`);
  }
  return data;
}

export const apiClient = {
  // Autenticación
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request('/auth/me'),
  refreshToken: () => request('/auth/refresh', { method: 'POST' }),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getUsuarios: () => request('/auth/usuarios'),
  crearUsuario: (payload) =>
    request('/auth/usuarios', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarUsuario: (id, payload) =>
    request(`/auth/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Portal público de ofertas (sin login)
  getOfertasPublicas: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.categoria) qs.set('categoria', params.categoria);
    if (params.modalidad) qs.set('modalidad', params.modalidad);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/ofertas/publicas${query}`);
  },
  getOfertaPublica: (id) => request(`/ofertas/publicas/${id}`),

  // Administración de ofertas (JWT)
  getOfertasAdmin: () => request('/ofertas'),
  crearOferta: (payload) =>
    request('/ofertas', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarOferta: (id, payload) =>
    request(`/ofertas/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cambiarPublicacionOferta: (id, publicada) =>
    request(`/ofertas/${id}/publicacion`, {
      method: 'PATCH',
      body: JSON.stringify({ publicada }),
    }),
  eliminarOferta: (id) => request(`/ofertas/${id}`, { method: 'DELETE' }),

  // Postulación pública con CV + gestión interna
  enviarPostulacion: (formData) =>
    request('/postulaciones', { method: 'POST', body: formData }),
  getPostulaciones: (ofertaId = '') =>
    request(`/postulaciones${ofertaId ? `?ofertaId=${ofertaId}` : ''}`),
  cambiarEstadoPostulacion: (id, estado) =>
    request(`/postulaciones/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    }),
  descargarCvPrivado: async (postulacionId, nombreArchivo = 'cv.pdf') => {
    const res = await request(`/postulaciones/${postulacionId}/cv`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  // Candidatos
  getCandidatos: (search = '') =>
    request(`/candidatos${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  crearCandidato: (payload) =>
    request('/candidatos', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarCandidato: (id, payload) =>
    request(`/candidatos/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  eliminarCandidato: (id) => request(`/candidatos/${id}`, { method: 'DELETE' }),

  // Solicitudes, cargos y métricas
  getCargos: () => request('/solicitudes/cargos'),
  getSolicitudes: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.estado) qs.set('estado', params.estado);
    if (params.cargoId) qs.set('cargoId', params.cargoId);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/solicitudes${query}`);
  },
  crearSolicitud: (payload) =>
    request('/solicitudes', { method: 'POST', body: JSON.stringify(payload) }),
  cambiarEstadoSolicitud: (id, estado, observaciones) =>
    request(`/solicitudes/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado, observaciones }),
    }),
  getDashboardMetricas: () => request('/solicitudes/dashboard/metricas'),

  // Evaluaciones psicolaborales + IA explicable
  getEvaluacionPorSolicitud: (solicitudId) =>
    request(`/evaluaciones/solicitud/${solicitudId}`),
  guardarEvaluacion: (solicitudId, payload) =>
    request(`/evaluaciones/solicitud/${solicitudId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  apoyoEntrevistaIA: (payload) =>
    request('/evaluaciones/ia/apoyo-entrevista', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  borradorInformeIA: (payload) =>
    request('/evaluaciones/ia/borrador-informe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
