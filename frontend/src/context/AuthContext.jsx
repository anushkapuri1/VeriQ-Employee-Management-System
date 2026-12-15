import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import api, { authAPI, industryAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [industryConfig, setIndustryConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadWorkspaceConfig = useCallback(async (activeUser) => {
    if (!activeUser || (activeUser.role || '').toUpperCase() === 'SUPER_ADMIN' || !activeUser.company_id) {
      setIndustryConfig(null);
      return;
    }
    try {
      const res = await industryAPI.getWorkspace();
      setIndustryConfig(res.data?.config || null);
    } catch {
      setIndustryConfig(null);
    }
  }, []);

  const checkAuth = async () => {
    try {
      const response = await authAPI.me();
      const loadedUser = response.data.user;
      setUser(loadedUser);
      await loadWorkspaceConfig(loadedUser);
    } catch {
      setUser(null);
      setIndustryConfig(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email, password) => {
    const response = await authAPI.login({ email, password });
    const loggedUser = response.data.user;
    setUser(loggedUser);
    await loadWorkspaceConfig(loggedUser);
    return response.data;
  };

  const registerUniversal = async (data) => {
    const response = await authAPI.registerUniversal(data);
    if (response.data?.user && response.data?.registration_type === 'join_company') {
      setUser(response.data.user);
      await loadWorkspaceConfig(response.data.user);
    }
    return response.data;
  };

  const register = async (data) => {
    if (data?.endpoint === '/auth/register-universal' || data?.registration_type) {
      return registerUniversal(data);
    }
    let response;
    const isCompanyReg = !data?.invitation_token && !data?.token && (!data?.endpoint || data.endpoint === '/auth/register-company' || data.endpoint === '/auth/register/company');
    if (isCompanyReg) {
      response = await authAPI.registerCompany(data);
    } else {
      const endpoint = data.endpoint || '/auth/accept-invitation';
      response = await api.post(endpoint, {
        ...data,
        token: data.token || data.invitation_token,
      });
    }
    if (response.data?.user) {
      setUser(response.data.user);
      await loadWorkspaceConfig(response.data.user);
    }
    return response.data;
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } finally {
      setUser(null);
      setIndustryConfig(null);
    }
  };

  const roleHelpers = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const enabledModules = Array.isArray(industryConfig?.enabled_modules) ? industryConfig.enabled_modules : [];

    const isSuperAdmin = role === 'SUPER_ADMIN';
    const isCompanyOwner = role === 'COMPANY_OWNER';
    const isCompanyAdmin = role === 'COMPANY_ADMIN' || isCompanyOwner;
    const isHRManager = role === 'HR_MANAGER';
    const isAccountant = role === 'ACCOUNTANT';
    const isEmployee = role === 'EMPLOYEE';
    const isCustomRole = role === 'CUSTOM';

    const hasPermission = (permCode) => permissions.includes(permCode);

    const hasModule = (moduleSlug) => {
      if (!industryConfig) return true;
      return enabledModules.includes(moduleSlug);
    };

    return {
      role,
      permissions,
      enabledModules,
      isSuperAdmin,
      isCompanyOwner,
      isCompanyAdmin,
      isHRManager,
      isAccountant,
      isEmployee,
      isCustomRole,
      hasPermission,
      hasModule,
      isAdmin: isCompanyAdmin || isSuperAdmin,
      isHR: isHRManager,
      canManageCompany: isCompanyAdmin || hasPermission('company.settings.manage'),
      canManageHR: isCompanyAdmin || isHRManager || hasPermission('employees.manage'),
      canViewReports: isCompanyAdmin || isHRManager || isAccountant || hasPermission('reports.view'),
      canRunValidation: isCompanyAdmin || isHRManager || hasPermission('validation.run'),
      canViewFinancial: isAccountant || hasPermission('employee.salary.read') || hasPermission('payroll.read'),
      canManageBank: isAccountant || hasPermission('employee.bank.read') || hasPermission('employee.bank.update'),
      canApprovePayroll: isAccountant || hasPermission('payroll.approve'),
      canProcessPayroll: isAccountant || hasPermission('payroll.process'),
      canAccessSuperAdmin: isSuperAdmin,
    };
  }, [user, industryConfig]);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        industryConfig,
        setIndustryConfig,
        refreshWorkspace: () => loadWorkspaceConfig(user),
        loading,
        login,
        register,
        registerUniversal,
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
