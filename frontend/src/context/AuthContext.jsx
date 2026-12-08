import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { registerUnauthorizedHandler } from '../api';

const AuthContext = createContext(null);

export const ROLE_HOME = {
  customer: '/my-parcels',
  agent: '/agent',
  admin: '/agent',
};

function decodeJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

// Synchronous lazy initializer prevents flash redirects on page reload
function loadInitialAuth() {
  try {
    const token = localStorage.getItem('sp_token');
    const customerRaw = localStorage.getItem('sp_customer');
    if (!token || !customerRaw) {
      return { token: null, customer: null, role: null, exp: null };
    }
    const payload = decodeJwtPayload(token);
    if (!payload || !payload.exp || payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem('sp_token');
      localStorage.removeItem('sp_customer');
      return { token: null, customer: null, role: null, exp: null };
    }
    const customer = JSON.parse(customerRaw);
    const role = customer?.role || payload.role || null;
    return { token, customer, role, exp: payload.exp };
  } catch {
    return { token: null, customer: null, role: null, exp: null };
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadInitialAuth);

  const logout = useCallback(() => {
    localStorage.removeItem('sp_token');
    localStorage.removeItem('sp_customer');
    setAuth({ token: null, customer: null, role: null, exp: null });
  }, []);

  const login = useCallback((token, customer) => {
    const payload = decodeJwtPayload(token);
    localStorage.setItem('sp_token', token);
    localStorage.setItem('sp_customer', JSON.stringify(customer));
    setAuth({
      token,
      customer,
      role: customer?.role || payload?.role || null,
      exp: payload?.exp || null,
    });
  }, []);

  // Wire global 401 handler and schedule auto-logout at JWT expiration
  useEffect(() => {
    registerUnauthorizedHandler(logout);
  }, [logout]);

  useEffect(() => {
    if (!auth.exp) return;
    const msRemaining = auth.exp * 1000 - Date.now();
    if (msRemaining <= 0) {
      logout();
      return;
    }
    const timer = setTimeout(logout, msRemaining);
    return () => clearTimeout(timer);
  }, [auth.exp, logout]);

  return (
    <AuthContext.Provider value={{ customer: auth.customer, token: auth.token, role: auth.role, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
