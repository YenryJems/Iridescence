// Client-side export helpers for Iridescence field briefings (Markdown, CSV, Print/PDF).

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timestampSlug() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

export function exportMessageAsMarkdown(message, meta = {}) {
  const lines = [];
  lines.push('# Iridescence Field Briefing');
  lines.push('');
  lines.push(`- **Generated:** ${new Date().toLocaleString()}`);
  if (meta.personaLabel) lines.push(`- **Persona:** ${meta.personaLabel}`);
  if (meta.language) lines.push(`- **Language:** ${String(meta.language).toUpperCase()}`);
  if (message.mode) lines.push(`- **Engine Mode:** ${message.mode}`);
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push(message.content || '');
  lines.push('');

  const matrix = message?.visuals?.comparison_matrix;
  if (matrix && Array.isArray(matrix.rows) && matrix.rows.length > 0) {
    lines.push(`## ${matrix.title || 'Comparison Matrix'}`);
    lines.push('');
    const entities = matrix.entities || [];
    lines.push(`| Metric | ${entities.join(' | ')} | Delta |`);
    lines.push(`| --- | ${entities.map(() => '---').join(' | ')} | --- |`);
    matrix.rows.forEach((row) => {
      const vals = entities.map((e) => row.values?.[e] ?? '—');
      lines.push(`| ${row.metric} | ${vals.join(' | ')} | ${row.delta_label || '—'} |`);
    });
    lines.push('');
  }

  const checklist = message?.action_checklist;
  if (Array.isArray(checklist) && checklist.length > 0) {
    lines.push('## Action Checklist');
    lines.push('');
    checklist.forEach((item) => {
      const tag = String(item.urgency || 'monitor').toUpperCase();
      lines.push(`- [${tag}] **${item.title}** — ${item.detail || ''}`);
    });
    lines.push('');
  }

  const traces = Array.isArray(message?.tool_trace) ? message.tool_trace : [];
  if (traces.length > 0) {
    lines.push('## DS2 Connector Audit Trail');
    lines.push('');
    traces.forEach((t, idx) => {
      lines.push(
        `${idx + 1}. **${t.tool || 'tool'}** — ${t.dataset_name || t.dataset_id || 'Registry'} (${t.source_mode || 'unknown'}, score: ${t.quality?.score ?? '—'}/100)`
      );
      if (t.endpoint) lines.push(`   - Endpoint: \`${t.endpoint}\``);
    });
  }

  downloadBlob(
    lines.join('\n'),
    `iridescence-briefing-${timestampSlug()}.md`,
    'text/markdown;charset=utf-8'
  );
}

export function exportMessageAsCsv(message) {
  const traces = Array.isArray(message?.tool_trace) ? message.tool_trace : [];
  const rows = [];

  traces.forEach((t) => {
    const sampleRows = t?.summary?.sample_rows || t?.comparison?.sample_rows;
    if (Array.isArray(sampleRows)) {
      sampleRows.forEach((r) => {
        rows.push({
          dataset_id: t.dataset_id || '',
          ...r,
        });
      });
    }
  });

  if (rows.length > 0) {
    const colSet = new Set();
    rows.forEach((r) => Object.keys(r).forEach((k) => colSet.add(k)));
    const columns = Array.from(colSet);
    const csvLines = [
      columns.map(escapeCsvCell).join(','),
      ...rows.map((r) => columns.map((c) => escapeCsvCell(r[c])).join(',')),
    ];
    downloadBlob(
      csvLines.join('\r\n'),
      `iridescence-telemetry-${timestampSlug()}.csv`,
      'text/csv;charset=utf-8'
    );
    return;
  }

  // Fallback to comparison_matrix or checklist CSV
  const matrix = message?.visuals?.comparison_matrix;
  if (matrix && Array.isArray(matrix.rows) && matrix.rows.length > 0) {
    const entities = matrix.entities || [];
    const header = ['metric', ...entities, 'delta'];
    const csvLines = [
      header.map(escapeCsvCell).join(','),
      ...matrix.rows.map((row) =>
        [row.metric, ...entities.map((e) => row.values?.[e] ?? ''), row.delta_label || '']
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    downloadBlob(
      csvLines.join('\r\n'),
      `iridescence-comparison-${timestampSlug()}.csv`,
      'text/csv;charset=utf-8'
    );
    return;
  }

  const checklist = Array.isArray(message?.action_checklist) ? message.action_checklist : [];
  const csvLines = [
    ['urgency', 'title', 'detail'].join(','),
    ...checklist.map((item) =>
      [item.urgency, item.title, item.detail].map(escapeCsvCell).join(',')
    ),
  ];
  downloadBlob(
    csvLines.join('\r\n'),
    `iridescence-checklist-${timestampSlug()}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function printMessageReport(message, meta = {}) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) return;

  const matrix = message?.visuals?.comparison_matrix;
  const checklist = Array.isArray(message?.action_checklist) ? message.action_checklist : [];
  const traces = Array.isArray(message?.tool_trace) ? message.tool_trace : [];

  const matrixHtml =
    matrix && Array.isArray(matrix.rows) && matrix.rows.length > 0
      ? `<h2>${escapeHtml(matrix.title || 'Comparison Matrix')}</h2>
         <table>
           <thead>
             <tr>
               <th>Metric</th>
               ${(matrix.entities || []).map((e) => `<th>${escapeHtml(e)}</th>`).join('')}
               <th>Delta</th>
             </tr>
           </thead>
           <tbody>
             ${matrix.rows
               .map(
                 (r) => `<tr>
                   <td>${escapeHtml(r.metric)}</td>
                   ${(matrix.entities || []).map((e) => `<td>${escapeHtml(r.values?.[e] ?? '—')}</td>`).join('')}
                   <td>${escapeHtml(r.delta_label || '—')}</td>
                 </tr>`
               )
               .join('')}
           </tbody>
         </table>`
      : '';

  const checklistHtml =
    checklist.length > 0
      ? `<h2>Action Checklist</h2>
         <ul>
           ${checklist
             .map(
               (item) =>
                 `<li><strong>[${escapeHtml(String(item.urgency || 'monitor').toUpperCase())}] ${escapeHtml(
                   item.title
                 )}</strong> — ${escapeHtml(item.detail || '')}</li>`
             )
             .join('')}
         </ul>`
      : '';

  const traceHtml =
    traces.length > 0
      ? `<h2>DS2 Connector Audit Trail</h2>
         <ul>
           ${traces
             .map(
               (t) =>
                 `<li><strong>${escapeHtml(t.tool)}</strong> (${escapeHtml(
                   t.dataset_name || t.dataset_id || 'Registry'
                 )}) — Score: ${escapeHtml(t.quality?.score ?? '—')}/100</li>`
             )
             .join('')}
         </ul>`
      : '';

  const html = `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Iridescence Field Briefing</title>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; color: #0F1F16; margin: 32px; line-height: 1.55; }
        h1 { color: #14532D; margin-bottom: 4px; font-size: 22px; }
        .meta { color: #42584B; font-size: 13px; margin-bottom: 20px; border-bottom: 1px solid #DCE5DE; padding-bottom: 12px; }
        h2 { color: #14532D; font-size: 15px; margin-top: 22px; margin-bottom: 8px; }
        .reply { white-space: pre-wrap; background: #F7FAF7; border: 1px solid #DCE5DE; padding: 14px; border-radius: 10px; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
        th, td { border: 1px solid #DCE5DE; padding: 8px 10px; text-align: left; }
        th { background: #E8F5EC; color: #14532D; }
        li { margin-bottom: 6px; font-size: 13px; }
      </style>
    </head>
    <body>
      <h1>Iridescence — Field Briefing</h1>
      <div class="meta">
        Generated: ${escapeHtml(new Date().toLocaleString())}
        ${meta.personaLabel ? ` · Persona: ${escapeHtml(meta.personaLabel)}` : ''}
        ${meta.language ? ` · Language: ${escapeHtml(String(meta.language).toUpperCase())}` : ''}
      </div>
      <div class="reply">${escapeHtml(message.content || '')}</div>
      ${matrixHtml}
      ${checklistHtml}
      ${traceHtml}
    </body>
  </html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}
