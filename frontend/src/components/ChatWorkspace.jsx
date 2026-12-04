import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Tag,
  Terminal,
  User,
} from 'lucide-react';
import { FormattedReplyText } from '../utils/formatMarkdownLite.jsx';
import GeoMapCard from './GeoMapCard.jsx';
import ComparisonMatrixCard from './ComparisonMatrixCard.jsx';
import InlineChartCard from './InlineChartCard.jsx';
import RawVsCleanCard from './RawVsCleanCard.jsx';
import ActionChecklist from './ActionChecklist.jsx';
import ExportReportMenu from './ExportReportMenu.jsx';
import BrandLogo from './BrandLogo.jsx';

const SPEECH_LANG_MAP = {
  en: 'en-US',
  el: 'el-GR',
  sl: 'sl-SI',
  ro: 'ro-RO',
};

const LOADING_STEPS = [
  'Connecting to live DS2 Local Catalog offers...',
  'Cleaning messy payloads, converting units & checking quality...',
  'Drafting your plain-language decision briefing...',
];

const DEMO_SCENARIOS = [
  {
    label: 'Farmer Morning Check',
    prompt: 'Should I water my fields today? Keep it simple.',
  },
  {
    label: 'Best Crops by Yield',
    prompt: 'Break down crop yield by crop type and tell me which crop gave the highest yield per hectare.',
  },
  {
    label: 'Field Count & Sizes',
    prompt: 'How many fields are tracked and how big are the largest ones in hectares?',
  },
  {
    label: 'Air Quality Worker Safety',
    prompt: 'What is the air quality situation across the monitoring stations and are there farm-worker warnings?',
  },
];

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
  const [isListening, setIsListening] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  useEffect(() => {
    if (!isSending) {
      setLoadingStep(0);
      return undefined;
    }
    setLoadingStep(0);
    const t1 = setTimeout(() => setLoadingStep(1), 2200);
    const t2 = setTimeout(() => setLoadingStep(2), 5200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isSending]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!speechSupported || isSending) return;
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = SPEECH_LANG_MAP[language] || 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const quickPrompts = useMemo(() => {
    if (!Array.isArray(datasets) || datasets.length === 0) {
      return ['List all connected DS2 farm & regional data offers'];
    }

    const prompts = [];
    const topDatasets = datasets.slice(0, 3);

    topDatasets.forEach((ds) => {
      if (ds?.name) {
        prompts.push(`What do the latest readings say for ${ds.name}?`);
      }
      if (ds?.id) {
        prompts.push(`Check sensor health and data quality of ${ds.id}`);
      }
    });

    if (datasets.length >= 2 && datasets[0]?.id && datasets[1]?.id) {
      prompts.push(`Compare ${datasets[0].id} vs ${datasets[1].id} side by side`);
    }

    prompts.push('List all connected DS2 data offers');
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
            <div className="h-12 w-12 rounded-2xl bg-[#E8F5EC] border border-[#C6E7D0] text-[#14532D] flex items-center justify-center mb-4 overflow-hidden p-1.5">
              <BrandLogo className="h-6 w-6" />
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1F16] text-center leading-tight">
              Check your fields, water, and local conditions
            </h2>
            <p className="mt-2.5 text-[15.5px] sm:text-base text-[#42584B] text-center max-w-xl leading-[1.65]">
              Ask in plain language about soil moisture, weather, irrigation, or sensor health
              across your connected DS2 data offers—no technical setup needed.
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
                        <span className="text-sm font-semibold text-[#0F1F16] group-hover:text-[#14532D] line-clamp-2 leading-snug">
                          {ds.name || ds.id}
                        </span>
                        {ds.is_placeholder && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-[11px] font-medium">
                            Mock
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#42584B]">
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

            {/* One-Click Demo Scenarios */}
            <div className="w-full mt-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#42584B] mb-2">
                <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
                <span>Quick farm &amp; demo briefings</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEMO_SCENARIOS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(item.prompt)}
                    className="text-left rounded-xl border border-[#C6E7D0] bg-[#E8F5EC]/50 hover:bg-[#E8F5EC] px-3.5 py-2.5 transition-colors disabled:opacity-50"
                  >
                    <div className="text-sm font-bold text-[#14532D] leading-snug">{item.label}</div>
                    <div className="text-[13px] text-[#42584B] truncate mt-1 leading-snug">{item.prompt}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic Quick-Prompt Chips */}
            <div className="w-full mt-4">
              <div className="flex flex-wrap gap-2">
                {quickPrompts.slice(0, 4).map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(promptText)}
                    className="text-left text-[13.5px] font-medium px-3.5 py-1.5 rounded-full bg-white hover:bg-[#E8F5EC] text-[#0F1F16] hover:text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] transition-colors disabled:opacity-50 leading-snug"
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
                    <div className="max-w-[82%] rounded-2xl rounded-tr-md bg-[#14532D] text-white px-4 py-3 text-[15.5px] leading-[1.65] shadow-float-sm">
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
              const chartVisual = msg?.visuals?.chart || null;
              const rawVsClean = msg?.visuals?.raw_vs_clean || null;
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
                      <BrandLogo className="h-4 w-4" />
                    </div>

                    <div
                      className={`flex-1 min-w-0 rounded-2xl rounded-tl-md bg-[#F7FAF7] border px-5 py-4 space-y-4 transition-colors ${
                        isSelected ? 'border-[#16A34A]' : 'border-[#DCE5DE]'
                      }`}
                    >
                      {/* Layer A: Human-Readable Decision Narrative */}
                      <FormattedReplyText text={msg.content} />

                      {/* Layer B1: Inline Visual Chart */}
                      {chartVisual && <InlineChartCard chart={chartVisual} />}

                      {/* Layer B2: Embedded Geo-Map */}
                      {geoMap && <GeoMapCard geoMap={geoMap} />}

                      {/* Layer C: Cross-Offer Comparison Matrix */}
                      {comparisonMatrix && <ComparisonMatrixCard matrix={comparisonMatrix} />}

                      {/* Layer D1: Raw vs Clean Data Preview Toggle */}
                      {rawVsClean && <RawVsCleanCard preview={rawVsClean} />}

                      {/* Layer D2: Actionable Field Checklist */}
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
                          className="text-left text-[13.5px] font-medium px-3.5 py-1.5 rounded-full bg-white hover:bg-[#E8F5EC] text-[#42584B] hover:text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] transition-colors disabled:opacity-50 leading-snug"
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
                  <BrandLogo className="h-4 w-4" />
                </div>
                <div className="rounded-2xl border border-[#C6E7D0] bg-[#E8F5EC] px-4 py-3 space-y-1.5 min-w-[260px]">
                  {LOADING_STEPS.map((label, sIdx) => {
                    const isDone = sIdx < loadingStep;
                    const isActive = sIdx === loadingStep;
                    return (
                      <div
                        key={label}
                        className={`flex items-center gap-2.5 text-[13.5px] leading-relaxed transition-opacity ${
                          isDone || isActive
                            ? 'text-[#14532D] font-medium opacity-100'
                            : 'text-[#5B7063] opacity-55'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                        ) : isActive ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D] shrink-0" />
                        ) : (
                          <span className="h-3.5 w-3.5 rounded-full border border-[#9BB5A4] shrink-0" />
                        )}
                        <span>{label}</span>
                      </div>
                    );
                  })}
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
            placeholder={
              isListening
                ? 'Listening... speak your farm question now'
                : 'Ask about irrigation, soil moisture, weather, or sensor health...'
            }
            className="flex-1 resize-none rounded-xl border border-[#DCE5DE] bg-white px-4 py-3 text-[15.5px] leading-[1.6] text-[#0F1F16] placeholder:text-[#5B7063] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30 focus:border-[#16A34A] disabled:bg-[#F3F6F3]"
          />
          {speechSupported && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={isSending}
              title={isListening ? 'Stop voice input' : 'Speak your question'}
              aria-label={isListening ? 'Stop voice input' : 'Speak your question'}
              className={`inline-flex items-center justify-center h-[44px] w-[44px] rounded-xl border transition-colors shrink-0 disabled:opacity-45 ${
                isListening
                  ? 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
                  : 'bg-white hover:bg-[#E8F5EC] border-[#DCE5DE] text-[#15803D]'
              }`}
            >
              {isListening ? (
                <MicOff className="h-4 w-4 animate-pulse" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          )}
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
