/**
 * One-page overview of a quote for WhatsApp: a self-contained, well-formed XHTML page with inline
 * styles, so it can be shown in an iframe, printed to PDF and drawn into a PNG without any library.
 * Customers see category subtotals and totals per hotel level only, never line prices.
 */
import type { QuoteTexts } from '@/api/boxhilltravel_manager/resource/types';
import type { OverviewRow } from '@/api/boxhilltravel_manager/resource/quoteTexts';

export interface OverviewData {
  title: string;
  route: string;
  days: number;
  nights: number;
  guests: number;
  /** Hotel levels as columns (code + label) */
  levels: Array<{ code: string; label: string }>;
  rows: Array<OverviewRow & { label: string }>;
  totals: Record<string, { perPerson: number; total: number }>;
  texts: QuoteTexts;
  /** Labels in the staff's language */
  l: Record<string, string>;
}

export const OVERVIEW_WIDTH = 820;
export const CONTACT = { whatsapp: '+1 617 251 6434', site: 'www.boxhilltravel.com' };

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const usd = (value: number) => `USD ${Math.round(value).toLocaleString('en-US')}`;

const css = {
  page: `width:${OVERVIEW_WIDTH}px;box-sizing:border-box;padding:28px 32px;background:#fff;color:#1f2937;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',Arial,sans-serif;font-size:13px;line-height:1.45`,
  head: 'display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #1d4f91;padding-bottom:10px;margin-bottom:14px',
  brand: 'font-size:12px;color:#1d4f91;font-weight:700;letter-spacing:.5px',
  title: 'font-size:20px;font-weight:700;margin:2px 0',
  sub: 'color:#6b7280;font-size:12px',
  table: 'width:100%;border-collapse:collapse;margin-bottom:14px',
  th: 'background:#1d4f91;color:#fff;text-align:left;padding:7px 8px;font-weight:600;font-size:12px',
  thR: 'background:#1d4f91;color:#fff;text-align:right;padding:7px 8px;font-weight:600;font-size:12px;white-space:nowrap',
  td: 'border-bottom:1px solid #e5e7eb;padding:7px 8px;vertical-align:top',
  tdR: 'border-bottom:1px solid #e5e7eb;padding:7px 8px;text-align:right;white-space:nowrap;vertical-align:top',
  total: 'background:#eef4fb;font-weight:700;padding:8px;border-bottom:1px solid #d1dbe8',
  totalR: 'background:#eef4fb;font-weight:700;padding:8px;text-align:right;white-space:nowrap;border-bottom:1px solid #d1dbe8',
  cols: 'display:flex;gap:16px',
  col: 'flex:1;min-width:0',
  h: 'font-weight:700;color:#1d4f91;margin:0 0 4px;font-size:13px',
  ul: 'margin:0 0 10px;padding-left:16px',
  foot: 'margin-top:14px;padding-top:10px;border-top:1px solid #e5e7eb;display:flex;justify-content:space-between;color:#374151;font-size:12px'
};

const list = (items: string[]) => `<ul style="${css.ul}">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;

/** The page body (one root div, XHTML) */
export const overviewBody = (d: OverviewData): string => {
  const levelHeads = d.levels.map(level => `<th style="${css.thR}">${esc(level.label)}</th>`).join('');
  const rows = d.rows
    .map(
      row =>
        `<tr><td style="${css.td}"><strong>${esc(row.label)}</strong></td><td style="${css.td}">${row.days ?? ''}</td><td style="${css.td}">${esc(row.details)}</td>${d.levels
          .map(level => `<td style="${css.tdR}">${usd(row.totals[level.code] || 0)}</td>`)
          .join('')}</tr>`
    )
    .join('');
  const perGuest = d.levels.map(level => `<td style="${css.totalR}">${usd(d.totals[level.code]?.perPerson || 0)}</td>`).join('');
  const group = d.levels.map(level => `<td style="${css.totalR}">${usd(d.totals[level.code]?.total || 0)}</td>`).join('');
  return `<div xmlns="http://www.w3.org/1999/xhtml" style="${css.page}">
<div style="${css.head}"><div><div style="${css.brand}">BOXHILLTRAVEL</div><div style="${css.title}">${esc(d.title)}</div><div style="${css.sub}">${esc(d.route)}</div></div>
<div style="text-align:right"><div><strong>${esc(d.l.daysNights)}</strong></div><div style="${css.sub}">${esc(d.l.privateTour)} · ${esc(d.l.guests)}</div></div></div>
<table style="${css.table}"><thead><tr><th style="${css.th}">${esc(d.l.category)}</th><th style="${css.th}">${esc(d.l.days)}</th><th style="${css.th}">${esc(d.l.details)}</th>${levelHeads}</tr></thead>
<tbody>${rows}
<tr><td style="${css.total}" colspan="3">${esc(d.l.perGuest)}</td>${perGuest}</tr>
<tr><td style="${css.total}" colspan="3">${esc(d.l.forGroup)}</td>${group}</tr></tbody></table>
<div style="${css.cols}"><div style="${css.col}"><div style="${css.h}">${esc(d.l.includes)}</div>${list(d.texts.includes)}</div>
<div style="${css.col}"><div style="${css.h}">${esc(d.l.excludes)}</div>${list(d.texts.excludes)}<div style="${css.h}">${esc(d.l.notes)}</div>${list(d.texts.notes)}</div></div>
<div style="${css.foot}"><span>WhatsApp ${esc(CONTACT.whatsapp)}</span><span>${esc(CONTACT.site)}</span></div>
</div>`;
};

/** Full document for the iframe and the print window */
export const overviewDocument = (d: OverviewData): string =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${esc(d.title)}</title><style>@page{size:A4;margin:10mm}body{margin:0;background:#f3f4f6}@media print{body{background:#fff}}</style></head><body>${overviewBody(d)}</body></html>`;

/** PNG of the page (SVG foreignObject drawn on a canvas; no external images, so the canvas stays exportable) */
export const overviewPng = async (d: OverviewData, height: number, scale = 2): Promise<string> => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OVERVIEW_WIDTH}" height="${height}"><foreignObject width="100%" height="100%">${overviewBody(d)}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = OVERVIEW_WIDTH * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL('image/png');
};
