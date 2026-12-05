export const usuarios = [
  { id: 1, email: 'analista@aquachile.cl', password: '1234', rol: 'ANALISTA', nombre: 'María González', activo: 1 },
  { id: 2, email: 'evaluador@aquachile.cl', password: '1234', rol: 'EVALUADOR', nombre: 'Carlos Ruiz', activo: 1 },
  { id: 3, email: 'admin@aquachile.cl', password: '1234', rol: 'ADMIN', nombre: 'Ana Torres', activo: 1 },
];

export const familiasCargo = [
  { id: 1, nombre: 'Directivo' },
  { id: 2, nombre: 'Profesional' },
  { id: 3, nombre: 'Técnico' },
  { id: 4, nombre: 'Administrativo' },
];

export const cargos = [
  { id: 1, nombre: 'Jefe de Centro de Cultivo', familiaCargoId: 1 },
  { id: 2, nombre: 'Analista de Atracción del Talento', familiaCargoId: 2 },
  { id: 3, nombre: 'Técnico de Alimentación y Biomasa', familiaCargoId: 3 },
  { id: 4, nombre: 'Asistente Administrativo de Centro', familiaCargoId: 4 },
  { id: 5, nombre: 'Operario de Planta de Procesos', familiaCargoId: 3 },
];

export const candidatos = [
  { id: 1, nombre: 'José Martínez', correo: 'jose@test.cl', telefono: '987654321', cargoId: 3, aniosExperiencia: 5, cvNombre: 'CV_Jose_Martinez.pdf', creadoEn: '2026-10-15' },
  { id: 2, nombre: 'Laura Gómez', correo: 'laura@test.cl', telefono: '987654322', cargoId: 2, aniosExperiencia: 4, cvNombre: 'CV_Laura_Gomez.pdf', creadoEn: '2026-10-20' },
  { id: 3, nombre: 'Pedro Sánchez', correo: 'pedro@test.cl', telefono: '987654323', cargoId: 1, aniosExperiencia: 8, cvNombre: 'CV_Pedro_Sanchez.pdf', creadoEn: '2026-11-02' },
  { id: 4, nombre: 'Ana Pérez', correo: 'ana@test.cl', telefono: '987654324', cargoId: 4, aniosExperiencia: 3, cvNombre: 'CV_Ana_Perez.pdf', creadoEn: '2026-11-05' },
  { id: 5, nombre: 'Diego Ríos', correo: 'diego@test.cl', telefono: '987654325', cargoId: 5, aniosExperiencia: 2, cvNombre: 'CV_Diego_Rios.pdf', creadoEn: '2026-11-12' },
  { id: 6, nombre: 'Sofía Torres', correo: 'sofia@test.cl', telefono: '987654326', cargoId: 3, aniosExperiencia: 6, cvNombre: 'CV_Sofia_Torres.pdf', creadoEn: '2026-11-18' },
  { id: 7, nombre: 'Martín López', correo: 'martin@test.cl', telefono: '987654327', cargoId: 1, aniosExperiencia: 1, cvNombre: 'CV_Martin_Lopez.pdf', creadoEn: '2026-11-22' },
  { id: 8, nombre: 'Carla Fernández', correo: 'carla@test.cl', telefono: '987654328', cargoId: 2, aniosExperiencia: 3, cvNombre: 'CV_Carla_Fernandez.pdf', creadoEn: '2026-11-28' },
];

export const solicitudes = [
  { id: 1, candidatoId: 1, cargoId: 3, evaluadorId: 2, analistaId: 1, estado: 'En_Proceso', fechaSolicitud: '2026-11-01', observaciones: 'Postulación a Centro de Mar Melinka' },
  { id: 2, candidatoId: 2, cargoId: 2, evaluadorId: null, analistaId: 1, estado: 'Pendiente', fechaSolicitud: '2026-11-10', observaciones: 'Oficina Central Puerto Montt' },
  { id: 3, candidatoId: 3, cargoId: 1, evaluadorId: 3, analistaId: 1, estado: 'Finalizada', fechaSolicitud: '2026-11-15', observaciones: 'Excelente perfil directivo para Aysén' },
  { id: 4, candidatoId: 4, cargoId: 4, evaluadorId: null, analistaId: 1, estado: 'Pendiente', fechaSolicitud: '2026-11-20', observaciones: 'Centro Quellón' },
  { id: 5, candidatoId: 5, cargoId: 5, evaluadorId: 3, analistaId: 1, estado: 'En_Proceso', fechaSolicitud: '2026-11-25', observaciones: 'Planta de Procesos Cardonal' },
  { id: 6, candidatoId: 1, cargoId: 3, evaluadorId: 2, analistaId: 1, estado: 'Finalizada', fechaSolicitud: '2026-11-01', observaciones: 'Buen candidato técnico' },
  { id: 7, candidatoId: 6, cargoId: 3, evaluadorId: null, analistaId: 1, estado: 'Pendiente', fechaSolicitud: '2026-11-05', observaciones: 'Centro Calbuco' },
  { id: 8, candidatoId: 7, cargoId: 1, evaluadorId: 2, analistaId: 1, estado: 'Finalizada', fechaSolicitud: '2026-11-10', observaciones: 'No tiene experiencia mínima en jefatura de centro' },
  { id: 9, candidatoId: 8, cargoId: 2, evaluadorId: null, analistaId: 1, estado: 'Pendiente', fechaSolicitud: '2026-11-12', observaciones: 'Reclutamiento y Selección' },
  { id: 10, candidatoId: 2, cargoId: 5, evaluadorId: 2, analistaId: 1, estado: 'En_Proceso', fechaSolicitud: '2026-11-18', observaciones: 'Turno Rotativo Planta' },
];

export const evaluaciones = [
  { id: 1, solicitudId: 1, fechaEvaluacion: '2026-11-10', resultado: 'Buen desempeño en competencias técnicas acuícolas y tolerancia a sistemas de turnos.', categoria: 'RECOMENDADO', estado: 'FINALIZADA' },
  { id: 2, solicitudId: 2, fechaEvaluacion: null, resultado: null, categoria: null, estado: 'PENDIENTE' },
  { id: 3, solicitudId: 3, fechaEvaluacion: '2026-11-01', resultado: 'Excelente perfil directivo, liderazgo comprobado en fiordos y altos estándares de bioseguridad.', categoria: 'RECOMENDADO', estado: 'FINALIZADA' },
  { id: 4, solicitudId: 4, fechaEvaluacion: null, resultado: null, categoria: null, estado: 'PENDIENTE' },
  { id: 5, solicitudId: 5, fechaEvaluacion: null, resultado: null, categoria: null, estado: 'EN_PROCESO' },
  { id: 6, solicitudId: 6, fechaEvaluacion: '2026-11-15', resultado: 'Buen candidato con requerimiento de inducción en sistema AKVA / FeedStation.', categoria: 'RECOMENDADO_CON_OBSERVACIONES', estado: 'FINALIZADA' },
  { id: 7, solicitudId: 7, fechaEvaluacion: null, resultado: null, categoria: null, estado: 'PENDIENTE' },
  { id: 8, solicitudId: 8, fechaEvaluacion: '2026-11-20', resultado: 'No cumple con los requisitos de liderazgo y manejo de contingencias marítimas para jefatura.', categoria: 'NO_RECOMENDADO', estado: 'FINALIZADA' },
  { id: 9, solicitudId: 9, fechaEvaluacion: null, resultado: null, categoria: null, estado: 'PENDIENTE' },
  { id: 10, solicitudId: 10, fechaEvaluacion: null, resultado: null, categoria: null, estado: 'EN_PROCESO' },
];

export const mockData = { usuarios, familiasCargo, cargos, candidatos, solicitudes, evaluaciones };
