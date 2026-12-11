import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('AquaChile2026!', 10);

  const analista = await prisma.usuario.upsert({
    where: { email: 'analista@aquachile-demo.cl' },
    update: {},
    create: {
      nombre: 'Camila Rojas (Analista R&S)',
      email: 'analista@aquachile-demo.cl',
      passwordHash,
      rol: 'ANALISTA',
    },
  });

  const evaluador = await prisma.usuario.upsert({
    where: { email: 'evaluador@aquachile-demo.cl' },
    update: {},
    create: {
      nombre: 'Rodrigo Soto (Psicólogo Evaluador)',
      email: 'evaluador@aquachile-demo.cl',
      passwordHash,
      rol: 'EVALUADOR',
    },
  });

  await prisma.usuario.upsert({
    where: { email: 'admin@aquachile-demo.cl' },
    update: {},
    create: {
      nombre: 'Admin AquaChile Demo',
      email: 'admin@aquachile-demo.cl',
      passwordHash,
      rol: 'ADMIN',
    },
  });

  await prisma.usuario.upsert({
    where: { email: 'jefatura@aquachile-demo.cl' },
    update: {},
    create: {
      nombre: 'Marcela Vera (Jefatura Área)',
      email: 'jefatura@aquachile-demo.cl',
      passwordHash,
      rol: 'JEFATURA',
    },
  });

  const famOperaciones = await prisma.familiaCargo.upsert({
    where: { nombre: 'Operaciones Acuícolas' },
    update: {},
    create: { nombre: 'Operaciones Acuícolas' },
  });

  const famPlanta = await prisma.familiaCargo.upsert({
    where: { nombre: 'Planta de Procesos' },
    update: {},
    create: { nombre: 'Planta de Procesos' },
  });

  const famTalento = await prisma.familiaCargo.upsert({
    where: { nombre: 'Personas y Gestión' },
    update: {},
    create: { nombre: 'Personas y Gestión' },
  });

  const existingCargos = await prisma.cargo.count();
  let cargoJefe;
  let cargoTecnico;
  let cargoOperario;

  if (existingCargos === 0) {
    cargoJefe = await prisma.cargo.create({
      data: {
        nombre: 'Jefe de Centro de Cultivo',
        familiaId: famOperaciones.id,
        competenciasClave: ['Liderazgo en terreno', 'Bioseguridad', 'Gestión de biomasa', 'Toma de decisiones'],
        descripcion: 'Responsable integral de la operación productiva y sanitaria del centro de cultivo.',
      },
    });
    cargoTecnico = await prisma.cargo.create({
      data: {
        nombre: 'Técnico de Alimentación y Biomasa',
        familiaId: famOperaciones.id,
        competenciasClave: ['Control operacional', 'Atención al detalle', 'Trabajo bajo protocolos', 'Telemetría'],
        descripcion: 'Monitoreo de estrategias de alimentación, cámaras submarinas y parámetros ambientales.',
      },
    });
    cargoOperario = await prisma.cargo.create({
      data: {
        nombre: 'Operario de Planta de Procesos',
        familiaId: famPlanta.id,
        competenciasClave: ['Seguridad industrial', 'Trabajo en equipo', 'Inocuidad alimentaria', 'Puntualidad'],
        descripcion: 'Ejecución de labores de fileteo, empaque y control de calidad en línea productiva.',
      },
    });
    await prisma.cargo.create({
      data: {
        nombre: 'Analista de Atracción del Talento',
        familiaId: famTalento.id,
        competenciasClave: ['Entrevista por competencias', 'Comunicación', 'Planificación', 'Orientación al cliente interno'],
        descripcion: 'Gestión integral de procesos de reclutamiento y selección en zonas sur y austral.',
      },
    });
  } else {
    cargoJefe = await prisma.cargo.findFirst({ where: { nombre: { contains: 'Jefe' } } });
    cargoTecnico = await prisma.cargo.findFirst({ where: { nombre: { contains: 'Técnico' } } });
    cargoOperario = await prisma.cargo.findFirst({ where: { nombre: { contains: 'Operario' } } });
  }

  const existingOfertas = await prisma.ofertaLaboral.count();
  if (existingOfertas === 0) {
    await prisma.ofertaLaboral.createMany({
      data: [
        {
          cargo: 'Jefe de Centro de Cultivo',
          cargoId: cargoJefe?.id ?? null,
          categoria: 'Operaciones Acuícolas',
          ubicacion: 'Chiloé, Región de Los Lagos',
          modalidad: 'PRESENCIAL',
          cupos: 2,
          descripcion: 'Liderar la operación diaria del centro de cultivo de salmónidos asegurando metas productivas, sanitarias y de seguridad.',
          funciones: 'Supervisar equipos de turno, controlar indicadores de biomasa, coordinar logística y cumplir normativa ambiental.',
          requisitos: 'Título de Ingeniería en Acuicultura, Biología Marina o afín. Mínimo 3 años en centros de cultivo.',
          beneficios: 'Traslado a centro, alimentación, seguro complementario de salud y bono anual por desempeño.',
          sueldoRango: '$2.100.000 - $2.600.000 líquido',
          publicada: true,
        },
        {
          cargo: 'Técnico de Alimentación y Biomasa',
          cargoId: cargoTecnico?.id ?? null,
          categoria: 'Operaciones Acuícolas',
          ubicacion: 'Puerto Montt, Región de Los Lagos',
          modalidad: 'HIBRIDA',
          cupos: 3,
          descripcion: 'Operar sistemas de alimentación remota y analizar curvas de crecimiento y conversión alimentaria.',
          funciones: 'Monitorear cámaras submarinas, registrar mortalidad, reportar desviaciones de consumo y parámetros oceanográficos.',
          requisitos: 'Técnico Nivel Superior en Acuicultura o experiencia comprobable en centros de engorda.',
          beneficios: 'Turnos organizados, capacitación continua, aguinaldos y seguro de vida.',
          sueldoRango: '$1.150.000 - $1.400.000 líquido',
          publicada: true,
        },
        {
          cargo: 'Operario de Planta de Procesos',
          cargoId: cargoOperario?.id ?? null,
          categoria: 'Planta de Procesos',
          ubicacion: 'Quellón, Región de Los Lagos',
          modalidad: 'PRESENCIAL',
          cupos: 10,
          descripcion: 'Integrarse a nuestra planta de procesos primarios y secundarios bajo altos estándares de inocuidad.',
          funciones: 'Manipulación de producto, empaque, etiquetado y cumplimiento estricto de normas HACCP.',
          requisitos: 'Enseñanza media completa, disponibilidad para turnos rotativos.',
          beneficios: 'Buses de acercamiento, casino, bono de asistencia y uniforme completo.',
          sueldoRango: '$720.000 - $850.000 líquido',
          publicada: true,
        },
        {
          cargo: 'Analista de Atracción del Talento',
          categoria: 'Personas y Gestión',
          ubicacion: 'Puerto Varas / Remoto parcial',
          modalidad: 'HIBRIDA',
          cupos: 1,
          descripcion: 'Conducir procesos de selección end-to-end para áreas operativas y corporativas de AquaChile.',
          funciones: 'Publicar vacantes, realizar entrevistas por competencias, coordinar evaluaciones psicolaborales y reportar KPIs.',
          requisitos: 'Psicólogo/a o Ingeniero/a en RR.HH., 2+ años en reclutamiento industrial o acuícola.',
          beneficios: 'Modalidad híbrida, día libre de cumpleaños y seguro complementario.',
          sueldoRango: '$1.400.000 - $1.700.000 líquido',
          publicada: true,
        },
      ],
    });
  }

  const existingCandidatos = await prisma.candidato.count();
  if (existingCandidatos === 0 && cargoJefe && cargoTecnico) {
    const c1 = await prisma.candidato.create({
      data: {
        nombre: 'Ana Pérez (Demo)',
        rut: '18.234.567-8',
        email: 'ana.perez.demo@ejemplo.cl',
        telefono: '+56 9 8111 2233',
        ciudad: 'Puerto Montt',
        experienciaAnios: 5,
        resumenPerfil: 'Ingeniera en Acuicultura con 5 años liderando centros de cultivo y bioseguridad en Los Lagos.',
      },
    });
    const c2 = await prisma.candidato.create({
      data: {
        nombre: 'Diego Ríos (Demo)',
        rut: '19.445.120-3',
        email: 'diego.rios.demo@ejemplo.cl',
        telefono: '+56 9 7222 3344',
        ciudad: 'Castro',
        experienciaAnios: 3,
        resumenPerfil: 'Técnico acuícola especialista en telemetría de alimentación y control operacional.',
      },
    });

    await prisma.solicitudEvaluacion.create({
      data: {
        candidatoId: c1.id,
        cargoId: cargoJefe.id,
        responsableId: evaluador.id,
        estado: 'En proceso',
        observaciones: 'Candidata con sólida experiencia previa en centros de mar.',
      },
    });

    await prisma.solicitudEvaluacion.create({
      data: {
        candidatoId: c2.id,
        cargoId: cargoTecnico.id,
        responsableId: analista.id,
        estado: 'Pendiente',
        observaciones: 'Pendiente coordinar entrevista psicolaboral.',
      },
    });
  }

  console.log('Seed completado correctamente.');
}

main()
  .catch((err) => {
    console.error('Error en seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
