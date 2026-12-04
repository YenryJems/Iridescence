import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchDatasets, fetchHealth, sendChat } from './api.js';
import FloatingSidebar from './components/FloatingSidebar.jsx';
import TopControlStrip, { PERSONA_OPTIONS } from './components/TopControlStrip.jsx';
import ChatWorkspace from './components/ChatWorkspace.jsx';
import ToolTracePanel from './components/ToolTracePanel.jsx';
import DataOffersView from './components/DataOffersView.jsx';
import { enrichAssistantMessage } from './utils/deriveReplyExtras.js';
import {
  PREVIEW_DATASETS,
  PREVIEW_HEALTH,
  buildPreviewChatResponse,
} from './utils/previewFallback.js';

const SESSIONS_STORAGE_KEY = 'iridescence_sessions_v1';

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

  const [persona, setPersona] = useState('field_operator');
  const [language, setLanguage] = useState('en');

  const [sessions, setSessions] = useState(loadStoredSessions);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [selectedMessageIndex, setSelectedMessageIndex] = useState(null);
  const [tracePanelOpen, setTracePanelOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState('');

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
    setInitError('');
    setHealth(PREVIEW_HEALTH);
    setDatasets(PREVIEW_DATASETS);
    setDatasetsLoading(false);
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );

  const currentMessages = activeSession?.messages || [];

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
    setChatError('');
    const target = sessions.find((s) => s.id === sessionId);
    const hasTraces = (target?.messages || []).some(
      (m) => m.role === 'assistant' && Array.isArray(m.tool_trace) && m.tool_trace.length > 0
    );
    setTracePanelOpen(hasTraces);
  }, [sessions]);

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
        ? buildPreviewChatResponse({ message: trimmed, language, persona })
        : await sendChat({
            message: trimmed,
            language,
            persona,
            history,
          });

      const assistantMessage = enrichAssistantMessage(data, datasets);
      const hasTrace = assistantMessage.tool_trace.length > 0;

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

      if (hasTrace) {
        setTracePanelOpen(true);
      }
    } catch (err) {
      setChatError(err?.message || 'Failed to communicate with /api/chat.');
    } finally {
      setIsSending(false);
    }
  };

  const activeToolTrace = useMemo(() => {
    if (
      selectedMessageIndex !== null &&
      currentMessages[selectedMessageIndex] &&
      Array.isArray(currentMessages[selectedMessageIndex].tool_trace)
    ) {
      return currentMessages[selectedMessageIndex].tool_trace;
    }

    for (let i = currentMessages.length - 1; i >= 0; i -= 1) {
      if (
        currentMessages[i].role === 'assistant' &&
        Array.isArray(currentMessages[i].tool_trace)
      ) {
        return currentMessages[i].tool_trace;
      }
    }
    return [];
  }, [currentMessages, selectedMessageIndex]);

  const personaLabel =
    PERSONA_OPTIONS.find((p) => p.value === persona)?.label || persona;

  return (
    <div className="min-h-screen lg:h-screen bg-[#F3F6F3] text-[#0F1F16] p-3 sm:p-4 flex gap-3 sm:gap-4 overflow-hidden">
      {/* Left Floating Sidebar */}
      <FloatingSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeView={activeView}
        onSelectView={setActiveView}
        onNewChat={handleNewChat}
        datasetCount={datasets.length}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        health={health}
        onRefresh={loadBootstrap}
      />

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col gap-3 sm:gap-4 h-full min-h-0">
        <TopControlStrip
          activeView={activeView}
          sessionTitle={activeSession?.title || ''}
          persona={persona}
          onPersonaChange={setPersona}
          language={language}
          onLanguageChange={setLanguage}
          traceCount={activeToolTrace.length}
          tracePanelOpen={tracePanelOpen}
          onToggleTracePanel={() => setTracePanelOpen((prev) => !prev)}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        />

        {initError && (
          <div className="shrink-0 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#78350F] shadow-float-sm">
            <span>
              <strong>No backend connected:</strong> {initError}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={enablePreviewMode}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#15803D] hover:bg-[#14532D] text-white font-semibold transition-colors"
              >
                <span>Preview UI with Sample Data</span>
              </button>
              <button
                type="button"
                onClick={loadBootstrap}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white hover:bg-[#FEF3C7] text-[#78350F] border border-[#FDE68A] font-semibold transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}

        {/* Workspace Body */}
        <main className="flex-1 min-h-0 flex gap-3 sm:gap-4">
          {activeView === 'offers' ? (
            <div className="flex-1 min-w-0 h-full min-h-0">
              <DataOffersView
                datasets={datasets}
                datasetsLoading={datasetsLoading}
                onRunPromptInChat={(promptText) => handleSendMessage(promptText)}
              />
            </div>
          ) : (
            <>
              <div className="flex-1 min-w-0 h-full min-h-0">
                <ChatWorkspace
                  datasets={datasets}
                  datasetsLoading={datasetsLoading}
                  messages={currentMessages}
                  isSending={isSending}
                  error={chatError}
                  onSendMessage={handleSendMessage}
                  selectedMessageIndex={selectedMessageIndex}
                  onSelectMessage={setSelectedMessageIndex}
                  onOpenTraceForMessage={() => setTracePanelOpen(true)}
                  onOpenOffersView={() => setActiveView('offers')}
                  personaLabel={personaLabel}
                  language={language}
                />
              </div>

              {tracePanelOpen && (
                <div className="hidden xl:block w-[420px] shrink-0 h-full min-h-0">
                  <ToolTracePanel
                    toolTrace={activeToolTrace}
                    onClose={() => setTracePanelOpen(false)}
                  />
                </div>
              )}

              {/* Mobile / Medium Drawer for Tool Trace when toggled open */}
              {tracePanelOpen && (
                <div className="xl:hidden fixed inset-0 z-50 flex justify-end p-3">
                  <div
                    className="fixed inset-0 bg-[#0F1F16]/30 backdrop-blur-[1px]"
                    onClick={() => setTracePanelOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="relative z-10 w-full max-w-md h-full">
                    <ToolTracePanel
                      toolTrace={activeToolTrace}
                      onClose={() => setTracePanelOpen(false)}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
