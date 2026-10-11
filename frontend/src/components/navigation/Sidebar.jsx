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
  ChevronDown,
  X,
  Zap,
  Activity,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const location = useLocation();

  const navItems = [
    { label: 'Overview', path: '/', icon: LayoutDashboard, badge: '+12' },
    { label: 'Employees', path: '/employees', icon: Users, badge: '15' },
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
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar - Pure Dark Canvas matching Image 1 & Image 2 */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 flex flex-col bg-[#0C0A10] text-white border-r border-[#1F1C28] transition-all duration-200 select-none shadow-2xl lg:shadow-none ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[#1F1C28]">
          <div className="flex items-center gap-3 overflow-hidden">
            {isDark ? (
              /* Image 2 Dark: Bright Neon Yellow-Lime Button */
              <div className="flex items-center gap-2.5">
                <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-[#D7FF64] text-[#0A0A0C] flex items-center justify-center font-display font-black text-sm shadow-lime-glow">
                  <Activity className="w-4 h-4 stroke-[2.5]" />
                </div>
                {!collapsed && (
                  <span className="font-display font-black text-base text-white tracking-wide">
                    Pulse <span className="text-2xs font-mono text-[#D7FF64]">· VeriQ</span>
                  </span>
                )}
              </div>
            ) : (
              /* Image 1 Light: Leaf/Hexagon Icon + Sociae / VeriQ */
              <div className="flex items-center gap-2.5">
                <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-[#1E192B] border border-[#52C41A]/50 text-[#52C41A] flex items-center justify-center font-display font-black text-sm shadow-sm">
                  <ShieldCheck className="w-4 h-4 text-[#52C41A]" />
                </div>
                {!collapsed && (
                  <div className="leading-tight">
                    <span className="font-display font-black text-base text-white tracking-wider block">
                      Sociae <span className="text-[#52C41A]">· VeriQ</span>
                    </span>
                    <span className="text-3xs font-mono text-[#8A8594] uppercase tracking-tight block">
                      Data Accuracy Engine
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-[#8A8594] hover:text-white"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Section */}
        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto no-scrollbar">
          {/* Group Header matching Image 1 */}
          {!collapsed && !isDark && (
            <div className="flex items-center justify-between px-2 text-3xs font-mono text-[#8A8594] uppercase tracking-wider">
              <span>Performance</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          )}

          <div className="space-y-1">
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
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-xl font-display text-xs sm:text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? isDark
                        ? 'bg-[#D7FF64] text-[#0A0A0C] font-extrabold shadow-[0_0_20px_rgba(215,255,100,0.35)]'
                        : 'bg-[#1C1726] text-white border border-[#2F263E]'
                      : 'text-[#A19BAA] hover:bg-[#181422] hover:text-white'
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 sm:w-4.5 sm:h-4.5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                        isActive
                          ? isDark
                            ? 'text-[#0A0A0C] stroke-[2.5]'
                            : 'text-[#D7FF64]'
                          : 'text-[#8A8594] group-hover:text-white'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>

                  {/* Badge count matching Image 1 ("Overview +12") */}
                  {!collapsed && item.badge && !isDark && (
                    <span
                      className={`text-3xs font-mono font-bold px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[#52C41A]/20 text-[#52C41A]'
                          : 'bg-[#1C1726] text-[#8A8594]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>

          {!collapsed && !isDark && (
            <div className="pt-2 border-t border-[#1F1C28] space-y-1">
              <div className="flex items-center justify-between px-2 text-3xs font-mono text-[#8A8594] uppercase tracking-wider">
                <span>Management</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Section: Image 2 "Compute Credits" Widget or Image 1 Collapse */}
        <div className="p-3 border-t border-[#1F1C28] space-y-3">
          {/* Image 2 Compute Credits / Quality Health Widget */}
          {!collapsed && isDark && (
            <div className="p-3 rounded-2xl bg-[#14121A] border border-[#262230] space-y-2">
              <div className="flex justify-between items-center text-3xs font-mono">
                <span className="text-[#8A8594]">Compute credits</span>
                <span className="text-white font-bold">68% left</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                <div className="h-full bg-[#D7FF64] rounded-full" style={{ width: '68%' }} />
              </div>
              <button
                onClick={() => setCollapsed(false)}
                className="w-full mt-1 py-1 rounded-xl bg-transparent border border-[#2E283A] text-3xs font-mono text-[#A19BAA] hover:text-white hover:border-[#D7FF64] transition-all"
              >
                Upgrade plan
              </button>
            </div>
          )}

          {/* User profile info & Collapse */}
          <div className="flex items-center justify-between pt-1">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="flex items-center gap-2 p-1.5 rounded-xl text-[#8A8594] hover:text-white hover:bg-[#181422] transition-colors text-xs font-medium"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span className="text-2xs font-mono">Collapse</span>
                </>
              )}
            </button>

            {!collapsed && (
              <span className="text-3xs font-mono text-[#6A6575]">v2.4.0</span>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
