import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Database,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';

export default function ChatPanel({
  datasets,
  datasetsLoading,
  messages,
  isSending,
  error,
  onSendMessage,
  selectedMessageIndex,
  onSelectMessage,
}) {
  const [input, setInput] = useState('');
  const [registryExpanded, setRegistryExpanded] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const quickPrompts = useMemo(() => {
    if (!Array.isArray(datasets) || datasets.length === 0) {
      return ['List all registered DS2 datasets'];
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

    prompts.push('List all registered DS2 datasets');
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

  return (
    <section className="flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full min-h-[540px]">
      {/* Dynamic Dataset Registry Strip */}
      <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <Database className="h-3.5 w-3.5 text-emerald-600" />
            <span>Registered DS2 Pilot Datasets ({datasets.length})</span>
          </div>
          {datasets.length > 0 && (
            <button
              type="button"
              onClick={() => setRegistryExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 transition-colors"
            >
              {registryExpanded ? (
                <>
                  <span>Compact view</span>
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <span>Inspect metadata</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
        </div>

        {datasetsLoading ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
            <span>Loading DS2 dataset registry...</span>
          </div>
        ) : datasets.length === 0 ? (
          <p className="text-xs text-slate-500 py-1">
            No datasets currently registered in the backend config.
          </p>
        ) : registryExpanded ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
            {datasets.map((ds) => (
              <div
                key={ds.id}
                className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-slate-900 leading-snug">
                    {ds.name || ds.id}
                  </span>
                  {ds.is_placeholder && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-medium">
                      Placeholder
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                  {ds.domain && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                      <Tag className="h-2.5 w-2.5" />
                      {ds.domain}
                    </span>
                  )}
                  {ds.region && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <MapPin className="h-2.5 w-2.5 text-teal-600" />
                      {ds.region}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-[10px] text-slate-500 truncate">
                  {ds.id} · {ds.endpoint_path}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {datasets.map((ds) => (
              <div
                key={ds.id}
                title={ds.description || ds.name}
                className="shrink-0 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-sm"
              >
                <span className="font-semibold text-slate-800 max-w-[200px] truncate">
                  {ds.name || ds.id}
                </span>
                {ds.domain && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-medium">
                    {ds.domain}
                  </span>
                )}
                {ds.region && (
                  <span className="text-[11px] text-slate-500 hidden sm:inline max-w-[150px] truncate">
                    {ds.region}
                  </span>
                )}
                {ds.is_placeholder && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-medium">
                    Placeholder
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chat Message Thread */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4 bg-white">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-8">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-3">
              <Sparkles className="h-6 w-6 text-emerald-600" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Ask EcoPulse about any connected DS2 pilot
            </h2>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Query cross-domain telemetry, run automated data quality checks, or compare
              multiple DS2 Connector streams in plain language. Choose a quick prompt below
              or type your own question.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const hasTrace = Array.isArray(msg.tool_trace) && msg.tool_trace.length > 0;
            const isSelected = selectedMessageIndex === idx;

            return (
              <div
                key={idx}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  onClick={() => {
                    if (!isUser && hasTrace) onSelectMessage(idx);
                  }}
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm'
                      : `bg-slate-50 text-slate-800 border ${
                          isSelected
                            ? 'border-emerald-400 ring-2 ring-emerald-100'
                            : 'border-slate-200'
                        } ${hasTrace ? 'cursor-pointer hover:border-emerald-300 transition-colors' : ''}`
                  }`}
                >
                  <div className="whitespace-pre-wrap break-words">{msg.content}</div>

                  {!isUser && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {msg.mode && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium border ${
                            msg.mode === 'gemini'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          mode: {msg.mode}
                        </span>
                      )}
                      {hasTrace && (
                        <span className="text-teal-700 font-medium">
                          {msg.tool_trace.length} tool{' '}
                          {msg.tool_trace.length === 1 ? 'call' : 'calls'} traced
                          {isSelected ? ' (viewing)' : ' · click to inspect'}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="h-8 w-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Bot className="h-4 w-4" />
            </div>
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm text-emerald-900">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
              <span>Querying DS2 Connectors &amp; analyzing...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-800">
            <span className="font-semibold">Request error:</span> {error}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Dynamic Quick-Prompt Chips & Input Bar */}
      <div className="border-t border-slate-200 bg-slate-50/80 px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((promptText) => (
            <button
              key={promptText}
              type="button"
              disabled={isSending}
              onClick={() => onSendMessage(promptText)}
              className="text-left text-xs font-medium px-2.5 py-1.5 rounded-full bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 border border-slate-200 hover:border-emerald-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {promptText}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder="Ask a question about any registered DS2 pilot dataset... (Enter to send)"
            className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-slate-100"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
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
