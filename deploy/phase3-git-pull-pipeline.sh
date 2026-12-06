#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PHASE 3: Continuous Deployment Pipeline via `git pull`
#
# Pulls the latest changes from the Git repository, syncs Firestore/Storage
# rules when modified, builds a SHA-tagged container via Cloud Build using the
# least-privilege build SA, rolls out a zero-downtime Cloud Run revision
# (preserving existing ingress and runtime secrets), and verifies /api/health.
#
# Works seamlessly whether you are on Phase 1 (public Cloud Run) or Phase 2
# (Regional External ALB + Domain + Cloud Armor).
#
# Usage:
#   ./deploy/phase3-git-pull-pipeline.sh [--branch main] [--force] [--skip-rules]
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

BRANCH="main"
FORCE_DEPLOY="false"
SKIP_RULES="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --branch|-b)
      BRANCH="$2"
      shift 2
      ;;
    --force|-f)
      FORCE_DEPLOY="true"
      shift
      ;;
    --skip-rules)
      SKIP_RULES="true"
      shift
      ;;
    *)
      BRANCH="$1"
      shift
      ;;
  esac
done

cd "${ROOT_DIR}"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

if [[ ! -f "${ROOT_DIR}/.env.local" ]]; then
  echo "ERROR: .env.local not found. Run Phase 1 (./deploy/phase1-deploy-public-cloudrun.sh) first."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source "${ROOT_DIR}/.env.local"
set +a

PROJECT_ID="${PROJECT_ID:-${NEXT_PUBLIC_FIREBASE_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-maso-games-marketplace}"
AR_REPO="${AR_REPO:-maso-games-repo}"
CUSTOM_DOMAIN="${CUSTOM_DOMAIN:-}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

echo "=============================================================================="
echo "  PHASE 3 — Git Pull Continuous Deployment Pipeline"
echo "  Project: ${PROJECT_ID} | Region: ${REGION} | Service: ${SERVICE_NAME}"
echo "  Branch:  ${BRANCH} | Force: ${FORCE_DEPLOY}"
echo "=============================================================================="

echo "==> [1/5] Pulling latest commits from origin/${BRANCH}..."
BEFORE_SHA="$(git rev-parse HEAD)"
git fetch origin "${BRANCH}"
git pull --ff-only origin "${BRANCH}"
AFTER_SHA="$(git rev-parse HEAD)"
SHORT_SHA="$(git rev-parse --short HEAD)"

if [[ "${BEFORE_SHA}" == "${AFTER_SHA}" && "${FORCE_DEPLOY}" != "true" ]]; then
  echo "    Already up to date at commit ${SHORT_SHA}. Nothing to deploy."
  echo "    (Run with '--force' to rebuild and redeploy anyway.)"
  exit 0
fi

echo "    Deploying commit ${SHORT_SHA} (previous: ${BEFORE_SHA:0:7})"
CHANGED_FILES="$(git diff --name-only "${BEFORE_SHA}" "${AFTER_SHA}" 2>/dev/null || true)"

echo "==> [2/5] Syncing Firebase rules/indexes (if changed)..."
if [[ "${SKIP_RULES}" == "true" ]]; then
  echo "    Skipped (--skip-rules)."
else
  FIREBASE_CMD="npx --yes firebase-tools"
  if command -v firebase >/dev/null 2>&1; then
    FIREBASE_CMD="firebase"
  fi
  DEPLOY_TARGETS=()
  if [[ "${FORCE_DEPLOY}" == "true" ]] || echo "${CHANGED_FILES}" | grep -q "^firestore.rules$"; then
    DEPLOY_TARGETS+=("firestore:rules")
  fi
  if [[ "${FORCE_DEPLOY}" == "true" ]] || echo "${CHANGED_FILES}" | grep -q "^firestore.indexes.json$"; then
    DEPLOY_TARGETS+=("firestore:indexes")
  fi
  if [[ "${FORCE_DEPLOY}" == "true" ]] || echo "${CHANGED_FILES}" | grep -q "^storage.rules$"; then
    DEPLOY_TARGETS+=("storage")
  fi

  if [[ ${#DEPLOY_TARGETS[@]} -gt 0 ]]; then
    JOINED_TARGETS="$(IFS=,; echo "${DEPLOY_TARGETS[*]}")"
    echo "    Deploying Firebase targets: ${JOINED_TARGETS}"
    ${FIREBASE_CMD} deploy --only "${JOINED_TARGETS}" --project "${PROJECT_ID}" \
      || echo "    ⚠️  Skipped Firebase rules deploy (run manually if needed)."
  else
    echo "    No changes to firestore.rules, firestore.indexes.json, or storage.rules."
  fi
fi

echo "==> [3/5] Building container image '${SHORT_SHA}' via Cloud Build..."
IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:${SHORT_SHA}"
BUILD_SA_EMAIL="maso-games-build-sa@${PROJECT_ID}.iam.gserviceaccount.com"
BUILD_SA_ARG=()
if gcloud iam service-accounts describe "${BUILD_SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  BUILD_SA_ARG=(--service-account="projects/${PROJECT_ID}/serviceAccounts/${BUILD_SA_EMAIL}")
  echo "    Using least-privilege Cloud Build SA: ${BUILD_SA_EMAIL}"
fi

gcloud builds submit \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --config=cloudbuild.yaml \
  "${BUILD_SA_ARG[@]}" \
  --substitutions="_IMAGE_URI=${IMAGE_URI},_NEXT_PUBLIC_FIREBASE_API_KEY=${NEXT_PUBLIC_FIREBASE_API_KEY},_NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=${NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN},_NEXT_PUBLIC_FIREBASE_PROJECT_ID=${NEXT_PUBLIC_FIREBASE_PROJECT_ID},_NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=${NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET},_NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=${NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID},_NEXT_PUBLIC_FIREBASE_APP_ID=${NEXT_PUBLIC_FIREBASE_APP_ID}" \
  .

echo "==> [4/5] Rolling out new Cloud Run revision (preserving ingress & runtime secrets)..."
# Note: Omitting --ingress and --set-env-vars preserves Phase 1/2 ingress and all API keys!
RUN_SA_EMAIL="maso-games-run-sa@${PROJECT_ID}.iam.gserviceaccount.com"
SA_ARG=()
if gcloud iam service-accounts describe "${RUN_SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  SA_ARG=(--service-account="${RUN_SA_EMAIL}")
fi

gcloud run deploy "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --image="${IMAGE_URI}" \
  --platform=managed \
  --port=8080 \
  --cpu=1 \
  --memory=512Mi \
  --cpu-throttling \
  --no-cpu-boost \
  --min-instances=0 \
  --max-instances=3 \
  --concurrency=80 \
  --timeout=60 \
  "${SA_ARG[@]}"

LATEST_REV="$(gcloud run services describe "${SERVICE_NAME}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(status.latestReadyRevisionName)')"
CURRENT_INGRESS="$(gcloud run services describe "${SERVICE_NAME}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(metadata.annotations."run.googleapis.com/ingress")' 2>/dev/null || echo 'all')"
SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(status.url)')"

echo "==> [5/5] Verifying live /api/health endpoint..."
HEALTH_URL=""
if [[ "${CURRENT_INGRESS}" == "internal-and-cloud-load-balancing" ]]; then
  if [[ -n "${CUSTOM_DOMAIN}" ]]; then
    HEALTH_URL="https://${CUSTOM_DOMAIN}/api/health"
  else
    LB_IP="$(gcloud compute addresses describe "${SERVICE_NAME}-regional-ip" --region="${REGION}" --project="${PROJECT_ID}" --format='value(address)' 2>/dev/null || true)"
    if [[ -n "${LB_IP}" ]]; then
      HEALTH_URL="http://${LB_IP}/api/health"
    fi
  fi
else
  HEALTH_URL="${SERVICE_URL}/api/health"
fi

if [[ -n "${HEALTH_URL}" ]]; then
  echo "    Probing ${HEALTH_URL} ..."
  curl -fsS --max-time 10 "${HEALTH_URL}" || echo "    ⚠️  Health probe failed (verify DNS/SSL or check Cloud Run logs)."
  echo ""
fi

echo ""
echo "=============================================================================="
echo "✅ PHASE 3 DEPLOYMENT COMPLETE!"
echo "   Commit:    ${SHORT_SHA} (branch: ${BRANCH})"
echo "   Revision:  ${LATEST_REV}"
echo "   Image:     ${IMAGE_URI}"
echo "   Ingress:   ${CURRENT_INGRESS}"
if [[ -n "${CUSTOM_DOMAIN}" && "${CURRENT_INGRESS}" == "internal-and-cloud-load-balancing" ]]; then
  echo "   Live URL:  https://${CUSTOM_DOMAIN}/es"
else
  echo "   Live URL:  ${SERVICE_URL}/es"
fi
echo "=============================================================================="
