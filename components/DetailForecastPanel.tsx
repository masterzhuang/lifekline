import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle, ChevronDown, ChevronUp, Copy, Sparkles, Upload } from 'lucide-react';
import { DetailForecast, LifeDestinyResult } from '../types';
import { buildDetailPrompt, defaultDetailStartYear } from '../utils/detailPrompt';
import { parseDetailImport } from '../utils/parseResult';

interface DetailForecastPanelProps {
  result: LifeDestinyResult;
  onImported: (detail: DetailForecast, salvaged: boolean) => void;
  onCancel?: () => void;
}

/** 生成并导入"流月"数据：复制提示词 → 发给 AI → 粘贴 JSON */
const DetailForecastPanel: React.FC<DetailForecastPanelProps> = ({ result, onImported, onCancel }) => {
  const prompt = useMemo(() => buildDetailPrompt(result, defaultDetailStartYear()), [result]);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt.full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowPreview(true);
      setError('无法自动复制，请在下方预览框里手动全选复制');
    }
  };

  const handleImport = () => {
    setError(null);
    try {
      const { detail, salvaged } = parseDetailImport(jsonInput, result);
      onImported(detail, salvaged);
    } catch (err: any) {
      setError(`解析失败：${err.message}`);
    }
  };

  const hasYearAnchors = result.chartData.some(p => Number(p.year) >= prompt.startYear && Number(p.year) <= prompt.endYear);

  return (
    <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-4 md:p-6 space-y-5">
      <div>
        <h4 className="text-lg font-bold font-serif-sc text-gray-800 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-500" />
          生成 {prompt.startYear}–{prompt.endYear} 年的月线 / 周线
        </h4>
        <p className="text-sm text-gray-600 mt-2 leading-relaxed">
          月线需要 AI 逐月详批（共 {prompt.monthCount} 个月，流月干支已由程序按节气排好）；
          周线不用再问 AI，程序会根据每天的流日干支与喜用神，在月线范围内推算出来。
          {hasYearAnchors ? ' 导入后月线会自动与年线对齐。' : ''}
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">1</span>
          <button
            onClick={copyPrompt}
            className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${copied ? 'bg-green-500 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`}
          >
            {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? '已复制到剪贴板！' : '复制流月提示词'}
          </button>
          <button
            onClick={() => setShowPreview(v => !v)}
            className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
          >
            {showPreview ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {showPreview ? '收起预览' : '预览提示词'}
          </button>
        </div>
        {showPreview && (
          <textarea
            readOnly
            value={prompt.full}
            className="w-full h-56 px-3 py-2 border border-gray-200 rounded-lg font-mono text-xs bg-white text-gray-700"
            onFocus={e => e.currentTarget.select()}
          />
        )}

        <div className="flex items-start gap-3">
          <span className="w-6 h-6 shrink-0 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">2</span>
          <p className="text-sm text-gray-600 pt-0.5">
            发给任意 AI（ChatGPT、Claude、Gemini、DeepSeek 等）。接着生成年线的那个对话发，或者新开对话都可以。
          </p>
        </div>

        <div className="flex items-start gap-3">
          <span className="w-6 h-6 shrink-0 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">3</span>
          <p className="text-sm text-gray-600 pt-0.5">把 AI 返回的 JSON 粘贴到下面：</p>
        </div>
        <textarea
          value={jsonInput}
          onChange={e => setJsonInput(e.target.value)}
          placeholder={'{\n  "xiYongShen": ["火", "木"],\n  "jiShen": ["水", "金"],\n  "monthPoints": [ ... ]\n}'}
          className="w-full h-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-xs resize-y bg-white"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 text-red-600 bg-red-50 px-4 py-3 rounded-lg border border-red-200">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-4 py-2.5 rounded-lg font-bold text-sm border-2 border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            返回图表
          </button>
        )}
        <button
          onClick={handleImport}
          className="flex-1 min-w-[180px] bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold py-2.5 rounded-lg shadow flex items-center justify-center gap-2"
        >
          <Upload className="w-4 h-4" />
          导入流月数据，生成月线 / 周线
        </button>
      </div>
    </div>
  );
};

export default DetailForecastPanel;
