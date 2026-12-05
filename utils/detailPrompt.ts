// 第二轮提示词：把最近三年的年线细化为流月K线
import { buildDetailSystemInstruction } from '../constants';
import { LifeDestinyResult } from '../types';
import { DETAIL_YEAR_COUNT } from './detailKLine';
import { JIE_NAMES, STEM_ELEMENT, jieTime, monthGanZhiOfJie, yearGanZhi } from './ganzhi';

/** 月线/周线默认从今年开始 */
export const defaultDetailStartYear = () => new Date().getFullYear();

export const buildDetailPrompt = (result: LifeDestinyResult, startYear: number) => {
  const endYear = startYear + DETAIL_YEAR_COUNT - 1;
  const monthCount = DETAIL_YEAR_COUNT * 12;
  const { analysis, chartData, profile } = result;
  const [yearP = '', monthP = '', dayP = '', hourP = ''] = analysis.bazi.map(p => (p || '').trim());
  const dayMaster = dayP.charAt(0);
  const dayMasterText = STEM_ELEMENT[dayMaster] ? `（日主 ${dayMaster}${STEM_ELEMENT[dayMaster]}）` : '';

  const lines: string[] = [];
  lines.push(`请根据以下命盘与年线数据，为 ${startYear}–${endYear} 年逐月生成流月K线（共 ${monthCount} 个月）。`);

  const basics: string[] = [];
  if (profile?.gender) basics.push(`性别：${profile.gender === 'Male' ? '男 (乾造)' : '女 (坤造)'}`);
  if (profile?.name) basics.push(`姓名：${profile.name}`);
  if (profile?.birthYear) basics.push(`出生年份：${profile.birthYear}年 (阳历)`);
  if (profile?.startAge && profile?.firstDaYun) basics.push(`起运：${profile.startAge} 岁 (虚岁)，第一步大运 ${profile.firstDaYun}`);
  if (basics.length) lines.push('', '【基本信息】', ...basics);

  lines.push('', '【八字四柱】', `年柱：${yearP}　月柱：${monthP}　日柱：${dayP}${dayMasterText}　时柱：${hourP}`);

  const previous: string[] = [];
  if (analysis.summary && analysis.summary !== '无摘要') previous.push(`命理总评：${analysis.summary}`);
  if (analysis.xiYongShen?.length) {
    previous.push(`喜用神：${analysis.xiYongShen.join('、')}；忌神：${analysis.jiShen?.length ? analysis.jiShen.join('、') : '未给出'}`);
  }
  if (previous.length) lines.push('', '【前次分析】', ...previous);

  lines.push('', '【年线锚点】（每年 12 根月线拼起来必须与该年年线吻合）');
  for (let y = startYear; y <= endYear; y++) {
    const p = chartData.find(item => Number(item.year) === y);
    if (p) {
      lines.push(
        `- ${y}年 ${yearGanZhi(y)}年（虚岁 ${p.age}，大运 ${p.daYun || '未知'}）：开 ${p.open} / 收 ${p.close} / 高 ${p.high} / 低 ${p.low}，评分 ${p.score}。年批：${p.reason}`,
      );
    } else {
      lines.push(`- ${y}年 ${yearGanZhi(y)}年：年线中没有这一年，请按命理自行判断。`);
    }
  }

  lines.push('', '【流月表】（程序按节气排定，ganZhi 照抄）');
  for (let y = startYear; y <= endYear; y++) {
    lines.push(`${y}年：`);
    for (let m = 1; m <= 12; m++) {
      const jie = `${m}/${jieTime(y, m).day} ${JIE_NAMES[m - 1]}交节`;
      let note = jie;
      if (m === 1) note = `${jie}，此前为${monthGanZhiOfJie(y - 1, 12)}月；全月仍属${yearGanZhi(y - 1)}年`;
      if (m === 2) note = `${jie}，此前为${monthGanZhiOfJie(y, 1)}月；立春起进入${yearGanZhi(y)}年`;
      lines.push(`- ${m}月：${monthGanZhiOfJie(y, m)}（${note}）`);
    }
  }

  lines.push(
    '',
    '任务：',
    `1. 输出 ${monthCount} 条 monthPoints（${startYear}年1月 至 ${endYear}年12月），每条包含 year、month、ganZhi、open、close、high、low、score、reason。`,
    '2. 给出 xiYongShen（喜用五行）与 jiShen（忌神五行）。',
    '',
    '请严格按照系统指令生成 JSON 数据。务必只返回纯JSON格式数据，不要包含任何markdown代码块标记或其他文字说明。',
  );

  const system = buildDetailSystemInstruction(startYear, endYear, monthCount);
  const user = lines.join('\n');
  return {
    startYear,
    endYear,
    monthCount,
    system,
    user,
    full: `=== 系统指令 (System Prompt) ===\n\n${system}\n\n=== 用户提示词 (User Prompt) ===\n\n${user}`,
  };
};
