import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  FlaskConical,
  AlertTriangle,
  ClipboardCheck,
  DollarSign,
  Award,
  History,
  FileBarChart2,
  UserPlus,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  User,
  ShieldCheck,
  Activity,
  CheckSquare,
  Clock,
  Sliders,
  FileCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { user, isSuperAdmin, isCompanyAdmin, isHRManager, isEmployee } = useAuth();

  const getNavItems = () => {
    if (isSuperAdmin) {
      return [
        { label: 'Platform Console', path: '/super-admin', icon: ShieldCheck },
        { label: 'Companies', path: '/super-admin/companies', icon: Building2 },
        { label: 'Pending Approvals', path: '/super-admin/pending', icon: Clock },
        { label: 'Platform Activity', path: '/super-admin/activity', icon: History },
        { label: 'Platform Settings', path: '/settings', icon: Settings },
      ];
    }

    if (isEmployee) {
      return [
        { label: 'Dashboard', path: '/', icon: LayoutDashboard },
        { label: 'Profile', path: '/my-profile', icon: User },
        { label: 'Correction Requests', path: '/my-corrections', icon: ClipboardCheck },
        { label: 'My Payslips', path: '/my-payslips', icon: DollarSign },
      ];
    }

    if (isHRManager) {
      return [
        { label: 'Dashboard', path: '/', icon: LayoutDashboard },
        { label: 'Employees', path: '/employees', icon: Users },
        { label: 'Departments', path: '/departments', icon: Building2 },
        { label: 'Change Requests', path: '/approvals', icon: FileCheck },
        { label: 'Validation Lab', path: '/validation-lab', icon: FlaskConical },
        { label: 'Defect Analytics', path: '/defects', icon: Activity },
        { label: 'Payroll Operations', path: '/payroll', icon: DollarSign },
        { label: 'TQM Studio', path: '/tqm', icon: Award },
        { label: 'Reports', path: '/reports', icon: FileBarChart2 },
        { label: 'Correction Reviews', path: '/corrections', icon: ClipboardCheck },
        { label: 'My Profile', path: '/my-profile', icon: User },
      ];
    }

    // Company Admin
    return [
      { label: 'Dashboard', path: '/', icon: LayoutDashboard },
      { label: 'Employees', path: '/employees', icon: Users },
      { label: 'Departments', path: '/departments', icon: Building2 },
      { label: 'HR Team', path: '/invitations', icon: UserPlus },
      { label: 'Approval Center', path: '/approvals', icon: CheckSquare },
      { label: 'Validation Lab', path: '/validation-lab', icon: FlaskConical },
      { label: 'Payroll', path: '/payroll', icon: DollarSign },
      { label: 'TQM Studio', path: '/tqm', icon: Award },
      { label: 'Audit Trail', path: '/audit', icon: History },
      { label: 'Reports', path: '/reports', icon: FileBarChart2 },
      { label: 'Settings', path: '/settings', icon: Settings },
    ];
  };

  const navItems = getNavItems();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F3D48] text-[#C5E4EB] select-none shadow-sidebar border-r border-[#185867]/60">
      {/* Brand Header */}
      <div className="h-20 flex items-center justify-between px-5 border-b border-[#185867]/60">
        <div className="flex items-center gap-3.5 overflow-hidden">
          <div className="w-10 h-10 rounded-xl bg-[#196373] border border-[#22D3EE]/30 flex items-center justify-center text-white font-bold shadow-md shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#22D3EE]" />
          </div>
          {!collapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="font-heading font-black text-xl text-white tracking-tight leading-tight">
                Veri<span className="text-[#22D3EE]">Q</span>
              </span>
              <span className="text-[11px] text-[#8AC1CD] truncate font-medium">
                Workforce Intelligence
              </span>
            </div>
          )}
        </div>

        {/* Mobile close button */}
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-[#8AC1CD] hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role Tag */}
      {!collapsed && user && (
        <div className="px-5 py-2.5 bg-[#0D3640] border-b border-[#185867]/40 flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#22D3EE] uppercase tracking-wider">
            {user.role?.replace('_', ' ')}
          </span>
          <span className="text-[11px] text-[#8AC1CD] truncate max-w-[130px]">
            {isSuperAdmin ? 'Platform HQ' : (user.company_name || 'Organization')}
          </span>
        </div>
      )}

      {/* Navigation Links (Matches Reference Image 1) */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center gap-3.5 px-3.5 py-3 rounded-xl font-medium text-[13.5px] transition-all duration-200 ${
                  isActive
                    ? 'bg-[#196373] text-white font-semibold shadow-sm'
                    : 'text-[#B2D6DE] hover:bg-[#144B57] hover:text-white'
                }`
              }
              title={collapsed ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  {/* Active Indicator Bar (Cyan pill on left edge - Image 1) */}
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1.5 bg-[#22D3EE] rounded-r-full shadow-[0_0_8px_#22D3EE]" />
                  )}

                  <Icon
                    className={`w-5 h-5 shrink-0 transition-colors ${
                      isActive ? 'text-[#22D3EE]' : 'text-[#8AC1CD] group-hover:text-white'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Desktop Collapse Toggle */}
      <div className="hidden md:flex p-3.5 border-t border-[#185867]/60 justify-end">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-2 rounded-xl text-[#8AC1CD] hover:text-white hover:bg-[#144B57] transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col flex-shrink-0 transition-all duration-300 ease-in-out z-30 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-full py-4 pl-4 pr-1">
          <div className="h-full rounded-2xl overflow-hidden shadow-xl border border-[#185867]/80">
            {sidebarContent}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden animate-fade-in"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Sidebar Slider */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 z-50 md:hidden transform transition-transform duration-300 ease-in-out p-3 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-full rounded-2xl overflow-hidden shadow-2xl border border-[#185867]">
          {sidebarContent}
        </div>
      </aside>
    </>
  );
}
