import os
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_ROOT = PROJECT_ROOT / "models"
HF_CACHE_DIR = MODEL_ROOT / "huggingface"


def ensure_model_root():
    HF_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("HF_HOME", str(HF_CACHE_DIR))
    os.environ.setdefault("TRANSFORMERS_CACHE", str(HF_CACHE_DIR))
    return HF_CACHE_DIR


def cache_dir_for_model(model_id: str) -> Path:
    return HF_CACHE_DIR / f"models--{model_id.replace('/', '--')}"


def model_is_downloaded(model_id: str) -> bool:
    model_dir = cache_dir_for_model(model_id)
    snapshots_dir = model_dir / "snapshots"
    if not snapshots_dir.exists():
        return False

    snapshot_dirs = [path for path in snapshots_dir.iterdir() if path.is_dir()]
    if not snapshot_dirs:
        return False

    for snapshot_dir in snapshot_dirs:
        if has_model_artifacts(snapshot_dir):
            return True

    return False


def resolve_model_source(model_id: str):
    model_dir = cache_dir_for_model(model_id)
    snapshots_dir = model_dir / "snapshots"
    if snapshots_dir.exists():
        snapshot_dirs = sorted([path for path in snapshots_dir.iterdir() if path.is_dir()])
        for snapshot_dir in reversed(snapshot_dirs):
            if has_model_artifacts(snapshot_dir):
                return str(snapshot_dir), True
    return model_id, False


def has_model_artifacts(snapshot_dir: Path) -> bool:
    config_exists = (snapshot_dir / "config.json").exists()
    weight_files = [
        snapshot_dir / "pytorch_model.bin",
        snapshot_dir / "model.safetensors",
        snapshot_dir / "tf_model.h5",
        snapshot_dir / "flax_model.msgpack",
    ]
    return config_exists and any(path.exists() for path in weight_files)