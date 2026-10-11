import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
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
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const { user } = useAuth();
  const location = useLocation();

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

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-plum-950/70 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar - Deep Black / Plum Canvas (#0D0A12) */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 flex flex-col bg-[#110B17] dark:bg-[#0C0A10] text-ivory border-r border-[#261A33] dark:border-[#221E2C] transition-all duration-200 select-none shadow-2xl lg:shadow-none ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[#261A33] dark:border-[#221E2C]">
          <div className="flex items-center gap-3 overflow-hidden">
            {/* Electric Lime Monogram */}
            <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-plum-900 dark:bg-[#1E192B] border border-lime/40 flex items-center justify-center font-display font-black text-lg text-lime shadow-lime-glow">
              V
            </div>
            {!collapsed && (
              <div className="overflow-hidden leading-tight">
                <span className="font-display font-black text-base tracking-wider text-ivory block">
                  Veri<span className="text-lime">Q</span>
                </span>
                <span className="text-3xs font-mono tracking-tight text-muted-light uppercase block truncate">
                  The Science of Data Accuracy
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-muted-light hover:text-white"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TQM System Badge */}
        {!collapsed && (
          <div className="mx-3 mt-3 px-3 py-1.5 rounded-xl bg-[#1C1326] dark:bg-[#171420] border border-[#2F2140] dark:border-[#292436] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal animate-pulse" />
              <span className="text-3xs font-mono text-muted-light uppercase tracking-wider font-semibold">
                TQM Engine
              </span>
            </div>
            <span className="text-3xs font-mono font-bold text-lime">v2.4</span>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto no-scrollbar">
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
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl font-display text-xs sm:text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-lime text-plum-950 font-bold shadow-lime-glow'
                    : 'text-ivory-200 hover:bg-[#20152D] dark:hover:bg-[#1C1828] hover:text-white'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon
                  className={`w-4 h-4 sm:w-4.5 sm:h-4.5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                    isActive ? 'text-plum-950 stroke-[2.5]' : 'text-muted-light group-hover:text-ivory'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* User Card & Collapse Control */}
        <div className="p-3 border-t border-[#261A33] dark:border-[#221E2C] space-y-2">
          {!collapsed && user && (
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#1C1326] dark:bg-[#171420] border border-[#2F2140] dark:border-[#292436]">
              <div className="w-7 h-7 rounded-lg bg-lime/20 border border-lime/40 text-lime font-mono text-xs font-bold flex items-center justify-center flex-shrink-0">
                {user.full_name?.charAt(0) || 'A'}
              </div>
              <div className="flex-1 min-w-0 leading-tight">
                <p className="text-xs font-bold text-ivory truncate">{user.full_name}</p>
                <p className="text-3xs font-mono text-muted-light truncate">{user.email}</p>
              </div>
            </div>
          )}

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex items-center gap-2 p-2 rounded-xl text-muted-light hover:text-ivory hover:bg-[#20152D] dark:hover:bg-[#1C1828] transition-colors w-full justify-center text-xs font-medium"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
