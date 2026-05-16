import json
import os
from huggingface_hub import snapshot_download

from model_utils import HF_CACHE_DIR, MODEL_ROOT, ensure_model_root, model_is_downloaded


def main():
    cache_dir = ensure_model_root()

    asr_model = os.environ.get("HF_ASR_MODEL", "jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn")
    summary_model = os.environ.get("HF_SUMMARY_MODEL", "IDEA-CCNL/Randeng-Pegasus-238M-Summary-Chinese")
    downloaded_now = []

    for model_id in (asr_model, summary_model):
        if model_is_downloaded(model_id):
            continue
        download_model_snapshot(model_id, cache_dir)
        downloaded_now.append(model_id)

    print(
        json.dumps(
            {
                "ok": True,
                "projectModelDir": str(MODEL_ROOT),
                "cacheDir": str(cache_dir),
                "asrModel": asr_model,
                "summaryModel": summary_model,
                "downloadedNow": downloaded_now,
                "alreadyPresent": [model_id for model_id in (asr_model, summary_model) if model_id not in downloaded_now],
            },
            ensure_ascii=False,
        )
    )
def download_model_snapshot(model_id, cache_dir):
    try:
        snapshot_download(repo_id=model_id, cache_dir=str(cache_dir))
    except OSError as exc:
        if "Consistency check failed" not in str(exc):
            raise

        snapshot_download(
            repo_id=model_id,
            cache_dir=str(cache_dir),
            force_download=True,
            resume_download=False,
        )


if __name__ == "__main__":
    main()