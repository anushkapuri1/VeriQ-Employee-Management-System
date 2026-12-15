import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Menu,
  Bell,
  LogOut,
  User,
  Settings,
  ChevronDown,
  Building2,
  Check,
  ShieldCheck,
  Search
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { notificationsAPI } from '../../services/api';
import ThemeToggle from '../ui/ThemeToggle';

export default function Topbar({ setMobileOpen }) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [globalQuery, setGlobalQuery] = useState('');

  const { user, isEmployee, isSuperAdmin, hasPermission, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    if (isSuperAdmin) {
      navigate(`/super-admin/companies?search=${encodeURIComponent(q)}`);
    } else if (isEmployee) {
      navigate('/my-profile');
    } else if (hasPermission('employees.view') || hasPermission('employee.personal.read')) {
      navigate(`/employees?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/');
    }
  };

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationsAPI.getAll();
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // Quiet fail if session inactive
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      navigate('/login');
    } catch {
      toast.error('Logout error');
    }
  };

  const markAllRead = async () => {
    try {
      await notificationsAPI.markAllRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  // Compute title
  const pathParts = location.pathname.split('/').filter(Boolean);
  const getBreadcrumbTitle = () => {
    if (pathParts.length === 0) {
      if (user?.role === 'SUPER_ADMIN') return 'Platform Super Admin';
      if (user?.role === 'EMPLOYEE') return 'Employee Portal';
      return 'Analytics & Operations';
    }
    const first = pathParts[0];
    switch (first) {
      case 'super-admin': return 'Platform Governance';
      case 'employees': return 'Employee Directory';
      case 'departments': return 'Departments & Organization';
      case 'validation-lab': return 'Data Validation Lab';
      case 'defects': return 'Data Quality Analytics';
      case 'payroll': return 'Payroll & Compensation';
      case 'tqm': return 'Data Quality Management';
      case 'audit': return 'Audit Trail & Health';
      case 'reports': return 'Workforce Reports';
      case 'invitations': return 'Users & Invitations';
      case 'settings': return 'Company Settings';
      case 'workspace-config': return 'Workspace Template Builder';
      case 'locations': return 'Locations & Operational Units';
      case 'teams': return 'Teams & Work Allocation';
      case 'skills': return 'Skills & Certifications';
      case 'attendance': return 'Attendance, Shifts & Leaves';
      case 'roles': return 'Roles & Permissions';
      case 'approvals': return 'Four-Eyes Approval Center';
      case 'my-profile': return 'My Profile';
      case 'my-corrections': return 'Correction Requests';
      case 'my-payslips': return 'My Payslips';
      case 'corrections': return 'Correction Reviews';
      default: return first.replace('-', ' ').toUpperCase();
    }
  };

  return (
    <header className="h-16 px-4 md:px-6 flex items-center justify-between sticky top-0 z-20 transition-colors">
      {/* Left: Mobile Menu & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden p-2 rounded-xl text-brand-text dark:text-brandDark-text hover:bg-white/60 dark:hover:bg-brandDark-card/60 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-heading font-extrabold text-lg md:text-xl text-brand-text dark:text-brandDark-text tracking-tight">
            {getBreadcrumbTitle()}
          </span>
          {user?.company_name ? (
            <>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-brandDark-card text-brand-text-secondary dark:text-brandDark-text-secondary border border-brand-border dark:border-brandDark-border shadow-xs">
                <Building2 className="w-3.5 h-3.5 text-brand-primary dark:text-brandDark-primary" />
                {user.company_name}
              </span>
              {user.company_industry_label && (
                <span className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#138A83]/10 text-[#138A83] dark:text-[#55C7BA] border border-[#138A83]/30">
                  {user.company_industry_label}
                </span>
              )}
            </>
          ) : user?.role === 'SUPER_ADMIN' ? (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-brandDark-card text-coral border border-coral/30 shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-coral" />
              Platform Super Admin
            </span>
          ) : null}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Permission-Aware Global Search */}
        {!isEmployee && (
          <form onSubmit={handleGlobalSearch} className="hidden xl:block relative">
            <Search className="w-3.5 h-3.5 text-brand-text-secondary dark:text-brandDark-text-secondary absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder={isSuperAdmin ? 'Search companies...' : 'Search workforce, ID...'}
              className="pl-8 pr-3 py-1.5 w-52 text-xs rounded-xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border text-brand-text dark:text-brandDark-text focus:outline-none focus:border-brand-primary transition-all"
            />
          </form>
        )}

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative p-2.5 rounded-xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border text-brand-text-secondary dark:text-brandDark-text-secondary hover:text-brand-text dark:hover:text-white transition-all shadow-xs"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-status-error text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Flyout */}
          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-xl z-50 overflow-hidden animate-fade-in">
              <div className="p-3.5 border-b border-brand-border dark:border-brandDark-border flex items-center justify-between bg-brand-bg/50 dark:bg-brandDark-cardSecondary">
                <span className="font-heading font-bold text-sm text-brand-text dark:text-brandDark-text">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs font-semibold text-brand-primary dark:text-brandDark-primary hover:underline flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-brand-border/60 dark:divide-brandDark-border/60">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-brand-text-secondary dark:text-brandDark-text-secondary">
                    No new notifications
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 text-xs hover:bg-brand-bg/30 dark:hover:bg-brandDark-bg/30 transition-colors ${
                        !n.is_read ? 'bg-brand-mint-light/20 dark:bg-brandDark-primary/10' : ''
                      }`}
                    >
                      <p className="font-semibold text-brand-text dark:text-brandDark-text leading-snug">
                        {n.title || n.message}
                      </p>
                      {n.title && n.message && (
                        <p className="text-brand-text-secondary dark:text-brandDark-text-secondary mt-1 text-[11.5px]">
                          {n.message}
                        </p>
                      )}
                      <span className="text-[10px] text-brand-text-secondary/70 dark:text-brandDark-text-secondary/70 mt-1 block">
                        {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Pill Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border text-brand-text dark:text-brandDark-text hover:border-brand-primary transition-all shadow-xs"
          >
            <div className="w-7 h-7 rounded-lg bg-[#0F3D48] text-white flex items-center justify-center font-heading font-black text-xs shadow-xs">
              {user?.full_name?.charAt(0) || user?.email?.charAt(0) || 'U'}
            </div>
            <span className="hidden md:inline-block font-semibold text-xs text-brand-text dark:text-brandDark-text max-w-[120px] truncate">
              {user?.full_name || user?.email?.split('@')[0] || 'User'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-brand-text-secondary dark:text-brandDark-text-secondary" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-xl z-50 overflow-hidden py-1.5 animate-fade-in">
              <div className="px-4 py-2.5 border-b border-brand-border/60 dark:border-brandDark-border/60">
                <p className="text-xs font-bold text-brand-text dark:text-brandDark-text truncate">
                  {user?.full_name || 'User'}
                </p>
                <p className="text-[11px] text-brand-text-secondary dark:text-brandDark-text-secondary truncate mt-0.5">
                  {user?.email}
                </p>
              </div>

              <div className="py-1 text-xs">
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    navigate(isEmployee ? '/my-profile' : '/settings');
                  }}
                  className="w-full text-left px-4 py-2 text-brand-text dark:text-brandDark-text hover:bg-brand-bg dark:hover:bg-brandDark-cardSecondary flex items-center gap-2.5"
                >
                  <User className="w-3.5 h-3.5 text-brand-primary" />
                  <span>Profile & Account</span>
                </button>

                {!isEmployee && (
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full text-left px-4 py-2 text-brand-text dark:text-brandDark-text hover:bg-brand-bg dark:hover:bg-brandDark-cardSecondary flex items-center gap-2.5"
                  >
                    <Settings className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Settings</span>
                  </button>
                )}

                <div className="my-1 border-t border-brand-border/60 dark:border-brandDark-border/60" />

                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-status-error hover:bg-status-error/10 flex items-center gap-2.5 font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
