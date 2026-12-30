import React from 'react';
import { User, CheckCheck } from 'lucide-react';
import { AxisLogo } from './Sidebar';

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function renderInlineMarkdown(text) {
  // Split by **bold**, *italic*, `code` safely without HTML injection
  const tokens = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const part = match[0];
    if (part.startsWith('**') && part.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[#111827]">
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith('*') && part.endsWith('*')) {
      tokens.push(
        <em key={key++} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    } else if (part.startsWith('`') && part.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded bg-[#EEF3F0] text-[#1E563B] text-[11px] font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function SafeMarkdown({ content }) {
  const lines = content.split('\n');
  const elements = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown Table
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows = tableLines
        .filter((r) => !/^\|[\s\-:|]+\|$/.test(r))
        .map((r) =>
          r
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim())
        );

      if (rows.length > 0) {
        elements.push(
          <div key={key++} className="overflow-x-auto my-2">
            <table className="min-w-full border-collapse text-[12px] border border-[#DCE6E0]">
              <thead>
                <tr className="bg-[#F2F7F4]">
                  {rows[0].map((cell, ci) => (
                    <th
                      key={ci}
                      className="border border-[#DCE6E0] px-2.5 py-1.5 text-left font-semibold text-[#111827]"
                    >
                      {renderInlineMarkdown(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(1).map((row, ri) => (
                  <tr key={ri} className="even:bg-[#FAFDFB]">
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className="border border-[#DCE6E0] px-2.5 py-1.5 text-[#374151]"
                      >
                        {renderInlineMarkdown(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Headings
    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={key++} className="text-[13px] font-bold text-[#111827] mt-2 mb-1">
          {renderInlineMarkdown(trimmed.slice(4))}
        </h4>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const text = trimmed.replace(/^#+\s*/, '');
      elements.push(
        <h3 key={key++} className="text-[14px] font-bold text-[#111827] mt-2 mb-1">
          {renderInlineMarkdown(text)}
        </h3>
      );
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      elements.push(
        <div
          key={key++}
          className="my-1.5 px-3 py-2 rounded-lg bg-[#FEF3C7]/60 border-l-2 border-[#D97706] text-[12px] text-[#78350F]"
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </div>
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={key++} className="list-disc pl-5 space-y-1 my-1.5 text-[12.5px] text-[#1F2937]">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineMarkdown(it)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={key++} className="list-decimal pl-5 space-y-1 my-1.5 text-[12.5px] text-[#1F2937]">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineMarkdown(it)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={key++} className="text-[12.5px] leading-relaxed text-[#1F2937] my-1">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5">{elements}</div>;
}

export default function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const timeStr = formatTime(message.created_at);

  if (isUser) {
    return (
      <div className="flex justify-end items-center gap-2">
        <div className="w-7 h-7 rounded-full bg-[#B9DEC9] flex items-center justify-center shrink-0">
          <User className="w-4 h-4 text-[#1E563B]" />
        </div>
        <div className="max-w-[78%] rounded-xl bg-[#E2F3EA] border border-[#CFE8DA] px-3.5 py-2 text-[12.5px] text-[#111827] flex items-center gap-3">
          <span className="whitespace-pre-wrap">{message.content}</span>
          <span className="text-[10px] text-[#5B7065] shrink-0 flex items-center gap-1 self-end">
            {timeStr}
            <CheckCheck className="w-3 h-3 text-[#2E6B4E]" />
          </span>
        </div>
      </div>
    );
  }

  const isLocalMode =
    message.metadata?.mode === 'deterministic' ||
    message.metadata?.mode === 'deterministic_fallback';

  return (
    <div className="flex items-start gap-2.5">
      <AxisLogo className="w-7 h-7 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0 bg-white rounded-xl border border-[#E2EBE6] px-4 py-3">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[12.5px] font-bold text-[#111827]">
              AXIS AI
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                isLocalMode
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#DCFCE7] text-[#166534]'
              }`}
            >
              {isLocalMode ? 'Local' : 'AI'}
            </span>
          </div>
          <span className="text-[10px] text-[#6B7280]">{timeStr}</span>
        </div>

        <SafeMarkdown content={message.content} />
      </div>
    </div>
  );
}
