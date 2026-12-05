// "保存网页"里月线 / 周线的明细表（离线网页没有悬停提示，所以把内容列成表）
import { DetailForecast, KLinePoint, WeekPoint } from '../types';
import { shortDate } from './detailKLine';
import { ganZhiYearOfMonth } from './ganzhi';

export const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

const trendCell = (open: number, close: number, value: number) => {
  const up = close >= open;
  return `<td class="p-3 border-r border-gray-100 text-center font-bold ${up ? 'text-green-600' : 'text-red-600'}">${fmt(value)} <span class="text-xs">${up ? '▲' : '▼'}</span></td>`;
};

const tableShell = (title: string, note: string, head: string[], rows: string) => `
  <div class="mt-12 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
    <div class="p-6 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
      <div class="w-1 h-5 bg-indigo-600 rounded-full"></div>
      <h3 class="text-xl font-bold text-gray-800 font-serif-sc">${title}</h3>
      <span class="text-xs text-gray-500 ml-2">${note}</span>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-gray-100 text-gray-600 text-sm font-bold uppercase tracking-wider">
            ${head.map((h, i) => `<th class="p-3 ${i < head.length - 1 ? 'border-r border-gray-200 text-center' : ''}">${h}</th>`).join('')}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;

export const monthTableHtml = (detail: DetailForecast, chartData: KLinePoint[]) => {
  const rows = detail.monthPoints
    .map(m => {
      const daYun = chartData.find(p => Number(p.year) === m.year)?.daYun || '-';
      return `
        <tr class="border-b border-gray-100">
          <td class="p-3 border-r border-gray-100 text-center font-mono">${m.year}年${m.month}月</td>
          <td class="p-3 border-r border-gray-100 text-center font-bold">${escapeHtml(m.ganZhi)}月 <span class="text-xs text-gray-400">${ganZhiYearOfMonth(m.year, m.month)}年</span></td>
          <td class="p-3 border-r border-gray-100 text-center text-sm">${escapeHtml(daYun)}</td>
          ${trendCell(m.open, m.close, m.score)}
          <td class="p-3 text-sm text-gray-700 text-justify leading-relaxed">${escapeHtml(m.reason)}</td>
        </tr>`;
    })
    .join('');
  const note = detail.alignedToYear ? '(AI 逐月详批，已按年线校准)' : '(AI 逐月详批)';
  return tableShell(`流月详批（${detail.startYear}–${detail.endYear}）`, note, ['月份', '流月', '大运', '评分', '运势批断与建议'], rows);
};

export const weekTableHtml = (weeks: WeekPoint[], detail: DetailForecast) => {
  const rows = weeks
    .map(w => `
      <tr class="border-b border-gray-100">
        <td class="p-3 border-r border-gray-100 text-center font-mono">${w.isoYear}年第${w.isoWeek}周</td>
        <td class="p-3 border-r border-gray-100 text-center text-sm">${shortDate(w.start)}–${shortDate(w.end)}</td>
        <td class="p-3 border-r border-gray-100 text-center text-sm">${[...new Set(w.days.map(d => d.monthGanZhi))].join('→')}</td>
        ${trendCell(w.open, w.close, w.close)}
        <td class="p-3 text-sm text-gray-700 text-justify leading-relaxed">${escapeHtml(w.reason)}</td>
      </tr>`)
    .join('');
  const note = `(按流日干支与喜用神 ${detail.xiYongShen.join('')} 推算)`;
  return tableShell('流周一览', note, ['周次', '日期', '流月', '收盘', '本周要点'], rows);
};
