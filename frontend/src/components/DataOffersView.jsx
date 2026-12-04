import React, { useMemo, useState } from 'react';
import {
  Check,
  Database,
  GitCompareArrows,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';

export default function DataOffersView({
  datasets,
  datasetsLoading,
  onRunPromptInChat,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);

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
    <section className="flex flex-col bg-white rounded-2xl border border-[#DCE5DE] shadow-float overflow-hidden h-full min-h-[500px]">
      {/* Filter & Search Toolbar */}
      <div className="px-4 sm:px-6 py-4 border-b border-[#DCE5DE] bg-[#F7FAF7] space-y-3 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F16]">
              Connected DS2 Local Catalog Offers
            </h2>
            <p className="text-xs text-[#42584B] mt-0.5">
              Dynamically loaded from <code className="font-mono text-[#14532D]">GET /api/datasets</code>. Select offers to summarize, audit, or compare in Iridescence.
            </p>
          </div>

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
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter offers by name, ID, region, or domain..."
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredDatasets.map((ds) => {
              const isChecked = selectedIds.includes(ds.id);
              const endpointDisplay = ds.endpoint_url || ds.endpoint_path || '—';

              return (
                <article
                  key={ds.id}
                  className={`flex flex-col rounded-2xl border bg-white p-4 transition-colors shadow-float-sm ${
                    isChecked ? 'border-[#16A34A] ring-2 ring-[#E8F5EC]' : 'border-[#DCE5DE]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0F1F16] leading-snug">
                        {ds.name || ds.id}
                      </h3>
                      <div className="mt-1 font-mono text-[11px] text-[#5B7063] truncate">
                        {ds.id}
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

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                    {ds.domain && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0] font-semibold">
                        <Tag className="h-2.5 w-2.5 text-[#15803D]" />
                        {ds.domain}
                      </span>
                    )}
                    {ds.region && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F7FAF7] text-[#42584B] border border-[#DCE5DE]">
                        <MapPin className="h-2.5 w-2.5 text-[#15803D]" />
                        {ds.region}
                      </span>
                    )}
                    {ds.is_placeholder && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] font-medium">
                        Placeholder
                      </span>
                    )}
                  </div>

                  {ds.description && (
                    <p className="mt-3 text-xs text-[#42584B] leading-relaxed line-clamp-3 flex-1">
                      {ds.description}
                    </p>
                  )}

                  <div className="mt-3 pt-3 border-t border-[#DCE5DE] space-y-1.5 text-[11px]">
                    <div className="font-mono text-[#14532D] bg-[#F7FAF7] border border-[#DCE5DE] rounded-lg px-2.5 py-1.5 truncate" title={endpointDisplay}>
                      {endpointDisplay}
                    </div>
                    {ds.agreement_id && (
                      <div className="font-mono text-[#5B7063] truncate" title={ds.agreement_id}>
                        Agreement: {ds.agreement_id}
                      </div>
                    )}
                  </div>

                  <div className="mt-3.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRunPromptInChat(`Summarize ${ds.name || ds.id}`)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white text-xs font-semibold transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Summarize</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRunPromptInChat(`Check data quality of ${ds.id}`)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7FAF7] hover:bg-[#E8F5EC] text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] text-xs font-semibold transition-colors"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>Quality Audit</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
