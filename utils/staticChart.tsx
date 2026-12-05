import { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

/**
 * 把图表同步渲染到屏幕外的节点里并取出 SVG 字符串。
 * "保存网页"用它导出年线 / 月线 / 周线，不受当前选中哪个标签页影响。
 * 传入的图表需指定 width/height 并关闭动画。
 */
export const renderSvgMarkup = (element: ReactElement): string => {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;opacity:0;pointer-events:none;';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(element));
    return host.querySelector('svg.recharts-surface')?.outerHTML ?? '';
  } finally {
    root.unmount();
    host.remove();
  }
};
