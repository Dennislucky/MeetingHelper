import { summaryEnabled, summaryModel } from "../config.js";
import {
  analyzeMeetingText,
  buildMeetingReviewInput,
  meetingReviewFinalPrompt,
  meetingReviewPrompt,
  parsePromptDrivenMeetingReview,
  transcriptCleanupFinalPrompt,
  transcriptCleanupPrompt,
} from "../textAnalyzer.js";
import { runPythonJsonScript } from "./pythonRunner.js";

export { meetingReviewPrompt, meetingReviewFinalPrompt, transcriptCleanupPrompt, transcriptCleanupFinalPrompt };

export async function analyzeMeetingContent(text) {
  const fallbackAnalysis = analyzeMeetingText(text);
  const promptResult = await generatePromptDrivenReview(fallbackAnalysis.preparedText);
  const analysis = promptResult.text
    ? parsePromptDrivenMeetingReview(promptResult.text, fallbackAnalysis)
    : fallbackAnalysis;

  return {
    ...analysis,
    meta: {
      summaryModel: promptResult.model || null,
      summarySource: promptResult.text ? "prompt-model" : "heuristic",
      summaryError: promptResult.error || null,
      preparedTranscript: analysis.preparedText,
      promptPreview: buildMeetingReviewInput(fallbackAnalysis.preparedText),
    },
  };
}

async function generatePromptDrivenReview(text) {
  if (!summaryEnabled) {
    return { text: "", error: "摘要模型未启用" };
  }

  const result = await runPythonJsonScript("summarize_text.py", [], {
    HF_SUMMARY_MODEL: summaryModel,
    HF_SUMMARY_MODE: "prompt",
    HF_SUMMARY_INPUT: text,
    HF_SUMMARY_PROMPT: buildMeetingReviewInput(text),
    HF_SUMMARY_FINAL_PROMPT: meetingReviewFinalPrompt,
  });

  if (!result.ok) {
    return { text: "", model: summaryModel, error: result.error };
  }

  return result.data;
}