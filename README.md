# 视频会议助手：文字与音频会议复盘 Demo

## 1. 项目定位

「视频会议助手」是一款轻量级网页 Demo，重点解决视频会议结束后的文字、音频、纪要和待办跟进问题。当前版本不做视频画面识别，不使用虚假会议数据，所有分析都基于用户上传的真实音频/视频文件或粘贴的真实会议文字。

核心目标：

- 从会议音频或视频中获取语音转写。
- 对真实转写文本进行会议复盘。
- 自动生成结构化纪要、待办事项和思维导图。
- 前端采用左侧输入、右侧可折叠分析面板的布局。

## 2. 主要痛点

### 2.1 会议文字分散

会议信息常分散在录音、视频、聊天记录和个人笔记中。用户需要一个地方集中输入和处理这些内容。

### 2.2 音频转写耗时

会议音频如果不能快速转成文字，后续纪要整理和复盘都会变慢。因此后端预留 HuggingFace 小型 ASR 模型能力，例如 `openai/whisper-tiny`。

### 2.3 纪要整理耗时

会议转写往往较长，需要自动提炼总结、决策、风险和重点讨论内容。

### 2.4 待办事项遗漏

待办经常混在会议记录里，没有负责人和截止时间就难以落地。系统会从真实会议文字中抽取行动项，并标注负责人和截止时间，缺失时显示“未明确”。

## 3. 页面布局

页面采用左右结构：

### 左侧：输入区

- 顶部：产品名称和后端连接状态。
- 上半区：会议音频/视频文件输入。
- 下半区：会议文字/转写稿输入。
- 功能按钮：
  - 选择音频 / 视频
  - 后端转写音频
  - 分析会议文字
  - 清空

### 右侧：可折叠分析区

- 结构化纪要
- 待办事项
- 思维导图
- 会议复盘 Prompt

右侧面板可收起，方便用户专注查看左侧会议内容。

## 4. 当前 MVP 功能

### 4.1 真实文本分析

用户粘贴会议转写、聊天记录或纪要草稿后，前端调用：

```text
POST /api/analyze-text
```

后端只基于用户输入文本分析，不编造数据。

输出：

- 一句话总结
- 核心讨论
- 已确认决策
- 风险与分歧
- 待办事项
- 思维导图分组

### 4.2 音频 / 视频文件转写

用户可以上传音频或视频文件，前端将文件发送给：

```text
POST /api/transcribe
```

如果启用 HuggingFace ASR，后端会调用 Python 脚本和小型 ASR 模型进行转写。

默认推荐模型：

```text
openai/whisper-tiny
```

可通过环境变量替换：

```text
HF_ASR_MODEL=openai/whisper-tiny
```

说明：视频文件转写需要本机支持音频解码，通常需要 ffmpeg。

### 4.3 会议复盘 Prompt

当前 prompt：

```text
你是一个办公会议复盘助手。请只基于用户提供的真实会议文字或音频转写内容进行分析，不编造未出现的信息。

输出结构：
1. 一句话总结：概括会议核心结论。
2. 核心讨论：提炼 3-5 条重点。
3. 已确认决策：只记录明确达成的结论。
4. 风险与分歧：记录阻塞、争议、待确认点。
5. 待办事项：提取任务、负责人、截止时间；缺失时标注“未明确”。
6. 思维导图：按主题、讨论、决策、风险、行动分组。
```

当前 MVP 使用轻量规则分析真实文本；后续可将该 prompt 接入本地大模型或云端大模型。

## 5. 技术栈

### 前端

- 原生 HTML
- 原生 CSS
- 原生 JavaScript
- 独立静态前端服务 `frontend/server.js`

### 后端

- Node.js 内置 `http` 模块
- 独立 API 服务 `server/index.js`
- 使用 `multipart/form-data` 接收音频 / 视频文件

### 可选 ASR

- Python 3
- transformers
- torch
- HuggingFace ASR 模型，例如 `openai/whisper-tiny`
- ffmpeg，用于视频或部分音频格式解码

### 文本总结

- HuggingFace 本地摘要模型，例如 `csebuetnlp/mT5_multilingual_XLSum`
- 当前实现会优先使用项目目录下已下载的模型快照

## 6. 后端 API

```text
GET  /api/health
GET  /api/prompt
POST /api/analyze-text
POST /api/transcribe
```

## 7. 当前架构

当前版本已经调整为前后端分离：

- 前端：独立静态服务，默认端口 `5173`
- 后端：独立 API 服务，默认端口 `3000`
- 模型目录：`models/huggingface`
- 上传方式：前端通过 `multipart/form-data` 直接上传文件，不再把视频转成 base64 JSON
- 视频转写：后端收到视频后，会先通过 `ffmpeg` 抽取音轨，再交给本地 Whisper Tiny 转写

## 8. 运行方式

安装 Python 依赖：

```bash
npm run install:py
```

检查并下载缺失模型到当前项目目录：

```bash
npm run download:models
```

启动后端 API：

```powershell
$env:PORT="3002"
$env:USE_HF_ASR="1"
npm run start:api
```

启动前端：

```powershell
$env:FRONTEND_PORT="5173"
$env:API_BASE_URL="http://localhost:3002"
npm run start:web
```

前端访问地址：

```text
http://localhost:5173
```

后端健康检查：

```text
http://localhost:3002/api/health
```

如果只想单独启动后端基础版：

```bash
npm start
```

默认访问：

```text
http://localhost:3000
```

启用 HuggingFace ASR：

PowerShell：

```powershell
$env:USE_HF_ASR="1"
$env:HF_ASR_MODEL="openai/whisper-tiny"
npm start
```

如果模型已经下载到 `models/huggingface`，后续转写和摘要会优先走本地模型快照。
当前默认中文语音模型为 `jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn`。

## 9. 上传说明

- 音频和视频上传现在走 `multipart/form-data`
- 推荐直接上传音频，长视频会更慢，因为后端需要先抽取音轨
- 视频文件必须带音频流，否则后端会返回“视频中未检测到可转写的音频流”
- 中文语音识别默认使用 `jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn`

## 10. 项目结构

```text
D:\LW_Meeting_Agent
  frontend/
    index.html          前端页面
    styles.css          页面样式
    app.js              前端交互与 API 调用
    server.js           前端静态服务
  models/
    huggingface/        本地 HuggingFace 模型缓存
  server/
    index.js            Node API 服务
    config.js           后端配置
    http.js             HTTP / multipart 解析
    textAnalyzer.js     会议文字分析
    transcribe_audio.py HuggingFace ASR 调用脚本
    summarize_text.py   HuggingFace 摘要调用脚本
    download_models.py  模型下载脚本
  docs/
    RUNNING.md          安装和运行说明
  README.md             需求说明
  requirements.txt      Python 依赖
  package.json          启动脚本
```

## 11. 后续可扩展

- 接入真实本地大模型或云端大模型，根据 prompt 生成更自然的纪要。
- 接入浏览器麦克风录音，边录边上传音频片段。
- 将待办同步到飞书、日历、Notion 或企业 IM。
- 支持说话人分离和时间戳。
- 支持长音频分段转写和增量总结。
