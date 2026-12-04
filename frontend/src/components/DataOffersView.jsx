import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Database,
  Eye,
  GitCompareArrows,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table as TableIcon,
  Tag,
  X,
} from 'lucide-react';
import { createDataset, inspectDataset } from '../api.js';
import { getUiStrings } from '../utils/i18n.js';
import { buildPreviewInspectResponse } from '../utils/previewFallback.js';

function formatInspectCell(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export default function DataOffersView({
  datasets,
  datasetsLoading,
  language = 'en',
  onRunPromptInChat,
  onDatasetsUpdated = null,
  previewMode = false,
  initialInspectId = null,
  onClearInitialInspect,
  onClose = null,
}) {
  const t = useMemo(() => getUiStrings(language), [language]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    region: '',
    domain: 'agriculture',
    endpoint_url: '',
    agreement_id: '',
    auth_token: '',
    description: '',
  });
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState('');

  const handleAddDataset = async (e) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.endpoint_url.trim()) {
      setAddError('Name and Endpoint URL are required.');
      return;
    }
    setAddSaving(true);
    setAddError('');
    try {
      await createDataset(addForm);
      setAddForm({
        name: '',
        region: '',
        domain: 'agriculture',
        endpoint_url: '',
        agreement_id: '',
        auth_token: '',
        description: '',
      });
      setShowAddForm(false);
      if (onDatasetsUpdated) await onDatasetsUpdated();
    } catch (err) {
      setAddError(err?.message || 'Failed to add dataset.');
    } finally {
      setAddSaving(false);
    }
  };

  const [inspectTarget, setInspectTarget] = useState(null);
  const [inspectPage, setInspectPage] = useState(1);
  const [inspectPageSize, setInspectPageSize] = useState(25);
  const [inspectFromTime, setInspectFromTime] = useState('');
  const [inspectToTime, setInspectToTime] = useState('');
  const [inspectViewMode, setInspectViewMode] = useState('table');
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState('');
  const [inspectData, setInspectData] = useState(null);

  const runInspect = async (ds, opts = {}) => {
    if (!ds?.id) return;
    const page = opts.page ?? inspectPage;
    const pageSize = opts.pageSize ?? inspectPageSize;
    const fromTime = opts.fromTime ?? inspectFromTime;
    const toTime = opts.toTime ?? inspectToTime;

    setInspectLoading(true);
    setInspectError('');
    try {
      const payload = previewMode
        ? buildPreviewInspectResponse(ds.id, { page, pageSize, fromTime, toTime })
        : await inspectDataset(ds.id, { page, pageSize, fromTime, toTime });
      setInspectData(payload);
    } catch (err) {
      setInspectError(err?.message || 'Unable to inspect this DS2 offer.');
      setInspectData(null);
    } finally {
      setInspectLoading(false);
    }
  };

  const openInspector = (ds) => {
    setInspectTarget(ds);
    setInspectPage(1);
    setInspectPageSize(25);
    setInspectFromTime('');
    setInspectToTime('');
    setInspectViewMode('table');
    runInspect(ds, { page: 1, pageSize: 25, fromTime: '', toTime: '' });
  };

  useEffect(() => {
    if (!inspectTarget) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setInspectTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectTarget]);

  useEffect(() => {
    if (!initialInspectId || !Array.isArray(datasets) || datasets.length === 0) return;
    const matched = datasets.find((item) => item.id === initialInspectId);
    if (matched) {
      openInspector(matched);
      if (onClearInitialInspect) onClearInitialInspect();
    }
  }, [initialInspectId, datasets]);

  const domains = useMemo(() => {
    const set = new Set();
    (datasets || []).forEach((ds) => {
      if (ds?.domain) set.add(ds.domain);
    });
    return Array.from(set);
  }, [datasets]);

  const filteredDatasets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (datasets || []).filter((ds) => {
      if (selectedDomain !== 'all' && ds?.domain !== selectedDomain) {
        return false;
      }
      if (!q) return true;
      return (
        String(ds?.name || '').toLowerCase().includes(q) ||
        String(ds?.id || '').toLowerCase().includes(q) ||
        String(ds?.region || '').toLowerCase().includes(q) ||
        String(ds?.domain || '').toLowerCase().includes(q) ||
        String(ds?.description || '').toLowerCase().includes(q)
      );
    });
  }, [datasets, searchQuery, selectedDomain]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompareSelected = () => {
    if (selectedIds.length < 2) return;
    onRunPromptInChat(`Compare ${selectedIds.join(' and ')}`);
    setSelectedIds([]);
  };

  return (
    <section
      className={`flex flex-col bg-white overflow-hidden h-full ${
        onClose ? '' : 'rounded-2xl border border-[#DCE5DE] shadow-float min-h-[500px]'
      }`}
    >
      {/* Filter & Search Toolbar */}
      <div className="px-4 sm:px-6 py-4 border-b border-[#E3EAE5] bg-[#F4F7F5]/60 space-y-3 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F16]">
              {t.sourcesModalTitle}
            </h2>
            <p className="text-xs text-[#42584B] mt-0.5">
              {t.sourcesModalSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!previewMode && (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#C6E7D0] bg-[#E8F5EC] hover:bg-[#D4EEDB] text-[#14532D] text-xs font-semibold transition-colors shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showAddForm ? t.cancelWord : t.addSource}</span>
              </button>
            )}

            {selectedIds.length >= 2 && (
              <button
                type="button"
                onClick={handleCompareSelected}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white text-xs font-semibold shadow-float-sm transition-colors shrink-0"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>Compare {selectedIds.length} Selected in Iridescence</span>
              </button>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close data sources"
                className="h-8 w-8 rounded-full border border-[#E3EAE5] bg-white hover:bg-[#EEF4EF] flex items-center justify-center text-[#42584B] shrink-0 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="offers-search"
              name="offersSearch"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter sources by name, region, or domain..."
              aria-label="Filter data sources"
              className="w-full rounded-xl border border-[#DCE5DE] bg-white pl-9 pr-3 py-2 text-xs sm:text-sm text-[#0F1F16] placeholder:text-[#5B7063] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30 focus:border-[#16A34A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDomain('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                selectedDomain === 'all'
                  ? 'bg-[#14532D] text-white border-[#14532D]'
                  : 'bg-white text-[#42584B] border-[#DCE5DE] hover:bg-[#E8F5EC]'
              }`}
            >
              All ({datasets.length})
            </button>
            {domains.map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setSelectedDomain(dom)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border capitalize transition-colors ${
                  selectedDomain === dom
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-white text-[#42584B] border-[#DCE5DE] hover:bg-[#E8F5EC]'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dynamic Add Dataset Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddDataset}
          className="shrink-0 px-5 py-4 border-b border-[#DCE5DE] bg-[#F7FAF7] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F1F16]">Connect New DS2 Data Offer</h3>
            <span className="text-[11px] text-[#5B7063]">
              Saved dynamically to registry (tokens stay in memory, never written to JSON)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={addForm.name}
              onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Dataset name (e.g., MOMS Traffic Count)"
              className="rounded-lg border border-[#DCE5DE] bg-white px-3 py-2 text-xs text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
            />
            <input
              type="text"
              value={addForm.region}
              onChange={(e) => setAddForm((f) => ({ ...f, region: e.target.value }))}
              placeholder="Region (e.g., Murska Sobota, SI)"
              className="rounded-lg border border-[#DCE5DE] bg-white px-3 py-2 text-xs text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
            />
            <input
              type="text"
              value={addForm.domain}
              onChange={(e) => setAddForm((f) => ({ ...f, domain: e.target.value }))}
              placeholder="Domain (agriculture, water, environment…)"
              className="rounded-lg border border-[#DCE5DE] bg-white px-3 py-2 text-xs text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
            />
            <input
              type="url"
              required
              value={addForm.endpoint_url}
              onChange={(e) => setAddForm((f) => ({ ...f, endpoint_url: e.target.value }))}
              placeholder="DS2 Endpoint URL (https://…/api/public)"
              className="sm:col-span-2 rounded-lg border border-[#DCE5DE] bg-white px-3 py-2 text-xs text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
            />
            <input
              type="password"
              value={addForm.auth_token}
              onChange={(e) => setAddForm((f) => ({ ...f, auth_token: e.target.value }))}
              placeholder="Authorization token (optional)"
              className="rounded-lg border border-[#DCE5DE] bg-white px-3 py-2 text-xs text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={addForm.description}
              onChange={(e) => setAddForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Short description of what this dataset measures…"
              className="flex-1 min-w-[220px] rounded-lg border border-[#DCE5DE] bg-white px-3 py-2 text-xs text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
            />
            <button
              type="submit"
              disabled={addSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#14532D] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {addSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{addSaving ? 'Adding…' : 'Save & Connect'}</span>
            </button>
          </div>
          {addError && <p className="text-xs text-[#BE123C] font-medium">{addError}</p>}
        </form>
      )}

      {/* Offers Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F3F6F3]/40">
        {datasetsLoading ? (
          <div className="h-48 flex items-center justify-center gap-2 text-sm text-[#42584B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#15803D]" />
            <span>Loading registered DS2 offers...</span>
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE5DE] bg-white p-8 text-center max-w-md mx-auto my-8">
            <Database className="h-7 w-7 text-[#5B7063] mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-[#0F1F16]">No matching data offers</h3>
            <p className="text-xs text-[#5B7063] mt-1">
              Try clearing your search filter or check <code className="font-mono">backend/config/datasets.json</code>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDatasets.map((ds) => {
              const isChecked = selectedIds.includes(ds.id);
              const endpointDisplay = ds.endpoint_url || ds.endpoint_path || '—';

              return (
                <article
                  key={ds.id}
                  className={`flex flex-col rounded-2xl border bg-white p-5 transition-all shadow-float-sm hover:border-[#C6E7D0] ${
                    isChecked ? 'border-[#16A34A] ring-2 ring-[#E8F5EC]' : 'border-[#DCE5DE]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-[#0F1F16] leading-snug">
                        {ds.name || ds.id}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        {ds.domain && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0] font-semibold capitalize">
                            <Tag className="h-3 w-3 text-[#15803D]" />
                            {ds.domain}
                          </span>
                        )}
                        {ds.region && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F7FAF7] text-[#42584B] border border-[#DCE5DE]">
                            <MapPin className="h-3 w-3 text-[#15803D] shrink-0" />
                            <span className="truncate max-w-[260px]">{ds.region}</span>
                          </span>
                        )}
                        {ds.is_placeholder && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] font-medium">
                            Sample
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSelect(ds.id)}
                      aria-label={`Select ${ds.name || ds.id} for comparison`}
                      className={`h-6 w-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'bg-[#F7FAF7] border-[#DCE5DE] text-transparent hover:border-[#15803D]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                  </div>

                  {ds.description && (
                    <p className="mt-3 text-[13px] text-[#42584B] leading-relaxed line-clamp-3 flex-1">
                      {ds.description}
                    </p>
                  )}

                  <details className="mt-3 pt-2.5 border-t border-[#F0F4F1] text-xs text-[#5B7063]">
                    <summary className="cursor-pointer select-none font-medium text-[#42584B] hover:text-[#14532D]">
                      Technical connection details
                    </summary>
                    <div className="mt-2 space-y-1.5 text-[11px]">
                      <div className="font-mono text-[#5B7063] truncate">ID: {ds.id}</div>
                      <div className="font-mono text-[#14532D] bg-[#F7FAF7] border border-[#DCE5DE] rounded-lg px-2.5 py-1.5 truncate" title={endpointDisplay}>
                        {endpointDisplay}
                      </div>
                      {ds.agreement_id && (
                        <div className="font-mono text-[#5B7063] truncate" title={ds.agreement_id}>
                          Agreement: {ds.agreement_id}
                        </div>
                      )}
                    </div>
                  </details>

                  <div className="mt-4 pt-3 border-t border-[#F0F4F1] grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onRunPromptInChat(`What do the latest readings say for ${ds.name || ds.id}?`)
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white text-xs font-semibold transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t.summarizeBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRunPromptInChat(`Check data quality of ${ds.id}`)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7FAF7] hover:bg-[#E8F5EC] text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] text-xs font-semibold transition-colors"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>{t.qualityBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openInspector(ds)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F7FAF7] text-[#0F1F16] border border-[#DCE5DE] hover:border-[#15803D] text-xs font-semibold transition-colors"
                      title="Inspect live paginated records and quality flags"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>{t.inspectBtn}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Direct Dataset Inspector Modal */}
      {inspectTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F16]/40 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${inspectTarget.name || inspectTarget.id}`}
        >
          <div className="bg-white rounded-2xl border border-[#DCE5DE] shadow-float w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#DCE5DE] bg-[#F7FAF7] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#0F1F16] truncate">
                  {inspectTarget.name || inspectTarget.id}
                </h3>
                <div className="mt-0.5 font-mono text-[11px] text-[#5B7063] truncate">
                  {inspectData?.endpoint || inspectTarget.endpoint_url || inspectTarget.endpoint_path || inspectTarget.id}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                aria-label="Close dataset inspector"
                className="h-8 w-8 rounded-lg border border-[#DCE5DE] bg-white hover:bg-[#EEF4EF] flex items-center justify-center text-[#42584B] shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Filter & Pagination Bar */}
            <div className="px-4 sm:px-5 py-2.5 border-b border-[#DCE5DE] bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label htmlFor="inspect-page-size" className="inline-flex items-center gap-1.5 text-[#42584B]">
                  <span className="font-medium">Rows</span>
                  <select
                    id="inspect-page-size"
                    name="inspectPageSize"
                    value={inspectPageSize}
                    onChange={(e) => {
                      const nextSize = Number(e.target.value);
                      setInspectPageSize(nextSize);
                      setInspectPage(1);
                      runInspect(inspectTarget, { page: 1, pageSize: nextSize });
                    }}
                    className="rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] px-2 py-1 font-mono text-[#0F1F16]"
                  >
                    {[10, 25, 50, 100].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>

                <input
                  id="inspect-from-time"
                  name="inspectFromTime"
                  type="text"
                  value={inspectFromTime}
                  onChange={(e) => setInspectFromTime(e.target.value)}
                  placeholder="fromTime (ISO)"
                  aria-label="From time (ISO)"
                  className="w-32 sm:w-36 rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] px-2.5 py-1 text-xs font-mono text-[#0F1F16] placeholder:text-[#5B7063]"
                />
                <input
                  id="inspect-to-time"
                  name="inspectToTime"
                  type="text"
                  value={inspectToTime}
                  onChange={(e) => setInspectToTime(e.target.value)}
                  placeholder="toTime (ISO)"
                  aria-label="To time (ISO)"
                  className="w-32 sm:w-36 rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] px-2.5 py-1 text-xs font-mono text-[#0F1F16] placeholder:text-[#5B7063]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setInspectPage(1);
                    runInspect(inspectTarget, { page: 1 });
                  }}
                  disabled={inspectLoading}
                  className="px-2.5 py-1 rounded-lg bg-[#E8F5EC] hover:bg-[#D5EEDD] text-[#14532D] border border-[#C6E7D0] text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Apply
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] p-0.5">
                <button
                  type="button"
                  onClick={() => setInspectViewMode('table')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    inspectViewMode === 'table'
                      ? 'bg-white text-[#14532D] shadow-float-sm'
                      : 'text-[#42584B] hover:text-[#0F1F16]'
                  }`}
                >
                  <TableIcon className="h-3.5 w-3.5" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectViewMode('json')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    inspectViewMode === 'json'
                      ? 'bg-white text-[#14532D] shadow-float-sm'
                      : 'text-[#42584B] hover:text-[#0F1F16]'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>JSON</span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F3F6F3]/40">
              {inspectLoading ? (
                <div className="h-44 flex items-center justify-center gap-2 text-sm text-[#42584B]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#15803D]" />
                  <span>Fetching live DS2 page...</span>
                </div>
              ) : inspectError ? (
                <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs text-[#881337]">
                  {inspectError}
                </div>
              ) : inspectData ? (
                <>
                  {inspectData.quality && (
                    <div className="rounded-xl border border-[#DCE5DE] bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        {inspectData.quality.status === 'critical' ? (
                          <ShieldAlert className="h-4 w-4 text-[#BE123C]" />
                        ) : inspectData.quality.status === 'warning' ? (
                          <AlertTriangle className="h-4 w-4 text-[#B45309]" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                        )}
                        <span className="font-bold text-[#0F1F16]">
                          Data Quality: {inspectData.quality.score ?? '—'}/100
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px] text-[#42584B] tabular-nums">
                        <span>Missing: <strong>{inspectData.quality.missing_count ?? 0}</strong></span>
                        <span>Stale: <strong>{inspectData.quality.stale_count ?? 0}</strong></span>
                        <span>Outliers: <strong>{inspectData.quality.outlier_count ?? 0}</strong></span>
                        <span>Records: <strong>{inspectData.quality.record_count ?? 0}</strong></span>
                      </div>
                    </div>
                  )}

                  {inspectViewMode === 'json' ? (
                    <pre className="rounded-xl border border-[#DCE5DE] bg-[#0F1F16] text-[#E8F5EC] p-3.5 text-[11px] font-mono overflow-x-auto max-h-[360px] leading-relaxed">
                      {JSON.stringify(inspectData, null, 2)}
                    </pre>
                  ) : (() => {
                    const rows =
                      inspectData.sample_rows ||
                      inspectData.summary?.sample_rows ||
                      inspectData.rows ||
                      [];
                    const cols =
                      (rows[0] ? Object.keys(rows[0]) : null) ||
                      inspectData.columns ||
                      inspectData.summary?.columns ||
                      [];
                    if (rows.length === 0) {
                      return (
                        <div className="rounded-xl border border-dashed border-[#DCE5DE] bg-white p-6 text-center text-xs text-[#5B7063]">
                          No records returned for this page or time window.
                        </div>
                      );
                    }
                    return (
                      <div className="rounded-xl border border-[#DCE5DE] bg-white overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#F7FAF7] border-b border-[#DCE5DE]">
                              {cols.map((col) => (
                                <th
                                  key={col}
                                  className="px-3 py-2 font-mono text-[11px] font-semibold text-[#14532D] whitespace-nowrap"
                                >
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#DCE5DE]">
                            {rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-[#F7FAF7]">
                                {cols.map((col) => (
                                  <td
                                    key={col}
                                    className="px-3 py-2 font-mono tabular-nums text-[11px] text-[#0F1F16] whitespace-nowrap"
                                  >
                                    {formatInspectCell(row?.[col])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </>
              ) : null}
            </div>

            {/* Modal Footer: Pagination & Ask CTA */}
            <div className="px-4 sm:px-5 py-3 border-t border-[#DCE5DE] bg-[#F7FAF7] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2 text-xs text-[#42584B] font-mono tabular-nums">
                <button
                  type="button"
                  disabled={inspectLoading || inspectPage <= 1}
                  onClick={() => {
                    const prev = Math.max(1, inspectPage - 1);
                    setInspectPage(prev);
                    runInspect(inspectTarget, { page: prev });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE5DE] bg-white hover:bg-[#EEF4EF] text-[#0F1F16] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <span>
                  Page {inspectData?.pagination?.page ?? inspectPage}
                  {typeof inspectData?.pagination?.total === 'number'
                    ? ` · Total ${inspectData.pagination.total.toLocaleString()}`
                    : ''}
                </span>
                <button
                  type="button"
                  disabled={inspectLoading}
                  onClick={() => {
                    const next = inspectPage + 1;
                    setInspectPage(next);
                    runInspect(inspectTarget, { page: next });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE5DE] bg-white hover:bg-[#EEF4EF] text-[#0F1F16] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const target = inspectTarget;
                  setInspectTarget(null);
                  onRunPromptInChat(`What do the latest readings say for ${target.name || target.id}?`);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white text-xs font-semibold transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask Iridescence about this offer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
