import json
import os
import sys

from model_utils import ensure_model_root, resolve_model_source


def configure_stdio():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")


def main():
    configure_stdio()
    if len(sys.argv) < 2:
        print(json.dumps({"error": "missing media path"}, ensure_ascii=False))
        return 1

    media_path = sys.argv[1]
    ensure_model_root()
    model_name = os.environ.get("HF_ASR_MODEL", "jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn")
    model_source, _ = resolve_model_source(model_name)

    try:
        from transformers import pipeline

        asr = pipeline(
            "automatic-speech-recognition",
            model=model_source,
            chunk_length_s=30,
        )
        kwargs = build_generate_kwargs(model_name)
        result = asr(media_path, **kwargs) if kwargs else asr(media_path)
        text = result.get("text", "") if isinstance(result, dict) else str(result)
        print(json.dumps({"text": text, "model": model_name, "modelSource": model_source}, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(
            json.dumps(
                {
                    "error": "ASR failed",
                    "message": str(exc),
                    "model": model_name,
                    "modelSource": model_source,
                    "hint": "确认已安装 transformers/torch，并且 HuggingFace 模型可下载或已缓存；视频文件还需要 ffmpeg 支持。",
                },
                ensure_ascii=False,
            ),
            file=sys.stderr,
        )
        return 2


def build_generate_kwargs(model_name: str):
    lowered = model_name.lower()
    if "whisper" in lowered:
        return {"language": "zh", "task": "transcribe"}
    return {}


if __name__ == "__main__":
    raise SystemExit(main())
