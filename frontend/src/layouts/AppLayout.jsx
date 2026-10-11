import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  FlaskConical,
  Award,
  History,
  FileBarChart2,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  LogOut,
  Bell,
  Search,
  Menu,
  X,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      navigate('/login');
    } catch {
      toast.error('Logout error');
    }
  };

  const navItems = [
    { label: 'Overview', path: '/', icon: LayoutDashboard },
    { label: 'Employees', path: '/employees', icon: Users },
    { label: 'Data Quality', path: '/quality', icon: ShieldCheck },
    { label: 'Validation Lab', path: '/validation-lab', icon: FlaskConical },
    { label: 'TQM Studio', path: '/tqm', icon: Award },
    { label: 'Audit Trail', path: '/audit', icon: History },
    { label: 'Reports', path: '/reports', icon: FileBarChart2 },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  // Breadcrumbs calculation
  const getBreadcrumbs = () => {
    const current = navItems.find((item) =>
      item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
    );
    return current ? current.label : 'Overview';
  };

  return (
    <div className="flex h-screen overflow-hidden bg-ivory dark:bg-charcoal-900 text-charcoal dark:text-ivory selection:bg-lime selection:text-plum-900">
      {/* ── Mobile Sidebar Backdrop ──────────────────────────── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-plum-950/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Sidebar (Deep Plum #24152F) ──────────────────────── */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 flex flex-col bg-plum-900 text-ivory border-r border-plum-800 transition-all duration-200 select-none ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-18 px-5 border-b border-plum-800/80">
          <div className="flex items-center gap-3 overflow-hidden">
            {/* Distinctive Monogram */}
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-plum-800 border border-lime/30 flex items-center justify-center font-display font-extrabold text-xl text-lime shadow-lime-glow">
              V
            </div>
            {!collapsed && (
              <div className="overflow-hidden leading-tight">
                <span className="font-display font-black text-lg tracking-wider text-ivory block">
                  Veri<span className="text-lime">Q</span>
                </span>
                <span className="text-2xs font-mono tracking-tight text-muted-light uppercase block truncate">
                  The Science of Data Accuracy
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-muted-light hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TQM System Badge */}
        {!collapsed && (
          <div className="mx-4 mt-3 px-3 py-1.5 rounded-lg bg-plum-800/60 border border-plum-700/50 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-teal animate-pulse" />
            <span className="text-2xs font-mono text-muted-light uppercase tracking-wider">
              TQM Operational System
            </span>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-display text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-lime text-plum-950 font-bold shadow-lime-glow'
                    : 'text-ivory-200 hover:bg-plum-800 hover:text-white'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon
                  className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                    isActive ? 'text-plum-950 stroke-[2.5]' : 'text-muted-light group-hover:text-ivory'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* User Card & Collapse Bar */}
        <div className="p-3 border-t border-plum-800/80 space-y-2">
          {!collapsed && user && (
            <div className="flex items-center gap-3 p-2 rounded-xl bg-plum-800/50 border border-plum-700/40">
              <div className="w-8 h-8 rounded-lg bg-lime/20 border border-lime/40 text-lime font-mono text-xs font-bold flex items-center justify-center">
                {user.full_name?.charAt(0) || 'A'}
              </div>
              <div className="flex-1 min-w-0 leading-tight">
                <p className="text-xs font-bold text-ivory truncate">{user.full_name}</p>
                <p className="text-2xs font-mono text-muted-light truncate">{user.email}</p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex items-center gap-2 p-2 rounded-lg text-muted-light hover:text-ivory hover:bg-plum-800 transition-colors w-full justify-center"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className="w-5 h-5" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span className="text-xs font-medium">Collapse</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main Canvas (Warm Ivory #F8F5ED) ────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-18 flex items-center justify-between px-6 border-b border-canvas-border dark:border-charcoal-700 bg-white/70 dark:bg-charcoal-800/70 backdrop-blur-md z-10 select-none">
          {/* Left: Mobile Toggle + Breadcrumbs */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-ivory-200 dark:hover:bg-charcoal-700 text-charcoal dark:text-ivory"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted font-mono uppercase tracking-wider hidden sm:inline">
                VeriQ
              </span>
              <span className="text-muted hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-base text-charcoal-900 dark:text-ivory">
                {getBreadcrumbs()}
              </h1>
            </div>
          </div>

          {/* Right: Quick actions & controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* TQM Verification Status Indicator */}
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal/10 border border-teal/30 text-teal-dark dark:text-teal text-xs font-mono font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>TQM ACTIVE</span>
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal dark:text-ivory hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
              title={isDark ? 'Switch to Warm Ivory theme' : 'Switch to Dark Charcoal theme'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-lime" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications Popover Toggle */}
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="relative p-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal dark:text-ivory hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral" />
              </button>

              {notificationsOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-xl p-4 text-xs z-50 animate-scale-up"
                  onClick={() => setNotificationsOpen(false)}
                >
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-canvas-border dark:border-charcoal-700">
                    <span className="font-display font-bold text-sm text-charcoal dark:text-ivory">
                      System Notifications
                    </span>
                    <span className="text-2xs text-muted font-mono">Live</span>
                  </div>
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
                      <p className="font-semibold text-charcoal dark:text-ivory">
                        TQM Quality Scan Ready
                      </p>
                      <p className="text-2xs text-muted mt-0.5">
                        Continuous audit completed. 0 critical errors admitted.
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
                      <p className="font-semibold text-charcoal dark:text-ivory">
                        Database Synchronized
                      </p>
                      <p className="text-2xs text-muted mt-0.5">
                        15 employee profiles loaded from persistent SQLite store.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-xs font-semibold text-coral hover:bg-coral/10 hover:border-coral/40 transition-colors"
              title="Sign out of VeriQ"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
