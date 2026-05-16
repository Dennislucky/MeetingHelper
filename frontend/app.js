const API_BASE = (window.__APP_CONFIG__?.apiBaseUrl || "http://localhost:3000").replace(/\/$/, "");

const mediaFile = document.querySelector("#mediaFile");
const meetingVideo = document.querySelector("#meetingVideo");
const meetingAudio = document.querySelector("#meetingAudio");
const mediaEmpty = document.querySelector("#mediaEmpty");
const transcribeBtn = document.querySelector("#transcribeBtn");
const transcriptInput = document.querySelector("#transcriptInput");
const analyzeBtn = document.querySelector("#analyzeBtn");
const clearBtn = document.querySelector("#clearBtn");
const summaryBox = document.querySelector("#summaryBox");
const tasksBox = document.querySelector("#tasksBox");
const mindmapBox = document.querySelector("#mindmapBox");
const backendStatus = document.querySelector("#backendStatus");
const modelStatus = document.querySelector("#modelStatus");
const collapseBtn = document.querySelector("#collapseBtn");
const collapseLabel = document.querySelector(".collapse-indicator");
const analysisPane = document.querySelector("#analysisPane");
const analysisContent = document.querySelector("#analysisContent");

const MAX_MEDIA_SIZE = 512 * 1024 * 1024;

let selectedFile = null;
let healthState = null;

bootstrap();

async function bootstrap() {
  try {
    healthState = await fetchJson("/api/health");
    backendStatus.textContent = "后端已连接";
    backendStatus.classList.add("ok");
    modelStatus.textContent = buildModelStatusText(healthState.localModels);
    modelStatus.classList.add("ok");
  } catch (error) {
    backendStatus.textContent = "后端未连接";
    backendStatus.classList.add("error");
    modelStatus.textContent = error.message || "模型状态不可用";
    modelStatus.classList.add("error");
  }
}

mediaFile.addEventListener("change", () => {
  selectedFile = mediaFile.files?.[0] || null;
  if (!selectedFile) {
    resetMediaPreview();
    return;
  }

  if (selectedFile.size > MAX_MEDIA_SIZE) {
    transcriptInput.value = `当前文件约 ${formatSize(selectedFile.size)}，超过当前服务端限制。建议控制在 ${formatSize(MAX_MEDIA_SIZE)} 以内，或先导出音频再上传。`;
    resetMediaPreview();
    return;
  }

  const url = URL.createObjectURL(selectedFile);
  if (selectedFile.type.startsWith("audio/")) {
    meetingAudio.src = url;
    meetingAudio.hidden = false;
    meetingVideo.hidden = true;
    meetingVideo.removeAttribute("src");
  } else {
    meetingVideo.src = url;
    meetingVideo.hidden = false;
    meetingAudio.hidden = true;
    meetingAudio.removeAttribute("src");
  }

  mediaEmpty.hidden = true;
  transcribeBtn.disabled = false;
});

transcribeBtn.addEventListener("click", async () => {
  if (!selectedFile) return;

  transcribeBtn.disabled = true;
  transcribeBtn.textContent = "转写中...";
  try {
    const result = await postMedia("/api/transcribe", selectedFile);
    transcriptInput.value = result.formattedText || result.text || result.message || "后端未返回转写文本。";
    modelStatus.textContent = buildModelStatusText(healthState?.localModels, result.cleanupSource || "prompt-model");
  } catch (error) {
    transcriptInput.value = `音频转写失败：${error.message}`;
  } finally {
    transcribeBtn.disabled = false;
    transcribeBtn.textContent = "大模型转写";
  }
});

analyzeBtn.addEventListener("click", async () => {
  const text = transcriptInput.value.trim();
  if (!text) {
    summaryBox.innerHTML = '<p class="empty-text">请先输入内容。</p>';
    return;
  }

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "分析中...";
  try {
    const result = await postJson("/api/analyze-text", { text });
    renderSummary(result.summary);
    renderTasks(result.tasks);
    renderMindmap(result.mindmap);
    modelStatus.textContent = buildModelStatusText(healthState?.localModels, result.meta?.summarySource === "prompt-model" ? "prompt-model" : "heuristic");
  } catch (error) {
    summaryBox.innerHTML = `<p class="empty-text">分析失败：${escapeHtml(error.message)}</p>`;
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "分析会议文字";
  }
});

clearBtn.addEventListener("click", () => {
  transcriptInput.value = "";
  summaryBox.innerHTML = '<p class="empty-text">输入后生成。</p>';
  tasksBox.innerHTML = '<p class="empty-text">识别后显示。</p>';
  mindmapBox.innerHTML = '<p class="empty-text">分析后生成。</p>';
  modelStatus.textContent = buildModelStatusText(healthState?.localModels);
  resetMediaPreview();
});

collapseBtn.addEventListener("click", () => {
  analysisPane.classList.toggle("collapsed");
  const collapsed = analysisPane.classList.contains("collapsed");
  collapseBtn.setAttribute("aria-expanded", String(!collapsed));
  analysisContent.setAttribute("aria-hidden", String(collapsed));
  collapseLabel.textContent = collapsed ? "展开" : "收起";
});

function renderSummary(summary) {
  summaryBox.innerHTML = `
    <article class="summary-item"><strong>一句话总结</strong><p>${escapeHtml(summary.oneLine)}</p></article>
    <article class="summary-item"><strong>核心讨论</strong><ul>${summary.keyPoints.map(toLi).join("")}</ul></article>
    <article class="summary-item"><strong>已确认决策</strong><ul>${summary.decisions.map(toLi).join("")}</ul></article>
    <article class="summary-item"><strong>风险与分歧</strong><ul>${summary.risks.map(toLi).join("")}</ul></article>
  `;
}

function renderTasks(tasks) {
  tasksBox.innerHTML = tasks.length
    ? `<table class="task-table"><thead><tr><th>任务</th><th>负责人</th><th>截止</th></tr></thead><tbody>${tasks
        .map((task) => `<tr><td>${escapeHtml(task.title)}</td><td>${escapeHtml(task.owner)}</td><td>${escapeHtml(task.due)}</td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="empty-text">未识别到明确待办。可在转写中补充“谁负责、何时完成”。</p>';
}

function renderMindmap(mindmap) {
  mindmapBox.innerHTML = mindmap
    .map((group) => `<div class="mindmap-group"><strong>${escapeHtml(group.title)}</strong><ul>${group.items.map(toLi).join("")}</ul></div>`)
    .join("");
}

function resetMediaPreview() {
  selectedFile = null;
  mediaFile.value = "";
  meetingAudio.hidden = true;
  meetingVideo.hidden = true;
  meetingAudio.removeAttribute("src");
  meetingVideo.removeAttribute("src");
  mediaEmpty.hidden = false;
  transcribeBtn.disabled = true;
}

function toLi(text) {
  return `<li>${escapeHtml(text)}</li>`;
}

async function fetchJson(pathname) {
  const response = await fetch(`${API_BASE}${pathname}`);
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

async function postJson(pathname, body) {
  const response = await fetch(`${API_BASE}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || response.status);
  return data;
}

async function postMedia(pathname, file) {
  if (file.size > MAX_MEDIA_SIZE) {
    throw new Error(`文件过大，当前版本建议上传 ${formatSize(MAX_MEDIA_SIZE)} 以内的音频或视频`);
  }

  const formData = new FormData();
  formData.append("media", file, file.name);

  const response = await fetch(`${API_BASE}${pathname}`, {
    method: "POST",
    body: formData,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || response.status);
  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildModelStatusText(localModels, generationSource = "") {
  if (!localModels) {
    return "模型状态不可用";
  }

  const asrState = localModels.asr?.downloaded ? "ASR 已就绪" : "ASR 未下载";
  const summaryState = localModels.summary?.downloaded ? "摘要已就绪" : "摘要未下载";
  const sourceLabel = generationSource
    ? ` | ${generationSource === "prompt-model" ? "Prompt 生成" : generationSource === "heuristic" ? "规则兜底" : "整理完成"}`
    : "";
  return `${asrState} | ${summaryState}${sourceLabel}`;
}

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${bytes} B`;
}
