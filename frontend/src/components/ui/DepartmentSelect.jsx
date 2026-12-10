import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check, Building2 } from 'lucide-react';

export default function DepartmentSelect({
  departments = [],
  value = '',
  onChange,
  disabled = false,
  error = '',
  placeholder = 'Select Department...',
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedDept = departments.find((d) => String(d.id) === String(value));

  const filteredDepartments = departments.filter((d) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      (d.name && d.name.toLowerCase().includes(q)) ||
      (d.code && d.code.toLowerCase().includes(q))
    );
  });

  // Handle click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Focus search input on open
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const handleSelect = (dept) => {
    if (onChange) {
      onChange({ target: { name: 'department_id', value: String(dept.id) } });
    }
    setIsOpen(false);
    setSearch('');
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full bg-white dark:bg-charcoal-900 border rounded-xl px-3.5 py-2.5 text-sm text-charcoal-900 dark:text-ivory flex items-center justify-between transition-all focus:outline-none focus:ring-2 focus:ring-lime/30 ${
          error ? 'border-coral' : (isOpen ? 'border-lime ring-2 ring-lime/30' : 'border-canvas-border dark:border-charcoal-700 hover:border-lime/60')
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2 truncate">
          <Building2 className="w-4 h-4 text-muted flex-shrink-0" />
          {selectedDept ? (
            <span className="font-medium text-charcoal-900 dark:text-ivory truncate">
              {selectedDept.name} {selectedDept.code && <span className="text-2xs font-mono text-muted">({selectedDept.code})</span>}
            </span>
          ) : (
            <span className="text-muted truncate">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-muted transition-transform flex-shrink-0 ${
            isOpen ? 'rotate-180 text-lime' : ''
          }`}
        />
      </button>

      {/* Searchable Dropdown Listbox */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-[#181620] border border-canvas-border dark:border-[#2B2738] rounded-2xl shadow-2xl overflow-hidden backdrop-blur-xl animate-fade-in max-h-72 flex flex-col">
          {/* Search Box Header */}
          <div className="p-2.5 border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-800/80 sticky top-0 z-10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search department name or code..."
                className="w-full bg-white dark:bg-charcoal-900 border border-canvas-border dark:border-charcoal-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-charcoal-900 dark:text-ivory placeholder-muted focus:outline-none focus:border-lime focus:ring-1 focus:ring-lime"
              />
            </div>
          </div>

          {/* Scrollable Items */}
          <div className="overflow-y-auto p-1.5 space-y-0.5" role="listbox">
            {filteredDepartments.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted">
                <Building2 className="w-6 h-6 mx-auto mb-1 opacity-40 text-muted" />
                No departments found matching "{search}"
              </div>
            ) : (
              filteredDepartments.map((dept) => {
                const isSelected = String(dept.id) === String(value);
                return (
                  <button
                    key={dept.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(dept)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition-colors text-left ${
                      isSelected
                        ? 'bg-lime/20 dark:bg-lime/15 text-plum-950 dark:text-lime font-bold'
                        : 'text-charcoal-800 dark:text-ivory-200 hover:bg-lime/10 dark:hover:bg-charcoal-700 hover:text-charcoal-900 dark:hover:text-ivory'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Building2 className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                      <span className="truncate">{dept.name}</span>
                    </span>
                    <span className="flex items-center gap-2 flex-shrink-0">
                      {dept.code && (
                        <span className="font-mono text-2xs px-1.5 py-0.5 rounded bg-ivory-200 dark:bg-charcoal-700 text-charcoal-700 dark:text-lavender">
                          {dept.code}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-lime" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {error && <p className="text-[12.5px] font-medium text-coral mt-1.5">{error}</p>}
    </div>
  );
}
