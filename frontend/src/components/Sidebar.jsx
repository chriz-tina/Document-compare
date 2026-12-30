import React from 'react';
import {
  LayoutGrid,
  Sparkles,
  Workflow,
  FileText,
  Table2,
  BarChart3,
  Presentation,
  FileDiff,
  BookOpen,
  ScanText,
  Mic,
  Lightbulb,
  History,
  Settings,
  ChevronDown,
  User,
  X,
} from 'lucide-react';

export function AxisLogo({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="14" cy="14" r="13" fill="#2E6B4E" />
      <path
        d="M14 5.5V22.5M5.5 14H22.5M8 8L20 20M20 8L8 20"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="14" r="2.6" fill="#FFFFFF" />
    </svg>
  );
}

const NAV_SECTIONS = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'overview', name: 'Overview', icon: LayoutGrid },
      { id: 'input-studio', name: 'Input Studio', icon: Sparkles },
      { id: 'agentic-workflow', name: 'Agentic Workflow', icon: Workflow },
    ],
  },
  {
    label: 'YOUR TOOLS',
    items: [
      { id: 'document-studio', name: 'Document Studio', icon: FileText },
      { id: 'spreadsheet-ai', name: 'Spreadsheet AI', icon: Table2 },
      { id: 'dashboard-builder', name: 'Dashboard Builder', icon: BarChart3 },
      { id: 'presentation-ai', name: 'Presentation AI', icon: Presentation },
      { id: 'document-compare', name: 'Document Compare', icon: FileDiff, active: true },
      { id: 'knowledge-hub', name: 'Knowledge Hub', icon: BookOpen },
      { id: 'ocr-studio', name: 'OCR Studio', icon: ScanText },
      { id: 'voice-assistant', name: 'Voice Assistant', icon: Mic },
    ],
  },
  {
    label: 'MANAGE',
    items: [
      { id: 'ai-insights', name: 'AI Insights', icon: Lightbulb },
      { id: 'task-history', name: 'Task History', icon: History },
      { id: 'settings', name: 'Settings', icon: Settings },
    ],
  },
];

export default function Sidebar({ isOpen, onClose, onModuleClick }) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/25 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[212px] shrink-0 bg-[#F2F7F4] border-r border-[#E2EBE6] flex flex-col transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="px-4 pt-4 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AxisLogo className="w-7 h-7" />
            <span className="text-[19px] font-bold tracking-tight text-[#234F3A]">
              axis ai
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1 rounded-md text-[#4B6358] hover:bg-[#E2EBE6]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Selector */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => onModuleClick('Personal Workspace')}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#E8F2EC] border border-[#D4E6DC] hover:bg-[#DFECE4] transition-colors text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[#B9DEC9] flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-[#1E563B]" />
              </div>
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-[#111827] truncate">
                  My workspace
                </div>
                <div className="text-[10px] text-[#5B7065] truncate">
                  Personal Workspace
                </div>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#5B7065] shrink-0" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-[#6B7F74] uppercase">
                {section.label}
              </div>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = Boolean(item.active);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isActive) onModuleClick(item.name);
                          onClose();
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                          isActive
                            ? 'bg-[#D6EFE0] text-[#174E35] font-semibold'
                            : 'text-[#2D3B34] hover:bg-[#E6F0EA] font-medium'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#1E563B]' : 'text-[#4B6358]'
                          }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
