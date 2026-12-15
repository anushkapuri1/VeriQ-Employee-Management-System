import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  FlaskConical,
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
  FileCheck,
  MapPin,
  Layers,
  Cpu,
  CalendarClock,
  Shield,
  Sliders
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const {
    user,
    industryConfig,
    isSuperAdmin,
    isCompanyAdmin,
    isHRManager,
    isEmployee,
    hasPermission,
    hasModule,
  } = useAuth();

  const term = industryConfig?.terminology || {};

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
      const empItems = [
        { label: 'My Portal', path: '/', icon: LayoutDashboard },
        { label: 'My Profile & Docs', path: '/my-profile', icon: User },
        { label: 'My Salary & Payslips', path: '/my-payslips', icon: DollarSign },
        { label: 'My Requests', path: '/my-corrections', icon: ClipboardCheck },
      ];
      if (hasModule('attendance_leave')) {
        empItems.push({ label: 'My Attendance & Leave', path: '/attendance', icon: CalendarClock });
      }
      if (hasModule('teams') || hasModule('work_allocation')) {
        empItems.push({ label: term.work_label || 'My Work & Teams', path: '/teams', icon: Layers });
      }
      if (hasModule('skills') || hasModule('certifications')) {
        empItems.push({ label: term.skills_label || 'Skills & Certs', path: '/skills', icon: Cpu });
      }
      return empItems;
    }

    // Dynamic Workspace Sidebar for Company Owner, Company Admin, HR Manager, Accountant & Custom Roles
    const items = [{ label: 'Overview', path: '/', icon: LayoutDashboard }];

    if (hasPermission('employees.view') || hasPermission('employee.personal.read')) {
      items.push({ label: term.worker_label || 'Employees', path: '/employees', icon: Users });
    }
    if (hasPermission('departments.view')) {
      items.push({ label: term.department_label || 'Departments', path: '/departments', icon: Building2 });
    }
    if (hasModule('locations') && hasPermission('locations.view')) {
      items.push({ label: term.unit_plural || 'Locations', path: '/locations', icon: MapPin });
    }
    if ((hasModule('teams') || hasModule('work_allocation')) && hasPermission('teams.view')) {
      items.push({ label: term.team_label || 'Teams & Work', path: '/teams', icon: Layers });
    }
    if ((hasModule('skills') || hasModule('certifications')) && hasPermission('skills.view')) {
      items.push({ label: term.skills_label || 'Skills & Certs', path: '/skills', icon: Cpu });
    }
    if ((hasModule('attendance_leave') || hasModule('shifts')) && hasPermission('attendance.own')) {
      items.push({ label: term.shift_label || 'Attendance & Shifts', path: '/attendance', icon: CalendarClock });
    }
    if (hasPermission('approvals.view')) {
      items.push({
        label: isHRManager ? 'Change Requests' : 'Approval Center',
        path: '/approvals',
        icon: isHRManager ? FileCheck : CheckSquare,
      });
    }
    if (hasModule('validation_lab') && hasPermission('validation.run')) {
      items.push({ label: 'Validation Lab', path: '/validation-lab', icon: FlaskConical });
    }
    if (hasModule('defects') && hasPermission('defects.manage')) {
      items.push({ label: 'Defects & Corrections', path: '/defects', icon: Activity });
    }
    if (hasModule('payroll') && (hasPermission('payroll.read') || hasPermission('payroll.view'))) {
      items.push({ label: 'Payroll & Banking', path: '/payroll', icon: DollarSign });
    }
    if (hasModule('tqm') && hasPermission('tqm.manage')) {
      items.push({ label: 'TQM Studio', path: '/tqm', icon: Award });
    }
    if (hasPermission('audit.view')) {
      items.push({ label: 'Audit Trail', path: '/audit', icon: History });
    }
    if (hasModule('reports') && hasPermission('reports.view')) {
      items.push({ label: 'Reports', path: '/reports', icon: FileBarChart2 });
    }
    if (hasPermission('users.invite')) {
      items.push({ label: 'Users & Invites', path: '/invitations', icon: UserPlus });
    }
    if (hasPermission('roles.manage')) {
      items.push({ label: 'Roles & Permissions', path: '/roles', icon: Shield });
    }
    if (isCompanyAdmin || hasPermission('company.settings.manage')) {
      items.push({ label: 'Workspace Builder', path: '/workspace-config', icon: Sliders });
      items.push({ label: 'Settings', path: '/settings', icon: Settings });
    }

    return items;
  };

  const navItems = getNavItems();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F3D48] text-[#C5E4EB] select-none shadow-sidebar border-r border-[#185867]/60">
      <div className="h-20 flex items-center justify-between px-5 border-b border-[#185867]/60">
        <div className="flex items-center gap-3.5 overflow-hidden">
          {user?.company_logo_url ? (
            <img src={user.company_logo_url} alt="Logo" className="w-10 h-10 rounded-xl object-cover border border-[#22D3EE]/30 shrink-0" />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#196373] border border-[#22D3EE]/30 flex items-center justify-center text-white font-bold shadow-md shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#22D3EE]" />
            </div>
          )}
          {!collapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="font-heading font-black text-xl text-white tracking-tight leading-tight">
                Veri<span className="text-[#22D3EE]">Q</span>
              </span>
              <span className="text-[11px] text-[#8AC1CD] truncate font-medium">
                {isSuperAdmin ? 'Platform Governance' : (industryConfig?.industry_label || 'Multi-Industry EMS')}
              </span>
            </div>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-[#8AC1CD] hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {!collapsed && user && (
        <div className="px-5 py-2.5 bg-[#0D3640] border-b border-[#185867]/40 flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#22D3EE] uppercase tracking-wider truncate">
            {(user.custom_role_name || user.role?.replace('_', ' '))}
          </span>
          <span className="text-[11px] text-[#8AC1CD] truncate max-w-[125px]">
            {isSuperAdmin ? 'Platform HQ' : (user.company_name || 'Organization')}
          </span>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-[13px] transition-all duration-200 ${
                  isActive
                    ? 'bg-[#196373] text-white font-semibold shadow-sm'
                    : 'text-[#B2D6DE] hover:bg-[#144B57] hover:text-white'
                }`
              }
              title={collapsed ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1.5 bg-[#22D3EE] rounded-r-full shadow-[0_0_8px_#22D3EE]" />
                  )}
                  <Icon
                    className={`w-4.5 h-4.5 shrink-0 transition-colors ${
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
      <aside className={`hidden md:block shrink-0 transition-all duration-300 ${collapsed ? 'w-20' : 'w-64'}`}>
        {sidebarContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-xs h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
