#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 6 (Helper): Set GEMINI_API_KEY, MERCADOPAGO_ACCESS_TOKEN, and optional
# PRICECHARTING_API_KEY directly on Cloud Run in ~5 seconds (no rebuild needed!).
#
# Usage:
#   ./deploy/06-set-api-keys.sh <GEMINI_API_KEY> [MERCADOPAGO_ACCESS_TOKEN] [PRICECHARTING_API_KEY]
# ==============================================================================

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <GEMINI_API_KEY> [MERCADOPAGO_ACCESS_TOKEN] [PRICECHARTING_API_KEY]"
  echo "  - Gemini key: https://aistudio.google.com/apikey"
  echo "  - MercadoPago Chile Access Token: https://www.mercadopago.cl/developers/panel/app"
  exit 1
fi

GEMINI_KEY="$1"
MP_TOKEN="${2:-}"
PRICECHARTING_KEY="${3:-}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

if [[ -f "${ROOT_DIR}/.env.local" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env.local"
  set +a
fi

PROJECT_ID="${PROJECT_ID:-${NEXT_PUBLIC_FIREBASE_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-maso-games-marketplace}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

ENV_STRING="GEMINI_API_KEY=${GEMINI_KEY}"
if [[ -n "${MP_TOKEN}" ]]; then
  ENV_STRING="${ENV_STRING},MERCADOPAGO_ACCESS_TOKEN=${MP_TOKEN}"
fi
if [[ -n "${PRICECHARTING_KEY}" ]]; then
  ENV_STRING="${ENV_STRING},PRICECHARTING_API_KEY=${PRICECHARTING_KEY}"
fi

echo "==> Updating runtime env vars on Cloud Run service '${SERVICE_NAME}' (${REGION})..."
gcloud run services update "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --update-env-vars="${ENV_STRING}"

echo ""
echo "✅ Updated Cloud Run service '${SERVICE_NAME}' with runtime secrets!"
