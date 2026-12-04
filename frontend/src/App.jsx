import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Menu, RefreshCw } from 'lucide-react';
import { fetchDatasets, fetchHealth, inspectDataset, sendChat, translateTexts } from './api.js';
import FloatingSidebar from './components/FloatingSidebar.jsx';
import FieldOverviewView from './components/FieldOverviewView.jsx';
import ChatWorkspace from './components/ChatWorkspace.jsx';
import ToolTracePanel from './components/ToolTracePanel.jsx';
import DataOffersView from './components/DataOffersView.jsx';
import { enrichAssistantMessage } from './utils/deriveReplyExtras.js';
import { getUiStrings, LANGUAGE_OPTIONS } from './utils/i18n.js';
import {
  PREVIEW_DATASETS,
  PREVIEW_HEALTH,
  buildPreviewChatResponse,
  buildPreviewInspectResponse,
} from './utils/previewFallback.js';

const SESSIONS_STORAGE_KEY = 'iridescence_sessions_v1';
const LANGUAGE_STORAGE_KEY = 'iridescence_lang_v1';

function loadStoredLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && LANGUAGE_OPTIONS.some((o) => o.value === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

function createSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadStoredSessions() {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [datasets, setDatasets] = useState([]);
  const [datasetsLoading, setDatasetsLoading] = useState(true);
  const [initError, setInitError] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  const [activeView, setActiveView] = useState('chat');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);

  const [inspectedById, setInspectedById] = useState({});
  const [inspectingIds, setInspectingIds] = useState(() => new Set());
  const [lastScannedAt, setLastScannedAt] = useState(null);
  const [pendingInspectId, setPendingInspectId] = useState(null);
  const inspectedByIdRef = useRef({});
  inspectedByIdRef.current = inspectedById;

  const [language, setLanguage] = useState(loadStoredLanguage);

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const [sessions, setSessions] = useState(loadStoredSessions);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [selectedMessageIndex, setSelectedMessageIndex] = useState(null);
  const [tracePanelOpen, setTracePanelOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const t = useMemo(() => getUiStrings(language), [language]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions.slice(0, 20)));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessions]);

  const loadBootstrap = useCallback(async () => {
    setDatasetsLoading(true);
    setInitError('');
    try {
      const [healthData, datasetsData] = await Promise.all([
        fetchHealth(),
        fetchDatasets(),
      ]);
      setPreviewMode(false);
      setInspectedById({});
      setHealth(healthData);
      setDatasets(Array.isArray(datasetsData?.datasets) ? datasetsData.datasets : []);
    } catch (err) {
      const rawMsg = err?.message || '';
      setInitError(
        rawMsg.includes('status 500') || rawMsg.includes('Failed to fetch')
          ? 'Backend API is not reachable on port 8000 yet.'
          : rawMsg || 'Unable to connect to Iridescence backend.'
      );
    } finally {
      setDatasetsLoading(false);
    }
  }, []);

  const enablePreviewMode = useCallback(() => {
    setPreviewMode(true);
    setInspectedById({});
    setInitError('');
    setHealth(PREVIEW_HEALTH);
    setDatasets(PREVIEW_DATASETS);
    setDatasetsLoading(false);
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const scanDatasets = useCallback(
    async (targetList, { force = false, usePreview = previewMode } = {}) => {
      const candidates = (targetList || []).filter(
        (ds) => ds?.id && (force || !inspectedByIdRef.current[ds.id])
      );
      if (candidates.length === 0) return;

      const ids = candidates.map((ds) => ds.id);
      setInspectingIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        return next;
      });

      const results = await Promise.all(
        candidates.map(async (ds) => {
          try {
            const payload = usePreview
              ? buildPreviewInspectResponse(ds.id, { page: 1, pageSize: 25 })
              : await inspectDataset(ds.id, { page: 1, pageSize: 25 });
            return [ds.id, payload];
          } catch {
            return [ds.id, null];
          }
        })
      );

      setInspectedById((prev) => {
        const next = { ...prev };
        results.forEach(([id, payload]) => {
          if (payload) next[id] = payload;
        });
        return next;
      });
      setInspectingIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      setLastScannedAt(new Date().toISOString());
    },
    [previewMode]
  );

  useEffect(() => {
    if (!Array.isArray(datasets) || datasets.length === 0) return;
    scanDatasets(datasets.slice(0, 4), { force: false, usePreview: previewMode });
  }, [datasets, previewMode, scanDatasets]);

  useEffect(() => {
    if (!sourcesModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSourcesModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sourcesModalOpen]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );

  const currentMessages = activeSession?.messages || [];

  // Re-translate existing chat messages in the active session whenever the user switches language.
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;

  useEffect(() => {
    if (!activeSessionId || previewMode) return undefined;
    const session = sessionsRef.current.find((s) => s.id === activeSessionId);
    const msgs = session?.messages || [];
    if (msgs.length === 0) return undefined;

    let cancelled = false;

    const toTranslateIndices = [];
    const toTranslateTexts = [];
    let hasCachedSwap = false;

    msgs.forEach((m, idx) => {
      if (!m?.content) return;
      const cached = m.translations?.[language];
      if (cached && cached !== m.content) {
        hasCachedSwap = true;
      } else if (!cached) {
        const msgLang = m.language || 'en';
        if (msgLang !== language) {
          toTranslateIndices.push(idx);
          toTranslateTexts.push(m.translations?.[msgLang] || m.content);
        }
      }
    });

    if (hasCachedSwap) {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeSessionId) return s;
          return {
            ...s,
            messages: (s.messages || []).map((m) => {
              const cached = m?.translations?.[language];
              if (!cached) return m;
              return { ...m, content: cached, language };
            }),
          };
        })
      );
    }

    if (toTranslateTexts.length === 0) return undefined;

    (async () => {
      try {
        const res = await translateTexts({
          texts: toTranslateTexts,
          targetLanguage: language,
        });
        if (cancelled) return;
        const translatedList = Array.isArray(res?.translations) ? res.translations : [];
        if (translatedList.length !== toTranslateIndices.length) return;

        const translatedByIndex = new Map();
        toTranslateIndices.forEach((msgIdx, pos) => {
          translatedByIndex.set(msgIdx, translatedList[pos]);
        });

        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== activeSessionId) return s;
            return {
              ...s,
              messages: (s.messages || []).map((m, idx) => {
                const nextText = translatedByIndex.get(idx);
                if (!nextText) return m;
                const origLang = m.language || 'en';
                const prevMap = m.translations || { [origLang]: m.content };
                return {
                  ...m,
                  content: nextText,
                  language,
                  translations: {
                    ...prevMap,
                    [language]: nextText,
                  },
                };
              }),
            };
          })
        );
      } catch {
        // Keep existing text if translation fails
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [language, activeSessionId, previewMode]);

  const handleNewChat = useCallback(() => {
    setActiveSessionId(null);
    setSelectedMessageIndex(null);
    setTracePanelOpen(false);
    setChatError('');
    setActiveView('chat');
  }, []);

  const handleSelectSession = useCallback((sessionId) => {
    setActiveSessionId(sessionId);
    setSelectedMessageIndex(null);
    setTracePanelOpen(false);
    setChatError('');
  }, []);

  const handleDeleteSession = useCallback(
    (sessionId) => {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setSelectedMessageIndex(null);
        setTracePanelOpen(false);
      }
    },
    [activeSessionId]
  );

  const handleSendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    setSourcesModalOpen(false);
    setActiveView('chat');
    setChatError('');

    let targetSessionId = activeSessionId;
    const priorMessages = activeSession?.messages || [];
    const history = priorMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMessage = {
      role: 'user',
      content: trimmed,
      language,
      translations: { [language]: trimmed },
      timestamp: new Date().toISOString(),
    };

    if (!targetSessionId) {
      targetSessionId = createSessionId();
      const newSession = {
        id: targetSessionId,
        title: trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed,
        updatedAt: new Date().toISOString(),
        messages: [userMessage],
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(targetSessionId);
    } else {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: new Date().toISOString(),
                messages: [...(s.messages || []), userMessage],
              }
            : s
        )
      );
    }

    setIsSending(true);

    try {
      const data = previewMode
        ? buildPreviewChatResponse({ message: trimmed, language, persona: 'general' })
        : await sendChat({
            message: trimmed,
            language,
            persona: 'general',
            history,
          });

      const enriched = enrichAssistantMessage(data, datasets);
      const replyLang = enriched.language || language;
      const assistantMessage = {
        ...enriched,
        language: replyLang,
        translations: {
          [replyLang]: enriched.content || '',
        },
      };

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== targetSessionId) return s;
          const nextMessages = [...(s.messages || []), assistantMessage];
          setSelectedMessageIndex(nextMessages.length - 1);
          return {
            ...s,
            updatedAt: new Date().toISOString(),
            messages: nextMessages,
          };
        })
      );
    } catch (err) {
      setChatError(err?.message || 'Failed to communicate with /api/chat.');
    } finally {
      setIsSending(false);
    }
  };

  const activeAuditMessage = useMemo(() => {
    if (
      selectedMessageIndex !== null &&
      currentMessages[selectedMessageIndex]?.role === 'assistant'
    ) {
      return currentMessages[selectedMessageIndex];
    }

    for (let i = currentMessages.length - 1; i >= 0; i -= 1) {
      if (
        currentMessages[i].role === 'assistant' &&
        (Array.isArray(currentMessages[i].tool_trace) ||
          currentMessages[i]?.visuals?.raw_vs_clean)
      ) {
        return currentMessages[i];
      }
    }
    return null;
  }, [currentMessages, selectedMessageIndex]);

  const activeToolTrace = Array.isArray(activeAuditMessage?.tool_trace)
    ? activeAuditMessage.tool_trace
    : [];
  const activeRawVsClean = activeAuditMessage?.visuals?.raw_vs_clean || null;

  const alertCount = useMemo(() => {
    let count = 0;
    (datasets || []).forEach((ds) => {
      const q = inspectedById?.[ds.id]?.quality;
      if (!q) return;
      if (Array.isArray(q.flags) && q.flags.length > 0) {
        count += q.flags.length;
      } else if (q.status === 'critical' || q.status === 'warning') {
        count += 1;
      }
    });
    return count;
  }, [datasets, inspectedById]);

  return (
    <div className="h-screen flex bg-white text-[#0F1F16] overflow-hidden">
      {/* Left Flush Sidebar */}
      <FloatingSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          if (view !== 'chat') setTracePanelOpen(false);
        }}
        onNewChat={handleNewChat}
        datasetCount={datasets.length}
        alertCount={alertCount}
        language={language}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        health={health}
        previewMode={previewMode}
        onRefresh={loadBootstrap}
        onOpenSources={() => setSourcesModalOpen(true)}
      />

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0 bg-white relative">
        {/* Minimal Floating Top Strip */}
        <header className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 bg-white/85 backdrop-blur-sm z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-9 w-9 rounded-full hover:bg-[#F4F7F5] flex items-center justify-center text-[#14532D] transition-colors shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>

            {activeView === 'overview' && (
              <h1 className="text-base font-semibold tracking-tight text-[#0F1F16] truncate">
                {t.myFarm}
              </h1>
            )}
          </div>

          {/* Minimal Floating Language Selector */}
          <label
            htmlFor="language-selector"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F7F5] hover:bg-[#E8F0EB] border border-[#E3EAE5] px-3 py-1.5 text-xs font-medium text-[#0F1F16] transition-colors cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
            <span className="sr-only">{t.languageLabel}</span>
            <select
              id="language-selector"
              name="language"
              aria-label={t.languageLabel}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent text-[#0F1F16] font-medium focus:outline-none cursor-pointer pr-1"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </header>

        {initError && (
          <div className="shrink-0 mx-4 sm:mx-6 mb-2 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#78350F]">
            <span>
              <strong>Offline:</strong> {initError}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={enablePreviewMode}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#15803D] hover:bg-[#14532D] text-white font-semibold transition-colors"
              >
                <span>Preview UI with Sample Data</span>
              </button>
              <button
                type="button"
                onClick={loadBootstrap}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#FEF3C7] text-[#78350F] border border-[#FDE68A] font-semibold transition-colors"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}

        {/* Workspace Body */}
        <main className="flex-1 min-h-0 flex">
          {activeView === 'overview' ? (
            <div className="flex-1 min-w-0 h-full min-h-0">
              <FieldOverviewView
                datasets={datasets}
                datasetsLoading={datasetsLoading}
                inspectedById={inspectedById}
                inspectingIds={inspectingIds}
                onRefreshOverview={() =>
                  scanDatasets(datasets.slice(0, 4), { force: true, usePreview: previewMode })
                }
                onSendMessage={(promptText) => handleSendMessage(promptText)}
                language={language}
              />
            </div>
          ) : (
            <>
              <div className="flex-1 min-w-0 h-full min-h-0">
                <ChatWorkspace
                  datasets={datasets}
                  messages={currentMessages}
                  isSending={isSending}
                  error={chatError}
                  onSendMessage={handleSendMessage}
                  selectedMessageIndex={selectedMessageIndex}
                  onSelectMessage={setSelectedMessageIndex}
                  onOpenTraceForMessage={() => setTracePanelOpen(true)}
                  language={language}
                />
              </div>

              {tracePanelOpen && (
                <div className="hidden xl:block w-[420px] shrink-0 h-full min-h-0">
                  <ToolTracePanel
                    toolTrace={activeToolTrace}
                    rawVsClean={activeRawVsClean}
                    title={t.sourcesTitle}
                    onClose={() => setTracePanelOpen(false)}
                  />
                </div>
              )}

              {/* Mobile / Medium Slide-Over Audit Drawer */}
              {tracePanelOpen && (
                <div className="xl:hidden fixed inset-0 z-[1500] flex justify-end">
                  <div
                    className="fixed inset-0 bg-[#0F1F16]/30 backdrop-blur-[1px]"
                    onClick={() => setTracePanelOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="relative z-10 w-full max-w-md h-full bg-white shadow-float">
                    <ToolTracePanel
                      toolTrace={activeToolTrace}
                      rawVsClean={activeRawVsClean}
                      title={t.sourcesTitle}
                      onClose={() => setTracePanelOpen(false)}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* On-Demand Data Sources & Inspector Modal */}
      {sourcesModalOpen && (
        <div
          className="fixed inset-0 z-[1500] bg-[#0F1F16]/35 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="DS2 Data Sources"
        >
          <div className="bg-white rounded-3xl border border-[#E3EAE5] shadow-float w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden">
            <DataOffersView
              datasets={datasets}
              datasetsLoading={datasetsLoading}
              language={language}
              onRunPromptInChat={(promptText) => handleSendMessage(promptText)}
              onDatasetsUpdated={loadBootstrap}
              previewMode={previewMode}
              initialInspectId={pendingInspectId}
              onClearInitialInspect={() => setPendingInspectId(null)}
              onClose={() => setSourcesModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
