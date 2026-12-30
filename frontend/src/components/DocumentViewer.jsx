import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';

const VERSION_BADGE = {
  A: 'V1',
  B: 'V2',
  C: 'V3',
};

const HIGHLIGHT_CLASSES = {
  addition: 'bg-[#DCFCE7] border-l-2 border-[#16A34A] text-[#111827]',
  deletion: 'bg-[#FEE2E2] border-l-2 border-[#DC2626] text-[#111827]',
  modification: 'bg-[#FEF3C7] border-l-2 border-[#D97706] text-[#111827]',
};

const OVERLAY_CLASSES = {
  addition: 'bg-[#DCFCE7]/55 border border-[#16A34A]/60',
  deletion: 'bg-[#FEE2E2]/55 border border-[#DC2626]/60',
  modification: 'bg-[#FEF3C7]/55 border border-[#D97706]/60',
};

export default function DocumentViewer({
  conversationId,
  doc,
  blockHighlightMap,
  activeTargetBlockId,
  activeChangePage,
  syncScroll,
  scrollRatio,
  onScrollRatioChange,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [viewMode, setViewMode] = useState('text'); // 'text' | 'pdf_page'
  const [isFullscreen, setIsFullscreen] = useState(false);

  const scrollRef = useRef(null);
  const isProgrammaticScroll = useRef(false);

  const totalPages = doc.page_count_reliable ? doc.page_count || 1 : null;
  const maxPage = totalPages || 1;

  // Reset page when document changes
  useEffect(() => {
    setCurrentPage(1);
  }, [doc.id]);

  // Navigate to page when user clicks a change in ChangesSidebar
  useEffect(() => {
    if (activeChangePage && doc.page_count_reliable) {
      const clamped = Math.max(1, Math.min(activeChangePage, maxPage));
      setCurrentPage(clamped);
    }
  }, [activeChangePage, doc.page_count_reliable, maxPage]);

  // Scroll to highlighted block when selectedChange changes
  useEffect(() => {
    if (!activeTargetBlockId || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(
      `[data-block-id="${activeTargetBlockId}"]`
    );
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeTargetBlockId, currentPage, viewMode]);

  // Synchronized scrolling
  useEffect(() => {
    if (!syncScroll || !scrollRef.current || scrollRatio == null) return;
    const el = scrollRef.current;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) return;
    isProgrammaticScroll.current = true;
    el.scrollTop = scrollRatio * maxScroll;
    const t = setTimeout(() => {
      isProgrammaticScroll.current = false;
    }, 50);
    return () => clearTimeout(t);
  }, [scrollRatio, syncScroll]);

  const handleScroll = () => {
    if (!syncScroll || isProgrammaticScroll.current || !scrollRef.current) return;
    const el = scrollRef.current;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll > 0) {
      onScrollRatioChange(el.scrollTop / maxScroll);
    }
  };

  // Blocks to display: for PDF in text mode, show current page blocks (or all if single page)
  const visibleBlocks =
    doc.file_type === 'pdf' && doc.page_count_reliable
      ? doc.blocks.filter((b) => b.page === currentPage)
      : doc.blocks;

  const renderContent = (inModal = false) => (
    <div
      className={`flex flex-col bg-white rounded-xl border border-[#DCE6E0] overflow-hidden ${
        inModal ? 'h-full' : 'h-[405px]'
      }`}
    >
      {/* Viewer Header */}
      <div className="px-3 py-2 bg-[#F8FBF9] border-b border-[#E5ECE8] flex items-center justify-between gap-2">
        <div
          className="text-[12px] font-semibold text-[#111827] truncate"
          title={`Document ${doc.slot} — ${doc.original_filename}`}
        >
          Document {doc.slot} — {doc.original_filename}
        </div>
        <span className="px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#166534] text-[10px] font-bold shrink-0">
          {VERSION_BADGE[doc.slot]}
        </span>
      </div>

      {/* Controls Bar */}
      <div className="px-2.5 py-1.5 border-b border-[#EDF3EF] flex items-center justify-between gap-1 text-[11px] text-[#4B5563]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!totalPages || currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="p-1 rounded hover:bg-[#F3F4F6] disabled:opacity-35"
            title="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-medium tabular-nums">
            {totalPages ? `${currentPage} / ${totalPages}` : 'Flow View'}
          </span>
          <button
            type="button"
            disabled={!totalPages || currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="p-1 rounded hover:bg-[#F3F4F6] disabled:opacity-35"
            title="Next page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          {doc.file_type === 'pdf' && (
            <button
              type="button"
              onClick={() =>
                setViewMode((m) => (m === 'text' ? 'pdf_page' : 'text'))
              }
              className="px-1.5 py-0.5 rounded border border-[#D1DDD6] text-[10px] font-medium hover:bg-[#F3F7F5] text-[#2E6B4E]"
              title="Toggle between highlighted text and rendered PDF page"
            >
              {viewMode === 'text' ? 'PDF View' : 'Text View'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
            className="p-1 rounded hover:bg-[#F3F4F6]"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}
            className="p-1 rounded hover:bg-[#F3F4F6]"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="p-1 rounded hover:bg-[#F3F4F6]"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Warnings if any */}
      {doc.warnings && doc.warnings.length > 0 && (
        <div className="px-2.5 py-1 bg-[#FFFBEB] border-b border-[#FDE68A] text-[10px] text-[#92400E] flex items-center gap-1.5">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span className="truncate" title={doc.warnings.join(' ')}>
            {doc.warnings[0]}
          </span>
        </div>
      )}

      {/* Document Body */}
      <div
        ref={inModal ? null : scrollRef}
        onScroll={inModal ? undefined : handleScroll}
        className="flex-1 overflow-y-auto p-3.5 bg-white"
      >
        {viewMode === 'pdf_page' && doc.file_type === 'pdf' ? (
          <div
            className="relative mx-auto shadow-sm border border-[#E5E7EB]"
            style={{ width: `${Math.round(zoom * 100)}%` }}
          >
            <img
              src={api.getPdfPageImageUrl(conversationId, doc.id, currentPage, 1.5)}
              alt={`${doc.original_filename} page ${currentPage}`}
              className="w-full h-auto block"
            />
            {visibleBlocks.map((b) => {
              const changeType = blockHighlightMap[b.block_id];
              if (!changeType || !b.bbox) return null;
              const [x0, y0, x1, y1] = b.bbox;
              return (
                <div
                  key={b.block_id}
                  data-block-id={b.block_id}
                  title={`Detected ${changeType}`}
                  className={`absolute pointer-events-none rounded-sm ${
                    OVERLAY_CLASSES[changeType]
                  } ${
                    activeTargetBlockId === b.block_id
                      ? 'ring-2 ring-[#1E563B]'
                      : ''
                  }`}
                  style={{
                    left: `${x0 * 100}%`,
                    top: `${y0 * 100}%`,
                    width: `${Math.max(1, (x1 - x0) * 100)}%`,
                    height: `${Math.max(1, (y1 - y0) * 100)}%`,
                  }}
                />
              );
            })}
          </div>
        ) : (
          <div
            className="space-y-2.5"
            style={{ fontSize: `${Math.round(zoom * 12.5)}px` }}
          >
            {visibleBlocks.length === 0 ? (
              <p className="text-[12px] text-[#6B7280] italic">
                No extractable text on this page. Switch to PDF View to inspect
                the page image.
              </p>
            ) : (
              visibleBlocks.map((b) => {
                const changeType = blockHighlightMap[b.block_id];
                const isTarget = activeTargetBlockId === b.block_id;
                const highlightClass = changeType
                  ? `${HIGHLIGHT_CLASSES[changeType]} px-2 py-1 rounded-r`
                  : '';
                const ringClass = isTarget ? 'ring-2 ring-[#2E6B4E]' : '';

                if (b.kind === 'heading') {
                  return (
                    <h4
                      key={b.block_id}
                      data-block-id={b.block_id}
                      className={`font-semibold text-[#111827] pt-1 leading-snug ${highlightClass} ${ringClass}`}
                    >
                      {b.text}
                    </h4>
                  );
                }

                return (
                  <p
                    key={b.block_id}
                    data-block-id={b.block_id}
                    className={`text-[#1F2937] leading-relaxed ${highlightClass} ${ringClass}`}
                  >
                    {b.text}
                  </p>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {renderContent(false)}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/50 p-4 md:p-8 flex items-center justify-center">
          <div className="w-full max-w-4xl h-[90vh]">{renderContent(true)}</div>
        </div>
      )}
    </>
  );
}
