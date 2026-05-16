import { asrEnabled, asrModel, getModelStatus, summaryEnabled, summaryModel } from "../config.js";
import { readJsonBody, readMultipartBody, sendEmpty, sendJson } from "../http.js";
import {
  analyzeMeetingContent,
  meetingReviewFinalPrompt,
  meetingReviewPrompt,
  transcriptCleanupFinalPrompt,
  transcriptCleanupPrompt,
} from "../services/meetingAnalysisService.js";
import { transcribeMedia } from "../services/transcriptionService.js";

export async function handleApiRequest(request, response) {
  const url = new URL(request.url || "/", `http://${request.headers.host}`);

  if (request.method === "OPTIONS") {
    sendEmpty(response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, {
      ok: true,
      asrEnabled,
      asrModel,
      summaryEnabled,
      summaryModel,
      localModels: getModelStatus(),
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/prompt") {
    sendJson(response, {
      prompts: {
        transcriptCleanup: transcriptCleanupPrompt,
        transcriptCleanupFinal: transcriptCleanupFinalPrompt,
        meetingReview: meetingReviewPrompt,
        meetingReviewFinal: meetingReviewFinalPrompt,
      },
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/analyze-text") {
    const body = await readJsonBody(request);
    if (!body.text || typeof body.text !== "string") {
      sendJson(response, { error: "缺少会议文字 text" }, 400);
      return;
    }

    const result = await analyzeMeetingContent(body.text);
    sendJson(response, result, result.error ? 422 : 200);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/transcribe") {
    const contentType = request.headers["content-type"] || "";
    const body = contentType.includes("multipart/form-data")
      ? await readMultipartBody(request)
      : await readJsonBody(request, 80 * 1024 * 1024);
    const result = await transcribeMedia(body);
    sendJson(response, result, result.error ? 422 : 200);
    return;
  }

  sendJson(response, { error: "Not found" }, 404);
}