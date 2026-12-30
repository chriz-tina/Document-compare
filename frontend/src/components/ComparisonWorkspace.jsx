import React, { useMemo, useState } from 'react';
import { FileUp } from 'lucide-react';
import ChangesSidebar from './ChangesSidebar';
import DocumentViewer from './DocumentViewer';

export default function ComparisonWorkspace({
  conversationId,
  documents,
  comparison,
  compareMode,
  activePair,
  selectedChange,
  isComparing,
  onChangeCompareMode,
  onSelectPair,
  onSelectChange,
  onRunCompare,
}) {
  const [syncScroll, setSyncScroll] = useState(true);
  const [scrollRatio, setScrollRatio] = useState(0);

  const slotsPresent = useMemo(
    () => documents.map((d) => d.slot),
    [documents]
  );
  const hasA = slotsPresent.includes('A');
  const hasB = slotsPresent.includes('B');
  const hasC = slotsPresent.includes('C');

  // Build per-slot block highlight map for the currently active pair
  const highlightMapsBySlot = useMemo(() => {
    const maps = { A: {}, B: {}, C: {} };
    if (!comparison || !activePair) return maps;
    const pairResult = comparison.pairs?.[activePair];
    if (!pairResult) return maps;

    for (const ch of pairResult.changes) {
      if (ch.source_block_id) {
        maps[ch.source_slot][ch.source_block_id] = ch.type;
      }
      if (ch.target_block_id) {
        maps[ch.target_slot][ch.target_block_id] = ch.type;
      }
    }
    return maps;
  }, [comparison, activePair]);

  const gridColsClass =
    documents.length <= 1
      ? 'grid-cols-1'
      : documents.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-3';

  return (
    <div className="flex flex-col lg:flex-row gap-3 items-stretch">
      {/* Left Changes Sidebar */}
      <ChangesSidebar
        comparison={comparison}
        activePair={activePair}
        selectedChangeId={selectedChange?.id}
        onSelectPair={onSelectPair}
        onSelectChange={onSelectChange}
        onRunCompare={onRunCompare}
        documentCount={documents.length}
        isComparing={isComparing}
      />

      {/* Right Document Viewers Panel */}
      <div className="flex-1 min-w-0 bg-white rounded-xl border border-[#DCE6E0] p-3 flex flex-col">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#EDF3EF]">
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-[#4B5563]">
              Compare:
            </span>
            <select
              value={compareMode}
              onChange={(e) => onChangeCompareMode(e.target.value)}
              disabled={documents.length < 2}
              className="px-2.5 py-1 rounded-lg border border-[#D1DDD6] bg-[#F8FBF9] text-[12px] font-medium text-[#111827] focus:outline-none focus:border-[#4A7D62] disabled:opacity-50"
            >
              {hasA && hasB && hasC && (
                <option value="ALL_THREE">All Three Versions</option>
              )}
              {hasA && hasB && <option value="A_B">Document A → B</option>}
              {hasB && hasC && <option value="B_C">Document B → C</option>}
              {hasA && hasC && <option value="A_C">Document A → C</option>}
              {documents.length < 2 && (
                <option value="ALL_THREE">Upload 2+ docs to compare</option>
              )}
            </select>
          </div>

          {/* Sync Scroll + Legend */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-[12px] font-medium text-[#374151]">
                Sync Scroll
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={syncScroll}
                onClick={() => setSyncScroll((v) => !v)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  syncScroll ? 'bg-[#4A7D62]' : 'bg-[#D1D5DB]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    syncScroll ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>

            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DCFCE7] text-[#166534]">
                Added
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B]">
                Deleted
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E]">
                Modified
              </span>
            </div>
          </div>
        </div>

        {/* Viewers Grid or Empty State */}
        {documents.length === 0 ? (
          <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center p-6 rounded-xl border border-dashed border-[#D1DDD6] bg-[#FAFDFB]">
            <div className="w-10 h-10 rounded-full bg-[#E6F2EB] flex items-center justify-center mb-3">
              <FileUp className="w-5 h-5 text-[#2E6B4E]" />
            </div>
            <h4 className="text-[14px] font-semibold text-[#111827] mb-1">
              No documents uploaded yet
            </h4>
            <p className="text-[12px] text-[#6B7280] max-w-md">
              Upload one to three PDF or DOCX documents above to inspect their
              content, compare versions side by side, or ask AXIS AI questions.
            </p>
          </div>
        ) : (
          <div className={`grid ${gridColsClass} gap-3`}>
            {documents.map((doc) => {
              let targetBlockId = null;
              let changePage = null;
              if (selectedChange) {
                if (selectedChange.source_slot === doc.slot) {
                  targetBlockId = selectedChange.source_block_id;
                  changePage = selectedChange.page;
                } else if (selectedChange.target_slot === doc.slot) {
                  targetBlockId = selectedChange.target_block_id;
                  changePage = selectedChange.target_page || selectedChange.page;
                }
              }

              return (
                <DocumentViewer
                  key={doc.id}
                  conversationId={conversationId}
                  doc={doc}
                  blockHighlightMap={highlightMapsBySlot[doc.slot] || {}}
                  activeTargetBlockId={targetBlockId}
                  activeChangePage={changePage}
                  syncScroll={syncScroll}
                  scrollRatio={scrollRatio}
                  onScrollRatioChange={setScrollRatio}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
