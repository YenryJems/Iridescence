import React from 'react';
import {
  Database,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';

function IridescenceMark({ className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.5C7.6 5.2 5 9.3 5 13.8C5 17.8 8.1 21 12 21C15.9 21 19 17.8 19 13.8C19 9.3 16.4 5.2 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M12 7V17.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M12 12.2L15.8 9.8M12 14.8L8.2 12.4"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function formatSessionTime(iso) {
  if (!iso) return '';
  try {
    const date = new Date(iso);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function FloatingSidebarContent({
  collapsed,
  onToggleCollapse,
  activeView,
  onSelectView,
  onNewChat,
  datasetCount,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  health,
  onRefresh,
  isMobile = false,
  onCloseMobile,
}) {
  const isHealthy = health?.status === 'ok';
  const isMockMode = health ? Boolean(health.use_mock_data) : true;
  const llmReady = Boolean(health?.llm_configured);

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-[#DCE5DE] shadow-float overflow-hidden select-none">
      {/* Top Brand + Collapse Row */}
      <div
        className={`flex items-center border-b border-[#DCE5DE] px-3 py-3 ${
          collapsed && !isMobile ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0">
            <IridescenceMark className="h-5 w-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-[15px] font-bold tracking-tight text-[#0F1F16] truncate">
                Iridescence
              </div>
              <div className="text-[11px] font-medium text-[#5B7063] truncate">
                DS2 Precision Ag
              </div>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#42584B] hover:bg-[#F7FAF7] hover:text-[#0F1F16] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#42584B] hover:bg-[#F7FAF7] hover:text-[#0F1F16] transition-colors shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && !isMobile && (
        <div className="px-2.5 pt-2.5 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[#42584B] hover:bg-[#F7FAF7] hover:text-[#0F1F16] border border-transparent hover:border-[#DCE5DE] transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Primary Action: New Chat */}
      <div className="p-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          title="New Chat"
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white font-semibold text-sm transition-colors shadow-float-sm ${
            collapsed && !isMobile ? 'h-10 px-0' : 'h-10 px-3.5'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>New Chat</span>}
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Workspace navigation" className="px-2.5 space-y-1">
        <button
          type="button"
          onClick={() => {
            onSelectView('chat');
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          title="Iridescence"
          className={`w-full flex items-center rounded-xl text-sm font-medium transition-colors ${
            collapsed && !isMobile ? 'justify-center h-10 px-0' : 'justify-between px-3 py-2'
          } ${
            activeView === 'chat'
              ? 'bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0]'
              : 'text-[#42584B] hover:bg-[#F7FAF7] hover:text-[#0F1F16] border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <MessageSquareText
              className={`h-4 w-4 shrink-0 ${
                activeView === 'chat' ? 'text-[#15803D]' : 'text-[#5B7063]'
              }`}
            />
            {(!collapsed || isMobile) && <span className="truncate">Iridescence</span>}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('offers');
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          title="DS2 Data Offers"
          className={`w-full flex items-center rounded-xl text-sm font-medium transition-colors ${
            collapsed && !isMobile ? 'justify-center h-10 px-0 relative' : 'justify-between px-3 py-2'
          } ${
            activeView === 'offers'
              ? 'bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0]'
              : 'text-[#42584B] hover:bg-[#F7FAF7] hover:text-[#0F1F16] border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Database
              className={`h-4 w-4 shrink-0 ${
                activeView === 'offers' ? 'text-[#15803D]' : 'text-[#5B7063]'
              }`}
            />
            {(!collapsed || isMobile) && <span className="truncate">DS2 Data Offers</span>}
          </span>
          {(!collapsed || isMobile) && (
            <span
              className={`font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                activeView === 'offers'
                  ? 'bg-white text-[#14532D] border border-[#C6E7D0]'
                  : 'bg-[#F7FAF7] text-[#42584B] border border-[#DCE5DE]'
              }`}
            >
              {datasetCount}
            </span>
          )}
        </button>
      </nav>

      {/* Recent Sessions */}
      <div className="flex-1 min-h-0 flex flex-col mt-3 border-t border-[#DCE5DE]">
        {(!collapsed || isMobile) ? (
          <>
            <div className="px-3.5 pt-3 pb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#5B7063] tracking-wide">
                Recent Sessions
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#5B7063]">
                {sessions.length}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto px-2.5 pb-2.5 space-y-1">
              {sessions.length === 0 ? (
                <p className="px-2 py-3 text-xs text-[#5B7063] leading-relaxed">
                  Your decision threads will appear here once you ask Iridescence.
                </p>
              ) : (
                sessions.map((session) => {
                  const isActive = activeView === 'chat' && session.id === activeSessionId;
                  return (
                    <div
                      key={session.id}
                      className={`group flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                        isActive
                          ? 'bg-[#F7FAF7] text-[#14532D] border border-[#C6E7D0]'
                          : 'text-[#42584B] hover:bg-[#F7FAF7] border border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          onSelectView('chat');
                          if (isMobile && onCloseMobile) onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="font-medium truncate text-[#0F1F16]">
                          {session.title || 'Untitled session'}
                        </div>
                        <div className="text-[11px] text-[#5B7063] flex items-center gap-1.5 mt-0.5">
                          <span className="tabular-nums">
                            {session.messages?.length || 0} msgs
                          </span>
                          <span>·</span>
                          <span>{formatSessionTime(session.updatedAt)}</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        title="Delete session"
                        aria-label={`Delete ${session.title || 'session'}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-6 w-6 rounded-md flex items-center justify-center text-[#5B7063] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition-all shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div className="flex-1" />
        )}
      </div>

      {/* Bottom DS2 Sandbox Status */}
      <div className="border-t border-[#DCE5DE] p-2.5 bg-[#F7FAF7]">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={onRefresh}
            title={
              isHealthy
                ? `${isMockMode ? 'Mock Mode' : 'Live DS2 Sandbox'} · Click to refresh`
                : 'Backend disconnected · Click to retry'
            }
            className="w-full h-9 rounded-xl flex items-center justify-center hover:bg-white border border-transparent hover:border-[#DCE5DE] transition-colors"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isHealthy ? 'bg-[#16A34A]' : 'bg-[#B45309]'
              }`}
            />
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2 px-1.5 py-1">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    isHealthy ? 'bg-[#16A34A]' : 'bg-[#B45309]'
                  }`}
                />
                <span className="text-xs font-semibold text-[#0F1F16] truncate">
                  {isMockMode ? 'Mock Mode' : 'Live DS2 Sandbox'}
                </span>
              </div>
              <div className="text-[11px] text-[#5B7063] pl-4 truncate">
                {health
                  ? llmReady
                    ? 'Gemini Ready'
                    : 'Fallback Agent'
                  : 'Checking backend…'}
              </div>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh DS2 connection"
              aria-label="Refresh DS2 connection"
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#42584B] hover:bg-white hover:text-[#14532D] border border-transparent hover:border-[#DCE5DE] transition-colors shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FloatingSidebar(props) {
  const { collapsed, mobileOpen, onCloseMobile } = props;

  return (
    <>
      {/* Desktop Floating Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        <FloatingSidebarContent {...props} />
      </aside>

      {/* Mobile Floating Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex p-3">
          <div
            className="fixed inset-0 bg-[#0F1F16]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] h-full">
            <FloatingSidebarContent
              {...props}
              collapsed={false}
              isMobile
              onCloseMobile={onCloseMobile}
            />
          </div>
        </div>
      )}
    </>
  );
}
