# AquaChile | Sistema de Evaluación Psicolaboral (DSY1104 Full Stack II)

## Descripción del Proyecto
El área de reclutamiento y selección de **AquaChile** realiza evaluaciones psicolaborales de candidatos. Anteriormente, el proceso dependía de tareas manuales repetitivas (recepción de CVs, creación de carpetas, traspaso de transcripciones y redacción de informes).

Esta plataforma **Full Stack** digitaliza y centraliza el flujo completo:
1. **Portal Público de Ofertas (`/portal`):** Los postulantes buscan ofertas activas, revisan detalles y envían su postulación adjuntando su CV (`PDF`, `DOC` o `DOCX`), el cual se almacena en una **carpeta/bucket privado** en Supabase Storage.
2. **Gestión Interna con Roles (JWT):** Analistas, Evaluadores y Administradores acceden a un panel protegido para publicar/pausar ofertas, revisar postulaciones, descargar CVs privados, gestionar candidatos/solicitudes y agendar entrevistas.
3. **Asistente IA con Revisión Humana Obligatoria:** Apoyo para estructurar preguntas de entrevista y generar borradores de informe psicolaboral, mostrando explícitamente los **criterios utilizados**, **limitaciones** y bloqueando el cierre de evaluación si no se confirma la **revisión humana**.

---

## Equipo
| Nombre | GitHub | Área Principal |
| :--- | :--- | :--- |
| **Isidora Ayala** | [isidora-ayala](https://github.com/isidora-ayala) | Frontend, Portal Público y Gestión Documental / Drive |
| **Álvaro Oyarzun** | [Majelss](https://github.com/Majelss) | Base de datos y Módulo de Calendario / Agendamiento |
| **Benjamín Almonacid** | [benjamin-almonacid](https://github.com/benjamin-almonacid) | Backend Monolítico, Supabase/Prisma, JWT, IA e Integración |

---

## Stack Tecnológico

### Frontend
| Tecnología | Versión | Uso |
| :--- | :--- | :--- |
| **React** | `^19.2.8` | Interfaz de usuario |
| **React Router DOM** | `^7.18.4` | Enrutamiento público y protegido por roles |
| **Bootstrap + Bootstrap Icons** | `^5.3.8` / `^1.13.1` | Estilos y componentes responsivos |
| **Recharts** | `^3.10.1` | Gráficos del Dashboard |
| **React Toastify** | `^11.1.0` | Notificaciones |
| **Resend** | `^6.39.0` | Notificaciones por correo |
| **Vite** | `^8.2.2` | Bundler y proxy `/api` → `http://localhost:4000` |
| **Vitest + RTL + User Event** | `^5.0.5` / `^16.3.3` | Pruebas unitarias y funcionales de UI |

### Backend & Base de Datos
| Tecnología | Versión | Uso |
| :--- | :--- | :--- |
| **Node.js + Express** | `^4.21.2` | API REST monolítica |
| **Prisma ORM** | `^5.22.0` | Modelado y acceso a PostgreSQL (8 tablas) |
| **Supabase (PostgreSQL + Storage)** | `^2.49.1` | Base de datos en la nube y bucket privado `cvs` |
| **JSON Web Token + bcryptjs** | `^9.0.2` / `^2.4.3` | Autenticación JWT con roles y revocación en logout |
| **Multer + Zod + Helmet** | `^1.4.5` / `^3.24.2` / `^8.0.0` | Subida de CVs, validación de esquemas y seguridad HTTP |
| **Swagger UI Express** | `^5.0.1` | Documentación OpenAPI 3.0 en `/api-docs` |
| **Vitest + Supertest + Coverage v8** | `^2.1.8` / `^7.0.0` | Pruebas de integración API y cobertura |

---

## Estructura del Proyecto

```text
Aquachile-psicolaboral-main/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # Modelo relacional (8 tablas)
│   │   └── seed.js              # Datos iniciales (usuarios, cargos, ofertas, candidatos)
│   ├── src/
│   │   ├── config/              # Prisma singleton y especificación Swagger
│   │   ├── middleware/          # Auth JWT/roles y manejo centralizado de errores
│   │   ├── routes/              # auth, ofertas, postulaciones, candidatos, solicitudes, evaluaciones
│   │   ├── services/            # storageService (Supabase/local) e iaBackendService
│   │   ├── app.js               # Configuración Express
│   │   └── server.js            # Arranque del servidor (puerto 4000)
│   ├── tests/api.test.js        # Suite de pruebas API con Supertest
│   ├── .env.example             # Plantilla de variables de entorno
│   └── package.json
├── public/cvs/                  # CVs PDF de demostración
├── src/
│   ├── components/              # Sidebar, ProtectedRoute, LoginForm, etc.
│   ├── context/AuthContext.jsx  # Estado de sesión JWT y roles
│   ├── pages/                   # PortalOfertas, DetalleOferta, AdminOfertas, Dashboard, Evaluacion, etc.
│   ├── services/apiClient.js    # Cliente HTTP hacia el backend
│   ├── App.test.jsx             # Pruebas unitarias y de navegación
│   └── PortalYFlujo.test.jsx    # Pruebas RTL de portal, postulación y gestión de ofertas
├── vite.config.js               # Proxy /api y /api-docs hacia localhost:4000
└── package.json
```

---

## Guía de Instalación y Ejecución Local

### 1. Requisitos Previos
* **Node.js** `v18+` (`node -v`) y **npm** (`npm -v`)
* **Git** (`git --version`)
* Archivo `backend/.env` con las credenciales de **Supabase** (solicitar al equipo por canal privado; nunca subir a GitHub).

### 2. Clonar e Instalar Dependencias
```bash
git clone https://github.com/isidora-ayala/Aquachile-psicolaboral.git
cd Aquachile-psicolaboral
```

Instalar dependencias del **Frontend** y del **Backend**:
```bash
npm install
npm --prefix backend install
```

### 3. Configurar Variables de Entorno del Backend
Copia la plantilla `backend/.env.example` a `backend/.env` y completa los valores reales de Supabase y JWT:
```bash
cp backend/.env.example backend/.env
```
Variables requeridas en `backend/.env`:
* `PORT=4000`
* `FRONTEND_URL=http://localhost:5173`
* `DATABASE_URL` y `DIRECT_URL` (cadenas de conexión PostgreSQL de Supabase)
* `JWT_SECRET` y `JWT_EXPIRES_IN=8h`
* `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_CV_BUCKET=cvs`
* `GEMINI_API_KEY` *(opcional: si queda vacío, el backend usa respuestas heurísticas estructuradas)*

### 4. Inicializar Base de Datos (Prisma + Supabase)
> Si ya estás conectado a la base de datos de Supabase del equipo ya poblada, basta con ejecutar `prisma:generate`. Si usas una base nueva:
```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:push
npm --prefix backend run prisma:seed
```

### 5. Levantar la Aplicación (2 Terminales)

**Terminal 1 — Backend (Puerto 4000):**
```bash
npm --prefix backend run dev
```

**Terminal 2 — Frontend (Puerto 5173):**
```bash
npm run dev
```

### 6. Accesos en el Navegador
* **Portal Público de Ofertas:** `http://localhost:5173/portal`
* **Inicio de Sesión Interno:** `http://localhost:5173/login`
* **Documentación Swagger (API):** `http://localhost:4000/api-docs`
* **Health Check Backend:** `http://localhost:4000/api/health`

---

## Credenciales de Prueba (Seed en Supabase)

| Rol | Correo | Contraseña | Acceso |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@aquachile-demo.cl` | `AquaChile2026!` | Acceso total al sistema y gestión de ofertas |
| **Analista** | `analista@aquachile-demo.cl` | `AquaChile2026!` | Dashboard, ofertas, postulaciones, candidatos y solicitudes |
| **Evaluador** | `evaluador@aquachile-demo.cl` | `AquaChile2026!` | Dashboard, solicitudes asignadas y evaluaciones con IA |

---

## Pruebas Automatizadas y Cobertura

### Backend (Vitest + Supertest)
```bash
npm --prefix backend run test:coverage
```
* **Resultado verificado:** `8 passed (8)` — **89.96% de cobertura de líneas**.

### Frontend (Vitest + React Testing Library + User Event)
```bash
npx vitest run
```
* **Resultado verificado:** `2 test files passed`, `17 passed (17)` (`src/App.test.jsx` + `src/PortalYFlujo.test.jsx`).

---

## Build de Producción (Frontend)
```bash
npm run build
```
Genera el empaquetado optimizado en `dist/`.
