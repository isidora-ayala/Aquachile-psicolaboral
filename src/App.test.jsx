import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { formatDateDDMMYYYY, getEstadoLabel, normalizarEmail } from './utils/helpers';
import { authService } from './services/authService';
import { calcularScoreCandidato, iaService } from './services/iaService';
import FormularioCandidato from './components/Formulario/formulario';
import Sidebar from './components/Sidebar';
import * as AuthContextModule from './context/AuthContext';

function renderSidebarWithRouter(initialPath = '/') {
  vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
    user: { nombre: 'María González', email: 'analista@aquachile.cl', rol: 'ADMIN' },
    logout: vi.fn(),
    hasRole: () => true,
    isAuthenticated: true,
  });

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Sidebar />
      <Routes>
        <Route path="/" element={<h1>Dashboard Page</h1>} />
        <Route path="/candidatos" element={<h1>Candidatos Page</h1>} />
        <Route path="/solicitudes" element={<h1>Solicitudes Page</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Suite de Pruebas Unitarias - AquaChile VcM', () => {

  describe('Reto Didáctico: Función normalizarEmail', () => {
    it('normaliza mayúsculas y elimina espacios iniciales/finales', () => {
      expect(normalizarEmail('  ANALISTA@AQUACHILE.CL  ')).toBe('analista@aquachile.cl');
    });

    it('retorna string vacío si la entrada es vacía o nula', () => {
      expect(normalizarEmail('')).toBe('');
      expect(normalizarEmail(null)).toBe('');
    });
  });

  describe('Helpers del Dominio AquaChile', () => {
    it('formatea correctamente una fecha de YYYY-MM-DD a DD/MM/YYYY', () => {
      expect(formatDateDDMMYYYY('2026-10-28')).toBe('28/10/2026');
    });

    it('transforma el código técnico a texto legible', () => {
      expect(getEstadoLabel('En_Proceso')).toBe('En Proceso');
    });
  });

  describe('Servicio de Autenticación (authService)', () => {
    it('inicia sesión exitosamente con credenciales correctas', async () => {
      const respuesta = await authService.login('analista@aquachile.cl', '1234');
      expect(respuesta.success).toBe(true);
      expect(respuesta.user.rol).toBe('ANALISTA');
    });

    it('rechaza el inicio de sesión si la contraseña es incorrecta', async () => {
      const respuesta = await authService.login('analista@aquachile.cl', 'clave_falsa_999');
      expect(respuesta.success).toBe(false);
      expect(respuesta.error).toBe('Credenciales inválidas');
    });
  });

  describe('Inteligencia Artificial: Filtro y Scoring de Candidatos', () => {
    it('asigna puntaje alto (>75) a candidato con más de 5 años de experiencia y CV adjunto', () => {
      const cand = { nombre: 'Candidato Top', aniosExperiencia: 6, cvNombre: 'CV.pdf', correo: 'top@test.cl', telefono: '123' };
      const resultado = calcularScoreCandidato(cand, 'Gerente');
      expect(resultado.score).toBeGreaterThanOrEqual(75);
      expect(resultado.badgeColor).toBe('success');
    });

    it('genera correctamente el informe previo a la entrevista explicando quién es y por qué fue elegido', () => {
      const cand = { nombre: 'Alexis Mansilla', aniosExperiencia: 4, cvNombre: 'CV_Alexis.pdf', correo: 'alexis@test.cl', telefono: '987654321' };
      const sol = { cargoNombre: 'Desarrollador', familiaCargo: 'Profesional' };
      const briefing = iaService.generarInformePrevio(cand, sol);

      expect(briefing.quienEs).toContain('Alexis Mansilla');
      expect(briefing.porQueFueElegido).toContain('índice de afinidad');
      expect(briefing.preguntasSugeridas.length).toBeGreaterThan(0);
    });
  });

  describe('Formulario de Postulación', () => {
    it('renderiza el formulario con su botón accesible de postulación', () => {
      render(<FormularioCandidato />);
      const botonEnviar = screen.getByRole('button', { name: /enviar postulación/i });
      expect(botonEnviar).toBeInTheDocument();
    });
  });

  describe('Test de Navegación y Sidebar', () => {
    it('Caso 1: renderiza el elemento aside con la clase sidebar', () => {
      renderSidebarWithRouter('/');
      const sidebar = screen.getByRole('complementary');
      expect(sidebar).toBeInTheDocument();
      expect(sidebar).toHaveClass('sidebar');
    });

    it('Caso 2: muestra los enlaces con sus rutas href correctas', () => {
      renderSidebarWithRouter('/');
      expect(screen.getByRole('link', { name: /dashboard/i })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: /candidatos/i })).toHaveAttribute('href', '/candidatos');
      expect(screen.getByRole('link', { name: /solicitudes/i })).toHaveAttribute('href', '/solicitudes');
    });

    it('Caso 3: marca el enlace activo según la URL inicial', () => {
      renderSidebarWithRouter('/candidatos');
      const linkCandidatos = screen.getByRole('link', { name: /candidatos/i });
      expect(linkCandidatos).toHaveClass('active');
    });

    it('Caso 4: navega y actualiza el enlace activo al hacer clic', async () => {
      const user = userEvent.setup();
      renderSidebarWithRouter('/');
      const linkSolicitudes = screen.getByRole('link', { name: /solicitudes/i });
      await user.click(linkSolicitudes);
      expect(screen.getByRole('heading', { name: 'Solicitudes Page' })).toBeInTheDocument();
      expect(linkSolicitudes).toHaveClass('active');
    });
  });

});
