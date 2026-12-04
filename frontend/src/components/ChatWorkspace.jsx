import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Database,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  Tag,
  Terminal,
  User,
} from 'lucide-react';
import { FormattedReplyText } from '../utils/formatMarkdownLite.jsx';
import GeoMapCard from './GeoMapCard.jsx';
import ComparisonMatrixCard from './ComparisonMatrixCard.jsx';
import ActionChecklist from './ActionChecklist.jsx';
import ExportReportMenu from './ExportReportMenu.jsx';

function IridescenceAvatar({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5C7.6 5.2 5 9.3 5 13.8C5 17.8 8.1 21 12 21C15.9 21 19 17.8 19 13.8C19 9.3 16.4 5.2 12 2.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 7V17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M12 12.2L15.8 9.8M12 14.8L8.2 12.4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function ChatWorkspace({
  datasets,
  datasetsLoading,
  messages,
  isSending,
  error,
  onSendMessage,
  selectedMessageIndex,
  onSelectMessage,
  onOpenTraceForMessage,
  onOpenOffersView,
  personaLabel,
  language,
}) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const quickPrompts = useMemo(() => {
    if (!Array.isArray(datasets) || datasets.length === 0) {
      return ['List all registered DS2 data offers'];
    }

    const prompts = [];
    const topDatasets = datasets.slice(0, 3);

    topDatasets.forEach((ds) => {
      if (ds?.name) {
        prompts.push(`Summarize ${ds.name}`);
      }
      if (ds?.id) {
        prompts.push(`Check data quality of ${ds.id}`);
      }
    });

    if (datasets.length >= 2 && datasets[0]?.id && datasets[1]?.id) {
      prompts.push(`Compare ${datasets[0].id} vs ${datasets[1].id}`);
    }

    prompts.push('List all registered DS2 data offers');
    return prompts;
  }, [datasets]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    onSendMessage(trimmed);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <section className="flex flex-col bg-white rounded-2xl border border-[#DCE5DE] shadow-float overflow-hidden h-full min-h-[500px]">
      {/* Scrollable Body: Welcome (Screen 1) or Active Decision Thread (Screen 2) */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        {isEmpty ? (
          <div className="min-h-full flex flex-col items-center justify-center max-w-3xl mx-auto py-4">
            <div className="h-12 w-12 rounded-2xl bg-[#E8F5EC] border border-[#C6E7D0] text-[#14532D] flex items-center justify-center mb-4">
              <IridescenceAvatar className="h-6 w-6" />
            </div>

            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1F16] text-center">
              Ask Iridescence about your connected DS2 data
            </h2>
            <p className="mt-2 text-sm text-[#42584B] text-center max-w-xl leading-relaxed">
              Query live DS2 Local Catalog telemetry, inspect sensor health and anomalies, or
              compare multiple regional offers in plain language.
            </p>

            {/* Dynamic Connected Offers Preview Strip */}
            <div className="w-full mt-7">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#42584B]">
                  <Database className="h-3.5 w-3.5 text-[#15803D]" />
                  <span>Connected DS2 Data Offers ({datasets.length})</span>
                </div>
                {datasets.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenOffersView}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#14532D] transition-colors"
                  >
                    <span>Browse all offers</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {datasetsLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] px-3.5 py-3 text-xs text-[#42584B]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
                  <span>Loading DS2 offer registry...</span>
                </div>
              ) : datasets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE5DE] bg-[#F7FAF7] px-4 py-3 text-xs text-[#5B7063]">
                  No data offers currently registered in the backend config.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {datasets.slice(0, 3).map((ds) => (
                    <button
                      key={ds.id}
                      type="button"
                      disabled={isSending}
                      onClick={() =>
                        onSendMessage(`Summarize ${ds.name || ds.id} and check data quality`)
                      }
                      className="text-left rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC]/60 hover:border-[#C6E7D0] p-3 transition-colors group disabled:opacity-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F1F16] group-hover:text-[#14532D] line-clamp-2 leading-snug">
                          {ds.name || ds.id}
                        </span>
                        {ds.is_placeholder && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-[10px] font-medium">
                            Mock
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#42584B]">
                        {ds.domain && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-[#14532D] border border-[#DCE5DE] font-medium">
                            <Tag className="h-2.5 w-2.5 text-[#15803D]" />
                            {ds.domain}
                          </span>
                        )}
                        {ds.region && (
                          <span className="inline-flex items-center gap-1 text-[#5B7063] truncate max-w-[140px]">
                            <MapPin className="h-2.5 w-2.5 text-[#15803D] shrink-0" />
                            <span className="truncate">{ds.region}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Dynamic Quick-Prompt Chips */}
            <div className="w-full mt-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#42584B] mb-2">
                <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
                <span>Suggested queries</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {quickPrompts.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(promptText)}
                    className="text-left text-xs font-medium px-3 py-1.5 rounded-full bg-white hover:bg-[#E8F5EC] text-[#0F1F16] hover:text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] transition-colors disabled:opacity-50"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const hasTrace = Array.isArray(msg.tool_trace) && msg.tool_trace.length > 0;
              const isSelected = selectedMessageIndex === idx;

              if (isUser) {
                return (
                  <div key={idx} className="flex justify-end items-start gap-2.5">
                    <div className="max-w-[82%] rounded-2xl rounded-tr-md bg-[#14532D] text-white px-4 py-2.5 text-sm leading-relaxed shadow-float-sm">
                      <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                    </div>
                    <div className="h-8 w-8 rounded-xl bg-[#E8F5EC] border border-[#C6E7D0] text-[#14532D] flex items-center justify-center shrink-0 mt-0.5">
                      <User className="h-4 w-4" />
                    </div>
                  </div>
                );
              }

              const geoMap = msg?.visuals?.geo_map || null;
              const comparisonMatrix = msg?.visuals?.comparison_matrix || null;
              const actionChecklist = Array.isArray(msg?.action_checklist)
                ? msg.action_checklist
                : [];
              const followUps = Array.isArray(msg?.follow_up_prompts)
                ? msg.follow_up_prompts
                : [];

              return (
                <div key={idx} className="space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="h-8 w-8 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <IridescenceAvatar className="h-4 w-4" />
                    </div>

                    <div
                      className={`flex-1 min-w-0 rounded-2xl rounded-tl-md bg-[#F7FAF7] border px-4 py-3.5 space-y-3.5 transition-colors ${
                        isSelected ? 'border-[#16A34A]' : 'border-[#DCE5DE]'
                      }`}
                    >
                      {/* Layer A: Human-Readable Decision Narrative */}
                      <FormattedReplyText text={msg.content} />

                      {/* Layer B: Embedded Geo-Map */}
                      {geoMap && <GeoMapCard geoMap={geoMap} />}

                      {/* Layer C: Cross-Offer Comparison Matrix */}
                      {comparisonMatrix && <ComparisonMatrixCard matrix={comparisonMatrix} />}

                      {/* Layer D: Actionable Field Checklist */}
                      {actionChecklist.length > 0 && <ActionChecklist items={actionChecklist} />}

                      {/* Layer E1: Export & Connector Audit Footer */}
                      <div className="pt-2.5 border-t border-[#DCE5DE] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B7063]">
                        <div className="flex flex-wrap items-center gap-2">
                          <ExportReportMenu
                            message={msg}
                            meta={{ personaLabel, language }}
                          />

                          {msg.mode && (
                            <span className="px-2 py-0.5 rounded-full font-medium bg-white text-[#42584B] border border-[#DCE5DE]">
                              {msg.mode === 'gemini' ? 'Gemini' : 'Mock Agent'}
                            </span>
                          )}
                        </div>

                        {hasTrace && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectMessage(idx);
                              onOpenTraceForMessage();
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                              isSelected
                                ? 'bg-[#E8F5EC] text-[#14532D] border-[#C6E7D0]'
                                : 'bg-white hover:bg-[#E8F5EC] text-[#15803D] border-[#DCE5DE] hover:border-[#C6E7D0]'
                            }`}
                          >
                            <Terminal className="h-3 w-3" />
                            <span className="tabular-nums">
                              {msg.tool_trace.length} tool{' '}
                              {msg.tool_trace.length === 1 ? 'call' : 'calls'}
                            </span>
                            <span>{isSelected ? '· Inspecting' : '· Inspect'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Layer E2: Follow-up Prompt Chips */}
                  {followUps.length > 0 && (
                    <div className="pl-[42px] flex flex-wrap gap-1.5">
                      {followUps.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={isSending}
                          onClick={() => onSendMessage(chip)}
                          className="text-left text-xs font-medium px-3 py-1 rounded-full bg-white hover:bg-[#E8F5EC] text-[#42584B] hover:text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] transition-colors disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
                  <IridescenceAvatar className="h-4 w-4" />
                </div>
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#C6E7D0] bg-[#E8F5EC] px-4 py-2.5 text-sm font-medium text-[#14532D]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#15803D]" />
                  <span>Querying DS2 Local Catalog offers &amp; analyzing...</span>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs sm:text-sm text-[#BE123C]">
                <span className="font-semibold">Request error:</span> {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Composer */}
      <div className="shrink-0 border-t border-[#DCE5DE] bg-[#F7FAF7] px-4 sm:px-6 py-3">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-end gap-2.5">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder="Ask Iridescence about any DS2 offer..."
            className="flex-1 resize-none rounded-xl border border-[#DCE5DE] bg-white px-3.5 py-2.5 text-sm leading-snug text-[#0F1F16] placeholder:text-[#5B7063] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30 focus:border-[#16A34A] disabled:bg-[#F3F6F3]"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white text-sm font-semibold shadow-float-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Send</span>
          </button>
        </form>
      </div>
    </section>
  );
}
