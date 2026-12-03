import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchDatasets, fetchHealth, sendChat } from './api.js';
import Header from './components/Header.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import ToolTracePanel from './components/ToolTracePanel.jsx';

export default function App() {
  const [health, setHealth] = useState(null);
  const [datasets, setDatasets] = useState([]);
  const [datasetsLoading, setDatasetsLoading] = useState(true);
  const [initError, setInitError] = useState('');

  const [persona, setPersona] = useState('field_operator');
  const [language, setLanguage] = useState('en');

  const [messages, setMessages] = useState([]);
  const [selectedMessageIndex, setSelectedMessageIndex] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const loadBootstrap = useCallback(async () => {
    setDatasetsLoading(true);
    setInitError('');
    try {
      const [healthData, datasetsData] = await Promise.all([
        fetchHealth(),
        fetchDatasets(),
      ]);
      setHealth(healthData);
      setDatasets(Array.isArray(datasetsData?.datasets) ? datasetsData.datasets : []);
    } catch (err) {
      setInitError(err?.message || 'Unable to connect to DS2 EcoPulse backend.');
    } finally {
      setDatasetsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const handleSendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    const history = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMessage = { role: 'user', content: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setIsSending(true);
    setChatError('');

    try {
      const data = await sendChat({
        message: trimmed,
        language,
        persona,
        history,
      });

      const assistantMessage = {
        role: 'assistant',
        content: data?.reply || 'No response received.',
        mode: data?.mode,
        tool_trace: Array.isArray(data?.tool_trace) ? data.tool_trace : [],
      };

      setMessages((prev) => {
        const next = [...prev, assistantMessage];
        setSelectedMessageIndex(next.length - 1);
        return next;
      });
    } catch (err) {
      setChatError(err?.message || 'Failed to communicate with /api/chat.');
    } finally {
      setIsSending(false);
    }
  };

  const activeToolTrace = (() => {
    if (
      selectedMessageIndex !== null &&
      messages[selectedMessageIndex] &&
      Array.isArray(messages[selectedMessageIndex].tool_trace)
    ) {
      return messages[selectedMessageIndex].tool_trace;
    }

    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant' && Array.isArray(messages[i].tool_trace)) {
        return messages[i].tool_trace;
      }
    }
    return [];
  })();

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-100 text-slate-900">
      <Header
        health={health}
        datasetCount={datasets.length}
        persona={persona}
        onPersonaChange={setPersona}
        language={language}
        onLanguageChange={setLanguage}
      />

      {initError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-900">
            <span>
              <strong>Backend connection warning:</strong> {initError}
            </span>
            <button
              type="button"
              onClick={loadBootstrap}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-950 font-medium transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 min-h-0 max-w-[1600px] w-full mx-auto p-4 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 h-full min-h-0">
          <div className="lg:col-span-7 min-h-0 h-full">
            <ChatPanel
              datasets={datasets}
              datasetsLoading={datasetsLoading}
              messages={messages}
              isSending={isSending}
              error={chatError}
              onSendMessage={handleSendMessage}
              selectedMessageIndex={selectedMessageIndex}
              onSelectMessage={setSelectedMessageIndex}
            />
          </div>

          <div className="lg:col-span-5 min-h-0 h-full">
            <ToolTracePanel toolTrace={activeToolTrace} />
          </div>
        </div>
      </main>
    </div>
  );
}
