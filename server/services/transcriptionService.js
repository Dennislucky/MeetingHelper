import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { asrEnabled, asrModel, summaryEnabled, summaryModel, uploadDir } from "../config.js";
import {
  buildTranscriptCleanupInput,
  parsePromptDrivenTranscript,
  prepareTranscriptForReview,
  transcriptCleanupFinalPrompt,
} from "../textAnalyzer.js";
import { runPythonJsonScript } from "./pythonRunner.js";

export async function transcribeMedia(body) {
  if (!asrEnabled) {
    return {
      text: "",
      message:
        "后端 ASR 未启用。请设置 USE_HF_ASR=1 后重启服务，或直接粘贴真实会议转写文本进行分析。",
    };
  }

  await mkdir(uploadDir, { recursive: true });
  const file = await persistUploadedMedia(body);
  const inputPath = await prepareTranscriptionInput(file);

  const result = await runPythonJsonScript("transcribe_audio.py", [inputPath], {
    HF_ASR_MODEL: asrModel,
  });

  if (!result.ok) {
    return { error: result.error || "ASR 转写失败" };
  }

  const rawText = result.data?.text || "";
  const cleanupResult = await cleanupTranscript(rawText);
  const formattedText = cleanupResult.text || prepareTranscriptForReview(rawText);
  return {
    ...result.data,
    formattedText,
    cleanupSource: cleanupResult.text ? "prompt-model" : "heuristic",
    cleanupError: cleanupResult.error || null,
  };
}

async function cleanupTranscript(text) {
  if (!summaryEnabled || !text) {
    return { text: "", error: summaryEnabled ? "缺少转写文本" : "摘要模型未启用" };
  }

  const result = await runPythonJsonScript("summarize_text.py", [], {
    HF_SUMMARY_MODEL: summaryModel,
    HF_SUMMARY_MODE: "prompt",
    HF_SUMMARY_INPUT: text,
    HF_SUMMARY_PROMPT: buildTranscriptCleanupInput(text),
    HF_SUMMARY_FINAL_PROMPT: transcriptCleanupFinalPrompt,
  });

  if (!result.ok) {
    return { text: "", model: summaryModel, error: result.error };
  }

  return {
    ...result.data,
    text: parsePromptDrivenTranscript(result.data?.text || "", text),
  };
}

async function persistUploadedMedia(body) {
  if (Array.isArray(body)) {
    const mediaPart = body.find((part) => part.name === "media" && part.data?.length);
    if (!mediaPart) {
      throw new Error("缺少上传文件 media");
    }

    const extension = inferExtension(mediaPart.filename, mediaPart.contentType);
    const filePath = join(uploadDir, `${randomUUID()}${extension}`);
    await writeFile(filePath, mediaPart.data);
    return {
      filePath,
      name: mediaPart.filename,
      type: mediaPart.contentType,
    };
  }

  if (!body.dataUrl || typeof body.dataUrl !== "string") {
    throw new Error("缺少音频或视频文件 dataUrl");
  }

  const extension = inferExtension(body.name, body.type);
  const filePath = join(uploadDir, `${randomUUID()}${extension}`);
  const base64 = body.dataUrl.split(",")[1];
  await writeFile(filePath, Buffer.from(base64, "base64"));
  return {
    filePath,
    name: body.name,
    type: body.type,
  };
}

async function prepareTranscriptionInput(file) {
  if (!isVideoFile(file.name, file.type)) {
    return file.filePath;
  }

  const audioPath = join(uploadDir, `${randomUUID()}.wav`);
  await extractAudioTrack(file.filePath, audioPath);
  return audioPath;
}

function extractAudioTrack(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn("ffmpeg", [
      "-y",
      "-i",
      inputPath,
      "-vn",
      "-acodec",
      "pcm_s16le",
      "-ar",
      "16000",
      "-ac",
      "1",
      outputPath,
    ]);

    let stderr = "";
    ffmpeg.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(parseFfmpegError(stderr)));
    });
  });
}

function parseFfmpegError(stderr) {
  const lowered = stderr.toLowerCase();
  if (lowered.includes("does not contain any stream") || lowered.includes("output file #0 does not contain any stream")) {
    return "视频中未检测到可转写的音频流";
  }

  if (lowered.includes("invalid data found")) {
    return "上传文件无法解析，请确认视频未损坏";
  }

  return "视频抽取音频失败";
}

function isVideoFile(name = "", type = "") {
  if (type.startsWith("video/")) {
    return true;
  }

  return [".mp4", ".mov", ".m4v", ".webm", ".avi", ".mkv"].includes(extname(name).toLowerCase());
}

function inferExtension(name = "", type = "") {
  const fromName = extname(name);
  if (fromName) return fromName;
  if (type.includes("webm")) return ".webm";
  if (type.includes("mp4")) return ".mp4";
  if (type.includes("mpeg")) return ".mp3";
  if (type.includes("wav")) return ".wav";
  return ".bin";
}