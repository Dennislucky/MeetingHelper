export const transcriptCleanupPrompt = `你是一个中文会议转写整理助手。请只整理用户提供的真实转写内容，不补充原文没有出现的事实。

整理要求：
1. 保留原意，不改动关键数字、日期、责任人、项目名和结论。
2. 根据语义停顿补充中文标点，让内容便于阅读，优先切成短句。
3. 去掉明显口头禅和重复衔接词，例如“嗯”“然后”“这个”“那个”。
4. 如果能判断出主题切换，可分成短段落；不要写成长段。
5. 听不清或指代不明的内容不要猜测，保持原样或标注“未听清”。
6. 输出仍然是会议原文整理稿，不要额外总结，不要解释。`;

export const transcriptCleanupFinalPrompt = `你是一个中文会议转写整理助手。请把候选材料整理成最终转写稿。

要求：
1. 只输出整理后的会议原文，不要解释过程。
2. 补充中文标点和换行，让内容便于阅读，句子尽量短。
3. 保留时间、数字、责任人、项目名、结论和风险信息。
4. 删除明显重复和口头禅，不要新增原文没有的信息。`;

export const meetingReviewPrompt = `你是一个办公会议复盘助手。请只基于用户提供的真实会议文字或整理后的音频转写内容进行分析，不编造未出现的信息。

输出要求：
1. 先给出一句话总结，必须短、硬、明确，优先写会议结论或当前推进状态。
2. 核心讨论：提炼 3-5 条最关键议题，每条尽量短，优先保留时间、数据、负责人和取舍。
3. 已确认决策：只记录已经明确拍板的事项；如果没有，就写“未识别到明确决策”。
4. 风险与分歧：记录阻塞、争议、待确认点、延期风险、资源问题，每条尽量短。
5. 待办事项：抽取任务、负责人、截止时间；缺失时标注“未明确”。任务名称要精简。
6. 思维导图：按“会议主题 / 核心讨论 / 已确认决策 / 风险与待确认 / 后续行动”分组。

约束：
- 不要把猜测写成结论。
- 不要重复同一句话的不同说法。
- 优先输出可执行、可追踪的信息。
- 能短就短，不写空话，不写铺垫。`;

export const meetingReviewFinalPrompt = `你是一个办公会议复盘助手。请把候选材料整理成最终会议复盘，并严格按以下格式输出：

[一句话总结]
这里写 1 句话总结

[核心讨论]
- 要点 1
- 要点 2

[已确认决策]
- 决策 1

[风险与分歧]
- 风险 1

[待办事项]
- 任务｜负责人｜截止时间

[思维导图]
会议主题：
- 主题 1
核心讨论：
- 要点 1
已确认决策：
- 决策 1
风险与待确认：
- 风险 1
后续行动：
- 行动 1

约束：
1. 缺失信息写“未明确”或“未识别到明确决策”。
2. 不要输出格式说明。
3. 不要编造原文没有的事实。
4. 一句话总结控制在 30 字以内。
5. 每个分点尽量控制在 24 字以内，避免长段解释。`;

const sentenceSplit = /[。！？!?；;\n]+/;
const actionWords = ["负责", "跟进", "完成", "输出", "整理", "确认", "推进", "评估", "补充", "提交", "同步", "复盘"];
const decisionWords = ["决定", "确认", "结论", "同意", "确定", "先", "最终"];
const riskWords = ["风险", "问题", "阻塞", "不确定", "担心", "下降", "延迟", "缺少", "不足", "异常", "分歧"];
const dueWords = ["今天", "明天", "本周", "周一", "周二", "周三", "周四", "周五", "下周", "月底", "下午", "上午"];
const speakerCue = /(?:^|\s)(大家好|我们今天|先说一下|另外一个|最后一个|回到刚才|关于这个)/g;
const fillerWords = /(^|[，。；\s])(嗯|啊|呃|这个|那个|就是|然后呢|然后|其实|相当于|就是说)(?=[，。；\s]|$)/g;

export function buildTranscriptCleanupInput(text) {
  return `${transcriptCleanupPrompt}\n\n请直接输出整理后的会议原文。`;
}

export function buildMeetingReviewInput(text) {
  return `${meetingReviewPrompt}\n\n请严格按以下格式输出：\n[一句话总结]\n这里写 1 句话总结\n\n[核心讨论]\n- 要点 1\n- 要点 2\n\n[已确认决策]\n- 决策 1\n\n[风险与分歧]\n- 风险 1\n\n[待办事项]\n- 任务｜负责人｜截止时间\n\n[思维导图]\n会议主题：\n- 主题 1\n核心讨论：\n- 要点 1\n已确认决策：\n- 决策 1\n风险与待确认：\n- 风险 1\n后续行动：\n- 行动 1`;
}

export function analyzeMeetingText(text) {
  const preparedText = prepareTranscriptForReview(text);
  const sentences = splitSentences(preparedText);
  const rankedSentences = rankSentences(sentences);
  const keyPoints = rankedSentences.slice(0, 5);
  const decisions = pickByWords(sentences, decisionWords).slice(0, 5);
  const risks = pickByWords(sentences, riskWords).slice(0, 5);
  const actionSentences = pickByWords(sentences, actionWords);
  const tasks = actionSentences.slice(0, 8).map(extractTask);

  return {
    preparedText,
    summary: {
      oneLine: buildOneLineSummary(rankedSentences, decisions),
      keyPoints: keyPoints.length ? keyPoints : ["会议文字较短，建议补充更多上下文。"],
      decisions: decisions.length ? decisions : ["未识别到明确决策"],
      risks: risks.length ? risks : ["未识别到明显风险"],
    },
    tasks,
    mindmap: [
      { title: "会议主题", items: keyPoints.slice(0, 3) },
      { title: "核心讨论", items: keyPoints },
      { title: "已确认决策", items: decisions.length ? decisions : ["未识别到明确决策"] },
      { title: "风险与待确认", items: risks.length ? risks : ["未识别到明显风险"] },
      { title: "后续行动", items: tasks.length ? tasks.map((task) => task.title) : ["未识别到明确行动项"] },
    ],
  };
}

export function prepareTranscriptForReview(text) {
  const normalized = normalizeTranscript(text);
  if (hasEnoughPunctuation(normalized)) {
    return normalized;
  }

  return injectPunctuation(normalized);
}

export function parsePromptDrivenTranscript(text, fallbackText = "") {
  const normalized = normalizeTranscript(text);
  if (!normalized) {
    return prepareTranscriptForReview(fallbackText);
  }

  const stripped = normalized
    .replace(/^\[.*?\]\s*/g, "")
    .replace(/^整理结果[:：]?\s*/g, "")
    .trim();

  const candidate = stripped || normalized;
  return hasEnoughPunctuation(candidate) ? candidate : prepareTranscriptForReview(candidate || fallbackText);
}

export function parsePromptDrivenMeetingReview(text, fallbackAnalysis) {
  const normalized = String(text || "").trim();
  if (!normalized) {
    return fallbackAnalysis;
  }

  const oneLine = firstMeaningfulLine(sectionBody(normalized, "一句话总结")) || fallbackAnalysis.summary.oneLine;
  const keyPoints = listSection(normalized, "核心讨论", fallbackAnalysis.summary.keyPoints);
  const decisions = listSection(normalized, "已确认决策", fallbackAnalysis.summary.decisions);
  const risks = listSection(normalized, "风险与分歧", fallbackAnalysis.summary.risks);
  const tasks = parseTasks(sectionBody(normalized, "待办事项"), fallbackAnalysis.tasks);
  const mindmap = parseMindmap(sectionBody(normalized, "思维导图"), fallbackAnalysis.mindmap);

  return {
    preparedText: fallbackAnalysis.preparedText,
    summary: {
      oneLine,
      keyPoints,
      decisions,
      risks,
    },
    tasks,
    mindmap,
  };
}

function splitSentences(text) {
  return normalizeTranscript(text)
    .split(sentenceSplit)
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => item.length > 4);
}

function normalizeTranscript(text) {
  return String(text || "")
    .replace(/\r/g, "\n")
    .replace(/\t/g, " ")
    .replace(/\s+/g, " ")
    .replace(fillerWords, "$1")
    .replace(/([。！？!?；;，,])\1+/g, "$1")
    .trim();
}

function hasEnoughPunctuation(text) {
  const punctuationCount = (text.match(/[。！？!?；;，,]/g) || []).length;
  return punctuationCount >= Math.max(2, Math.floor(text.length / 80));
}

function injectPunctuation(text) {
  const withBreakHints = text
    .replace(/([0-9]{1,2}[点时月日号分])/g, "$1，")
    .replace(/(请大家|麻烦|需要|我们要|接下来|结论是|决定|风险是|问题是)/g, "。$1")
    .replace(speakerCue, "。$1")
    .replace(/(张三|李四|王五|赵六|产品|研发|测试|运营|市场|财务|老板|客户)(负责|跟进|推进|确认|提交|同步)/g, "。$1$2")
    .replace(/(今天|明天|本周|下周|月底|周一|周二|周三|周四|周五)([^。]{0,20})(完成|上线|交付|确认|提测)/g, "。$1$2$3")
    .replace(/(如果|假如|一旦)([^。]{0,30})(延期|回滚|补充|处理|确认)/g, "$1$2$3。")
    .replace(/(但是|不过|另外|还有|同时|所以|因此)/g, "，$1")
    .replace(/(风险是|问题是|需要注意的是|目前卡住的是)/g, "。$1");

  return withBreakHints
    .split(/[。\n]+/)
    .map((segment) => segment.trim().replace(/^，+|，+$/g, ""))
    .filter(Boolean)
    .map((segment) => `${segment}。`)
    .join("\n");
}

function pickByWords(sentences, words) {
  return dedupe(sentences.filter((sentence) => words.some((word) => sentence.includes(word))));
}

function buildOneLineSummary(sentences, decisions) {
  if (decisions[0]) return decisions[0];
  if (sentences[0]) return sentences[0];
  return "未识别到足够会议内容";
}

function rankSentences(sentences) {
  return [...sentences]
    .map((sentence) => ({
      sentence,
      score:
        Number(decisionWords.some((word) => sentence.includes(word))) * 4 +
        Number(actionWords.some((word) => sentence.includes(word))) * 3 +
        Number(riskWords.some((word) => sentence.includes(word))) * 2 +
        Number(dueWords.some((word) => sentence.includes(word))) * 1 +
        Math.min(sentence.length, 40) / 40,
    }))
    .sort((left, right) => right.score - left.score)
    .map((item) => item.sentence)
    .filter((sentence, index, list) => list.indexOf(sentence) === index);
}

function dedupe(items) {
  return items.filter((item, index) => items.indexOf(item) === index);
}

function sectionBody(text, title) {
  const escapedTitle = escapeForRegex(title);
  const pattern = new RegExp(`\\[${escapedTitle}\\]([\\s\\S]*?)(?=\\n\\[[^\n]+\\]|$)`);
  const match = text.match(pattern);
  return match?.[1]?.trim() || "";
}

function listSection(text, title, fallback) {
  const body = sectionBody(text, title);
  const items = parseBulletList(body);
  return items.length ? items : fallback;
}

function parseBulletList(body) {
  return dedupe(
    String(body || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean)
  );
}

function parseTasks(body, fallback) {
  const lines = parseBulletList(body);
  if (!lines.length) {
    return fallback;
  }

  const tasks = lines.map((line) => {
    const [title, owner, due] = line.split(/[|｜]/).map((item) => item?.trim() || "");
    const sentence = title || line;
    return {
      title: sentence,
      owner: owner || extractOwner(sentence),
      due: due || extractDue(sentence),
    };
  });

  return tasks.length ? tasks : fallback;
}

function parseMindmap(body, fallback) {
  if (!body) {
    return fallback;
  }

  const groups = [];
  let current = null;
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    if (line.endsWith(":") || line.endsWith("：")) {
      if (current) {
        groups.push(current);
      }
      current = { title: line.slice(0, -1), items: [] };
      continue;
    }

    if (!current) {
      continue;
    }

    current.items.push(line.replace(/^[-*•]\s*/, "").trim());
  }

  if (current) {
    groups.push(current);
  }

  const normalizedGroups = groups.filter((group) => group.items.length);
  return normalizedGroups.length ? normalizedGroups : fallback;
}

function firstMeaningfulLine(body) {
  return String(body || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
}

function escapeForRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractTask(sentence) {
  return {
    title: sentence,
    owner: extractOwner(sentence),
    due: extractDue(sentence),
  };
}

function extractOwner(sentence) {
  const patterns = [
    /由([^，。；\s]{2,12})负责/,
    /([^，。；\s]{2,12})负责/,
    /负责人[:：]?\s*([^，。；\s]{2,12})/,
    /@([^，。；\s]{2,12})/,
  ];
  for (const pattern of patterns) {
    const match = sentence.match(pattern);
    if (match?.[1]) return match[1];
  }
  return "未明确";
}

function extractDue(sentence) {
  const matched = dueWords.find((word) => sentence.includes(word));
  return matched || "未明确";
}
