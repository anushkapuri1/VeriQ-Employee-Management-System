import React, { useMemo } from 'react';
import {
  KeyRound, CheckCircle2, ShieldCheck, Building2, MapPin, Briefcase,
  IdCard, Users, UserCheck, ClipboardCheck, AlertTriangle
} from 'lucide-react';
import SearchableSelect from '../ui/SearchableSelect';
import {
  EMPLOYMENT_TYPE_OPTIONS,
  AUDIT_SCOPE_SUGGESTIONS,
} from './roleRegistrationConfig';

export default function RoleOnboardingFields({
  roleConfig,
  inviteInput,
  setInviteInput,
  verifyInvitationCode,
  verifyingInvite,
  verifiedInvite,
  inviteError,
  departmentId,
  setDepartmentId,
  locationId,
  setLocationId,
  userDesignation,
  setUserDesignation,
  employeeCode,
  setEmployeeCode,
  employmentType,
  setEmploymentType,
  teamName,
  setTeamName,
  reportingManagerName,
  setReportingManagerName,
  auditScope,
  setAuditScope,
  errors,
  setErrors,
}) {
  const fields = roleConfig?.fields || {};

  const departmentOptions = useMemo(() => {
    const depts = Array.isArray(verifiedInvite?.departments) ? verifiedInvite.departments : [];
    return [
      {
        value: '',
        label: verifiedInvite?.department_name
          ? `${verifiedInvite.department_name} (Assigned)`
          : 'Assigned upon onboarding',
      },
      ...depts.map((d) => ({
        value: String(d.id),
        label: d.name,
        sublabel: d.code ? `Code: ${d.code}` : undefined,
      })),
    ];
  }, [verifiedInvite]);

  const branchOptions = useMemo(() => {
    const locs = Array.isArray(verifiedInvite?.locations) ? verifiedInvite.locations : [];
    return [
      {
        value: '',
        label: verifiedInvite?.location_name
          ? `${verifiedInvite.location_name} (Assigned)`
          : 'Main / Assigned upon onboarding',
      },
      ...locs.map((loc) => ({
        value: String(loc.id),
        label: loc.name,
        sublabel: [loc.location_type, loc.city].filter(Boolean).join(' • '),
      })),
    ];
  }, [verifiedInvite]);

  const combinedSuggestedDesignations = useMemo(() => {
    const set = new Set(roleConfig?.suggestedDesignations || []);
    if (fields.showIndustrySuggestions && Array.isArray(verifiedInvite?.industry_designations)) {
      verifiedInvite.industry_designations.forEach((d) => {
        if (d?.title) set.add(d.title);
      });
    }
    return Array.from(set);
  }, [roleConfig, fields.showIndustrySuggestions, verifiedInvite]);

  const teamSuggestions = useMemo(() => {
    return Array.isArray(verifiedInvite?.teams) ? verifiedInvite.teams : [];
  }, [verifiedInvite]);

  return (
    <div className="space-y-4" data-testid="role-onboarding-form">
      {/* Custom Role Explicit RBAC Notice */}
      {fields.isCustomNotice && (
        <div
          role="note"
          className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" />
          <div className="leading-relaxed font-medium">
            Your custom designation does not automatically grant system permissions. Your organization administrator must assign the appropriate access.
          </div>
        </div>
      )}

      {/* Invitation Code / Link Verification */}
      <div className="space-y-1.5">
        <label htmlFor="invite-token-input" className="block text-xs font-semibold">
          Company Invitation Code or Secure Invitation Link <span className="text-rose-500">*</span>
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              id="invite-token-input"
              type="text"
              value={inviteInput}
              onChange={(e) => {
                setInviteInput(e.target.value);
                if (errors.inviteInput) setErrors((p) => ({ ...p, inviteInput: '' }));
              }}
              placeholder="Paste invitation token or full https://.../accept-invitation?token=... link"
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#138A83]"
            />
          </div>
          <button
            type="button"
            onClick={() => verifyInvitationCode(inviteInput)}
            disabled={verifyingInvite}
            className="px-4 py-2.5 rounded-xl bg-[#138A83] hover:bg-[#0F716B] text-white text-xs font-bold shrink-0 disabled:opacity-60 transition"
          >
            {verifyingInvite ? 'Verifying...' : 'Verify Invite'}
          </button>
        </div>
        {(inviteError || errors.inviteInput) && (
          <p className="text-xs text-rose-500 font-medium">{inviteError || errors.inviteInput}</p>
        )}
      </div>

      {/* Verified Organization Confirmation + Role-Tailored Onboarding Fields */}
      {verifiedInvite ? (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#138A83]/40 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#DCE5F2] dark:border-[#26354E]">
            <span className="font-heading font-bold text-[#138A83] dark:text-[#55C7BA] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Company Membership Confirmed
            </span>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#356AE6]/15 text-[#356AE6] dark:text-[#7AA2FF] font-mono text-[10px] font-bold uppercase">
                Invited Role: {verifiedInvite.role}
              </span>
              {verifiedInvite.company_industry_label && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#138A83]/15 text-[#138A83] dark:text-[#55C7BA] font-semibold text-[10px]">
                  {verifiedInvite.company_industry_label}
                </span>
              )}
            </div>
          </div>

          {/* Read-only auto-populated Company Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] text-[#52627A] dark:text-slate-400">Company Name</div>
              <div className="font-bold text-sm text-[#172554] dark:text-white mt-0.5">
                {verifiedInvite.company_name}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#52627A] dark:text-slate-400">Organization Email (Must Match)</div>
              <div className="font-mono font-bold text-[#172554] dark:text-white mt-0.5">
                {verifiedInvite.email}
              </div>
            </div>
          </div>

          {/* Role Authorization Status (Company Admin, Accountant, Dept Head, IT Admin, Recruitment, Auditor, Custom) */}
          {fields.showRoleAuthStatus && (
            <div className="p-3 rounded-xl bg-white/80 dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#26354E] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#356AE6] dark:text-[#7AA2FF] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#172554] dark:text-white">
                  Role Authorization Status
                </div>
                <p className="text-[11px] text-[#475569] dark:text-slate-300 mt-0.5">
                  System role resolved from invitation (<strong>{String(verifiedInvite.role || 'employee').toUpperCase()}</strong>). {roleConfig.securityNotice}
                </p>
              </div>
            </div>
          )}

          {/* Role-Specific Input Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            {fields.showDepartment && (
              <div className="space-y-1">
                <label htmlFor="invite-department-select" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  {roleConfig.departmentLabel || 'Department'}
                </label>
                {Array.isArray(verifiedInvite.departments) && verifiedInvite.departments.length > 0 ? (
                  <SearchableSelect
                    id="invite-department-select"
                    options={departmentOptions}
                    value={departmentId}
                    onChange={(val) => setDepartmentId(val)}
                    placeholder={verifiedInvite.department_name || `Select ${roleConfig.departmentLabel || 'department'}...`}
                    searchPlaceholder="Search department..."
                    noResultsText="No matching department found"
                    icon={Building2}
                  />
                ) : (
                  <div className="px-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] font-semibold text-[#475569] dark:text-slate-300">
                    {verifiedInvite.department_name || 'Assigned upon onboarding'}
                  </div>
                )}
              </div>
            )}

            {fields.showBranch && (
              <div className="space-y-1">
                <label htmlFor="onboarding-branch-select" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  {roleConfig.branchLabel || 'Branch / Location'}
                </label>
                {Array.isArray(verifiedInvite.locations) && verifiedInvite.locations.length > 0 ? (
                  <SearchableSelect
                    id="onboarding-branch-select"
                    options={branchOptions}
                    value={locationId}
                    onChange={(val) => setLocationId(val)}
                    placeholder={verifiedInvite.location_name || 'Select branch or location...'}
                    searchPlaceholder="Search branch or location..."
                    noResultsText="No matching branch found"
                    icon={MapPin}
                  />
                ) : (
                  <div className="px-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] font-medium text-[#52627A] dark:text-slate-400">
                    {verifiedInvite.location_name || 'Assigned upon onboarding'}
                  </div>
                )}
              </div>
            )}

            {fields.showEmployeeId && (
              <div className="space-y-1">
                <label htmlFor="onboarding-employee-id" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  {roleConfig.employeeIdLabel || 'Employee ID'}
                </label>
                <div className="relative">
                  <IdCard className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="onboarding-employee-id"
                    type="text"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    placeholder={verifiedInvite.employee_code || 'e.g. EMP-104 (optional if assigned later)'}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  />
                </div>
              </div>
            )}

            {fields.showEmploymentType && (
              <div className="space-y-1">
                <label htmlFor="onboarding-employment-type" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  Employment Type
                </label>
                <SearchableSelect
                  id="onboarding-employment-type"
                  options={EMPLOYMENT_TYPE_OPTIONS}
                  value={employmentType}
                  onChange={(val) => setEmploymentType(val)}
                  placeholder="Select employment type..."
                  searchable={false}
                  icon={Briefcase}
                />
              </div>
            )}

            {fields.showTeamUnit && (
              <div className="space-y-1">
                <label htmlFor="onboarding-team-unit" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  Team / Unit
                </label>
                <div className="relative">
                  <Users className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="onboarding-team-unit"
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Platform Core Team, Shift A"
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  />
                </div>
                {teamSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {teamSuggestions.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setTeamName(t.name)}
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#1C273A] hover:border-[#356AE6]"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {fields.showReportingManager && (
              <div className="space-y-1">
                <label htmlFor="onboarding-reporting-manager" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  Reporting Manager (if applicable)
                </label>
                <div className="relative">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="onboarding-reporting-manager"
                    type="text"
                    value={reportingManagerName}
                    onChange={(e) => setReportingManagerName(e.target.value)}
                    placeholder={verifiedInvite.reporting_manager_name || 'e.g. Engineering Manager Name'}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  />
                </div>
              </div>
            )}

            {fields.showAuditScope && (
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="onboarding-audit-scope" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  Assigned Audit Scope
                </label>
                <div className="relative">
                  <ClipboardCheck className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="onboarding-audit-scope"
                    type="text"
                    value={auditScope}
                    onChange={(e) => setAuditScope(e.target.value)}
                    placeholder={verifiedInvite.audit_scope || 'e.g. Payroll & Data Quality Compliance'}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {AUDIT_SCOPE_SUGGESTIONS.map((scope) => (
                    <button
                      type="button"
                      key={scope}
                      onClick={() => setAuditScope(scope)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition ${
                        auditScope === scope
                          ? 'bg-[#138A83] text-white border-[#138A83]'
                          : 'bg-white dark:bg-[#1C273A] border-[#DCE5F2] dark:border-[#2A3B58] hover:border-[#356AE6]'
                      }`}
                    >
                      {scope}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {fields.showDesignation && (
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="onboarding-designation-input" className="block text-[11px] font-semibold text-[#172554] dark:text-slate-200">
                  Designation
                </label>
                <input
                  id="onboarding-designation-input"
                  type="text"
                  value={userDesignation}
                  onChange={(e) => setUserDesignation(e.target.value)}
                  placeholder={verifiedInvite.designation || `e.g. ${roleConfig.label}`}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                />
                {combinedSuggestedDesignations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {combinedSuggestedDesignations.slice(0, 10).map((title) => (
                      <button
                        type="button"
                        key={title}
                        onClick={() => setUserDesignation(title)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition ${
                          userDesignation === title
                            ? 'bg-[#138A83] text-white border-[#138A83]'
                            : 'bg-white dark:bg-[#1C273A] border-[#DCE5F2] dark:border-[#2A3B58] hover:border-[#356AE6]'
                        }`}
                      >
                        {title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#356AE6]/25 text-xs text-[#172554] dark:text-slate-200 space-y-1.5">
          <div className="font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#356AE6] dark:text-[#7AA2FF]" />
            Invitation-Based Organization Onboarding
          </div>
          <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed">
            {fields.isCustomNotice
              ? 'Request an authorized invitation link or code from your Company Admin or HR Manager to submit your custom designation for review.'
              : roleConfig.securityNotice || 'Staff members join an existing company through a secure invitation issued by an authorized Company Owner or Administrator. Once your invite is verified, your company name, industry, and role-specific onboarding fields populate automatically.'}
          </p>
        </div>
      )}
    </div>
  );
}
