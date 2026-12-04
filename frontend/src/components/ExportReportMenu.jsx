import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  exportMessageAsCsv,
  exportMessageAsMarkdown,
  printMessageReport,
} from '../utils/exportReport.js';

export default function ExportReportMenu({ message, meta }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7FAF7] hover:bg-[#E8F5EC] text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] text-[11px] font-semibold transition-colors"
      >
        <Download className="h-3 w-3" />
        <span>Export</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 bottom-full mb-1.5 w-44 rounded-xl bg-white border border-[#DCE5DE] shadow-float py-1 z-30"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              exportMessageAsMarkdown(message, meta);
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium text-[#0F1F16] hover:bg-[#F7FAF7] flex items-center gap-2 transition-colors"
          >
            <FileText className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Markdown (.md)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              exportMessageAsCsv(message);
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium text-[#0F1F16] hover:bg-[#F7FAF7] flex items-center gap-2 transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Telemetry CSV (.csv)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              printMessageReport(message, meta);
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium text-[#0F1F16] hover:bg-[#F7FAF7] flex items-center gap-2 transition-colors"
          >
            <Printer className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
