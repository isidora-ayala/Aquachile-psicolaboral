import { createContext, useContext, useEffect, useState } from 'react';
import {
  apiClient,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [cargando, setCargando] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    const currentToken = getStoredToken();
    if (!currentToken) {
      setCargando(false);
      return;
    }

    apiClient
      .me()
      .then((res) => {
        if (!active) return;
        setUsuario(res.usuario);
        setStoredSession(currentToken, res.usuario);
      })
      .catch(() => {
        if (!active) return;
        setToken('');
        setUsuario(null);
        setStoredSession('', null);
      })
      .finally(() => {
        if (active) setCargando(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password) => {
    try {
      const res = await apiClient.login(email, password);
      setStoredSession(res.token, res.usuario);
      setToken(res.token);
      setUsuario(res.usuario);
      return true;
    } catch {
      return false;
    }
  };

  const iniciarSesion = async (email, password) => {
    const res = await apiClient.login(email, password);
    setStoredSession(res.token, res.usuario);
    setToken(res.token);
    setUsuario(res.usuario);
    return res.usuario;
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiClient.logout();
      }
    } catch {
      // Ignorar si el token ya expiró en servidor
    } finally {
      setStoredSession('', null);
      setToken('');
      setUsuario(null);
    }
  };

  const hasRole = (allowedRoles) => {
    if (!usuario?.rol) return false;
    if (Array.isArray(allowedRoles)) {
      return allowedRoles.includes(usuario.rol);
    }
    return usuario.rol === allowedRoles;
  };

  const estaAutenticado = Boolean(token && usuario);

  return (
    <AuthContext.Provider
      value={{
        user: usuario,
        usuario,
        token,
        isAuthenticated: estaAutenticado,
        estaAutenticado,
        loading: cargando,
        cargando,
        login,
        iniciarSesion,
        logout,
        cerrarSesion: logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
