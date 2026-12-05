# 🔮 人生 K 线 (Life Destiny K-Line)

> **基于 AI 大模型和传统八字命理，将人生运势以 K 线图形式可视化展现。**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/5lin/lifekline)

---

## ✨ 功能特点

1. **可视化运势**: 用股票 K 线图展示 1-100 岁的人生运势起伏，直观呈现人生"牛市"与"熊市"。
2. **AI 深度批断**: 生成性格、事业、财富、婚姻、健康、六亲及发展风水等多维度报告。
3. **发展风水**: 提供方位建议、地理环境选择及开运布局。
4. **Web3 特供**: "币圈交易运势"板块，包含暴富流年预测与交易风格建议。
5. **免 API**: 无需配置 API Key，复制提示词到任意 AI 即可使用。
6. **月线 / 周线**: 当前年份及之后两年可以切换到月线、周线，像看股票一样逐级放大：
   - **月线**：AI 逐月详批 36 个月。流月干支由程序按节气排好，AI 不用自己推算；导入后自动对齐年线，每年 12 根月线拼起来就是那一年的年 K 线。
   - **周线**：不用再问 AI。程序根据每天的流日干支与喜用神，在月线范围内推出逐日走势，再按周一至周日汇总成周 K 线。悬停可以看到这一周每天的吉凶。
   - 在年线上点击浅紫色区域里的 K 线，可以直接下钻到该年的月线。

---

## 📝 使用方法

1. **填写八字信息** - 输入四柱干支和大运信息
2. **复制提示词** - 点击按钮复制完整提示词
3. **发送给 AI** - 粘贴到 ChatGPT、Claude、Gemini 等任意 AI
4. **导入结果** - 将 AI 返回的 JSON 数据粘贴回来
5. **查看 K 线** - 生成完整的人生 K 线图和分析报告
6. **（可选）月线 / 周线** - 在图表上切到「月线」或「周线」，复制流月提示词发给 AI，再把返回的 JSON 粘贴回来。导出的 JSON 会一并保存流月数据，下次导入不用重新生成

---

## 🚀 一键部署

### Vercel 部署（推荐）

点击下方按钮一键部署到 Vercel：

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/lifekline)

### 本地运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
```

---

## 🛠️ 技术栈

- **前端框架**: React 19 + Vite
- **UI 样式**: TailwindCSS
- **图表库**: Recharts
- **AI 支持**: ChatGPT、Claude、Gemini 等任意 AI

---

## 📸 项目预览

![人生流年大运K线图](assets/1.png)
*(图1：人生流年大运 K 线走势图)*

![详细分析报告](assets/2.png)
*(图2：命理分析、币圈运势与风水建议)*

---

**免责声明**: 本项目仅供娱乐与文化研究，命运掌握在自己手中。切勿迷信，请理性看待分析结果。
commit

