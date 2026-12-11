export const formatDateDDMMYYYY = (dateString) => {
  if (!dateString) return '-';
  const fechaSola = String(dateString).split('T')[0];
  const [year, month, day] = fechaSola.split('-');
  if (!year || !month || !day) return String(dateString);
  return day + '/' + month + '/' + year;
};

export const formatDateISO = (date) => {
  if (!date) return '';
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
};

export const getEstadoBadgeClass = (estado) => {
  switch (estado) {
    case 'Pendiente': return 'bg-secondary';
    case 'En_Proceso': return 'bg-info text-dark';
    case 'Finalizada': return 'bg-success';
    default: return 'bg-secondary';
  }
};

export const getEstadoLabel = (estado) => {
  switch (estado) {
    case 'En_Proceso': return 'En Proceso';
    case 'Finalizada': return 'Finalizada';
    case 'Pendiente': return 'Pendiente';
    default: return estado;
  }
};

/**
 * Normaliza un correo electrónico eliminando espacios y convirtiendo a minúsculas.
 * Reto final Clase Vitest: manejo de espacios, mayúsculas y entrada vacía.
 */
export const normalizarEmail = (email) => {
  if (!email || typeof email !== 'string') return '';
  return email.trim().toLowerCase();
};

export const TELEFONO_CHILE_PREFIJO = '+56 9 ';

/**
 * Formatea un RUT chileno automáticamente con puntos y guión (ej: 21.996.224-k).
 */
export const formatearRut = (valor) => {
  const limpio = String(valor || '').replace(/[^0-9kK]/g, '').slice(0, 9);
  if (!limpio) return '';
  if (limpio.length === 1) return limpio.toLowerCase();
  const cuerpo = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dv = limpio.slice(-1).toLowerCase();
  return `${cuerpo}-${dv}`;
};

/**
 * Valida un RUT chileno real mediante algoritmo Módulo 11.
 */
export const validarRutChileno = (rut) => {
  const limpio = String(rut || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(limpio)) return false;

  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  if (/^(\d)\1+$/.test(cuerpo)) return false;

  let suma = 0;
  let multiplicador = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplicador;
    multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
  }

  const resto = 11 - (suma % 11);
  const dvEsperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return dvEsperado === dv;
};

/**
 * Formatea un teléfono móvil chileno manteniendo siempre el prefijo "+56 9 "
 * y separando los 8 dígitos en bloques de 4 (ej: +56 9 8603 1847).
 */
export const formatearTelefonoChile = (valor) => {
  const raw = String(valor || '');
  let digitos = raw.replace(/\D/g, '');

  if (digitos.startsWith('569')) {
    digitos = digitos.slice(3);
  } else if (digitos.startsWith('56')) {
    digitos = digitos.slice(2);
    if (digitos.startsWith('9')) digitos = digitos.slice(1);
  } else if (digitos.startsWith('9') && digitos.length > 8) {
    digitos = digitos.slice(1);
  }

  digitos = digitos.slice(0, 8);
  if (!digitos) return TELEFONO_CHILE_PREFIJO;
  if (digitos.length <= 4) return `${TELEFONO_CHILE_PREFIJO}${digitos}`;
  return `${TELEFONO_CHILE_PREFIJO}${digitos.slice(0, 4)} ${digitos.slice(4)}`;
};

export const validarTelefonoChile = (telefono) => {
  return /^\+56 9 \d{4} \d{4}$/.test(String(telefono || '').trim());
};
