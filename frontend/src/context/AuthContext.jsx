import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

function readStoredSession(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [customerSession, setCustomerSession] = useState(() =>
    readStoredSession('hotel_customer_session')
  );
  const [adminSession, setAdminSession] = useState(() =>
    readStoredSession('hotel_admin_session')
  );

  const loginCustomer = (token, user) => {
    const session = { token, user };
    localStorage.setItem('hotel_customer_session', JSON.stringify(session));
    setCustomerSession(session);
  };

  const logoutCustomer = () => {
    localStorage.removeItem('hotel_customer_session');
    setCustomerSession(null);
  };

  const loginAdmin = (token, user) => {
    const session = { token, user };
    localStorage.setItem('hotel_admin_session', JSON.stringify(session));
    setAdminSession(session);
  };

  const logoutAdmin = () => {
    localStorage.removeItem('hotel_admin_session');
    setAdminSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        customer: customerSession?.user || null,
        customerToken: customerSession?.token || null,
        admin: adminSession?.user || null,
        adminToken: adminSession?.token || null,
        loginCustomer,
        logoutCustomer,
        loginAdmin,
        logoutAdmin
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
