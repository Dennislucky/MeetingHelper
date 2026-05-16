# 视频会议助手运行说明

## 当前版本说明

本版本聚焦会议文字和音频，不做视频画面识别。

你可以：

- 上传音频或视频文件，尝试后端 ASR 转写。
- 粘贴真实会议转写文本。
- 生成结构化纪要、待办事项和思维导图。

## 必需环境

```bash
node -v
```

推荐 Node.js 18+。

当前 Node 侧不依赖额外 npm 包。

Python 依赖安装：

```bash
npm run install:py
```

如果需要转写视频，请确认本机存在：

```bash
ffmpeg -version
ffprobe -version
```

## 下载本地模型

模型会下载到当前项目目录：

```text
models/huggingface
```

执行：

```bash
npm run download:models
```

脚本会先检查当前目录下是否已有目标模型；已存在则跳过，不会重复下载。

## 启动前后端分离版本

启动后端：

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

访问：

```text
前端：http://localhost:5173
后端：http://localhost:3002/api/health
```

## 启动基础版

基础版不启用 ASR，适合直接粘贴真实会议文字分析：

```bash
npm start
```

访问：

```text
http://localhost:3000
```

## 启用 HuggingFace ASR

如果要让后端转写音频，需要 Python 环境中有：

```bash
python --version
python -c "import transformers, torch; print(transformers.__version__, torch.__version__)"
```

启动方式：

```powershell
$env:USE_HF_ASR="1"
$env:HF_ASR_MODEL="jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn"
npm start
```

首次使用模型可能需要联网下载 HuggingFace 模型文件。

说明：默认 ASR 已切换为中文语音模型 `jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn`，模型文件会下载到当前项目目录。

如果模型已经下载到当前项目目录，后续会优先使用本地模型快照。

如果上传视频文件或某些音频格式，还需要安装 ffmpeg，并确保命令可用：

```bash
ffmpeg -version
```

## API

### 健康检查

```text
GET /api/health
```

### 获取会议复盘 Prompt

```text
GET /api/prompt
```

### 分析真实会议文字

```text
POST /api/analyze-text
Content-Type: application/json

{
  "text": "真实会议转写内容..."
}
```

### 上传音频或视频转写

```text
POST /api/transcribe
Content-Type: multipart/form-data

form field: media=<binary file>
```

说明：

- 前端不再把视频转成 base64 JSON
- 上传视频后，后端会先提取音轨，再调用本地中文 ASR 模型处理
- 如果视频没有音频流，接口会明确返回错误信息

## 验收

1. 打开页面后，左侧应展示音频/视频输入和会议文字输入。
2. 右侧应展示可折叠分析面板。
3. 粘贴真实会议文字后，点击“分析会议文字”，右侧应生成纪要、待办和思维导图。
4. 上传带音轨的视频或音频文件后，点击“后端转写音频”应返回真实转写结果。
5. 未启用 ASR 时，点击“后端转写音频”应明确提示 ASR 未启用，而不是返回虚假转写。
