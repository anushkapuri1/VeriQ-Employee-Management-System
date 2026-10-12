import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  CheckCircle2,
  Bell,
  LogOut,
  User,
  Settings,
  ChevronDown,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SearchBar from '../ui/SearchBar';
import ThemeToggle from '../ui/ThemeToggle';

export default function Topbar({ setMobileOpen }) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  // Close dropdowns on outside click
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

  const getPageInfo = () => {
    const path = location.pathname;
    if (path === '/') return { title: 'Operational Overview', breadcrumb: 'Dashboard' };
    if (path.startsWith('/employees')) return { title: 'Employee Directory', breadcrumb: 'Staff Records' };
    if (path.startsWith('/quality')) return { title: 'Data Quality Center', breadcrumb: '4-Pillar Quality' };
    if (path.startsWith('/validation-lab')) return { title: 'Validation Lab', breadcrumb: 'Pre-Ingestion Testing' };
    if (path.startsWith('/tqm')) return { title: 'TQM Studio', breadcrumb: 'Continuous Improvement' };
    if (path.startsWith('/audit')) return { title: 'Audit Trail', breadcrumb: 'Immutable Logs' };
    if (path.startsWith('/reports')) return { title: 'Reports & Analytics', breadcrumb: 'Workforce Intelligence' };
    if (path.startsWith('/settings')) return { title: 'Settings', breadcrumb: 'System Controls' };
    return { title: 'VeriQ Platform', breadcrumb: 'Overview' };
  };

  const pageInfo = getPageInfo();

  return (
    <header className="h-16 flex items-center justify-between px-4 sm:px-6 border-b border-canvas-border dark:border-[#2B2738] bg-white/80 dark:bg-[#15131C]/90 backdrop-blur-md z-30 select-none transition-colors">
      {/* Left: Mobile Toggle + Breadcrumb & Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setMobileOpen(true)}
          className="lg:hidden p-1.5 rounded-xl border border-canvas-border dark:border-charcoal-700 hover:bg-ivory-200 dark:hover:bg-charcoal-800 text-charcoal dark:text-ivory transition-colors"
          aria-label="Open mobile navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12px] font-mono uppercase tracking-wider text-muted">
            <span className="text-muted-dark dark:text-muted-light font-bold">VeriQ</span>
            <span>/</span>
            <span className="truncate">{pageInfo.breadcrumb}</span>
          </div>
          <h1 className="font-display font-extrabold text-[15px] sm:text-[16.5px] text-charcoal-900 dark:text-ivory tracking-tight truncate leading-tight">
            {pageInfo.title}
          </h1>
        </div>
      </div>

      {/* Middle: Global Search Bar (hidden on overview page to avoid duplicate search inputs) */}
      {location.pathname !== '/' && (
        <div className="hidden md:block flex-1 max-w-xs lg:max-w-md mx-4">
          <SearchBar />
        </div>
      )}

      {/* Right: Quick actions, notifications, theme switcher, profile dropdown */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* TQM Verification Status Pill */}
        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal/10 border border-teal/30 text-teal-dark dark:text-teal text-[12px] font-mono font-bold tracking-wide">
          <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>TQM VERIFIED</span>
        </div>

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Notifications Popover */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative p-2 rounded-xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] text-charcoal-700 dark:text-ivory hover:bg-ivory-200 dark:hover:bg-[#23202E] transition-all shadow-sm"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral animate-pulse" />
          </button>

          {notificationsOpen && (
            <div
              className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#181620] border border-canvas-border dark:border-[#2B2738] shadow-2xl p-4 text-xs z-50 animate-scale-up"
            >
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-canvas-border dark:border-charcoal-700">
                <span className="font-display font-bold text-xs text-charcoal dark:text-ivory flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-lime-dark dark:text-lime" />
                  Live Audit Feed
                </span>
                <span className="text-3xs text-muted font-mono bg-ivory-200 dark:bg-charcoal-700 px-2 py-0.5 rounded-full">
                  Real-time
                </span>
              </div>
              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-ivory-100/70 dark:bg-charcoal-800/60 border border-canvas-border/80 dark:border-charcoal-700/60">
                  <p className="font-bold text-xs text-charcoal-900 dark:text-ivory">
                    Zero-Defect Enforcement
                  </p>
                  <p className="text-2xs text-muted mt-0.5 leading-relaxed">
                    All mutation attempts are checked through client, server, and SQLite schemas.
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-ivory-100/70 dark:bg-charcoal-800/60 border border-canvas-border/80 dark:border-charcoal-700/60">
                  <p className="font-bold text-xs text-charcoal-900 dark:text-ivory">
                    SQLite Store Synchronized
                  </p>
                  <p className="text-2xs text-muted mt-0.5 leading-relaxed">
                    Persistent database ready. Formula injection sanitization active on CSV paths.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Profile Menu Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 p-1 sm:p-1.5 sm:pr-2.5 rounded-xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] hover:bg-ivory-200 dark:hover:bg-[#23202E] transition-all shadow-sm"
          >
            <div className="w-7 h-7 rounded-lg bg-plum-900 dark:bg-lime/20 text-lime dark:text-lime font-mono text-xs font-bold flex items-center justify-center">
              {user?.full_name?.charAt(0) || 'A'}
            </div>
            <span className="hidden sm:inline font-display font-bold text-xs text-charcoal-900 dark:text-ivory max-w-[100px] truncate">
              {user?.full_name || 'Admin'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-muted hidden sm:inline" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#181620] border border-canvas-border dark:border-[#2B2738] shadow-2xl p-2 text-xs z-50 animate-scale-up">
              <div className="px-3 py-2 border-b border-canvas-border dark:border-charcoal-700/80 mb-1">
                <p className="font-bold text-xs text-charcoal-900 dark:text-ivory truncate">
                  {user?.full_name || 'Active User'}
                </p>
                <p className="text-2xs font-mono text-muted truncate">
                  {user?.email || 'authenticated@veriq.local'}
                </p>
                <span className="inline-block mt-1.5 text-3xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-lime/20 text-plum-900 dark:text-lime">
                  {user?.role || 'viewer'}
                </span>
              </div>

              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-ivory-100 dark:hover:bg-charcoal-700/60 flex items-center gap-2.5 text-charcoal-700 dark:text-ivory-200"
                >
                  <Settings className="w-3.5 h-3.5 text-muted" />
                  <span>Quality Settings</span>
                </button>
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/audit');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-ivory-100 dark:hover:bg-charcoal-700/60 flex items-center gap-2.5 text-charcoal-700 dark:text-ivory-200"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-muted" />
                  <span>Audit Logs</span>
                </button>
              </div>

              <div className="pt-1 mt-1 border-t border-canvas-border dark:border-charcoal-700/80">
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-coral/10 text-coral flex items-center gap-2.5 font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
