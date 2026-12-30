import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileDiff, Menu, MessageSquare, Info, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import ChatHistory from './components/ChatHistory';
import DocumentUpload from './components/DocumentUpload';
import ComparisonWorkspace from './components/ComparisonWorkspace';
import ChatWorkspace from './components/ChatWorkspace';
import { api } from './services/api';

export default function App() {
  const [health, setHealth] = useState(null);
  const [backendError, setBackendError] = useState('');

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [comparison, setComparison] = useState(null);

  const [compareMode, setCompareMode] = useState('ALL_THREE');
  const [activePair, setActivePair] = useState('A->B');
  const [selectedChange, setSelectedChange] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [uploadProgress, setUploadProgress] = useState({});
  const [uploadError, setUploadError] = useState('');
  const [isComparing, setIsComparing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const [navOpenMobile, setNavOpenMobile] = useState(false);
  const [chatsOpenMobile, setChatsOpenMobile] = useState(false);
  const [scopeNotice, setScopeNotice] = useState('');

  const activeConvIdRef = useRef(activeConvId);
  activeConvIdRef.current = activeConvId;

  const refreshConversationsList = useCallback(async (search = '') => {
    const list = await api.listConversations(search);
    setConversations(list);
    return list;
  }, []);

  const loadConversation = useCallback(async (convId) => {
    const detail = await api.getConversation(convId);
    setActiveConvId(convId);
    setActiveConv(detail.conversation);
    setDocuments(detail.documents || []);
    setMessages(detail.messages || []);
    setComparison(detail.comparison || null);
    setSelectedChange(null);
    setUploadError('');
    setChatError('');

    if (detail.comparison) {
      setCompareMode(detail.comparison.mode);
      setActivePair(detail.comparison.active_pair);
    } else {
      const slots = (detail.documents || []).map((d) => d.slot);
      if (slots.includes('A') && slots.includes('B') && slots.includes('C')) {
        setCompareMode('ALL_THREE');
        setActivePair('A->B');
      } else if (slots.includes('A') && slots.includes('B')) {
        setCompareMode('A_B');
        setActivePair('A->B');
      } else if (slots.includes('B') && slots.includes('C')) {
        setCompareMode('B_C');
        setActivePair('B->C');
      } else if (slots.includes('A') && slots.includes('C')) {
        setCompareMode('A_C');
        setActivePair('A->C');
      }
    }
  }, []);

  // Initial bootstrap
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const h = await api.getHealth();
        if (!mounted) return;
        setHealth(h);
        const list = await refreshConversationsList('');
        if (!mounted) return;
        if (list.length > 0) {
          const savedId = localStorage.getItem('axis_active_conv_id');
          const target = list.find((c) => c.id === savedId) || list[0];
          await loadConversation(target.id);
        } else {
          const created = await api.createConversation('New Chat');
          if (!mounted) return;
          await refreshConversationsList('');
          await loadConversation(created.id);
        }
      } catch (err) {
        if (mounted) {
          setBackendError(
            err.message || 'Unable to connect to the AXIS AI backend server.'
          );
        }
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [loadConversation, refreshConversationsList]);

  // Persist active conversation ID across page refresh
  useEffect(() => {
    if (activeConvId) {
      localStorage.setItem('axis_active_conv_id', activeConvId);
    }
  }, [activeConvId]);

  // Search conversations
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshConversationsList(searchQuery).catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, refreshConversationsList]);

  const handleNewChat = async () => {
    try {
      const created = await api.createConversation('New Chat');
      await refreshConversationsList(searchQuery);
      await loadConversation(created.id);
    } catch (err) {
      setChatError(err.message);
    }
  };

  const handleRenameConversation = async (id, title) => {
    try {
      const updated = await api.updateConversation(id, { title });
      if (id === activeConvId) {
        setActiveConv(updated);
      }
      await refreshConversationsList(searchQuery);
    } catch (err) {
      setChatError(err.message);
    }
  };

  const handleDeleteConversation = async (id) => {
    try {
      await api.deleteConversation(id);
      const list = await refreshConversationsList(searchQuery);
      if (id === activeConvId) {
        if (list.length > 0) {
          await loadConversation(list[0].id);
        } else {
          const created = await api.createConversation('New Chat');
          await refreshConversationsList(searchQuery);
          await loadConversation(created.id);
        }
      }
    } catch (err) {
      setChatError(err.message);
    }
  };

  const runCompareForConv = async (convId, modeToRun, preferredPair = null) => {
    setIsComparing(true);
    try {
      const res = await api.compareDocuments(convId, modeToRun, preferredPair);
      if (activeConvIdRef.current === convId) {
        setComparison(res);
        setCompareMode(res.mode);
        setActivePair(res.active_pair);
        setSelectedChange(null);
      }
    } catch (err) {
      if (activeConvIdRef.current === convId) {
        setUploadError(err.message);
      }
    } finally {
      setIsComparing(false);
    }
  };

  const handleUploadFile = async (file, slot = null) => {
    if (!activeConvId) return;
    setUploadError('');

    // Client-side pre-validation
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) {
      setUploadError(
        `Unsupported file type ".${ext}". Please upload a PDF or DOCX file.`
      );
      return;
    }

    const targetSlot =
      slot ||
      ['A', 'B', 'C'].find((s) => !documents.some((d) => d.slot === s));
    if (!targetSlot) {
      setUploadError(
        'Maximum of 3 documents per conversation reached. Remove or replace an existing document.'
      );
      return;
    }

    const convId = activeConvId;
    setUploadProgress((prev) => ({ ...prev, [targetSlot]: 10 }));

    try {
      await api.uploadDocument(convId, file, targetSlot, (pct) => {
        setUploadProgress((prev) => ({ ...prev, [targetSlot]: pct }));
      });
      const detail = await api.getConversation(convId);
      if (activeConvIdRef.current === convId) {
        setDocuments(detail.documents || []);
        setComparison(detail.comparison || null);
        setSelectedChange(null);
      }
      await refreshConversationsList(searchQuery);

      // Automatically run comparison when 2+ documents are present
      const docs = detail.documents || [];
      if (docs.length >= 2) {
        const slots = docs.map((d) => d.slot);
        let autoMode = 'ALL_THREE';
        if (slots.length === 2) {
          if (slots.includes('A') && slots.includes('B')) autoMode = 'A_B';
          else if (slots.includes('B') && slots.includes('C')) autoMode = 'B_C';
          else if (slots.includes('A') && slots.includes('C')) autoMode = 'A_C';
        }
        await runCompareForConv(convId, autoMode);
      }
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploadProgress((prev) => {
        const next = { ...prev };
        delete next[targetSlot];
        return next;
      });
    }
  };

  const handleRemoveDocument = async (docId) => {
    if (!activeConvId) return;
    setUploadError('');
    try {
      await api.deleteDocument(activeConvId, docId);
      await loadConversation(activeConvId);
      await refreshConversationsList(searchQuery);
    } catch (err) {
      setUploadError(err.message);
    }
  };

  const handleChangeCompareMode = async (newMode) => {
    if (!activeConvId || documents.length < 2) return;
    await runCompareForConv(activeConvId, newMode);
  };

  const handleSelectPair = async (pairKey) => {
    setActivePair(pairKey);
    setSelectedChange(null);
    if (comparison && !comparison.pairs?.[pairKey] && activeConvId) {
      const modeMap = { 'A->B': 'A_B', 'B->C': 'B_C', 'A->C': 'A_C' };
      await runCompareForConv(activeConvId, modeMap[pairKey] || 'ALL_THREE', pairKey);
    }
  };

  const handleGrantConsent = async () => {
    if (!activeConvId) return;
    try {
      const updated = await api.updateConversation(activeConvId, {
        ai_consent_granted: true,
      });
      setActiveConv(updated);
    } catch (err) {
      setChatError(err.message);
    }
  };

  const handleSendPrompt = async (prompt) => {
    if (!activeConvId) return;
    const targetConvId = activeConvId;
    setChatError('');
    setIsSending(true);

    try {
      const res = await api.sendChat(targetConvId, prompt, true, null);
      if (activeConvIdRef.current === targetConvId) {
        setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
        if (res.comparison_updated && res.comparison) {
          setComparison(res.comparison);
          setCompareMode(res.comparison.mode);
          setActivePair(res.comparison.active_pair);
        }
        setActiveConv((prev) =>
          prev ? { ...prev, title: res.conversation_title } : prev
        );
      }
      await refreshConversationsList(searchQuery);
    } catch (err) {
      if (activeConvIdRef.current === targetConvId) {
        setChatError(err.message);
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F7FAF8] text-[#111827]">
      {/* Left Navigation Sidebar */}
      <Sidebar
        isOpen={navOpenMobile}
        onClose={() => setNavOpenMobile(false)}
        onModuleClick={(moduleName) =>
          setScopeNotice(
            `"${moduleName}" is part of the broader AXIS AI platform and is outside the scope of this standalone Document Compare module.`
          )
        }
      />

      {/* Recent Chats Sidebar */}
      <ChatHistory
        conversations={conversations}
        activeConversationId={activeConvId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={handleNewChat}
        onSelectConversation={loadConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        isOpenMobile={chatsOpenMobile}
        onCloseMobile={() => setChatsOpenMobile(false)}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col overflow-y-auto px-4 md:px-6 py-3.5 space-y-3">
        {/* Top Mobile Controls + Breadcrumb + Header */}
        <header className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNavOpenMobile(true)}
                className="lg:hidden p-1.5 rounded-lg border border-[#DCE6E0] bg-white text-[#374151]"
                aria-label="Open navigation"
              >
                <Menu className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setChatsOpenMobile(true)}
                className="md:hidden p-1.5 rounded-lg border border-[#DCE6E0] bg-white text-[#374151]"
                aria-label="Open chats"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
              <div className="text-[12px] text-[#5B7065] font-medium">
                Workspace <span className="mx-1">&gt;</span>{' '}
                <span className="text-[#111827] font-semibold">
                  Document Compare
                </span>
              </div>
            </div>

            {health && (
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#5B7065]">
                <span
                  className={`px-2 py-0.5 rounded-full font-medium ${
                    health.ai_configured
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {health.ai_configured
                    ? `AI Ready (${health.ai_model})`
                    : 'Deterministic Mode (No API Key)'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-0.5">
            <div className="w-8 h-8 rounded-lg bg-[#E4F2EA] flex items-center justify-center shrink-0">
              <FileDiff className="w-5 h-5 text-[#2E6B4E]" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#111827] leading-tight">
                Document Compare
              </h1>
              <p className="text-[12.5px] text-[#4B5563]">
                Compare, summarize and ask questions about up to three documents.
              </p>
            </div>
          </div>
        </header>

        {/* Backend connection error */}
        {backendError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12.5px]">
            {backendError}
          </div>
        )}

        {/* Scope notice for unrelated AXIS AI modules */}
        {scopeNotice && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-[12px]">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>{scopeNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setScopeNotice('')}
              className="p-0.5 hover:bg-[#DBEAFE] rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Three Document Upload Cards */}
        <DocumentUpload
          documents={documents}
          uploadProgress={uploadProgress}
          uploadError={uploadError}
          onClearError={() => setUploadError('')}
          onUploadFile={handleUploadFile}
          onRemoveDocument={handleRemoveDocument}
        />

        {/* Comparison Workspace (Changes Sidebar + Dynamic Document Viewers) */}
        <ComparisonWorkspace
          conversationId={activeConvId}
          documents={documents}
          comparison={comparison}
          compareMode={compareMode}
          activePair={activePair}
          selectedChange={selectedChange}
          isComparing={isComparing}
          onChangeCompareMode={handleChangeCompareMode}
          onSelectPair={handleSelectPair}
          onSelectChange={setSelectedChange}
          onRunCompare={() => runCompareForConv(activeConvId, compareMode)}
        />

        {/* Conversational AI Workspace */}
        <ChatWorkspace
          messages={messages}
          isSending={isSending}
          chatError={chatError}
          aiConfigured={Boolean(health?.ai_configured)}
          aiConsentGranted={Boolean(activeConv?.ai_consent_granted)}
          documentCount={documents.length}
          onGrantConsent={handleGrantConsent}
          onSendPrompt={handleSendPrompt}
          onAttachFile={(file) => handleUploadFile(file, null)}
        />
      </main>
    </div>
  );
}
