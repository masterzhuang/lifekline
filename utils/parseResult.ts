import { AnalysisData, BirthProfile, DetailForecast, LifeDestinyResult } from '../types';
import { buildDetailForecast } from './detailKLine';
import { parseElements } from './ganzhi';

/** 从 AI 回复中取出 JSON 文本：兼容 ```json 代码块、前后夹带的说明文字 */
export const extractJsonText = (text: string): string => {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) return trimmed.substring(start, end + 1);
  return trimmed;
};

export const parseJsonLoose = (text: string): any => JSON.parse(extractJsonText(text));

export const toAnalysis = (data: any): AnalysisData => ({
  bazi: data.bazi || [],
  summary: data.summary || '无摘要',
  summaryScore: data.summaryScore || 5,
  personality: data.personality || '无性格分析',
  personalityScore: data.personalityScore || 5,
  industry: data.industry || '无',
  industryScore: data.industryScore || 5,
  fengShui: data.fengShui || '建议多亲近自然，保持心境平和。',
  fengShuiScore: data.fengShuiScore || 5,
  wealth: data.wealth || '无',
  wealthScore: data.wealthScore || 5,
  marriage: data.marriage || '无',
  marriageScore: data.marriageScore || 5,
  health: data.health || '无',
  healthScore: data.healthScore || 5,
  family: data.family || '无',
  familyScore: data.familyScore || 5,
  crypto: data.crypto || '暂无交易分析',
  cryptoScore: data.cryptoScore || 5,
  cryptoYear: data.cryptoYear || '待定',
  cryptoStyle: data.cryptoStyle || '现货定投',
  xiYongShen: parseElements(data.xiYongShen),
  jiShen: parseElements(data.jiShen),
});

const toProfile = (raw: any): BirthProfile | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const gender = raw.gender === 'Male' || raw.gender === 'Female' ? raw.gender : undefined;
  const str = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : String(v));
  return {
    name: str(raw.name),
    gender,
    birthYear: str(raw.birthYear),
    startAge: str(raw.startAge),
    firstDaYun: str(raw.firstDaYun),
  };
};

/**
 * 把 AI 返回或导出过的 JSON 转为应用数据。
 * 流月数据可以放在 detail.monthPoints（本应用导出的格式），也可以直接放在顶层 monthPoints。
 */
export const toLifeDestinyResult = (data: any, profile?: BirthProfile): LifeDestinyResult => {
  if (!data || typeof data !== 'object') {
    throw new Error('数据格式不正确：不是 JSON 对象');
  }
  if (!Array.isArray(data.chartPoints)) {
    if (Array.isArray(data.monthPoints)) {
      throw new Error('这是流月（月线）数据：请先导入年线结果，再到图表的“月线 / 周线”里导入它');
    }
    throw new Error('数据格式不正确：缺少 chartPoints 数组');
  }
  if (data.chartPoints.length < 10) {
    throw new Error('数据不完整：chartPoints 数量太少');
  }

  const chartData = data.chartPoints;
  const analysis = toAnalysis(data);
  const detailSource = data.detail && Array.isArray(data.detail.monthPoints) ? data.detail : data;
  const detail = Array.isArray(detailSource.monthPoints)
    ? buildDetailForecast({
        rawMonthPoints: detailSource.monthPoints,
        rawXiYong: detailSource.xiYongShen,
        rawJi: detailSource.jiShen,
        chartData,
        bazi: analysis.bazi,
        analysis,
      })
    : null;
  if (detail && detailSource.xiJiSource === 'inferred') detail.xiJiSource = 'inferred';

  return { chartData, analysis, detail, profile: profile ?? toProfile(data.profile) };
};

/** 从被截断、无法整体解析的回复里，逐个捞出完整的月份对象 */
const salvageMonthObjects = (text: string): { months: unknown[]; xi?: string; ji?: string } => {
  const months: unknown[] = [];
  for (const match of text.matchAll(/\{[^{}]*"open"[^{}]*\}/g)) {
    try { months.push(JSON.parse(match[0])); } catch { /* 跳过残缺对象 */ }
  }
  const xi = text.match(/"xiYongShen"\s*:\s*(\[[^\]]*\]|"[^"]*")/)?.[1];
  const ji = text.match(/"jiShen"\s*:\s*(\[[^\]]*\]|"[^"]*")/)?.[1];
  return { months, xi, ji };
};

/** 解析第二轮（流月）AI 回复 */
export const parseDetailImport = (
  text: string,
  result: LifeDestinyResult,
): { detail: DetailForecast; salvaged: boolean } => {
  if (!text.trim()) throw new Error('请粘贴 AI 返回的流月 JSON 数据');

  let source: { monthPoints: unknown; xiYongShen?: unknown; jiShen?: unknown };
  let salvaged = false;
  try {
    const data = parseJsonLoose(text);
    if (Array.isArray(data?.monthPoints)) source = data;
    else if (data?.detail && Array.isArray(data.detail.monthPoints)) source = data.detail;
    else if (Array.isArray(data?.chartPoints)) throw new Error('这是年线数据（chartPoints），这里需要流月数据 monthPoints');
    else throw new Error('数据格式不正确：缺少 monthPoints 数组');
  } catch (err) {
    if (!(err instanceof SyntaxError)) throw err;
    const rescue = salvageMonthObjects(text);
    if (rescue.months.length < 12) {
      throw new Error('JSON 解析失败：回复可能被截断或格式有误。可以让 AI “继续输出”后把完整内容一起粘贴');
    }
    source = { monthPoints: rescue.months, xiYongShen: rescue.xi, jiShen: rescue.ji };
    salvaged = true;
  }

  const detail = buildDetailForecast({
    rawMonthPoints: source.monthPoints,
    rawXiYong: source.xiYongShen,
    rawJi: source.jiShen,
    chartData: result.chartData,
    bazi: result.analysis.bazi,
    analysis: result.analysis,
  });
  if (!detail) throw new Error('monthPoints 里没有可用的月份（需要 year、month、open、close 等字段）');
  if (detail.monthPoints.length < 12) {
    throw new Error(`只解析到 ${detail.monthPoints.length} 个月，数据太少，请让 AI 补全后再导入`);
  }
  return { detail, salvaged };
};

/** 导出 JSON：原有字段保持不变，新增喜用神、流月数据与命主信息 */
export const toExportJson = (result: LifeDestinyResult) => {
  const { analysis } = result;
  return {
    bazi: analysis.bazi,
    summary: analysis.summary,
    summaryScore: analysis.summaryScore,
    personality: analysis.personality,
    personalityScore: analysis.personalityScore,
    industry: analysis.industry,
    industryScore: analysis.industryScore,
    fengShui: analysis.fengShui,
    fengShuiScore: analysis.fengShuiScore,
    wealth: analysis.wealth,
    wealthScore: analysis.wealthScore,
    marriage: analysis.marriage,
    marriageScore: analysis.marriageScore,
    health: analysis.health,
    healthScore: analysis.healthScore,
    family: analysis.family,
    familyScore: analysis.familyScore,
    crypto: analysis.crypto,
    cryptoScore: analysis.cryptoScore,
    cryptoYear: analysis.cryptoYear,
    cryptoStyle: analysis.cryptoStyle,
    xiYongShen: analysis.xiYongShen,
    jiShen: analysis.jiShen,
    chartPoints: result.chartData,
    ...(result.detail
      ? {
          detail: {
            xiYongShen: result.detail.xiYongShen,
            jiShen: result.detail.jiShen,
            xiJiSource: result.detail.xiJiSource,
            monthPoints: result.detail.monthPoints,
          },
        }
      : {}),
    ...(result.profile ? { profile: result.profile } : {}),
  };
};
