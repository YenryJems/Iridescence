import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export function formatOptionLabel(raw) {
  return String(raw || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
  placeholder = 'All',
  searchable = false,
  formatLabel = formatOptionLabel,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => formatLabel(opt).toLowerCase().includes(q));
  }, [options, query, formatLabel]);

  const toggleOption = (opt) => {
    if (selected.includes(opt)) {
      onChange(selected.filter((item) => item !== opt));
    } else {
      onChange([...selected, opt]);
    }
  };

  const summaryText = useMemo(() => {
    if (selected.length === 0) return placeholder;
    if (selected.length === 1) return formatLabel(selected[0]);
    if (selected.length === 2) {
      return `${formatLabel(selected[0])}, ${formatLabel(selected[1])}`;
    }
    return `${selected.length} selected`;
  }, [selected, placeholder, formatLabel]);

  const hasSelection = selected.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[13px] transition-colors ${
          hasSelection
            ? 'border-[#15803D] bg-[#E8F5EC]/60 text-[#14532D] font-semibold'
            : 'border-[#DCE5DE] bg-white text-[#0F1F16] hover:border-[#15803D]/50'
        }`}
      >
        <span className="truncate flex items-center gap-1.5">
          <span className="text-[#5B7063] font-medium">{label}:</span>
          <span className="truncate">{summaryText}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {hasSelection && (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Clear ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange([]);
                }
              }}
              className="p-0.5 rounded hover:bg-[#C6E7D0] text-[#14532D]"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-[#5B7063] transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 mt-1.5 w-60 max-w-[85vw] rounded-xl border border-[#DCE5DE] bg-white shadow-lg z-[1000] overflow-hidden"
        >
          {searchable && options.length > 6 && (
            <div className="p-2 border-b border-[#E3EAE5] bg-[#F7FAF7]">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#5B7063] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}…`}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#DCE5DE] bg-white text-xs text-[#0F1F16] placeholder:text-[#7A8F82] focus:outline-none focus:border-[#15803D]"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-[#5B7063] text-center">
                No matches
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selected.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    role="option"
                    aria-selected={isChecked}
                    onClick={() => toggleOption(opt)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors ${
                      isChecked
                        ? 'bg-[#E8F5EC]/70 text-[#14532D] font-semibold'
                        : 'text-[#0F1F16] hover:bg-[#F7FAF7]'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'border-[#C6D4CA] bg-white'
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className="truncate">{formatLabel(opt)}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="px-3 py-2 border-t border-[#E3EAE5] bg-[#F7FAF7] flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onChange([...options])}
              className="font-semibold text-[#15803D] hover:text-[#14532D]"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="font-medium text-[#5B7063] hover:text-[#0F1F16]"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
