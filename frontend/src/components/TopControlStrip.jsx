import React from 'react';
import { Globe, Menu, PanelRightClose, PanelRightOpen, UserCheck } from 'lucide-react';

export const PERSONA_OPTIONS = [
  { value: 'field_operator', label: 'Farmer / Field Operator' },
  { value: 'analyst', label: 'Agronomist / Coop Advisor' },
  { value: 'city_officer', label: 'Regional Policy / Water Officer' },
];

export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'EN — English' },
  { value: 'el', label: 'EL — Ελληνικά' },
  { value: 'sl', label: 'SL — Slovenščina' },
  { value: 'ro', label: 'RO — Română' },
];

export default function TopControlStrip({
  activeView,
  sessionTitle,
  persona,
  onPersonaChange,
  language,
  onLanguageChange,
  traceCount,
  tracePanelOpen,
  onToggleTracePanel,
  onOpenMobileMenu,
}) {
  const heading = activeView === 'offers' ? 'DS2 Data Offers' : 'Iridescence';

  return (
    <header className="shrink-0 bg-white rounded-2xl border border-[#DCE5DE] shadow-float-sm px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      {/* Left: Mobile Sidebar Trigger + View Heading */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden h-8 w-8 rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#EEF4EF] flex items-center justify-center text-[#14532D] transition-colors shrink-0"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1 className="text-[15px] sm:text-base font-bold tracking-tight text-[#0F1F16] truncate">
            {heading}
          </h1>
          {activeView === 'chat' && sessionTitle && (
            <span className="hidden md:inline-block text-xs text-[#5B7063] truncate max-w-[260px]">
              · {sessionTitle}
            </span>
          )}
        </div>
      </div>

      {/* Right: Persona, Language, and Trace Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7FAF7] hover:bg-[#EEF4EF] border border-[#DCE5DE] px-2.5 py-1.5 text-xs font-medium text-[#0F1F16] transition-colors">
          <UserCheck className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
          <span className="sr-only">Persona</span>
          <select
            aria-label="Persona"
            value={persona}
            onChange={(e) => onPersonaChange(e.target.value)}
            className="bg-transparent text-[#0F1F16] font-medium focus:outline-none cursor-pointer pr-1 max-w-[175px] sm:max-w-none"
          >
            {PERSONA_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7FAF7] hover:bg-[#EEF4EF] border border-[#DCE5DE] px-2.5 py-1.5 text-xs font-medium text-[#0F1F16] transition-colors">
          <Globe className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
          <span className="sr-only">Language</span>
          <select
            aria-label="Language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="bg-transparent text-[#0F1F16] font-medium focus:outline-none cursor-pointer pr-1"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {activeView === 'chat' && (
          <button
            type="button"
            onClick={onToggleTracePanel}
            aria-pressed={tracePanelOpen}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold border transition-colors ${
              tracePanelOpen
                ? 'bg-[#E8F5EC] text-[#14532D] border-[#C6E7D0]'
                : 'bg-white text-[#42584B] hover:bg-[#F7FAF7] hover:text-[#0F1F16] border-[#DCE5DE]'
            }`}
          >
            {tracePanelOpen ? (
              <PanelRightClose className="h-3.5 w-3.5 text-[#15803D]" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5 text-[#5B7063]" />
            )}
            <span className="hidden sm:inline">Tool Trace</span>
            {traceCount > 0 && (
              <span className="font-mono tabular-nums px-1.5 py-0.2 rounded-full bg-white text-[#14532D] border border-[#C6E7D0] text-[11px]">
                {traceCount}
              </span>
            )}
          </button>
        )}
      </div>
    </header>
  );
}
