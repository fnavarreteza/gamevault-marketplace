#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 4: Build Container via Cloud Build & Deploy to Cloud Run (Scale-to-Zero)
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

cd "${ROOT_DIR}"

if [[ ! -f ".env.local" ]]; then
  echo "ERROR: .env.local not found. Run ./deploy/02-setup-firebase.sh first."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env.local
set +a

PROJECT_ID="${PROJECT_ID:-${NEXT_PUBLIC_FIREBASE_PROJECT_ID}}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-maso-games-marketplace}"
AR_REPO="${AR_REPO:-maso-games-repo}"
IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:latest"

echo "==> [0/4] Syncing latest Firestore security rules..."
FIREBASE_CMD="npx --yes firebase-tools"
if command -v firebase >/dev/null 2>&1; then
  FIREBASE_CMD="firebase"
fi
${FIREBASE_CMD} deploy --only firestore:rules --project "${PROJECT_ID}" || echo "    ⚠️  Skipped auto-deploying firestore:rules (run 'firebase deploy --only firestore:rules' manually if needed)."

echo "==> [1/4] Building multi-stage Docker image in Cloud Build..."
BUILD_SA_NAME="maso-games-build-sa"
BUILD_SA_EMAIL="${BUILD_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
BUILD_SA_ARG=()
if gcloud iam service-accounts describe "${BUILD_SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  BUILD_SA_ARG=(--service-account="projects/${PROJECT_ID}/serviceAccounts/${BUILD_SA_EMAIL}")
  echo "    Using dedicated least-privilege Cloud Build SA: ${BUILD_SA_EMAIL}"
fi

gcloud builds submit \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --config=cloudbuild.yaml \
  "${BUILD_SA_ARG[@]}" \
  --substitutions="_IMAGE_URI=${IMAGE_URI},_NEXT_PUBLIC_FIREBASE_API_KEY=${NEXT_PUBLIC_FIREBASE_API_KEY},_NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=${NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN},_NEXT_PUBLIC_FIREBASE_PROJECT_ID=${NEXT_PUBLIC_FIREBASE_PROJECT_ID},_NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=${NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET},_NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=${NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID},_NEXT_PUBLIC_FIREBASE_APP_ID=${NEXT_PUBLIC_FIREBASE_APP_ID}" \
  .

echo "==> [2/4] Deploying '${SERVICE_NAME}' to Cloud Run (scale-to-zero, lowest-cost tier)..."
RUNTIME_ENV_ARGS=()
ENV_PAIRS=()
if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  ENV_PAIRS+=("GEMINI_API_KEY=${GEMINI_API_KEY}")
fi
if [[ -n "${MERCADOPAGO_ACCESS_TOKEN:-}" ]]; then
  ENV_PAIRS+=("MERCADOPAGO_ACCESS_TOKEN=${MERCADOPAGO_ACCESS_TOKEN}")
fi
if [[ -n "${PRICECHARTING_API_KEY:-}" ]]; then
  ENV_PAIRS+=("PRICECHARTING_API_KEY=${PRICECHARTING_API_KEY}")
fi
if [[ -n "${RESEND_API_KEY:-}" ]]; then
  ENV_PAIRS+=("RESEND_API_KEY=${RESEND_API_KEY}")
fi
if [[ -n "${NOTIFICATION_FROM_EMAIL:-}" ]]; then
  ENV_PAIRS+=("NOTIFICATION_FROM_EMAIL=${NOTIFICATION_FROM_EMAIL}")
fi
if [[ ${#ENV_PAIRS[@]} -gt 0 ]]; then
  JOINED_ENV="$(IFS=,; echo "${ENV_PAIRS[*]}")"
  RUNTIME_ENV_ARGS=(--set-env-vars "${JOINED_ENV}")
fi

RUN_SA_NAME="maso-games-run-sa"
RUN_SA_EMAIL="${RUN_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
SA_ARG=()
if gcloud iam service-accounts describe "${RUN_SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  SA_ARG=(--service-account="${RUN_SA_EMAIL}")
  echo "    Using dedicated least-privilege Service Account: ${RUN_SA_EMAIL}"
else
  echo "    ⚠️  Least-privilege SA '${RUN_SA_EMAIL}' not found yet. Run ./deploy/01-setup-gcp.sh to create it."
fi

gcloud run deploy "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --image="${IMAGE_URI}" \
  --region="${REGION}" \
  --platform=managed \
  --allow-unauthenticated \
  --port=8080 \
  --cpu=1 \
  --memory=512Mi \
  --cpu-throttling \
  --no-cpu-boost \
  --min-instances=0 \
  --max-instances=3 \
  --concurrency=80 \
  --timeout=60 \
  "${SA_ARG[@]}" \
  "${RUNTIME_ENV_ARGS[@]}"

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(status.url)')"
SERVICE_HOST="${SERVICE_URL#https://}"

echo "==> [3/4] Authorizing '${SERVICE_HOST}' in Firebase Authentication..."
ACCESS_TOKEN="$(gcloud auth print-access-token)"
CURRENT_DOMAINS="$(curl -fsS \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "x-goog-user-project: ${PROJECT_ID}" \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config" \
  | jq -c '.authorizedDomains // []' 2>/dev/null || echo '[]')"

if echo "${CURRENT_DOMAINS}" | jq -e --arg host "${SERVICE_HOST}" 'index($host) != null' >/dev/null 2>&1; then
  echo "    Domain '${SERVICE_HOST}' is already authorized."
else
  UPDATED_DOMAINS="$(echo "${CURRENT_DOMAINS}" | jq -c --arg host "${SERVICE_HOST}" '. + [$host] | unique')"
  if curl -fsS -X PATCH \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "x-goog-user-project: ${PROJECT_ID}" \
    -H "Content-Type: application/json" \
    -d "{\"authorizedDomains\": ${UPDATED_DOMAINS}}" \
    "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config?updateMask=authorizedDomains" >/dev/null 2>&1; then
    echo "    ✅ Added '${SERVICE_HOST}' to Firebase Authorized Domains."
  else
    echo "    ⚠️  Could not auto-add domain via API. Add '${SERVICE_HOST}' manually in Firebase Console:"
    echo "       https://console.firebase.google.com/project/${PROJECT_ID}/authentication/settings"
  fi
fi

echo "==> [4/4] Verifying health endpoint..."
CURRENT_INGRESS="$(gcloud run services describe "${SERVICE_NAME}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(metadata.annotations."run.googleapis.com/ingress")' 2>/dev/null || echo "all")"
if [[ "${CURRENT_INGRESS}" == "internal-and-cloud-load-balancing" ]]; then
  echo "    Cloud Run ingress is locked behind External Application Load Balancer + Cloud Armor."
  if [[ -n "${CUSTOM_DOMAIN:-}" ]]; then
    curl -fsS "https://${CUSTOM_DOMAIN}/api/health" || echo "    (Verify via https://${CUSTOM_DOMAIN}/api/health once DNS/SSL is active)"
  else
    LB_IP="$(gcloud compute addresses describe "${SERVICE_NAME}-regional-ip" --region="${REGION}" --project="${PROJECT_ID}" --format='value(address)' 2>/dev/null || gcloud compute addresses describe "${SERVICE_NAME}-lb-ip" --global --project="${PROJECT_ID}" --format='value(address)' 2>/dev/null || true)"
    if [[ -n "${LB_IP}" ]]; then
      curl -fsS "http://${LB_IP}/api/health" || echo "    (Verify via http://${LB_IP}/api/health)"
    fi
  fi
else
  curl -fsS "${SERVICE_URL}/api/health"
fi
echo ""

echo ""
echo "=============================================================================="
echo "✅ DEPLOYMENT COMPLETE!"
echo "   Live URL: ${SERVICE_URL}/es"
echo ""
echo "👉 Final 2 manual steps (1 minute):"
echo "   1. Add '${SERVICE_HOST}' to Firebase Authorized Domains (for Google Sign-In):"
echo "      https://console.firebase.google.com/project/${PROJECT_ID}/authentication/settings"
echo "   2. Sign in on the site once, then promote your account to admin:"
echo "      ./deploy/05-promote-admin.sh your-email@example.com"
echo "=============================================================================="
