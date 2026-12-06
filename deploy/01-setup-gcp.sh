#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 1: Configure Google Cloud Project, APIs, Firestore Native DB & Artifact Registry
# Designed for Google Cloud Shell (idempotent — safe to re-run).
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
REGION="${REGION:-us-central1}"
AR_REPO="${AR_REPO:-maso-games-repo}"
BILLING_ACCOUNT_ID="${BILLING_ACCOUNT_ID:-}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID is not set. Configure deploy/config.env or export PROJECT_ID."
  exit 1
fi

echo "==> [1/5] Checking Google Cloud project: ${PROJECT_ID}"
if gcloud projects describe "${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Project '${PROJECT_ID}' already exists."
else
  echo "    Creating project '${PROJECT_ID}'..."
  gcloud projects create "${PROJECT_ID}" --name="Maso Games Marketplace"
fi

gcloud config set project "${PROJECT_ID}"

echo "==> [2/5] Checking billing linkage..."
BILLING_ENABLED="$(gcloud billing projects describe "${PROJECT_ID}" --format='value(billingEnabled)' 2>/dev/null || echo "False")"
if [[ "${BILLING_ENABLED}" != "True" ]]; then
  if [[ -n "${BILLING_ACCOUNT_ID}" ]]; then
    echo "    Linking billing account ${BILLING_ACCOUNT_ID}..."
    gcloud billing projects link "${PROJECT_ID}" --billing-account="${BILLING_ACCOUNT_ID}"
  else
    echo "    WARNING: Billing is not enabled on '${PROJECT_ID}'."
    echo "    Run 'gcloud billing accounts list' and set BILLING_ACCOUNT_ID in deploy/config.env,"
    echo "    or link a billing account in Google Cloud Console before enabling Cloud Run / Storage."
    exit 1
  fi
else
  echo "    Billing is already enabled."
fi

echo "==> [3/5] Enabling required Google Cloud APIs..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  firebase.googleapis.com \
  storage.googleapis.com \
  identitytoolkit.googleapis.com \
  iam.googleapis.com \
  --project="${PROJECT_ID}"

echo "==> [3b/5] Creating dedicated least-privilege Cloud Run Service Account..."
RUN_SA_NAME="maso-games-run-sa"
RUN_SA_EMAIL="${RUN_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
if gcloud iam service-accounts describe "${RUN_SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Service account '${RUN_SA_EMAIL}' already exists."
else
  gcloud iam service-accounts create "${RUN_SA_NAME}" \
    --display-name="Maso Games Cloud Run Runtime SA (Least Privilege)" \
    --project="${PROJECT_ID}"
fi

# Grant ONLY roles/datastore.user (Firestore read/write for MercadoPago webhook — NO Editor/Admin roles)
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${RUN_SA_EMAIL}" \
  --role="roles/datastore.user" \
  --condition=None >/dev/null
echo "    ✅ Bound ONLY 'roles/datastore.user' to ${RUN_SA_EMAIL} (least privilege)."

echo "==> [3c/5] Creating dedicated least-privilege Cloud Build Service Account..."
BUILD_SA_NAME="maso-games-build-sa"
BUILD_SA_EMAIL="${BUILD_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
if gcloud iam service-accounts describe "${BUILD_SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Build service account '${BUILD_SA_EMAIL}' already exists."
else
  gcloud iam service-accounts create "${BUILD_SA_NAME}" \
    --display-name="Maso Games Cloud Build SA (Least Privilege)" \
    --project="${PROJECT_ID}"
fi

# Minimal roles for Cloud Build: read uploaded source tarball, push Docker image, write build logs
for ROLE in roles/artifactregistry.writer roles/logging.logWriter roles/storage.objectViewer; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${BUILD_SA_EMAIL}" \
    --role="${ROLE}" \
    --condition=None >/dev/null
done
echo "    ✅ Bound minimal build roles (artifactregistry.writer, logging.logWriter, storage.objectViewer) to ${BUILD_SA_EMAIL}."

echo "==> [4/5] Ensuring Firestore (Native Mode) database exists in ${REGION}..."
if gcloud firestore databases describe --database="(default)" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Firestore '(default)' database already exists."
else
  echo "    Creating Firestore Native database in ${REGION}..."
  gcloud firestore databases create \
    --project="${PROJECT_ID}" \
    --location="${REGION}" \
    --type=firestore-native
fi

echo "==> [5/5] Ensuring Artifact Registry repository '${AR_REPO}' exists in ${REGION} (with 2-image free-tier cleanup policy)..."
if gcloud artifacts repositories describe "${AR_REPO}" --location="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Artifact Registry repo '${AR_REPO}' already exists."
else
  gcloud artifacts repositories create "${AR_REPO}" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="Maso Games Marketplace Docker images" \
    --project="${PROJECT_ID}"
fi

# Keep only the 2 most recent container images so Artifact Registry stays within the 500MB/mo Free Tier ($0)
CLEANUP_JSON="$(mktemp)"
cat > "${CLEANUP_JSON}" <<'EOF'
[
  {
    "name": "keep-latest-2-images",
    "action": { "type": "Keep" },
    "mostRecentVersions": { "keepCount": 2 }
  },
  {
    "name": "delete-old-images",
    "action": { "type": "Delete" },
    "condition": { "tagState": "ANY", "olderThan": "86400s" }
  }
]
EOF
gcloud artifacts repositories set-cleanup-policies "${AR_REPO}" \
  --location="${REGION}" \
  --project="${PROJECT_ID}" \
  --policy="${CLEANUP_JSON}" \
  --no-dry-run >/dev/null 2>&1 || true
rm -f "${CLEANUP_JSON}"

echo ""
echo "✅ Step 1 complete: GCP project '${PROJECT_ID}' is ready."
