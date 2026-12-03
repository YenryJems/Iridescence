import React from 'react';
import { Activity, Database, Globe, Radio, UserCheck } from 'lucide-react';

const PERSONA_OPTIONS = [
  { value: 'field_operator', label: 'Field Operator' },
  { value: 'city_officer', label: 'City Officer' },
  { value: 'analyst', label: 'Analyst' },
];

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'EN' },
  { value: 'el', label: 'EL — Ελληνικά' },
  { value: 'sl', label: 'SL — Slovenščina' },
  { value: 'ro', label: 'RO — Română' },
];

export default function Header({
  health,
  datasetCount,
  persona,
  onPersonaChange,
  language,
  onLanguageChange,
}) {
  const isMockMode = health ? Boolean(health.use_mock_data) : true;
  const activeCount =
    typeof datasetCount === 'number'
      ? datasetCount
      : typeof health?.dataset_count === 'number'
        ? health.dataset_count
        : 0;
  const isHealthy = health?.status === 'ok';

  return (
    <header className="bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-900 text-white shadow-md border-b border-emerald-800/60">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Brand & Subtitle */}
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-sm shadow-emerald-950/50 shrink-0">
            <Activity className="h-5 w-5 text-slate-950 stroke-[2.4]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                DS2 EcoPulse
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/10 text-emerald-200 border border-white/15">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isHealthy ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                {isMockMode ? 'Mock Mode' : 'Live DS2 Sandbox'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-500/20 text-teal-100 border border-teal-400/30">
                <Database className="h-3.5 w-3.5 text-teal-300" />
                {activeCount} Active {activeCount === 1 ? 'Pilot' : 'Pilots'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-0.5">
              Inter-Data Space AI Insights
            </p>
          </div>
        </div>

        {/* Controls: Persona & Language */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 bg-slate-900/60 hover:bg-slate-900/80 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm transition-colors">
            <UserCheck className="h-4 w-4 text-emerald-300 shrink-0" />
            <span className="text-slate-300 font-medium hidden sm:inline">Persona</span>
            <select
              aria-label="Persona"
              value={persona}
              onChange={(e) => onPersonaChange(e.target.value)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer pr-1"
            >
              {PERSONA_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-2 bg-slate-900/60 hover:bg-slate-900/80 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm transition-colors">
            <Globe className="h-4 w-4 text-teal-300 shrink-0" />
            <span className="text-slate-300 font-medium hidden sm:inline">Language</span>
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer pr-1"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {health && (
            <div
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-emerald-100/80"
              title={
                health.llm_configured
                  ? 'Gemini orchestrator configured'
                  : 'Running with deterministic mock agent fallback'
              }
            >
              <Radio className="h-3.5 w-3.5 text-emerald-300" />
              <span>{health.llm_configured ? 'Gemini Ready' : 'Fallback Ready'}</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
