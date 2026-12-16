import React, { useState, useRef, useEffect, useMemo, useId } from 'react';
import { Search, ChevronDown, Check, PlusCircle, X, Loader2 } from 'lucide-react';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, query }) {
  const q = (query || '').trim();
  if (!q) return <span>{text}</span>;

  const regex = new RegExp(`(${escapeRegExp(q)})`, 'ig');
  const parts = String(text).split(regex);

  return (
    <span>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-[#356AE6]/15 dark:bg-[#7AA2FF]/25 text-[#356AE6] dark:text-[#7AA2FF] font-bold rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </span>
  );
}

/**
 * Reusable accessible Searchable Select / Autocomplete dropdown adhering to
 * VeriQ's Powder Blue + Teal design system with light & dark mode support.
 */
export default function SearchableSelect({
  id,
  options = [],
  value = '',
  customValue = '',
  onChange,
  onSelectCustom,
  allowCustom = false,
  customOptionPrefix = '+ Add custom designation:',
  customValueKey = 'other_custom',
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  noResultsText = 'No matching role found',
  searchable = true,
  clearable = false,
  onClear,
  loading = false,
  icon: TriggerIcon = null,
  disabled = false,
  error = '',
  className = '',
  maxListHeightClass = 'max-h-60',
}) {
  const generatedId = useId();
  const baseId = id || generatedId;
  const listboxId = `${baseId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [openUpward, setOpenUpward] = useState(false);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const searchInputRef = useRef(null);
  const optionRefs = useRef([]);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const labelMatch = String(opt.label || '').toLowerCase().includes(q);
      const sublabelMatch = opt.sublabel
        ? String(opt.sublabel).toLowerCase().includes(q)
        : false;
      const keywordsMatch = opt.keywords
        ? String(opt.keywords).toLowerCase().includes(q)
        : false;
      return labelMatch || sublabelMatch || keywordsMatch;
    });
  }, [options, search]);

  const trimmedSearch = search.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedSearch) return false;
    const lower = trimmedSearch.toLowerCase();
    return options.some((opt) => String(opt.label || '').toLowerCase() === lower);
  }, [options, trimmedSearch]);

  const showCustomAdd = allowCustom && trimmedSearch.length > 0 && !hasExactMatch;

  const interactiveItems = useMemo(() => {
    const list = filteredOptions.map((opt) => ({
      type: 'option',
      key: `opt-${opt.value}`,
      option: opt,
    }));
    if (showCustomAdd) {
      list.push({
        type: 'custom',
        key: 'custom-add',
        text: trimmedSearch,
      });
    }
    return list;
  }, [filteredOptions, showCustomAdd, trimmedSearch]);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearch('');
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Determine placement direction & auto-focus search input when opening
  useEffect(() => {
    if (!isOpen) return;

    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUpward(spaceBelow < 280 && spaceAbove > spaceBelow);
    }

    const idx = filteredOptions.findIndex(
      (opt) => String(opt.value) === String(value)
    );
    setActiveIndex(idx >= 0 ? idx : filteredOptions.length > 0 ? 0 : showCustomAdd ? 0 : -1);

    requestAnimationFrame(() => {
      if (searchable && searchInputRef.current) {
        searchInputRef.current.focus();
      }
    });
  }, [isOpen]);

  // Reset active highlight index when filtered items change while open
  useEffect(() => {
    if (!isOpen) return;
    if (interactiveItems.length === 0) {
      setActiveIndex(-1);
    } else if (search.trim()) {
      setActiveIndex(0);
    }
  }, [search, interactiveItems.length, isOpen]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    const el = optionRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen]);

  const closeDropdown = (restoreFocus = false) => {
    setIsOpen(false);
    setSearch('');
    setActiveIndex(-1);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  const selectOption = (opt) => {
    if (opt.disabled) return;
    if (onChange) onChange(opt.value, opt);
    closeDropdown(true);
  };

  const selectCustom = (text) => {
    const clean = text.trim();
    if (!clean) return;
    if (onSelectCustom) {
      onSelectCustom(clean);
    } else if (onChange) {
      onChange(customValueKey, { value: customValueKey, label: clean, isCustom: true });
    }
    closeDropdown(true);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      closeDropdown(true);
      return;
    }

    if (e.key === 'Tab') {
      closeDropdown(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (interactiveItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % interactiveItems.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (interactiveItems.length === 0) return;
      setActiveIndex((prev) =>
        prev <= 0 ? interactiveItems.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === 'Home' && e.target === triggerRef.current) {
      e.preventDefault();
      if (interactiveItems.length > 0) setActiveIndex(0);
      return;
    }

    if (e.key === 'End' && e.target === triggerRef.current) {
      e.preventDefault();
      if (interactiveItems.length > 0) setActiveIndex(interactiveItems.length - 1);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const targetItem =
        interactiveItems[activeIndex] ||
        (interactiveItems.length === 1 ? interactiveItems[0] : null);
      if (!targetItem) return;
      if (targetItem.type === 'option') {
        selectOption(targetItem.option);
      } else if (targetItem.type === 'custom') {
        selectCustom(targetItem.text);
      }
    }
  };

  const isCustomActive =
    allowCustom && String(value) === String(customValueKey) && Boolean((customValue || '').trim());

  const displayLabel = isCustomActive
    ? customValue.trim()
    : selectedOption?.label || '';

  const activeDescendantId =
    isOpen && activeIndex >= 0 && interactiveItems[activeIndex]
      ? `${baseId}-item-${activeIndex}`
      : undefined;

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      onKeyDown={handleKeyDown}
    >
      <button
        id={baseId}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        aria-invalid={Boolean(error)}
        onClick={() => {
          if (disabled) return;
          setIsOpen((prev) => !prev);
        }}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border bg-white dark:bg-[#171F30] text-sm flex items-center justify-between gap-2 text-left transition focus:outline-none ${
          error
            ? 'border-rose-500 ring-1 ring-rose-500/30'
            : isOpen
            ? 'border-[#356AE6] dark:border-[#7AA2FF] ring-2 ring-[#356AE6]/25 dark:ring-[#7AA2FF]/25'
            : 'border-[#DCE5F2] dark:border-[#2A3B58] hover:border-[#356AE6]/60 dark:hover:border-[#7AA2FF]/60'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className="flex items-center gap-2.5 min-w-0 flex-1">
          {TriggerIcon && (
            <TriggerIcon
              className={`w-4 h-4 shrink-0 ${
                displayLabel
                  ? 'text-[#356AE6] dark:text-[#7AA2FF]'
                  : 'text-[#52627A] dark:text-slate-400'
              }`}
            />
          )}
          {displayLabel ? (
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-[#172554] dark:text-[#F5F8FF] truncate">
                {displayLabel}
              </span>
              {isCustomActive && (
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#138A83]/15 text-[#138A83] dark:text-[#55C7BA] border border-[#138A83]/30">
                  Custom
                </span>
              )}
              {!isCustomActive && selectedOption?.badge && (
                <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF3FF] dark:bg-[#23314A] text-[#356AE6] dark:text-[#7AA2FF]">
                  {selectedOption.badge}
                </span>
              )}
            </span>
          ) : (
            <span className="text-[#64748B] dark:text-slate-400 truncate">
              {placeholder}
            </span>
          )}
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {loading && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#356AE6] dark:text-[#7AA2FF]" />
          )}
          {clearable && displayLabel && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              title="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                if (onClear) onClear();
                else if (onChange) onChange('', null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (onClear) onClear();
                  else if (onChange) onChange('', null);
                }
              }}
              className="p-0.5 rounded-md text-[#64748B] hover:text-rose-500 hover:bg-rose-500/10 dark:text-slate-400 dark:hover:text-rose-400 transition"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[#52627A] dark:text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#356AE6] dark:text-[#7AA2FF]' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div
          className={`absolute z-50 left-0 right-0 ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } bg-white dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#2A3B58] rounded-2xl shadow-2xl overflow-hidden`}
        >
          {searchable && (
            <div className="p-2.5 bg-[#EAF3FF] dark:bg-[#171F30] border-b border-[#DCE5F2] dark:border-[#2A3B58]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#356AE6] dark:text-[#7AA2FF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#0B132B] text-xs sm:text-sm text-[#172554] dark:text-[#F5F8FF] placeholder-[#64748B] dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#356AE6]/35 dark:focus:ring-[#7AA2FF]/35 focus:border-[#356AE6]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-[#64748B] hover:text-[#172554] dark:text-slate-400 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div
            id={listboxId}
            role="listbox"
            className={`overflow-y-auto p-1.5 space-y-0.5 ${maxListHeightClass}`}
          >
            {loading ? (
              <div className="py-5 px-3 flex items-center justify-center gap-2 text-xs font-medium text-[#356AE6] dark:text-[#7AA2FF]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading locations...</span>
              </div>
            ) : filteredOptions.length === 0 ? (
              <div className="py-4 px-3 text-center text-xs font-medium text-[#52627A] dark:text-slate-400">
                {noResultsText}
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value);
                const isHighlighted = idx === activeIndex;
                return (
                  <button
                    key={opt.value}
                    id={`${baseId}-item-${idx}`}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectOption(opt)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm transition-colors ${
                      isSelected
                        ? 'bg-[#EAF3FF] dark:bg-[#1C273A] text-[#172554] dark:text-white font-semibold border border-[#356AE6]/25 dark:border-[#7AA2FF]/30'
                        : isHighlighted
                        ? 'bg-[#F5F9FF] dark:bg-[#171F30] text-[#172554] dark:text-white'
                        : 'text-[#172554] dark:text-slate-200 hover:bg-[#F5F9FF] dark:hover:bg-[#171F30]'
                    } ${opt.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">
                        <HighlightedText text={opt.label} query={search} />
                      </span>
                      {opt.sublabel && (
                        <span className="block text-[11px] text-[#52627A] dark:text-slate-400 truncate mt-0.5">
                          <HighlightedText text={opt.sublabel} query={search} />
                        </span>
                      )}
                    </span>

                    <span className="flex items-center gap-2 shrink-0">
                      {opt.badge && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-[#0B132B] border border-[#DCE5F2] dark:border-[#2A3B58] text-[#52627A] dark:text-slate-300">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-4 h-4 text-[#138A83] dark:text-[#55C7BA]" />
                      )}
                    </span>
                  </button>
                );
              })
            )}

            {showCustomAdd && (
              <div className="pt-1 mt-1 border-t border-[#DCE5F2] dark:border-[#2A3B58]">
                <button
                  id={`${baseId}-item-${filteredOptions.length}`}
                  ref={(el) => {
                    optionRefs.current[filteredOptions.length] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isCustomActive && customValue.trim().toLowerCase() === trimmedSearch.toLowerCase()}
                  onMouseEnter={() => setActiveIndex(filteredOptions.length)}
                  onClick={() => selectCustom(trimmedSearch)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    activeIndex === filteredOptions.length
                      ? 'bg-[#138A83]/15 dark:bg-[#55C7BA]/20 text-[#138A83] dark:text-[#55C7BA]'
                      : 'text-[#138A83] dark:text-[#55C7BA] hover:bg-[#138A83]/10 dark:hover:bg-[#55C7BA]/15'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <PlusCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {customOptionPrefix}{' '}
                      <strong className="underline decoration-[#138A83]/50">{trimmedSearch}</strong>
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-rose-500 mt-1">{error}</p>}
    </div>
  );
}
