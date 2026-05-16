import { join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

export const rootDir = normalize(join(__dirname, ".."));
export const uploadDir = join(rootDir, "uploads");
export const modelRootDir = join(rootDir, "models");
export const modelCacheDir = join(modelRootDir, "huggingface");
export const port = Number(process.env.PORT || 3000);
export const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
export const asrEnabled = process.env.USE_HF_ASR === "1";
export const summaryEnabled = process.env.USE_HF_SUMMARY !== "0";
export const asrModel = process.env.HF_ASR_MODEL || "jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn";
export const summaryModel = process.env.HF_SUMMARY_MODEL || "IDEA-CCNL/Randeng-Pegasus-238M-Summary-Chinese";

export function getModelStatus() {
	const asrDir = join(modelCacheDir, toCacheDirName(asrModel));
	const summaryDir = join(modelCacheDir, toCacheDirName(summaryModel));

	return {
		rootDir: modelRootDir,
		cacheDir: modelCacheDir,
		asr: {
			modelId: asrModel,
			localPath: asrDir,
			downloaded: hasModelSnapshot(asrDir),
		},
		summary: {
			modelId: summaryModel,
			localPath: summaryDir,
			downloaded: hasModelSnapshot(summaryDir),
		},
	};
}

function toCacheDirName(modelId) {
	return `models--${modelId.replaceAll("/", "--")}`;
}

function hasModelSnapshot(modelDir) {
	return existsSync(join(modelDir, "snapshots")) || existsSync(join(modelDir, "refs"));
}