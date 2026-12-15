import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('skillspark_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  const refreshProfile = async () => {
    const token = localStorage.getItem('skillspark_token');
    if (!token) return;
    try {
      const { data } = await api.get('/auth/me');
      setUser(data);
      localStorage.setItem('skillspark_user', JSON.stringify(data));
    } catch {
      logout();
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('skillspark_token', data.token);
      const profile = {
        id: data.id,
        fullName: data.fullName,
        email: data.email,
        role: data.role,
        xpPoints: data.xpPoints,
        streakDays: data.streakDays,
      };
      localStorage.setItem('skillspark_user', JSON.stringify(profile));
      setUser(profile);
      return profile;
    } finally {
      setLoading(false);
    }
  };

  const register = async (fullName, email, password, role) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', { fullName, email, password, role });
      localStorage.setItem('skillspark_token', data.token);
      const profile = {
        id: data.id,
        fullName: data.fullName,
        email: data.email,
        role: data.role,
        xpPoints: data.xpPoints,
        streakDays: data.streakDays,
      };
      localStorage.setItem('skillspark_user', JSON.stringify(profile));
      setUser(profile);
      return profile;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('skillspark_token');
    localStorage.removeItem('skillspark_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
