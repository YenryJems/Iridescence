import React from 'react';
import {
  Database,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';
import { getUiStrings } from '../utils/i18n.js';

export function FloatingSidebarContent({
  collapsed,
  onToggleCollapse,
  activeView,
  onSelectView,
  onNewChat,
  datasetCount,
  alertCount = 0,
  language = 'en',
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  health,
  previewMode = false,
  onRefresh,
  onOpenSources,
  isMobile = false,
  onCloseMobile,
}) {
  const isHealthy = Boolean(health?.status === 'ok');
  const isLive = Boolean(isHealthy && !health?.use_mock_data && !previewMode);
  const t = getUiStrings(language);
  const showFull = !collapsed || isMobile;

  return (
    <div className="flex flex-col h-full bg-[#F4F7F5] border-r border-[#E3EAE5] select-none">
      {/* Top Brand + Collapse Row */}
      <div
        className={`flex items-center px-3.5 h-14 shrink-0 ${
          showFull ? 'justify-between gap-2' : 'justify-center'
        }`}
      >
        {showFull ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0">
              <BrandLogo className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-[#0F1F16] truncate">
              Iridescence
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="h-9 w-9 rounded-full flex items-center justify-center text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#0F1F16] transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="h-8 w-8 rounded-full flex items-center justify-center text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#0F1F16] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          showFull && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="h-8 w-8 rounded-full flex items-center justify-center text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#0F1F16] transition-colors shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Primary Action: New chat + My Farm */}
      <div className="px-2.5 pt-1 pb-2 space-y-1">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          title={t.newChat}
          className={`w-full inline-flex items-center rounded-full text-sm font-medium transition-colors ${
            showFull
              ? 'gap-2.5 px-3.5 h-10 bg-white hover:bg-[#E8F5EC] text-[#0F1F16] border border-[#E3EAE5] shadow-float-sm'
              : 'justify-center h-10 px-0 bg-white hover:bg-[#E8F5EC] text-[#14532D] border border-[#E3EAE5]'
          }`}
        >
          <SquarePen className="h-4 w-4 text-[#15803D] shrink-0" />
          {showFull && <span className="truncate">{t.newChat}</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('overview');
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          title={t.myFarm}
          className={`w-full flex items-center rounded-full text-sm font-medium transition-colors ${
            showFull ? 'justify-between px-3.5 h-10' : 'justify-center h-10 px-0 relative'
          } ${
            activeView === 'overview'
              ? 'bg-[#E3F1E8] text-[#14532D]'
              : 'text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#0F1F16]'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <MapPin
              className={`h-4 w-4 shrink-0 ${
                activeView === 'overview' ? 'text-[#15803D]' : 'text-[#5B7063]'
              }`}
            />
            {showFull && <span className="truncate">{t.myFarm}</span>}
          </span>
          {alertCount > 0 && (
            <span
              className={
                showFull
                  ? 'h-2 w-2 rounded-full bg-[#D97706] shrink-0'
                  : 'absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#D97706]'
              }
              aria-label={`${alertCount} ${t.alertsWord}`}
            />
          )}
        </button>
      </div>

      {/* Recent Chats */}
      <div className="flex-1 min-h-0 flex flex-col mt-2">
        {showFull ? (
          <>
            <div className="px-4 pt-2 pb-1.5 text-[11px] font-semibold text-[#5B7063]">
              {t.recentChats}
            </div>
            <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-0.5">
              {sessions.length === 0 ? (
                <p className="px-2 py-2 text-xs text-[#5B7063] leading-relaxed">
                  Your recent conversations will appear here.
                </p>
              ) : (
                sessions.map((session) => {
                  const isActive = activeView === 'chat' && session.id === activeSessionId;
                  return (
                    <div
                      key={session.id}
                      className={`group flex items-center gap-1 rounded-full px-3 h-9 text-[13px] transition-colors ${
                        isActive
                          ? 'bg-[#E3F1E8] text-[#14532D] font-medium'
                          : 'text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#0F1F16]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          onSelectView('chat');
                          if (isMobile && onCloseMobile) onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left truncate"
                      >
                        {session.title || 'Untitled chat'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        title="Delete chat"
                        aria-label={`Delete ${session.title || 'chat'}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-6 w-6 rounded-full flex items-center justify-center text-[#5B7063] hover:text-[#BE123C] hover:bg-white/80 transition-all shrink-0"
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

      {/* Quiet Footer: Status + On-Demand Sources Button */}
      <div className="border-t border-[#E3EAE5] px-2.5 py-2.5">
        {!showFull ? (
          <button
            type="button"
            onClick={() => {
              onOpenSources();
              if (isMobile && onCloseMobile) onCloseMobile();
            }}
            title={`${t.dataSources} (${datasetCount})`}
            aria-label={t.dataSources}
            className="w-full h-9 rounded-full flex items-center justify-center text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#14532D] transition-colors relative"
          >
            <Database className="h-4 w-4" />
            <span
              className={`absolute top-2 right-3 h-2 w-2 rounded-full ${
                isLive ? 'bg-[#16A34A]' : isHealthy ? 'bg-[#D97706]' : 'bg-[#BE123C]'
              }`}
            />
          </button>
        ) : (
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenSources();
                if (isMobile && onCloseMobile) onCloseMobile();
              }}
              className="flex-1 min-w-0 inline-flex items-center gap-2 px-3 h-9 rounded-full text-xs font-medium text-[#42584B] hover:bg-[#E8F0EB] hover:text-[#14532D] transition-colors"
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  isLive ? 'bg-[#16A34A]' : isHealthy ? 'bg-[#D97706]' : 'bg-[#BE123C]'
                }`}
              />
              <span className="truncate">
                {t.dataSources} ({datasetCount})
              </span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              title={t.refreshConnection}
              aria-label={t.refreshConnection}
              className="h-8 w-8 rounded-full flex items-center justify-center text-[#5B7063] hover:bg-[#E8F0EB] hover:text-[#14532D] transition-colors shrink-0"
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
      {/* Desktop Flush Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[64px]' : 'w-[260px]'
        }`}
      >
        <FloatingSidebarContent {...props} />
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0F1F16]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-float">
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
