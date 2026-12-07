import puppeteer from 'puppeteer-core';
import { NextRequest, NextResponse } from 'next/server';
import { resolveBrowserOptions } from '@/lib/pdf-browser';

interface ExportRequest {
  requestText: string;
  requestType: string;
  completeness: {
    score: number;
    confirmed_blockers: number;
    total_blockers: number;
    confirmed_scope: number;
    total_scope: number;
    confirmed_deadline: number;
    total_deadline: number;
    confirmed_content: number;
    total_content: number;
    confirmed_style: number;
    total_style: number;
    confirmed_budget: number;
    total_budget: number;
  };
  brief: Array<{ title: string; content: string }>;
  checklist: Array<{ text: string; done: boolean }>;
  questions: Array<{ text: string; slot_id: string; rank: number }>;
  lexiconFlags: Array<{ term: string; decision: string; category: string; matched_text: string }>;
  slots: Array<{
    id: string;
    name: string;
    status: string;
    quote: string | null;
    explanation: string | null;
    blocker: boolean;
    rank: number;
    category: string;
  }>;
  followupDiff?: {
    changes: Array<{ id: string; name: string; before: string; after: string }>;
    stillOpen: Array<{ id: string; name: string; blocker: boolean }>;
    confirmedDelta: number;
  } | null;
  auditId: string;
}

function generateHTML(data: ExportRequest): string {
  const { requestText, requestType, completeness, brief, checklist, questions, lexiconFlags, slots, followupDiff, auditId } = data;
  
  const formatDate = () => new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const statusColor = (status: string) => {
    switch (status) {
      case 'Confirmed': return '#0f7a3c';
      case 'Unclear': return '#9a6400';
      case 'Missing': return '#5c5c64';
      default: return '#5c5c64';
    }
  };

  const statusBg = (status: string) => {
    switch (status) {
      case 'Confirmed': return '#e9f7ee';
      case 'Unclear': return '#fdf3dd';
      case 'Missing': return '#f3f3f5';
      default: return '#f3f3f5';
    }
  };

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ScopeLens Brief — ${requestText.slice(0, 50)}...</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page { margin: 2cm; size: A4; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.6;
      color: #1a1a2e;
      background: #fff;
      padding: 0;
    }
    .container { max-width: 100%; }
    .header {
      border-bottom: 2px solid #1b48e8;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }
    .header h1 {
      font-family: Georgia, serif;
      font-weight: 300;
      font-size: 28pt;
      color: #0b0b0f;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
    }
    .header .meta {
      font-size: 10pt;
      color: #5c5c64;
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
    }
    .header .meta span { display: flex; align-items: center; gap: 6px; }
    .section {
      margin-bottom: 28px;
      page-break-inside: avoid;
    }
    .section-title {
      font-family: Georgia, serif;
      font-weight: 300;
      font-size: 18pt;
      color: #0b0b0f;
      letter-spacing: -0.01em;
      margin-bottom: 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid #e3e3e8;
    }
    .subsection-title {
      font-size: 12pt;
      font-weight: 600;
      color: #1a1a2e;
      margin: 16px 0 8px;
    }
    .request-box {
      background: #f8f8f6;
      border: 1px solid #e6e6e1;
      border-radius: 8px;
      padding: 16px;
      font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
      font-size: 10pt;
      line-height: 1.5;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .meter {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 16px;
    }
    .meter-score {
      font-size: 28pt;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    .meter-score.green { color: #0f7a3c; }
    .meter-score.amber { color: #9a6400; }
    .meter-score.red { color: #cf3d3d; }
    .meter-track {
      flex: 1;
      height: 12px;
      background: #efeff1;
      border-radius: 999px;
      overflow: hidden;
    }
    .meter-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.3s ease;
    }
    .meter-fill.green { background: #0f7a3c; }
    .meter-fill.amber { background: #e8a13a; }
    .meter-fill.red { background: #d64545; }
    .meter-groups {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
      margin-top: 12px;
    }
    .meter-group {
      padding: 12px;
      background: #f6f6f8;
      border-radius: 8px;
    }
    .meter-group .label { font-size: 9pt; font-weight: 500; color: #5c5c64; text-transform: uppercase; letter-spacing: 0.05em; }
    .meter-group .value { font-size: 14pt; font-weight: 600; color: #1a1a2e; margin-top: 4px; }
    .brief-section { margin-bottom: 16px; }
    .brief-section h4 {
      font-size: 11pt;
      font-weight: 600;
      color: #1a1a2e;
      margin-bottom: 8px;
    }
    .brief-section .content {
      white-space: pre-wrap;
      font-size: 10pt;
      line-height: 1.6;
    }
    .checklist { display: flex; flex-direction: column; gap: 8px; }
    .checklist-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 12px;
      background: #fff;
      border: 1px solid #e3e3e8;
      border-radius: 6px;
    }
    .checklist-item.done { background: #e9f7ee; border-color: #a5dcb8; }
    .checklist-checkbox {
      width: 18px;
      height: 18px;
      flex: none;
      border: 2px solid #1b48e8;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      color: #1b48e8;
    }
    .checklist-item.done .checklist-checkbox { background: #0f7a3c; border-color: #0f7a3c; color: #fff; }
    .checklist-text { flex: 1; font-size: 10pt; line-height: 1.5; }
    .questions { display: flex; flex-direction: column; gap: 10px; }
    .question-item {
      padding: 12px;
      background: #f8f8f6;
      border: 1px solid #e6e6e1;
      border-radius: 6px;
      border-left: 3px solid #1b48e8;
    }
    .question-rank { font-size: 9pt; font-weight: 600; color: #1b48e8; margin-bottom: 4px; }
    .question-text { font-size: 10pt; line-height 1.5; }
    .question-slot { font-size: 9pt; color: #5c5c64; margin-top: 4px; }
    .lexicon { display: flex; flex-direction: column; gap: 8px; }
    .lexicon-item {
      display: flex;
      gap: 12px;
      padding: 10px 12px;
      background: #fdf3dd;
      border: 1px solid #eed49a;
      border-radius: 6px;
    }
    .lexicon-term { font-weight: 600; color: #9a6400; font-size: 10pt; }
    .lexicon-decision { color: #5c5c64; font-size: 10pt; }
    .slot-table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    .slot-table th, .slot-table td {
      padding: 8px 10px;
      text-align: left;
      border-bottom: 1px solid #e3e3e8;
    }
    .slot-table th { background: #f6f6f8; font-weight: 600; color: #5c5c64; text-transform: uppercase; letter-spacing: 0.05em; font-size: 8.5pt; }
    .slot-status {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 8.5pt;
      font-weight: 600;
      text-transform: capitalize;
    }
    .slot-blocker { font-size: 8pt; font-weight: 600; color: #a42626; text-transform: uppercase; letter-spacing: 0.05em; }
    .followup-changes { display: flex; flex-direction: column; gap: 8px; }
    .followup-change {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      background: #f8f8f6;
      border: 1px solid #e6e6e1;
      border-radius: 6px;
    }
    .followup-change .name { flex: 1; font-weight: 500; }
    .followup-change .arrow { color: #5c5c64; }
    .followup-change .after { padding: 2px 8px; border-radius: 999px; font-size: 8.5pt; font-weight: 600; }
    .footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e3e3e8;
      font-size: 9pt;
      color: #5c5c64;
      text-align: center;
    }
    .page-break { page-break-before: always; }
    @media print {
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>ScopeLens Brief</h1>
      <div class="meta">
        <span><strong>Request type:</strong> ${requestType}</span>
        <span><strong>Generated:</strong> ${formatDate()}</span>
        <span><strong>Audit ID:</strong> ${auditId.slice(0, 8)}</span>
      </div>
    </div>

    <div class="section">
      <h2 class="section-title">Original Request</h2>
      <div class="request-box">${escapeHtml(requestText)}</div>
    </div>

    <div class="section">
      <h2 class="section-title">Completeness Score</h2>
      <div class="meter">
        <span class="meter-score ${getScoreClass(completeness.score)}">${completeness.score.toFixed(1)}%</span>
        <div class="meter-track">
          <div class="meter-fill ${getScoreClass(completeness.score)}" style="width: ${completeness.score}%"></div>
        </div>
      </div>
      <div class="meter-groups">
        <div class="meter-group"><div class="label">Blockers</div><div class="value">${completeness.confirmed_blockers}/${completeness.total_blockers}</div></div>
        <div class="meter-group"><div class="label">Scope</div><div class="value">${completeness.confirmed_scope}/${completeness.total_scope}</div></div>
        <div class="meter-group"><div class="label">Deadline</div><div class="value">${completeness.confirmed_deadline}/${completeness.total_deadline}</div></div>
        <div class="meter-group"><div class="label">Content</div><div class="value">${completeness.confirmed_content}/${completeness.total_content}</div></div>
        <div class="meter-group"><div class="label">Style</div><div class="value">${completeness.confirmed_style}/${completeness.total_style}</div></div>
        <div class="meter-group"><div class="label">Budget</div><div class="value">${completeness.confirmed_budget}/${completeness.total_budget}</div></div>
      </div>
    </div>

    ${brief.length > 0 ? `
    <div class="section">
      <h2 class="section-title">Brief</h2>
      ${brief.map(s => `
        <div class="brief-section">
          <h4>${escapeHtml(s.title)}</h4>
          <div class="content">${escapeHtml(s.content || 'To be confirmed')}</div>
        </div>
      `).join('')}
    </div>
    ` : ''}

    <div class="section">
      <h2 class="section-title">Deliverables Checklist</h2>
      <div class="checklist">
        ${checklist.map(item => `
          <div class="checklist-item ${item.done ? 'done' : ''}">
            <span class="checklist-checkbox">${item.done ? '✓' : ''}</span>
            <span class="checklist-text">${escapeHtml(item.text)}</span>
          </div>
        `).join('')}
      </div>
    </div>

    ${questions.length > 0 ? `
    <div class="section">
      <h2 class="section-title">Client Questions</h2>
      <div class="questions">
        ${questions.map((q, i) => `
          <div class="question-item">
            <div class="question-rank">Q${q.rank} — ${escapeHtml(q.text)}</div>
            <div class="question-slot">Closes: ${escapeHtml(q.slot_id)}</div>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    ${lexiconFlags.length > 0 ? `
    <div class="section">
      <h2 class="section-title">Vague Language Detected</h2>
      <div class="lexicon">
        ${lexiconFlags.map(flag => `
          <div class="lexicon-item">
            <span class="lexicon-term">"${escapeHtml(flag.matched_text)}"</span>
            <span class="lexicon-decision">${escapeHtml(flag.decision)}</span>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    ${followupDiff ? `
    <div class="section">
      <h2 class="section-title">Follow-up Changes</h2>
      ${followupDiff.changes.length > 0 ? `
        <div class="followup-changes">
          ${followupDiff.changes.map(change => `
            <div class="followup-change">
              <span class="name">${escapeHtml(change.name)}</span>
              <span class="before">${escapeHtml(change.before)}</span>
              <span class="arrow">→</span>
              <span class="after" style="background: ${statusBg(change.after)}; color: ${statusColor(change.after)};">${escapeHtml(change.after)}</span>
            </div>
          `).join('')}
        </div>
      ` : '<p>No slot verdict changed.</p>'}
      <div class="subsection-title" style="margin-top: 16px;">Still Open</div>
      <div class="lexicon">
        ${followupDiff.stillOpen.length > 0 ? followupDiff.stillOpen.map(slot => `
          <div class="lexicon-item">
            <span class="lexicon-term">${escapeHtml(slot.name)}</span>
            <span class="lexicon-decision">${slot.blocker ? 'Blocker' : 'Optional'}</span>
          </div>
        `).join('') : '<p>Every slot is confirmed.</p>'}
      </div>
    </div>
    ` : ''}

    <div class="section page-break">
      <h2 class="section-title">Slot Verdicts</h2>
      <table class="slot-table">
        <thead>
          <tr>
            <th>Slot</th>
            <th>Status</th>
            <th>Blocker</th>
            <th>Quote</th>
          </tr>
        </thead>
        <tbody>
          ${slots.map(slot => `
            <tr>
              <td>${escapeHtml(slot.name)}</td>
              <td><span class="slot-status" style="background: ${statusBg(slot.status)}; color: ${statusColor(slot.status)};">${escapeHtml(slot.status)}</span></td>
              <td>${slot.blocker ? '<span class="slot-blocker">Yes</span>' : 'No'}</td>
              <td>${slot.quote ? `"${escapeHtml(slot.quote)}"` : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="footer">
      Generated by ScopeLens • Audit ID: ${auditId} • ${new Date().toISOString()}
    </div>
  </div>
</body>
</html>
  `;
}

function getScoreClass(score: number): string {
  if (score >= 70) return 'green';
  if (score >= 40) return 'amber';
  return 'red';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;

async function getBrowser() {
  if (browser) return browser;

  const options = await resolveBrowserOptions();
  browser = await puppeteer.launch({
    args: options.args,
    defaultViewport: options.defaultViewport,
    executablePath: options.executablePath,
    headless: options.headless,
  });

  return browser;
}

export async function POST(request: NextRequest) {
  try {
    const data: ExportRequest = await request.json();

    const browser = await getBrowser();
    const page = await browser.newPage();

    const html = generateHTML(data);

    // The export template uses system font stacks only, so `load` plus the
    // font-ready signal is enough - `networkidle0` just adds a 500ms penalty.
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '2cm', right: '2cm', bottom: '2cm', left: '2cm' },
      preferCSSPageSize: true,
    });

    await page.close();

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="scopelens-brief-${Date.now()}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('PDF generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate PDF' },
      { status: 500 }
    );
  }
}

// Prevent body parsing for large requests
export const runtime = 'nodejs';
export const maxDuration = 60;