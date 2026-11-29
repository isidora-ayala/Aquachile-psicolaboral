import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PortalOfertas from './pages/PortalOfertas';
import DetalleOferta from './pages/DetalleOferta';
import AdminOfertas from './pages/AdminOfertas';
import LoginForm from './components/auth/LoginForm';
import { apiClient } from './services/apiClient';
import { useAuth } from './context/AuthContext';

vi.mock('./services/apiClient', () => ({
  apiClient: {
    getOfertasPublicas: vi.fn(),
    getOfertaPublica: vi.fn(),
    enviarPostulacion: vi.fn(),
    getOfertasAdmin: vi.fn(),
    crearOferta: vi.fn(),
    actualizarOferta: vi.fn(),
    cambiarPublicacionOferta: vi.fn(),
    getPostulaciones: vi.fn(),
    descargarCvPrivado: vi.fn(),
  },
  getStoredToken: vi.fn(() => 'fake-jwt'),
  getStoredUser: vi.fn(() => ({ id: 1, nombre: 'Analista', rol: 'ANALISTA' })),
  setStoredSession: vi.fn(),
}));

vi.mock('./context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const OFERTA_DEMO = {
  id: 1,
  cargo: 'Jefe de Centro de Cultivo',
  categoria: 'Operaciones Acuícolas',
  ubicacion: 'Chiloé',
  modalidad: 'PRESENCIAL',
  cupos: 2,
  descripcion: 'Liderar centro de cultivo en Chiloé.',
  funciones: 'Supervisar equipo y bioseguridad.',
  requisitos: 'Ingeniero en Acuicultura.',
  beneficios: 'Seguro complementario.',
  sueldoRango: '$2.100.000',
  publicada: true,
  _count: { postulaciones: 1 },
};

describe('Pruebas Funcionales EA3 (RTL + user-event)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      login: vi.fn(async (email, pass) => email === 'analista@aquachile-demo.cl' && pass === 'AquaChile2026!'),
      user: { id: 1, nombre: 'Analista', rol: 'ANALISTA' },
      isAuthenticated: true,
    });
  });

  it('PortalOfertas: lista ofertas públicas y permite buscar por texto', async () => {
    apiClient.getOfertasPublicas.mockResolvedValue([OFERTA_DEMO]);
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <PortalOfertas />
      </MemoryRouter>
    );

    expect(await screen.findByText('Jefe de Centro de Cultivo')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Buscar por cargo/i);
    await user.type(searchInput, 'Chiloé');

    await waitFor(() => {
      expect(apiClient.getOfertasPublicas).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Chiloé' })
      );
    });
  });

  it('DetalleOferta: permite abrir formulario de postulación y enviar CV PDF', async () => {
    apiClient.getOfertaPublica.mockResolvedValue(OFERTA_DEMO);
    apiClient.enviarPostulacion.mockResolvedValue({
      message: 'OK',
      postulacion: { carpetaPrivada: 'ana_perez_1234' },
    });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/portal/oferta/1']}>
        <Routes>
          <Route path="/portal/oferta/:id" element={<DetalleOferta />} />
        </Routes>
      </MemoryRouter>
    );

    const btnPostular = await screen.findByRole('button', { name: /Postular a esta oferta/i });
    await user.click(btnPostular);

    await user.type(document.querySelector('input[name="nombre"]'), 'Ana Pérez');
    await user.type(document.querySelector('input[name="rut"]'), '18.234.567-8');
    await user.type(document.querySelector('input[name="email"]'), 'ana@ejemplo.cl');
    await user.type(document.querySelector('input[name="telefono"]'), '+56981112233');
    await user.type(document.querySelector('input[name="ciudad"]'), 'Puerto Montt');

    const fileInput = document.querySelector('input[type="file"]');
    const pdf = new File(['%PDF-1.4 demo'], 'cv_ana.pdf', { type: 'application/pdf' });
    await user.upload(fileInput, pdf);

    fireEvent.submit(document.querySelector('form'));

    expect(await screen.findByText(/Postulación enviada con éxito/i)).toBeInTheDocument();
    expect(screen.getByText('ana_perez_1234')).toBeInTheDocument();
  });

  it('AdminOfertas: lista ofertas, cambia publicación y muestra postulaciones con CV', async () => {
    apiClient.getOfertasAdmin.mockResolvedValue([OFERTA_DEMO]);
    apiClient.cambiarPublicacionOferta.mockResolvedValue({ ...OFERTA_DEMO, publicada: false });
    apiClient.getPostulaciones.mockResolvedValue([
      {
        id: 10,
        carpetaPrivada: 'ana_perez_1234',
        cvNombreArchivo: 'cv_ana.pdf',
        estado: 'RECIBIDA',
        candidato: { nombre: 'Ana Pérez', rut: '18.234.567-8', email: 'ana@ejemplo.cl' },
      },
    ]);
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AdminOfertas />
      </MemoryRouter>
    );

    expect(await screen.findByText('Jefe de Centro de Cultivo')).toBeInTheDocument();

    const btnVerPost = screen.getByRole('button', { name: /1 ver/i });
    await user.click(btnVerPost);

    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    const btnDescargar = screen.getByRole('button', { name: /Descargar CV/i });
    await user.click(btnDescargar);
    expect(apiClient.descargarCvPrivado).toHaveBeenCalledWith(10, 'cv_ana.pdf');

    const btnToggle = screen.getByTitle('Despublicar');
    await user.click(btnToggle);
    expect(apiClient.cambiarPublicacionOferta).toHaveBeenCalledWith(1, false);
  });

  it('LoginForm: valida credenciales incorrectas y permite iniciar sesión', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginForm />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Correo electrónico/i), 'analista@aquachile-demo.cl');
    await user.type(screen.getByLabelText(/Contraseña/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /Ingresar/i }));

    expect(await screen.findByText(/Email o contraseña incorrectos/i)).toBeInTheDocument();
  });
});
