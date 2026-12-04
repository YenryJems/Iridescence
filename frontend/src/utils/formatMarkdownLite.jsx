import React from 'react';

// Lightweight, XSS-safe Markdown renderer supporting bold, inline code,
// bullet lists, numbered lists, and headings without dangerouslySetInnerHTML.

function renderInline(text, keyPrefix) {
  const parts = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${tokenIdx}`} className="font-semibold text-[#0F1F16]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`${keyPrefix}-i-${tokenIdx}`} className="italic text-[#14532D]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${tokenIdx}`}
          className="font-mono text-[13.5px] px-1.5 py-0.5 rounded bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    tokenIdx += 1;
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function FormattedReplyText({ text }) {
  if (!text) return null;
  const lines = String(text).split(/\r?\n/);
  const blocks = [];
  let listItems = [];
  let listType = null;

  const flushList = (keySuffix) => {
    if (listItems.length === 0) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={`ol-${keySuffix}`} className="list-decimal pl-5 space-y-2 text-[#0F1F16]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-[1.7]">
              {renderInline(item, `ol-${keySuffix}-${idx}`)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keySuffix}`} className="list-disc pl-5 space-y-2 text-[#0F1F16]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-[1.7]">
              {renderInline(item, `ul-${keySuffix}-${idx}`)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const numMatch = line.match(/^\d+[.)]\s+(.*)$/);
    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);

    if (bulletMatch) {
      if (listType === 'ol') flushList(idx);
      listType = 'ul';
      listItems.push(bulletMatch[1]);
      return;
    }

    if (numMatch) {
      if (listType === 'ul') flushList(idx);
      listType = 'ol';
      listItems.push(numMatch[1]);
      return;
    }

    flushList(idx);

    if (line === '---' || line === '***') {
      blocks.push(<hr key={`hr-${idx}`} className="border-[#DCE5DE] my-2" />);
      return;
    }

    if (headingMatch) {
      blocks.push(
        <h4 key={`h-${idx}`} className="text-[17px] font-bold text-[#14532D] pt-1.5 leading-snug">
          {renderInline(headingMatch[1], `h-${idx}`)}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="leading-[1.7] text-[#0F1F16]">
        {renderInline(line, `p-${idx}`)}
      </p>
    );
  });

  flushList('end');

  return <div className="space-y-3 text-[15.5px] sm:text-[16px] leading-[1.7] max-w-[68ch]">{blocks}</div>;
}
