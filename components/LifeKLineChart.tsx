import React, { useEffect, useMemo, useState } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import CandleChart from './CandleChart';
import DetailForecastPanel from './DetailForecastPanel';
import { YearFilter, monthChartProps, weekChartProps, yearChartProps } from './klineCharts';
import { DetailForecast, KLineTimeframe, LifeDestinyResult } from '../types';
import { DETAIL_YEAR_COUNT, aggregateWeeks, buildDailyPath, currentPeriodKeys } from '../utils/detailKLine';
import { defaultDetailStartYear } from '../utils/detailPrompt';

interface LifeKLineChartProps {
  result: LifeDestinyResult;
  onDetailChange: (detail: DetailForecast) => void;
}

const TABS: Array<{ key: KLineTimeframe; label: string }> = [
  { key: 'year', label: '年线' },
  { key: 'month', label: '月线' },
  { key: 'week', label: '周线' },
];

const LifeKLineChart: React.FC<LifeKLineChartProps> = ({ result, onDetailChange }) => {
  const { chartData: data, analysis, detail } = result;
  const [timeframe, setTimeframe] = useState<KLineTimeframe>('year');
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [showPanel, setShowPanel] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const now = useMemo(() => currentPeriodKeys(), []);

  const startYear = detail?.startYear ?? defaultDetailStartYear();
  const endYear = detail?.endYear ?? startYear + DETAIL_YEAR_COUNT - 1;
  const days = useMemo(() => (detail ? buildDailyPath(detail, analysis.bazi) : []), [detail, analysis.bazi]);
  const weeks = useMemo(() => aggregateWeeks(days), [days]);
  const detailYears = useMemo(() => (detail ? [...new Set(detail.monthPoints.map(m => m.year))] : []), [detail]);

  // 换了一份流月数据后，年份筛选回到"全部"
  useEffect(() => { setYearFilter('all'); }, [detail]);

  const drillDown = (year: number) => {
    setTimeframe('month');
    setYearFilter(detail && detailYears.includes(year) ? year : 'all');
  };

  if (!data || data.length === 0) {
    return <div className="h-[500px] flex items-center justify-center text-gray-400">无数据</div>;
  }

  const showDetailPanel = timeframe !== 'year' && (!detail || showPanel);
  const chartProps = showDetailPanel
    ? null
    : timeframe === 'year'
      ? yearChartProps(data, { detailRange: [startYear, endYear], hasDetail: Boolean(detail), onDrill: drillDown })
      : timeframe === 'month'
        ? monthChartProps(detail!.monthPoints, { filter: yearFilter, days, chartData: data, nowKey: now.month })
        : weekChartProps(weeks, { filter: yearFilter, chartData: data, nowKey: now.week });

  const rangeText = `${startYear}–${endYear}`;
  const title =
    timeframe === 'year' ? '人生流年大运K线图' : timeframe === 'month' ? `流月K线 · ${rangeText}` : `流周K线 · ${rangeText}`;

  const xiText = detail ? `喜用 ${detail.xiYongShen.join('') || '—'} · 忌 ${detail.jiShen.join('') || '—'}` : '';
  const xiNote = detail?.xiJiSource === 'inferred' ? '（AI 未给出，程序按扶抑法粗算）' : '';

  return (
    <div className="w-full bg-white p-2 md:p-6 rounded-xl border border-gray-200 shadow-sm relative">
      <div className="mb-4 flex flex-wrap gap-3 justify-between items-center px-2">
        <h3 className="text-xl font-bold text-gray-800 font-serif-sc">{title}</h3>
        <div className="flex gap-4 text-xs font-medium">
          <span className="flex items-center text-green-700 bg-green-50 px-2 py-1 rounded"><div className="w-2 h-2 bg-green-500 mr-2 rounded-full"></div> 吉运 (涨)</span>
          <span className="flex items-center text-red-700 bg-red-50 px-2 py-1 rounded"><div className="w-2 h-2 bg-red-500 mr-2 rounded-full"></div> 凶运 (跌)</span>
        </div>
      </div>

      {/* 周期切换 + 年份筛选 */}
      <div className="flex flex-wrap items-center gap-2 px-2 mb-3 no-print">
        <div className="inline-flex bg-gray-100 rounded-lg p-1">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setTimeframe(tab.key); setNotice(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-md text-sm font-bold transition ${timeframe === tab.key ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {tab.label}
              <span className="ml-1 text-[10px] font-medium opacity-60">{tab.key === 'year' ? '100年' : rangeText}</span>
            </button>
          ))}
        </div>

        {timeframe !== 'year' && detail && !showPanel && detailYears.length > 1 && (
          <div className="inline-flex flex-wrap gap-1">
            {(['all', ...detailYears] as YearFilter[]).map(y => (
              <button
                key={String(y)}
                onClick={() => setYearFilter(y)}
                className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${yearFilter === y ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'}`}
              >
                {y === 'all' ? '全部' : `${y}`}
              </button>
            ))}
          </div>
        )}

        {timeframe !== 'year' && detail && (
          <button
            onClick={() => setShowPanel(v => !v)}
            className="ml-auto text-xs text-gray-500 hover:text-indigo-600 flex items-center gap-1 px-2 py-1"
          >
            <RefreshCw className="w-3 h-3" />
            {showPanel ? '返回图表' : '重新生成流月'}
          </button>
        )}
      </div>

      {notice && !showDetailPanel && (
        <div className="mx-2 mb-3 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-3 py-2">{notice}</div>
      )}

      {timeframe !== 'year' && detail && !showPanel && (
        <p className="px-2 mb-2 text-xs text-gray-500 flex items-start gap-1.5">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-400" />
          {timeframe === 'month' ? (
            <span>
              月线：AI 逐月详批{detail.alignedToYear ? '，已按年线校准（每年 12 根月线拼起来等于该年年线）' : ''}。{xiText}{xiNote}。悬停可看本月吉日、慎日。
            </span>
          ) : (
            <span>
              周线：按每天的流日干支与喜用神（{xiText}{xiNote}）在月线范围内推算逐日走势，再按周一至周日汇总；悬停可看每天吉凶。
            </span>
          )}
        </p>
      )}

      {timeframe === 'year' && (
        <p className="px-2 mb-2 text-xs text-gray-500 no-print">
          浅紫色区域是 {rangeText} 年：点击其中的K线，可以下钻到月线 / 周线。
        </p>
      )}

      {showDetailPanel ? (
        <DetailForecastPanel
          result={result}
          onCancel={detail ? () => setShowPanel(false) : undefined}
          onImported={(d, salvaged) => {
            onDetailChange(d);
            setShowPanel(false);
            const months = d.monthPoints.length;
            setNotice(
              `已导入 ${months} 个月的流月数据${salvaged ? '（回复不完整，已自动取出其中完整的月份）' : ''}${months < DETAIL_YEAR_COUNT * 12 ? `；少于 ${DETAIL_YEAR_COUNT * 12} 个月，可让 AI 补全后重新导入` : ''}。`,
            );
          }}
        />
      ) : (
        chartProps && (
          <div className="h-[460px] md:h-[520px]">
            <CandleChart key={`${timeframe}-${yearFilter}`} {...chartProps} />
          </div>
        )
      )}
    </div>
  );
};

export default LifeKLineChart;
