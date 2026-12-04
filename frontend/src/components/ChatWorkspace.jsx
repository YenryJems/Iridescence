import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Droplets,
  FileSearch,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sprout,
  Wind,
} from 'lucide-react';
import { FormattedReplyText } from '../utils/formatMarkdownLite.jsx';
import { buildDynamicFarmSuggestions, getUiStrings } from '../utils/i18n.js';
import GeoMapCard from './GeoMapCard.jsx';
import ComparisonMatrixCard from './ComparisonMatrixCard.jsx';
import InlineChartCard from './InlineChartCard.jsx';
import ActionChecklist from './ActionChecklist.jsx';
import ExportReportMenu from './ExportReportMenu.jsx';
import BrandLogo from './BrandLogo.jsx';

const SPEECH_LANG_MAP = {
  en: 'en-US',
  el: 'el-GR',
  sl: 'sl-SI',
  ro: 'ro-RO',
};

const SUGGESTION_ICONS = {
  water: Droplets,
  sprout: Sprout,
  wind: Wind,
  compass: Compass,
};

function getPromptAwareLoadingSteps(promptText, fallbackSteps) {
  const q = String(promptText || '').trim().toLowerCase();
  if (!q) return fallbackSteps;

  const isIrrigation = /\b(water|irrigat|moisture|drought|dry|sprinkler|drip)\b/i.test(q);
  if (isIrrigation) {
    return [
      'Checking moisture & irrigation data…',
      'Evaluating water demand…',
      'Preparing watering guidance…',
    ];
  }

  const isWeatherOrAir = /\b(weather|rain|temp|wind|humid|air|pm2|pm10|ozone|aqi|station|forecast)\b/i.test(q);
  if (isWeatherOrAir) {
    return [
      'Fetching weather & air quality stations…',
      'Analyzing environmental readings…',
      'Summarizing the latest conditions…',
    ];
  }

  const isYieldOrCompare = /\b(yield|crop|harvest|compare|comparison|chart|graph|map|region|prefecture|trend|rank|top)\b/i.test(q);
  if (isYieldOrCompare) {
    return [
      'Querying connected DS2 datasets…',
      'Comparing metrics & regional trends…',
      'Building your summary…',
    ];
  }

  const isFarmOrData = /\b(farm|field|soil|sensor|alert|dataset|offer|ds2|data|reading|anomaly|missing|health)\b/i.test(q);
  if (isFarmOrData) {
    return fallbackSteps;
  }

  return [
    'Understanding your question…',
    'Thinking through the details…',
    'Writing a clear response…',
  ];
}

function TypewriterReply({ text, animate, onDone }) {
  const [visibleLen, setVisibleLen] = useState(animate ? 0 : text.length);

  useEffect(() => {
    if (!animate) {
      setVisibleLen(text.length);
      return undefined;
    }
    setVisibleLen(0);
    if (!text) {
      onDone?.();
      return undefined;
    }

    // Adaptive chunk size so short replies feel natural and long ones finish in ~2s
    const chunkSize = Math.max(4, Math.ceil(text.length / 90));
    const timer = setInterval(() => {
      setVisibleLen((prev) => {
        const next = Math.min(text.length, prev + chunkSize);
        if (next >= text.length) {
          clearInterval(timer);
          onDone?.();
        }
        return next;
      });
    }, 18);

    return () => clearInterval(timer);
  }, [text, animate]);

  const displayed = animate ? text.slice(0, visibleLen) : text;
  const isTyping = animate && visibleLen < text.length;

  return (
    <div className="relative">
      <FormattedReplyText text={displayed} />
      {isTyping && (
        <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#15803D] animate-pulse rounded-sm" />
      )}
    </div>
  );
}

function ComposerPill({
  input,
  onChange,
  onKeyDown,
  onSubmit,
  isSending,
  isListening,
  speechSupported,
  onToggleVoice,
  placeholder,
  t,
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="w-full rounded-[28px] bg-white border border-[#DCE5DE] focus-within:border-[#16A34A] focus-within:ring-2 focus-within:ring-[#16A34A]/15 shadow-float px-4 py-2.5 flex items-end gap-2 transition-all"
    >
      <textarea
        id="chat-composer-input"
        name="message"
        rows={1}
        value={input}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={isSending}
        placeholder={placeholder}
        aria-label={placeholder}
        className="flex-1 resize-none bg-transparent py-2 px-1.5 text-[15.5px] leading-[1.55] text-[#0F1F16] placeholder:text-[#5B7063] focus:outline-none max-h-36 overflow-y-auto"
      />

      <div className="flex items-center gap-1.5 pb-0.5 shrink-0">
        {speechSupported && (
          <button
            type="button"
            onClick={onToggleVoice}
            disabled={isSending}
            title={isListening ? t.stopVoice : t.speakQuestion}
            aria-label={isListening ? t.stopVoice : t.speakQuestion}
            className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors disabled:opacity-45 ${
              isListening
                ? 'bg-[#FFF1F2] text-[#BE123C]'
                : 'text-[#42584B] hover:bg-[#F4F7F5] hover:text-[#14532D]'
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
          aria-label={t.sendMessage}
          title={t.sendMessage}
          className="h-9 w-9 rounded-full bg-[#15803D] hover:bg-[#14532D] text-white flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4 stroke-[2.25]" />
          )}
        </button>
      </div>
    </form>
  );
}

export default function ChatWorkspace({
  datasets,
  messages,
  isSending,
  error,
  onSendMessage,
  selectedMessageIndex,
  onSelectMessage,
  onOpenTraceForMessage,
  language,
}) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [streamingIdx, setStreamingIdx] = useState(null);
  const prevMsgCountRef = useRef(messages.length);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const prevCount = prevMsgCountRef.current;
    if (messages.length > prevCount) {
      const lastIdx = messages.length - 1;
      if (messages[lastIdx]?.role === 'assistant') {
        setStreamingIdx(lastIdx);
      }
    } else if (messages.length < prevCount) {
      setStreamingIdx(null);
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  const handleCopyResponse = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text || '');
      setCopiedIdx(idx);
      setTimeout(() => {
        setCopiedIdx((prev) => (prev === idx ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const t = useMemo(() => getUiStrings(language), [language]);
  const activePromptText = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') return messages[i].content || '';
    }
    return '';
  }, [messages]);
  const loadingSteps = useMemo(
    () =>
      getPromptAwareLoadingSteps(activePromptText, [
        t.loadingStep1,
        t.loadingStep2,
        t.loadingStep3,
      ]),
    [activePromptText, t]
  );
  const suggestions = useMemo(
    () => buildDynamicFarmSuggestions(language, datasets),
    [language, datasets]
  );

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
        setInput((prev) =>
          prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()
        );
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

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
  const placeholder = isListening ? t.listeningPlaceholder : t.composerPlaceholder;

  if (isEmpty) {
    return (
      <section className="h-full overflow-y-auto px-4 sm:px-6 flex flex-col items-center justify-center iridescence-ambient-glow">
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center py-8">
          <div className="h-11 w-11 rounded-2xl bg-[#E8F5EC] border border-[#C6E7D0] text-[#14532D] flex items-center justify-center mb-5">
            <BrandLogo className="h-5 w-5" />
          </div>

          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-tight text-[#0F1F16] text-center leading-tight mb-7">
            {t.welcomeGreeting}
          </h1>

          <ComposerPill
            input={input}
            onChange={setInput}
            onKeyDown={handleKeyDown}
            onSubmit={handleSubmit}
            isSending={isSending}
            isListening={isListening}
            speechSupported={speechSupported}
            onToggleVoice={toggleVoiceInput}
            placeholder={placeholder}
            t={t}
          />

          {/* 3–4 Clean Plain-Language Suggestion Rows */}
          {suggestions.length > 0 && (
            <div className="w-full max-w-xl mt-5 space-y-1">
              {suggestions.map((item) => {
                const Icon = SUGGESTION_ICONS[item.icon] || Compass;
                return (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(item.prompt)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-left text-[14.5px] text-[#42584B] hover:text-[#14532D] hover:bg-[#F4F7F5] transition-colors disabled:opacity-50"
                  >
                    <Icon className="h-4 w-4 text-[#15803D] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col h-full bg-white overflow-hidden">
      {/* Scrollable Editorial Thread */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-2 pb-6">
        <div className="max-w-3xl mx-auto space-y-7">
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const hasTrace = Array.isArray(msg.tool_trace) && msg.tool_trace.length > 0;
            const hasRawVsClean = Boolean(msg?.visuals?.raw_vs_clean);
            const hasSources = hasTrace || hasRawVsClean;
            const isSelected = selectedMessageIndex === idx;

            if (isUser) {
              return (
                <div key={idx} className="flex justify-end">
                  <div className="max-w-[82%] rounded-3xl rounded-br-md bg-[#EBF4EE] text-[#0F1F16] px-5 py-3 text-[15.5px] leading-[1.6]">
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                  </div>
                </div>
              );
            }

            const geoMap = msg?.visuals?.geo_map || null;
            const comparisonMatrix = msg?.visuals?.comparison_matrix || null;
            const chartVisual = msg?.visuals?.chart || null;
            const actionChecklist = Array.isArray(msg?.action_checklist)
              ? msg.action_checklist
              : [];
            const followUps = Array.isArray(msg?.follow_up_prompts)
              ? msg.follow_up_prompts
              : [];
            let promptToRedo = null;
            for (let i = idx - 1; i >= 0; i -= 1) {
              if (messages[i]?.role === 'user' && messages[i]?.content) {
                promptToRedo = messages[i].content;
                break;
              }
            }
            const isCopied = copiedIdx === idx;

            return (
              <div key={idx} className="space-y-3">
                <div className="flex items-start gap-3.5">
                  <div className="h-7 w-7 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0 mt-1">
                    <BrandLogo className="h-4 w-4" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-4">
                    {/* Borderless Editorial Narrative */}
                    <TypewriterReply
                      text={msg.content || ''}
                      animate={streamingIdx === idx}
                      onDone={() =>
                        setStreamingIdx((prev) => (prev === idx ? null : prev))
                      }
                    />

                    {chartVisual && <InlineChartCard chart={chartVisual} />}
                    {geoMap && <GeoMapCard geoMap={geoMap} language={language} />}
                    {comparisonMatrix && <ComparisonMatrixCard matrix={comparisonMatrix} />}
                    {actionChecklist.length > 0 && (
                      <ActionChecklist items={actionChecklist} language={language} />
                    )}

                    {/* Quiet Audit & Export Footer */}
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-[#5B7063]">
                      <button
                        type="button"
                        onClick={() => handleCopyResponse(msg.content, idx)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                          isCopied
                            ? 'bg-[#E8F5EC] text-[#14532D]'
                            : 'text-[#5B7063] hover:text-[#14532D] hover:bg-[#F4F7F5]'
                        }`}
                        title="Copy response"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>

                      {promptToRedo && (
                        <button
                          type="button"
                          disabled={isSending}
                          onClick={() => onSendMessage(promptToRedo)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-[#5B7063] hover:text-[#14532D] hover:bg-[#F4F7F5] transition-colors disabled:opacity-50"
                          title="Redo prompt"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Redo</span>
                        </button>
                      )}

                      <ExportReportMenu message={msg} meta={{ language }} />

                      {hasSources && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectMessage(idx);
                            onOpenTraceForMessage();
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                            isSelected
                              ? 'bg-[#E8F5EC] text-[#14532D]'
                              : 'text-[#5B7063] hover:text-[#14532D] hover:bg-[#F4F7F5]'
                          }`}
                        >
                          <FileSearch className="h-3.5 w-3.5" />
                          <span>
                            {t.viewSources}
                            {hasTrace ? ` (${msg.tool_trace.length})` : ''}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Follow-up Suggestion Chips */}
                    {followUps.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {followUps.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={isSending}
                            onClick={() => onSendMessage(chip)}
                            className="text-left text-[13.5px] font-medium px-3.5 py-1.5 rounded-full bg-[#F4F7F5] hover:bg-[#E8F5EC] text-[#42584B] hover:text-[#14532D] transition-colors disabled:opacity-50 leading-snug"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-start gap-3.5">
              <div className="h-7 w-7 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0 mt-0.5">
                <BrandLogo className="h-4 w-4" />
              </div>
              <div className="space-y-1.5 py-1">
                {loadingSteps.map((label, sIdx) => {
                  const isDone = sIdx < loadingStep;
                  const isActive = sIdx === loadingStep;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-2 text-sm transition-opacity ${
                        isDone || isActive
                          ? 'text-[#14532D] font-medium opacity-100'
                          : 'text-[#5B7063] opacity-50'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                      ) : isActive ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D] shrink-0" />
                      ) : (
                        <span className="h-3.5 w-3.5 rounded-full border border-[#B9C9BD] shrink-0" />
                      )}
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs sm:text-sm text-[#BE123C]">
              <span className="font-semibold">Unable to reply:</span> {error}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Bottom Pill Composer */}
      <div className="shrink-0 bg-white px-4 sm:px-6 pb-4 pt-2">
        <div className="max-w-3xl mx-auto">
          <ComposerPill
            input={input}
            onChange={setInput}
            onKeyDown={handleKeyDown}
            onSubmit={handleSubmit}
            isSending={isSending}
            isListening={isListening}
            speechSupported={speechSupported}
            onToggleVoice={toggleVoiceInput}
            placeholder={placeholder}
            t={t}
          />
        </div>
      </div>
    </section>
  );
}
