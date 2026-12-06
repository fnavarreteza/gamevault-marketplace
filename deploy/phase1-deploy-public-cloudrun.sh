#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PHASE 1: Deploy Application & Leave It Ready Publicly on Cloud Run
#
# What this phase does:
#   1. Prompts/loads deploy/config.env
#   2. Provisions GCP project, APIs, least-privilege SAs, Firestore Native DB,
#      and Artifact Registry (2-image free-tier cleanup policy)
#   3. Configures Firebase Web App, .env.local, Firestore & Storage rules/indexes
#   4. Seeds sample catalog listings into Firestore
#   5. Builds container via Cloud Build & deploys to Cloud Run (scale-to-zero)
#   6. Ensures public ingress (--ingress=all) so the app is immediately usable
#
# Usage:
#   ./deploy/phase1-deploy-public-cloudrun.sh
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=============================================================================="
echo "  PHASE 1 — Deploy Maso games Publicly on Google Cloud Run (Scale-to-Zero)"
echo "=============================================================================="

if [[ ! -f "${SCRIPT_DIR}/config.env" ]]; then
  DEFAULT_PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
  read -rp "Enter Google Cloud Project ID [${DEFAULT_PROJECT:-maso-games-prod}]: " INPUT_PROJECT
  PROJECT_ID="${INPUT_PROJECT:-${DEFAULT_PROJECT:-maso-games-prod}}"

  read -rp "Enter Google Cloud Region [us-central1]: " INPUT_REGION
  REGION="${INPUT_REGION:-us-central1}"

  read -rp "Enter Cloud Run Service Name [maso-games-marketplace]: " INPUT_SERVICE
  SERVICE_NAME="${INPUT_SERVICE:-maso-games-marketplace}"

  read -rp "Enter Artifact Registry Repo Name [maso-games-repo]: " INPUT_REPO
  AR_REPO="${INPUT_REPO:-maso-games-repo}"

  cat > "${SCRIPT_DIR}/config.env" <<EOF
PROJECT_ID="${PROJECT_ID}"
REGION="${REGION}"
SERVICE_NAME="${SERVICE_NAME}"
AR_REPO="${AR_REPO}"
BILLING_ACCOUNT_ID=""
CUSTOM_DOMAIN=""
EOF
  echo "Saved configuration to deploy/config.env"
fi

# shellcheck disable=SC1091
source "${SCRIPT_DIR}/config.env"

PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-maso-games-marketplace}"

bash "${SCRIPT_DIR}/01-setup-gcp.sh"
bash "${SCRIPT_DIR}/02-setup-firebase.sh"
bash "${SCRIPT_DIR}/03-seed-data.sh"
bash "${SCRIPT_DIR}/04-build-and-deploy.sh"

echo "==> Ensuring Cloud Run service '${SERVICE_NAME}' is publicly reachable (--ingress=all)..."
gcloud run services update "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --ingress=all >/dev/null

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(status.url)')"

echo "==> Verifying public /api/health endpoint..."
curl -fsS --max-time 10 "${SERVICE_URL}/api/health"
echo ""

echo ""
echo "=============================================================================="
echo "✅ PHASE 1 COMPLETE — APP IS LIVE PUBLICLY ON CLOUD RUN!"
echo "   Public URL:    ${SERVICE_URL}/es"
echo "   Admin Portal:  ${SERVICE_URL}/es/admin"
echo "   Mobile Scan:   ${SERVICE_URL}/es/admin/mobile"
echo ""
echo "👉 Recommended quick setup before going live with customers:"
echo "   1. Enable Email/Password & Google Sign-In in Firebase Console:"
echo "      https://console.firebase.google.com/project/${PROJECT_ID}/authentication/providers"
echo "   2. Set runtime API keys (Gemini, MercadoPago, optional Resend):"
echo "      ./deploy/06-set-api-keys.sh <GEMINI_KEY> <MERCADOPAGO_TOKEN>"
echo "   3. Sign in once on the site, then promote your account to admin:"
echo "      ./deploy/05-promote-admin.sh your-email@example.com"
echo ""
echo "👉 When ready for a custom domain + Regional Load Balancer + Cloud Armor:"
echo "   ./deploy/phase2-regional-lb-domain-armor.sh tudominio.cl"
echo "=============================================================================="
