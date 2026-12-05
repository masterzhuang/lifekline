import React from 'react';
import { DayPoint, KLinePoint, MonthPoint, WeekPoint } from '../types';
import { WEEKDAY_CN, monthHighlights, shortDate } from '../utils/detailKLine';
import { JIE_NAMES, ganZhiYearOfMonth, jieDay } from '../utils/ganzhi';

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

const OhlcGrid = ({ open, close, high, low }: { open: number; close: number; high: number; low: number }) => (
  <div className="grid grid-cols-4 gap-2 text-xs text-gray-500 mb-3 bg-gray-50 p-2 rounded">
    {([['开盘', open], ['收盘', close], ['最高', high], ['最低', low]] as const).map(([label, v]) => (
      <div key={label} className="text-center">
        <span className="block scale-90">{label}</span>
        <span className="font-mono text-gray-700 font-bold">{fmt(v)}</span>
      </div>
    ))}
  </div>
);

const TrendBadge = ({ isUp }: { isUp: boolean }) => (
  <div className={`text-base font-bold px-2 py-1 rounded shrink-0 ${isUp ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
    {isUp ? '吉 ▲' : '凶 ▼'}
  </div>
);

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="bg-white/95 backdrop-blur-sm p-5 rounded-xl shadow-2xl border border-gray-200 z-50 w-[300px] md:w-[400px]">
    {children}
  </div>
);

const dayTone = (d: DayPoint) =>
  d.mod >= 0.25 ? 'bg-green-50 text-green-700 border-green-200'
    : d.mod <= -0.25 ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-gray-50 text-gray-500 border-gray-200';

const DayChip = ({ d }: { d: DayPoint }) => (
  <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] ${dayTone(d)}`}>
    {shortDate(d.date)} {d.ganZhi}
    {d.tags.length > 0 && <span className="opacity-70">{d.tags.join('·')}</span>}
  </span>
);

// ---------- 年 ----------

export const YearTooltip = ({ active, payload, drillYears }: any) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload as KLinePoint & { clickable?: boolean };
  const isUp = data.close >= data.open;
  return (
    <Shell>
      <div className="flex justify-between items-start mb-3 border-b border-gray-100 pb-2 gap-2">
        <div>
          <p className="text-xl font-bold text-gray-800 font-serif-sc">
            {data.year} {data.ganZhi}年 <span className="text-base text-gray-500 font-sans">({data.age}岁)</span>
          </p>
          <p className="text-sm text-indigo-600 font-medium mt-1">大运：{data.daYun || '未知'}</p>
        </div>
        <TrendBadge isUp={isUp} />
      </div>
      <OhlcGrid {...data} />
      <div className="text-sm text-gray-700 leading-relaxed text-justify max-h-[200px] overflow-y-auto custom-scrollbar">
        {data.reason}
      </div>
      {data.clickable && (
        <p className="mt-3 text-xs text-indigo-500 font-medium">
          👆 点击这根K线，查看 {data.year} 年的月线{drillYears ? '' : '（需先生成流月数据）'}
        </p>
      )}
    </Shell>
  );
};

// ---------- 月 ----------

export const MonthTooltip = ({ active, payload, days, daYunOf }: any) => {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload as MonthPoint;
  const isUp = m.close >= m.open;
  const { best, worst } = monthHighlights(days as DayPoint[], m.year, m.month);
  const daYun = daYunOf?.(m.year);
  return (
    <Shell>
      <div className="flex justify-between items-start mb-3 border-b border-gray-100 pb-2 gap-2">
        <div>
          <p className="text-xl font-bold text-gray-800 font-serif-sc">
            {m.year}年{m.month}月 · {m.ganZhi}月
          </p>
          <p className="text-xs text-indigo-600 font-medium mt-1">
            {ganZhiYearOfMonth(m.year, m.month)}年{daYun ? ` · 大运 ${daYun}` : ''} · {m.month}/{jieDay(m.year, m.month)} {JIE_NAMES[m.month - 1]}交节
          </p>
        </div>
        <TrendBadge isUp={isUp} />
      </div>
      <OhlcGrid {...m} />
      <div className="text-sm text-gray-700 leading-relaxed text-justify max-h-[160px] overflow-y-auto custom-scrollbar">
        {m.reason || '（AI 未给出本月批语）'}
      </div>
      {(best.length > 0 || worst.length > 0) && (
        <div className="mt-3 pt-2 border-t border-gray-100 space-y-1.5 text-xs">
          {best.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-green-700 font-bold mr-1">吉日</span>
              {best.map(d => <DayChip key={d.date} d={d} />)}
            </div>
          )}
          {worst.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-red-700 font-bold mr-1">慎日</span>
              {worst.map(d => <DayChip key={d.date} d={d} />)}
            </div>
          )}
        </div>
      )}
    </Shell>
  );
};

// ---------- 周 ----------

export const WeekTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const w = payload[0].payload as WeekPoint;
  const isUp = w.close >= w.open;
  const monthPillars = [...new Set(w.days.map(d => d.monthGanZhi))];
  return (
    <Shell>
      <div className="flex justify-between items-start mb-3 border-b border-gray-100 pb-2 gap-2">
        <div>
          <p className="text-xl font-bold text-gray-800 font-serif-sc">
            {w.isoYear}年 第{w.isoWeek}周
          </p>
          <p className="text-xs text-indigo-600 font-medium mt-1">
            {shortDate(w.start)} – {shortDate(w.end)} · 流月 {monthPillars.join(' → ')}
          </p>
        </div>
        <TrendBadge isUp={isUp} />
      </div>
      <OhlcGrid {...w} />
      <div className="text-sm text-gray-700 leading-relaxed text-justify mb-3">{w.reason}</div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {w.days.map(d => (
          <div key={d.date} className={`rounded border px-0.5 py-1 ${dayTone(d)}`} title={d.tags.join('·')}>
            <div className="text-[10px] opacity-70">周{WEEKDAY_CN[d.weekday]}</div>
            <div className="text-[11px] font-bold font-serif-sc leading-tight">{d.ganZhi}</div>
            <div className="text-[10px] opacity-70">{shortDate(d.date)}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-gray-400">绿=喜用日 红=忌神日；周线由流日干支在月线范围内推算</p>
    </Shell>
  );
};
