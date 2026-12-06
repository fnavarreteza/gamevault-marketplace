#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Master Deployment Script for Google Cloud Shell
# Runs Steps 01 -> 04 end-to-end.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=============================================================================="
echo "  Maso games Marketplace — Automated Google Cloud Shell Deployment"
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

  read -rp "Enter Custom Domain for HTTPS Load Balancer + Cloud Armor (leave blank for IP-only HTTP): " INPUT_DOMAIN
  CUSTOM_DOMAIN="${INPUT_DOMAIN:-}"

  cat > "${SCRIPT_DIR}/config.env" <<EOF
PROJECT_ID="${PROJECT_ID}"
REGION="${REGION}"
SERVICE_NAME="${SERVICE_NAME}"
AR_REPO="${AR_REPO}"
BILLING_ACCOUNT_ID=""
CUSTOM_DOMAIN="${CUSTOM_DOMAIN}"
EOF
  echo "Saved configuration to deploy/config.env"
fi

bash "${SCRIPT_DIR}/01-setup-gcp.sh"
bash "${SCRIPT_DIR}/02-setup-firebase.sh"
bash "${SCRIPT_DIR}/03-seed-data.sh"
bash "${SCRIPT_DIR}/04-build-and-deploy.sh"
bash "${SCRIPT_DIR}/07-setup-lb-cloud-armor.sh"
if [[ -n "${CUSTOM_DOMAIN:-}" ]]; then
  bash "${SCRIPT_DIR}/08-setup-cloud-dns.sh" "${CUSTOM_DOMAIN}"
fi
bash "${SCRIPT_DIR}/09-verify-readiness.sh" "${CUSTOM_DOMAIN:-}" || true
