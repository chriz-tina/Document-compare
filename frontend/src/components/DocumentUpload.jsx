import React, { useRef, useState } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  X,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

const SLOTS = [
  {
    slot: 'A',
    title: 'Document A',
    badge: 'Original',
    badgeClass: 'bg-[#DCFCE7] text-[#166534]',
    optional: false,
  },
  {
    slot: 'B',
    title: 'Document B',
    badge: 'Revised',
    badgeClass: 'bg-[#E0F2FE] text-[#075985]',
    optional: true,
  },
  {
    slot: 'C',
    title: 'Document C',
    badge: 'Latest',
    badgeClass: 'bg-[#DCFCE7] text-[#15803D]',
    optional: true,
  },
];

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export default function DocumentUpload({
  documents,
  uploadProgress,
  uploadError,
  onClearError,
  onUploadFile,
  onRemoveDocument,
}) {
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const inputRefs = useRef({});

  const docsBySlot = {};
  for (const d of documents) {
    docsBySlot[d.slot] = d;
  }

  const handleFiles = (slot, fileList) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    onUploadFile(file, slot);
  };

  return (
    <div className="space-y-2">
      {uploadError && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px]">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="p-0.5 hover:bg-[#FEE2E2] rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SLOTS.map(({ slot, title, badge, badgeClass }) => {
          const doc = docsBySlot[slot];
          const progress = uploadProgress[slot];
          const isUploading = typeof progress === 'number';
          const isDragging = dragOverSlot === slot;

          return (
            <div
              key={slot}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(slot);
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverSlot(null);
                handleFiles(slot, e.dataTransfer.files);
              }}
              className={`rounded-xl bg-white border transition-all px-3.5 py-2.5 ${
                isDragging
                  ? 'border-[#4A7D62] ring-2 ring-[#4A7D62]/20 bg-[#F4FAF6]'
                  : 'border-[#DCE6E0]'
              }`}
            >
              <input
                ref={(el) => (inputRefs.current[slot] = el)}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => {
                  handleFiles(slot, e.target.files);
                  e.target.value = '';
                }}
              />

              {/* Card Header */}
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#2E6B4E]" />
                  <span className="text-[13px] font-semibold text-[#111827]">
                    {title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeClass}`}
                  >
                    {badge}
                  </span>
                </div>
                {doc && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => inputRefs.current[slot]?.click()}
                      className="p-1 rounded text-[#6B7280] hover:text-[#1E563B] hover:bg-[#F3F7F5]"
                      title={`Replace ${title}`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveDocument(doc.id)}
                      className="p-1 rounded text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                      title={`Remove ${title}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Card Body */}
              {isUploading ? (
                <div className="py-1.5 space-y-1.5">
                  <div className="flex justify-between text-[11px] text-[#4B5563]">
                    <span>Uploading & extracting...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E5ECE8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#4A7D62] transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              ) : doc ? (
                <div className="flex items-center gap-2 py-0.5 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                      doc.file_type === 'pdf'
                        ? 'bg-[#EF4444] text-white'
                        : 'bg-[#2563EB] text-white'
                    }`}
                  >
                    {doc.file_type}
                  </span>
                  <span
                    className="text-[12px] font-medium text-[#1F2937] truncate"
                    title={doc.original_filename}
                  >
                    {doc.original_filename}
                  </span>
                  <span className="text-[11px] text-[#6B7280] shrink-0">
                    ({formatBytes(doc.file_size)})
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 ml-auto" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => inputRefs.current[slot]?.click()}
                  className="w-full flex items-center justify-center gap-2 py-1.5 px-2 rounded-lg border border-dashed border-[#C7D8CE] hover:border-[#4A7D62] hover:bg-[#F6FAF8] text-[12px] text-[#5B7065] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-[#4A7D62]" />
                  <span>Drop PDF/DOCX or click to upload</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
