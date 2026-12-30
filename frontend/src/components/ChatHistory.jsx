import React, { useState } from 'react';
import {
  Plus,
  Search,
  MessageSquare,
  MoreVertical,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';

function formatTimestamp(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const timePart = date.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    if (isToday) {
      return `Today, ${timePart}`;
    }
    const datePart = date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${datePart}, ${timePart}`;
  } catch {
    return '';
  }
}

export default function ChatHistory({
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  isOpenMobile,
  onCloseMobile,
}) {
  const [showSearch, setShowSearch] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const startRename = (conv) => {
    setMenuOpenId(null);
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const submitRename = async (id) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      await onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-30 bg-black/25 md:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-[215px] shrink-0 bg-[#FFFFFF] border-r border-[#E4ECE7] flex flex-col transition-transform duration-200 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* + New Chat Button */}
        <div className="p-3.5 border-b border-[#EEF3F0]">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#4A7D62] hover:bg-[#3D6A52] text-white text-[13px] font-medium shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Recent Chats Header + Search */}
        <div className="px-3.5 pt-3 pb-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[12px] font-semibold text-[#111827]">
              Recent Chats
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) onSearchChange('');
              }}
              className="p-1 rounded-md text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
              title="Search conversations"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>
          {showSearch && (
            <div className="mt-2 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search chats..."
                className="w-full px-2.5 py-1.5 text-[12px] rounded-md border border-[#D1DDD6] bg-[#F9FBFA] focus:outline-none focus:border-[#4A7D62]"
              />
            </div>
          )}
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
          {conversations.length === 0 ? (
            <div className="px-3 py-6 text-center text-[12px] text-[#6B7280]">
              No conversations yet. Start a new chat or upload documents.
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isEditing = editingId === conv.id;
              const isConfirmingDelete = confirmDeleteId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={`group relative rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#D9EFE2] text-[#111827]'
                      : 'hover:bg-[#F3F7F5] text-[#374151]'
                  }`}
                  onClick={() => {
                    if (!isEditing && !isConfirmingDelete) {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }
                  }}
                >
                  {isEditing ? (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitRename(conv.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 min-w-0 px-1.5 py-0.5 text-[12px] bg-white border border-[#4A7D62] rounded focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => submitRename(conv.id)}
                        className="p-0.5 text-[#166534] hover:bg-white rounded"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-0.5 text-[#6B7280] hover:bg-white rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : isConfirmingDelete ? (
                    <div
                      className="flex items-center justify-between gap-1 text-[11px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="font-medium text-[#991B1B]">Delete chat?</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteConversation(conv.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#DC2626] text-white font-medium"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 rounded bg-white border border-[#D1D5DB] text-[#374151]"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <MessageSquare
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          isActive ? 'text-[#1E563B]' : 'text-[#6B7280]'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[12px] font-medium leading-snug truncate">
                          {conv.title}
                        </div>
                        <div className="text-[10px] text-[#6B7280] mt-0.5 truncate">
                          {formatTimestamp(conv.updated_at)}
                        </div>
                      </div>
                      <div
                        className="relative shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setMenuOpenId(menuOpenId === conv.id ? null : conv.id)
                          }
                          className="p-0.5 rounded opacity-70 hover:opacity-100 hover:bg-black/5 text-[#4B5563]"
                          aria-label="Conversation options"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                        {menuOpenId === conv.id && (
                          <div className="absolute right-0 top-5 z-50 w-28 bg-white rounded-lg shadow-lg border border-[#E5E7EB] py-1 text-[12px]">
                            <button
                              type="button"
                              onClick={() => startRename(conv)}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-[#F3F4F6] text-[#374151]"
                            >
                              <Pencil className="w-3 h-3" />
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpenId(null);
                                setConfirmDeleteId(conv.id);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-[#FEF2F2] text-[#DC2626]"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
