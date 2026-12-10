import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import api, { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = async () => {
    try {
      const response = await authAPI.me();
      setUser(response.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email, password) => {
    const response = await authAPI.login({ email, password });
    setUser(response.data.user);
    return response.data;
  };

  const register = async (data) => {
    let response;
    if (data?.invitation_token || data?.token || (data?.endpoint && data.endpoint !== '/auth/register-company')) {
      const endpoint = data.endpoint || '/auth/accept-invitation';
      response = await api.post(endpoint, {
        ...data,
        token: data.token || data.invitation_token,
      });
    } else {
      response = await authAPI.registerCompany(data);
    }
    if (response.data?.user) {
      setUser(response.data.user);
    }
    return response.data;
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } finally {
      setUser(null);
    }
  };

  const roleHelpers = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    const isSuperAdmin = role === 'SUPER_ADMIN';
    const isCompanyAdmin = role === 'COMPANY_ADMIN';
    const isHRManager = role === 'HR_MANAGER';
    const isEmployee = role === 'EMPLOYEE';

    return {
      role,
      isSuperAdmin,
      isCompanyAdmin,
      isHRManager,
      isEmployee,
      // Common aliases used across components
      isAdmin: isCompanyAdmin || isSuperAdmin,
      isHR: isHRManager,
      // Permission helpers
      canManageCompany: isCompanyAdmin,
      canManageHR: isCompanyAdmin || isHRManager,
      canViewReports: isCompanyAdmin || isHRManager,
      canRunValidation: isCompanyAdmin || isHRManager,
      canApprovePayroll: isCompanyAdmin,
      canProcessPayroll: isCompanyAdmin || isHRManager,
      canAccessSuperAdmin: isSuperAdmin,
    };
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        register,
        logout,
        checkAuth,
        ...roleHelpers,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
