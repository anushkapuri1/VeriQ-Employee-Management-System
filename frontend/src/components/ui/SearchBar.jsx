import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  Users,
  Building2,
  Globe,
  LayoutDashboard,
  ShieldCheck,
  FlaskConical,
  Award,
  History,
  FileBarChart2,
  Settings,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { employeesAPI, departmentsAPI } from '../../services/api';
import { COUNTRIES, getCountryByName } from '../../utils/countries';
import { useAuth } from '../../context/AuthContext';

export default function SearchBar({
  placeholder = 'Search by employee, country, department... (Ctrl+K)',
  className = '',
}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [scope, setScope] = useState('all'); // 'all' | 'employees' | 'departments' | 'countries'
  const [employeeResults, setEmployeeResults] = useState([]);
  const [allDepartments, setAllDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  const dropdownRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { isEmployee, isSuperAdmin } = useAuth();

  // Load departments once for quick instantaneous department matching
  useEffect(() => {
    if (!isEmployee && !isSuperAdmin) {
      departmentsAPI
        .getAll()
        .then((res) => setAllDepartments(res.data.departments || []))
        .catch(() => {});
    }
  }, [isEmployee, isSuperAdmin]);

  // Global keyboard shortcut (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside to dismiss
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced live employee search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || isEmployee || scope === 'departments' || scope === 'countries') {
      setEmployeeResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await employeesAPI.getAll({ search: trimmed, per_page: 6 });
        setEmployeeResults(res.data.employees || []);
      } catch {
        setEmployeeResults([]);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, isEmployee, scope]);

  // Filter departments matching query
  const matchingDepartments = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || scope === 'employees' || scope === 'countries') return [];
    return allDepartments.filter(
      (d) =>
        (d.name && d.name.toLowerCase().includes(q)) ||
        (d.code && d.code.toLowerCase().includes(q))
    ).slice(0, 5);
  }, [query, allDepartments, scope]);

  // Filter countries matching query
  const matchingCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || scope === 'employees' || scope === 'departments') return [];
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dial.includes(q) ||
        c.code.toLowerCase().includes(q)
    ).slice(0, 5);
  }, [query, scope]);

  // Quick navigation suggestions
  const navSuggestions = useMemo(() => [
    { label: 'Overview Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Employees Directory', path: '/employees', icon: Users },
    { label: 'Data Quality Scorecard', path: '/quality', icon: ShieldCheck },
    { label: 'Validation Lab', path: '/validation-lab', icon: FlaskConical },
    { label: 'TQM Studio (PDCA & Pareto)', path: '/tqm', icon: Award },
    { label: 'Immutable Audit Trail', path: '/audit', icon: History },
    { label: 'Institutional Reports', path: '/reports', icon: FileBarChart2 },
    { label: 'System Settings', path: '/settings', icon: Settings },
  ], []);

  const matchingNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || scope !== 'all') return [];
    return navSuggestions.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 3);
  }, [query, navSuggestions, scope]);

  // Navigation handlers
  const handleSelectEmployee = (emp) => {
    setIsOpen(false);
    setQuery('');
    navigate(`/employees?search=${encodeURIComponent(emp.full_name || emp.employee_id)}`);
  };

  const handleSelectDepartment = (dept) => {
    setIsOpen(false);
    setQuery('');
    navigate(`/employees?department_id=${dept.id}`);
  };

  const handleSelectCountry = (country) => {
    setIsOpen(false);
    setQuery('');
    navigate(`/employees?country=${encodeURIComponent(country.name)}`);
  };

  const handleSelectNav = (path) => {
    setIsOpen(false);
    setQuery('');
    navigate(path);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && query.trim()) {
      e.preventDefault();
      setIsOpen(false);
      navigate(`/employees?search=${encodeURIComponent(query.trim())}`);
      setQuery('');
    }
  };

  const hasResults =
    employeeResults.length > 0 ||
    matchingDepartments.length > 0 ||
    matchingCountries.length > 0 ||
    matchingNav.length > 0;

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      {/* Search Input Bar */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-muted absolute left-3 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-9 pr-16 py-1.5 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white/90 dark:bg-charcoal-800/90 text-charcoal dark:text-ivory placeholder-muted focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/20 transition-all shadow-sm"
        />
        {query ? (
          <button
            onClick={() => setQuery('')}
            className="absolute right-2 text-muted hover:text-charcoal dark:hover:text-ivory p-1 rounded-md"
            aria-label="Clear query"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center gap-0.5 absolute right-2 px-1.5 py-0.5 text-3xs font-mono text-muted bg-ivory-200 dark:bg-charcoal-700 rounded border border-canvas-border dark:border-charcoal-600 select-none">
            Ctrl K
          </kbd>
        )}
      </div>

      {/* Results & Scopes Dropdown */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#181620] border border-canvas-border dark:border-[#2B2738] shadow-2xl p-2.5 z-50 animate-scale-up max-h-[26rem] overflow-y-auto no-scrollbar">
          {/* Top Scope Filter Pills */}
          <div className="flex items-center gap-1 pb-2 mb-2 border-b border-canvas-border dark:border-charcoal-700 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All Categories', icon: Sparkles },
              { id: 'employees', label: 'Employees', icon: Users },
              { id: 'departments', label: 'Departments', icon: Building2 },
              { id: 'countries', label: 'Countries', icon: Globe },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const isSelected = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-2xs font-semibold whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-plum-900 text-lime dark:bg-lime dark:text-plum-950 font-bold shadow-sm'
                      : 'text-muted hover:text-charcoal-900 dark:hover:text-ivory hover:bg-ivory-200 dark:hover:bg-charcoal-700'
                  }`}
                >
                  <TabIcon className="w-3 h-3 flex-shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Section: Matching Employees */}
          {employeeResults.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between px-3 py-1 text-3xs font-mono font-bold uppercase text-muted tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3 h-3 text-lime-dark dark:text-lime" />
                  Employees ({employeeResults.length})
                </span>
                <span className="text-3xs font-normal">Click to view in directory</span>
              </div>
              <div className="space-y-0.5 mt-1">
                {employeeResults.map((emp) => {
                  const countryMeta = getCountryByName(emp.country);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => handleSelectEmployee(emp)}
                      className="w-full text-left p-2 rounded-xl hover:bg-lime/10 dark:hover:bg-lime/15 flex items-center justify-between group transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-plum-900 text-lime font-mono text-xs font-bold flex items-center justify-center flex-shrink-0 shadow-sm">
                          {emp.full_name?.charAt(0) || 'E'}
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-bold text-charcoal-900 dark:text-ivory group-hover:text-plum-900 dark:group-hover:text-lime truncate">
                            {emp.full_name}
                          </p>
                          <p className="text-2xs font-mono text-muted truncate">
                            {emp.employee_id} · {emp.department_name || 'No Dept'} · {countryMeta?.flag || '🌐'} {emp.country || 'N/A'}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-plum-900 dark:group-hover:text-lime opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section: Matching Departments */}
          {matchingDepartments.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between px-3 py-1 text-3xs font-mono font-bold uppercase text-muted tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3 h-3 text-lavender-dark dark:text-lavender" />
                  Departments ({matchingDepartments.length})
                </span>
                <span className="text-3xs font-normal">Filter staff by department</span>
              </div>
              <div className="space-y-0.5 mt-1">
                {matchingDepartments.map((dept) => (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => handleSelectDepartment(dept)}
                    className="w-full text-left p-2 rounded-xl hover:bg-lavender/10 dark:hover:bg-lavender/15 flex items-center justify-between group transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-lavender/20 dark:bg-lavender/15 text-lavender-dark dark:text-lavender font-mono text-xs font-bold flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p className="text-xs font-bold text-charcoal-900 dark:text-ivory group-hover:text-lavender-dark dark:group-hover:text-lavender truncate">
                          {dept.name}
                        </p>
                        <p className="text-2xs font-mono text-muted truncate">
                          Code: {dept.code || 'N/A'} · {dept.employee_count ?? 0} active employees
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-lavender-dark dark:group-hover:text-lavender opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Section: Matching Countries */}
          {matchingCountries.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between px-3 py-1 text-3xs font-mono font-bold uppercase text-muted tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3 h-3 text-teal-dark dark:text-teal" />
                  Countries ({matchingCountries.length})
                </span>
                <span className="text-3xs font-normal">Filter staff by country</span>
              </div>
              <div className="space-y-0.5 mt-1">
                {matchingCountries.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleSelectCountry(c)}
                    className="w-full text-left p-2 rounded-xl hover:bg-teal/10 dark:hover:bg-teal/15 flex items-center justify-between group transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-teal/20 dark:bg-teal/15 text-sm flex items-center justify-center flex-shrink-0 select-none">
                        {c.flag}
                      </div>
                      <div className="truncate">
                        <p className="text-xs font-bold text-charcoal-900 dark:text-ivory group-hover:text-teal-dark dark:group-hover:text-teal truncate">
                          {c.name}
                        </p>
                        <p className="text-2xs font-mono text-muted truncate">
                          {c.dial} · Currency: {c.currency} ({c.symbol})
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-teal-dark dark:group-hover:text-teal opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Section: Matching Navigation */}
          {matchingNav.length > 0 && (
            <div className="mb-2">
              <div className="px-3 py-1 text-3xs font-mono font-bold uppercase text-muted tracking-wider">
                Platform Pages
              </div>
              <div className="space-y-0.5 mt-1">
                {matchingNav.map((item, idx) => {
                  const NavIcon = item.icon;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectNav(item.path)}
                      className="w-full text-left p-2 rounded-xl hover:bg-ivory-100 dark:hover:bg-charcoal-700/60 flex items-center justify-between group transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <NavIcon className="w-4 h-4 text-muted group-hover:text-plum-900 dark:group-hover:text-lime" />
                        <span className="text-xs font-medium text-charcoal dark:text-ivory group-hover:font-semibold">
                          {item.label}
                        </span>
                      </div>
                      <ArrowRight className="w-3 h-3 text-muted group-hover:text-plum-900 dark:group-hover:text-lime opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Loading indicator */}
          {loading && (
            <div className="p-3 text-center text-xs font-mono text-muted flex items-center justify-center gap-2">
              <div className="w-3 h-3 rounded-full border-2 border-lime border-t-transparent animate-spin" />
              Searching records...
            </div>
          )}

          {/* No matches notice */}
          {!loading && query.trim() && !hasResults && (
            <div className="p-5 text-center text-xs text-muted">
              <p className="font-semibold text-charcoal-700 dark:text-ivory-200">No matching records found</p>
              <p className="mt-1 text-2xs text-muted">
                Try searching by employee full name, employee ID, country (e.g. India), or department (e.g. Engineering).
              </p>
            </div>
          )}

          {/* Bottom Hint */}
          <div className="mt-2 pt-2 border-t border-canvas-border dark:border-charcoal-700/60 px-2 flex items-center justify-between text-3xs text-muted font-mono select-none">
            <span>Press <kbd className="px-1 py-0.5 rounded bg-ivory-200 dark:bg-charcoal-700 text-charcoal-700 dark:text-ivory">↵ Enter</kbd> to search directory</span>
            <span>Esc to close</span>
          </div>
        </div>
      )}
    </div>
  );
}
