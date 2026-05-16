import json
import os
import re
import sys

from model_utils import ensure_model_root, resolve_model_source


def configure_stdio():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def chunk_text(text: str, chunk_size: int = 900):
    cleaned = normalize_text(text)
    if len(cleaned) <= chunk_size:
        return [cleaned]
    return [cleaned[i : i + chunk_size] for i in range(0, len(cleaned), chunk_size)]


def run_summary_pipeline(summarizer, text: str):
    parts = []
    for chunk in chunk_text(text):
        if not chunk:
            continue
        result = summarizer(chunk, max_length=96, min_length=24, do_sample=False)
        parts.append(result[0]["summary_text"].strip())

    merged = normalize_text(" ".join(parts))
    if len(parts) > 1 and merged:
        final = summarizer(merged, max_length=96, min_length=24, do_sample=False)
        merged = final[0]["summary_text"].strip()

    return merged


def run_prompt_pipeline(generator, prompt: str, text: str, final_prompt: str):
    parts = []
    for chunk in chunk_text(text, 700):
        if not chunk:
            continue

        composed = f"{prompt}\n\n原文片段：\n{chunk}"
        result = generator(composed, max_new_tokens=220, do_sample=False)
        generated_text = normalize_text(result[0].get("generated_text", ""))
        if generated_text:
            parts.append(generated_text)

    merged = "\n".join(parts).strip()
    if len(parts) > 1 and final_prompt:
        final_input = f"{final_prompt}\n\n候选材料：\n{merged}"
        final_result = generator(final_input, max_new_tokens=320, do_sample=False)
        merged = normalize_text(final_result[0].get("generated_text", merged))

    return merged


def main():
    ensure_model_root()
    text = normalize_text(os.environ.get("HF_SUMMARY_INPUT", ""))
    model_name = os.environ.get("HF_SUMMARY_MODEL", "IDEA-CCNL/Randeng-Pegasus-238M-Summary-Chinese")
    model_source, _ = resolve_model_source(model_name)
    mode = os.environ.get("HF_SUMMARY_MODE", "summary")
    prompt = os.environ.get("HF_SUMMARY_PROMPT", "")
    final_prompt = os.environ.get("HF_SUMMARY_FINAL_PROMPT", "")

    configure_stdio()
    if not text:
        print(json.dumps({"error": "missing text"}, ensure_ascii=False))
        return 1

    try:
        from transformers import pipeline

        if mode == "prompt":
            generator = pipeline("text2text-generation", model=model_source)
            merged = run_prompt_pipeline(generator, prompt, text, final_prompt)
        else:
            summarizer = pipeline("summarization", model=model_source)
            merged = run_summary_pipeline(summarizer, text)

        print(
            json.dumps(
                {"text": merged, "model": model_name, "modelSource": model_source, "mode": mode},
                ensure_ascii=False,
            )
        )
        return 0
    except Exception as exc:
        print(
            json.dumps(
                {
                    "error": "summary failed",
                    "message": str(exc),
                    "model": model_name,
                    "modelSource": model_source,
                    "hint": "确认已安装 transformers/torch，并且 HuggingFace 摘要模型可下载或已缓存。",
                },
                ensure_ascii=False,
            ),
            file=sys.stderr,
        )
        return 2


if __name__ == "__main__":
    raise SystemExit(main())