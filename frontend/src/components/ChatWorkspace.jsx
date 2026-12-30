import React, { useEffect, useRef } from 'react';
import { Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import ChatMessage from './ChatMessage';
import PromptInput from './PromptInput';

export default function ChatWorkspace({
  messages,
  isSending,
  chatError,
  aiConfigured,
  aiConsentGranted,
  documentCount,
  onGrantConsent,
  onSendPrompt,
  onAttachFile,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  return (
    <div className="space-y-2.5">
      {/* External AI Consent Banner (only when AI key is configured and not yet consented) */}
      {aiConfigured && !aiConsentGranted && documentCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[12px] text-[#065F46]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              External AI provider is configured. Allow sending relevant
              document excerpts from this conversation to the configured AI
              model?
            </span>
          </div>
          <button
            type="button"
            onClick={onGrantConsent}
            className="px-3 py-1 rounded-lg bg-[#2E6B4E] hover:bg-[#24563E] text-white font-medium text-[11px]"
          >
            Allow External AI
          </button>
        </div>
      )}

      {/* Messages List */}
      {(messages.length > 0 || isSending) && (
        <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-1">
          {messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} />
          ))}

          {isSending && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#E2EBE6] text-[12px] text-[#4B5563] w-fit">
              <Loader2 className="w-4 h-4 animate-spin text-[#2E6B4E]" />
              <span>AXIS AI is analyzing your documents...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      {chatError && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{chatError}</span>
        </div>
      )}

      {/* Prompt Input */}
      <PromptInput
        disabled={false}
        isSending={isSending}
        documentCount={documentCount}
        onSend={onSendPrompt}
        onAttachFile={onAttachFile}
      />
    </div>
  );
}
