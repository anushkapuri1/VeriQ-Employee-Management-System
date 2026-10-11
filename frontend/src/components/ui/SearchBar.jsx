import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Users, LayoutDashboard, ShieldCheck, FlaskConical, Award, History, FileBarChart2, Settings, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { employeesAPI } from '../../services/api';

export default function SearchBar({ placeholder = 'Search employees, modules, records...', className = '' }) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  // Navigation search items
  const navSuggestions = [
    { label: 'Overview Dashboard', path: '/', icon: LayoutDashboard, category: 'Navigation' },
    { label: 'Employees Directory', path: '/employees', icon: Users, category: 'Navigation' },
    { label: 'Data Quality Scorecard', path: '/quality', icon: ShieldCheck, category: 'Navigation' },
    { label: 'Validation Lab', path: '/validation-lab', icon: FlaskConical, category: 'Navigation' },
    { label: 'TQM Studio (PDCA & Pareto)', path: '/tqm', icon: Award, category: 'Navigation' },
    { label: 'Immutable Audit Trail', path: '/audit', icon: History, category: 'Navigation' },
    { label: 'Institutional Reports', path: '/reports', icon: FileBarChart2, category: 'Navigation' },
    { label: 'System Settings', path: '/settings', icon: Settings, category: 'Navigation' },
  ];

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

  // Click outside listener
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
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await employeesAPI.getAll({ search: query, per_page: 5 });
        setResults(res.data.employees || []);
      } catch {
        // Fallback
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectNav = (path) => {
    setIsOpen(false);
    setQuery('');
    navigate(path);
  };

  const handleSelectEmployee = (emp) => {
    setIsOpen(false);
    setQuery('');
    navigate(`/employees?search=${encodeURIComponent(emp.employee_id)}`);
  };

  const filteredNav = query.trim()
    ? navSuggestions.filter((item) =>
        item.label.toLowerCase().includes(query.toLowerCase())
      )
    : navSuggestions.slice(0, 4);

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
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
          placeholder={placeholder}
          className="w-full pl-9 pr-16 py-1.5 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white/80 dark:bg-charcoal-800/80 text-charcoal dark:text-ivory placeholder-muted focus:outline-none focus:border-lime focus:ring-1 focus:ring-lime transition-all"
        />
        {query ? (
          <button
            onClick={() => setQuery('')}
            className="absolute right-2 text-muted hover:text-charcoal dark:hover:text-ivory p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center gap-0.5 absolute right-2 px-1.5 py-0.5 text-3xs font-mono text-muted bg-ivory-200 dark:bg-charcoal-700 rounded border border-canvas-border dark:border-charcoal-600">
            Ctrl K
          </kbd>
        )}
      </div>

      {/* Results Dropdown */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#181620] border border-canvas-border dark:border-[#2B2738] shadow-2xl p-2 z-50 animate-scale-up max-h-96 overflow-y-auto no-scrollbar">
          {/* Employee Results */}
          {results.length > 0 && (
            <div className="mb-2">
              <div className="px-3 py-1 text-3xs font-mono font-bold uppercase text-muted tracking-wider">
                Employees
              </div>
              {results.map((emp) => (
                <button
                  key={emp.id}
                  onClick={() => handleSelectEmployee(emp)}
                  className="w-full text-left p-2.5 rounded-xl hover:bg-lime/10 dark:hover:bg-lime/15 flex items-center justify-between group transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-plum-900 text-lime font-mono text-xs font-bold flex items-center justify-center flex-shrink-0">
                      {emp.full_name?.charAt(0) || 'E'}
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-charcoal-900 dark:text-ivory group-hover:text-plum-900 dark:group-hover:text-lime truncate">
                        {emp.full_name}
                      </p>
                      <p className="text-2xs font-mono text-muted truncate">
                        {emp.employee_id} · {emp.department_name} · {emp.designation}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-plum-900 dark:group-hover:text-lime opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              ))}
            </div>
          )}

          {/* Navigation Suggestions */}
          <div>
            <div className="px-3 py-1 text-3xs font-mono font-bold uppercase text-muted tracking-wider">
              Navigation Pages
            </div>
            {filteredNav.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelectNav(item.path)}
                  className="w-full text-left p-2 rounded-xl hover:bg-ivory-100 dark:hover:bg-charcoal-700/60 flex items-center justify-between group transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-muted group-hover:text-plum-900 dark:group-hover:text-lime" />
                    <span className="text-xs font-medium text-charcoal dark:text-ivory group-hover:font-semibold">
                      {item.label}
                    </span>
                  </div>
                  <ArrowRight className="w-3 h-3 text-muted group-hover:text-plum-900 dark:group-hover:text-lime opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              );
            })}
          </div>

          {loading && (
            <div className="p-3 text-center text-xs font-mono text-muted">
              Searching records...
            </div>
          )}

          {!loading && query && results.length === 0 && filteredNav.length === 0 && (
            <div className="p-4 text-center text-xs text-muted">
              No matching records or pages found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
