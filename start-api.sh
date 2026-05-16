#!/bin/sh
set -eu

echo "[api] Ensuring local HuggingFace models are available..."
python3 server/download_models.py

echo "[api] Starting Node API server..."
exec npm run start:api