import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

const loadStoredAuth = () => {
  try {
    const token = localStorage.getItem('sp_token');
    const customerRaw = localStorage.getItem('sp_customer');
    const customer = customerRaw ? JSON.parse(customerRaw) : null;
    return {
      token: token || null,
      customer,
      role: customer?.role || null,
    };
  } catch {
    return { token: null, customer: null, role: null };
  }
};

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadStoredAuth);

  const login = (token, customer) => {
    localStorage.setItem('sp_token', token);
    localStorage.setItem('sp_customer', JSON.stringify(customer));
    setAuth({ token, customer, role: customer?.role || null });
  };

  const logout = () => {
    localStorage.removeItem('sp_token');
    localStorage.removeItem('sp_customer');
    setAuth({ token: null, customer: null, role: null });
  };

  return (
    <AuthContext.Provider value={{ ...auth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
