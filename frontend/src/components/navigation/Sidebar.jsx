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
            <div className="flex items-center gap-2.5">
              <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-[#D7FF64] text-[#0A0A0C] flex items-center justify-center font-display font-black text-sm shadow-lime-glow">
                <ShieldCheck className="w-4 h-4 text-[#0A0A0C] stroke-[2.5]" />
              </div>
              {!collapsed && (
                <div className="leading-tight">
                  <span className="font-display font-black text-base text-white tracking-wide block">
                    VeriQ
                  </span>
                  <span className="text-[12px] font-mono text-[#D7FF64] tracking-tight block">
                    The Science of Data Accuracy
                  </span>
                </div>
              )}
            </div>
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
            <div className="flex items-center justify-between px-2 text-[11.5px] font-mono text-[#8A8594] uppercase tracking-wider">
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
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-xl font-display text-[14px] sm:text-[14.5px] font-medium transition-all duration-150 ${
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
                      className={`w-[18px] h-[18px] flex-shrink-0 transition-transform group-hover:scale-105 ${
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
                      className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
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
              <div className="flex items-center justify-between px-2 text-[11.5px] font-mono text-[#8A8594] uppercase tracking-wider">
                <span>Management</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Section: TQM Quality Target Widget or Collapse */}
        <div className="p-3 border-t border-[#1F1C28] space-y-3">
          {/* TQM Quality Target Status Widget */}
          {!collapsed && isDark && (
            <div className="p-3 rounded-2xl bg-[#14121A] border border-[#262230] space-y-2">
              <div className="flex justify-between items-center text-[12px] font-mono">
                <span className="text-[#8A8594]">TQM Quality Target</span>
                <span className="text-[#D7FF64] font-bold">94% Compliant</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                <div className="h-full bg-[#D7FF64] rounded-full" style={{ width: '94%' }} />
              </div>
              <NavLink
                to="/quality"
                className="block text-center w-full mt-1 py-1 rounded-xl bg-transparent border border-[#2E283A] text-[12px] font-mono text-[#A19BAA] hover:text-white hover:border-[#D7FF64] transition-all"
              >
                Quality Center
              </NavLink>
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
                  <span className="text-[12.5px] font-mono">Collapse</span>
                </>
              )}
            </button>

            {!collapsed && (
              <span className="text-[11.5px] font-mono text-[#6A6575]">v2.4.0</span>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
