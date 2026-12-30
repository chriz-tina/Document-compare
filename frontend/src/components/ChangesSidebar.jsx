import React, { useState } from 'react';
import {
  FileDiff,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Plus,
  Minus,
} from 'lucide-react';

const PAIR_BUTTONS = [
  { key: 'A->B', label: 'A → B' },
  { key: 'B->C', label: 'B → C' },
  { key: 'A->C', label: 'A → C' },
];

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'addition', label: 'Additions' },
  { key: 'deletion', label: 'Deletions' },
  { key: 'modification', label: 'Modifications' },
];

export default function ChangesSidebar({
  comparison,
  activePair,
  selectedChangeId,
  onSelectPair,
  onSelectChange,
  onRunCompare,
  documentCount,
  isComparing,
}) {
  const [pairwiseOpen, setPairwiseOpen] = useState(true);
  const [filterType, setFilterType] = useState('all');
  const [collapsedPages, setCollapsedPages] = useState({});

  const availablePairs = comparison?.available_pairs || [];
  const pairResult = comparison?.pairs?.[activePair];
  const stats = pairResult?.stats || {
    additions: 0,
    deletions: 0,
    modifications: 0,
    total: 0,
  };

  const filteredChanges = (pairResult?.changes || []).filter((ch) =>
    filterType === 'all' ? true : ch.type === filterType
  );

  // Group changes by page
  const changesByPage = filteredChanges.reduce((acc, ch) => {
    const p = ch.page || 1;
    if (!acc[p]) acc[p] = [];
    acc[p].push(ch);
    return acc;
  }, {});
  const pageNumbers = Object.keys(changesByPage)
    .map(Number)
    .sort((a, b) => a - b);

  const togglePage = (p) => {
    setCollapsedPages((prev) => ({ ...prev, [p]: !prev[p] }));
  };

  const pairDisplay = activePair ? activePair.replace('->', ' → ') : '—';

  return (
    <div className="w-full lg:w-[262px] shrink-0 bg-white rounded-xl border border-[#DCE6E0] flex flex-col max-h-[460px]">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[#EDF3EF] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileDiff className="w-4 h-4 text-[#2E6B4E]" />
          <h3 className="text-[14px] font-semibold text-[#111827]">Changes</h3>
        </div>
        {documentCount >= 2 && (
          <button
            type="button"
            onClick={onRunCompare}
            disabled={isComparing}
            className="text-[11px] font-medium text-[#2E6B4E] hover:underline disabled:opacity-50"
          >
            {isComparing ? 'Comparing...' : 'Refresh'}
          </button>
        )}
      </div>

      {/* Pairwise Comparison Section */}
      <div className="px-3.5 py-2.5 border-b border-[#EDF3EF]">
        <button
          type="button"
          onClick={() => setPairwiseOpen((v) => !v)}
          className="w-full flex items-center justify-between text-[12px] font-semibold text-[#374151] mb-2"
        >
          <span>Pairwise Comparison</span>
          {pairwiseOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#6B7280]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
          )}
        </button>

        {pairwiseOpen && (
          <>
            <div className="grid grid-cols-3 gap-1.5 mb-2.5">
              {PAIR_BUTTONS.map((btn) => {
                const enabled = availablePairs.includes(btn.key);
                const active = activePair === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    disabled={!enabled}
                    onClick={() => onSelectPair(btn.key)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#4A7D62] text-white'
                        : enabled
                        ? 'bg-[#F3F7F5] text-[#374151] hover:bg-[#E4EFE8]'
                        : 'bg-[#F9FAFB] text-[#9CA3AF] cursor-not-allowed'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            {/* 3 Stat Counters */}
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              <div className="rounded-lg bg-[#DCFCE7] px-2 py-1.5 text-center">
                <div className="text-[15px] font-bold text-[#166534] leading-tight">
                  {stats.additions}
                </div>
                <div className="text-[10px] font-medium text-[#166534]">
                  Additions
                </div>
              </div>
              <div className="rounded-lg bg-[#FEE2E2] px-2 py-1.5 text-center">
                <div className="text-[15px] font-bold text-[#991B1B] leading-tight">
                  {stats.deletions}
                </div>
                <div className="text-[10px] font-medium text-[#991B1B]">
                  Deletions
                </div>
              </div>
              <div className="rounded-lg bg-[#FEF3C7] px-2 py-1.5 text-center">
                <div className="text-[15px] font-bold text-[#92400E] leading-tight">
                  {stats.modifications}
                </div>
                <div className="text-[10px] font-medium text-[#92400E]">
                  Modifications
                </div>
              </div>
            </div>

            <div className="text-[11px] font-semibold text-[#1F2937]">
              Total Changes: {stats.total}{' '}
              {pairResult ? `(${pairDisplay})` : ''}
            </div>
          </>
        )}
      </div>

      {/* Filters */}
      <div className="px-3 py-2 border-b border-[#EDF3EF] flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilterType(f.key)}
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
              filterType === f.key
                ? 'bg-[#2E6B4E] text-white'
                : 'bg-[#F3F7F5] text-[#4B5563] hover:bg-[#E4EFE8]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Scrollable Page-wise Change List */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2">
        {documentCount < 2 ? (
          <div className="py-6 px-2 text-center text-[12px] text-[#6B7280]">
            Upload at least 2 documents to compare changes.
          </div>
        ) : !comparison ? (
          <div className="py-6 px-2 text-center space-y-2">
            <p className="text-[12px] text-[#6B7280]">
              Documents ready to compare.
            </p>
            <button
              type="button"
              onClick={onRunCompare}
              className="px-3 py-1.5 rounded-lg bg-[#4A7D62] hover:bg-[#3D6A52] text-white text-[12px] font-medium"
            >
              Compare Documents
            </button>
          </div>
        ) : filteredChanges.length === 0 ? (
          <div className="py-6 px-2 text-center text-[12px] text-[#6B7280]">
            {pairResult?.identical
              ? 'Documents are identical.'
              : 'No changes match the selected filter.'}
          </div>
        ) : (
          pageNumbers.map((pageNum) => {
            const items = changesByPage[pageNum];
            const isCollapsed = Boolean(collapsedPages[pageNum]);
            return (
              <div key={pageNum} className="space-y-1">
                <button
                  type="button"
                  onClick={() => togglePage(pageNum)}
                  className="w-full flex items-center justify-between px-1.5 py-1 text-[11px] font-semibold text-[#374151] hover:bg-[#F3F7F5] rounded"
                >
                  <span>
                    Page {pageNum} ({items.length}{' '}
                    {items.length === 1 ? 'change' : 'changes'})
                  </span>
                  {isCollapsed ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-[#6B7280]" />
                  )}
                </button>

                {!isCollapsed && (
                  <div className="space-y-1.5">
                    {items.map((ch) => {
                      const isSelected = selectedChangeId === ch.id;
                      const badge =
                        ch.type === 'addition'
                          ? {
                              bg: 'bg-[#DCFCE7] text-[#166534]',
                              label: 'Addition',
                              icon: <Plus className="w-3 h-3" />,
                            }
                          : ch.type === 'deletion'
                          ? {
                              bg: 'bg-[#FEE2E2] text-[#991B1B]',
                              label: 'Deletion',
                              icon: <Minus className="w-3 h-3" />,
                            }
                          : {
                              bg: 'bg-[#FEF3C7] text-[#92400E]',
                              label: 'Modification',
                              icon: <span className="font-bold text-[11px]">~</span>,
                            };

                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => onSelectChange(ch)}
                          className={`w-full text-left flex items-center gap-2 p-2 rounded-lg border transition-all ${
                            isSelected
                              ? 'border-[#4A7D62] bg-[#F2F9F5] ring-1 ring-[#4A7D62]/30'
                              : 'border-[#E5ECE8] bg-white hover:bg-[#F8FBF9]'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${badge.bg}`}
                          >
                            {badge.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[11px] font-semibold text-[#111827]">
                              {badge.label}
                            </div>
                            <div className="text-[11px] text-[#4B5563] line-clamp-2 leading-snug">
                              {ch.description}
                            </div>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
