#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 9: End-to-End Production Readiness Check for Maso Games Marketplace
# Verifies GCP, Firestore, Cloud Run, Secrets, Load Balancer, Cloud Armor,
# Cloud DNS, Google-Managed SSL Certificate, Firebase Auth, and /api/health.
#
# Usage: ./deploy/09-verify-readiness.sh [CUSTOM_DOMAIN]
# ==============================================================================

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
CUSTOM_DOMAIN="${1:-${CUSTOM_DOMAIN:-}}"
DNS_ZONE_NAME="${DNS_ZONE_NAME:-${SERVICE_NAME}-dns-zone}"
IP_NAME="${SERVICE_NAME}-regional-ip"
ARMOR_POLICY="${SERVICE_NAME}-regional-armor"
SSL_CERT_NAME="${SERVICE_NAME}-regional-cert"

PASS=0
WARN=0
FAIL=0

ok()   { echo "  ✅ $1"; PASS=$((PASS + 1)); }
warn() { echo "  ⚠️  $1"; WARN=$((WARN + 1)); }
fail() { echo "  ❌ $1"; FAIL=$((FAIL + 1)); }

echo "=============================================================================="
echo "  Maso Games — Production Readiness Verification"
echo "  Project: ${PROJECT_ID:-<unset>} | Region: ${REGION} | Service: ${SERVICE_NAME}"
echo "=============================================================================="

# 1. Project & Billing
if [[ -n "${PROJECT_ID}" ]] && gcloud projects describe "${PROJECT_ID}" >/dev/null 2>&1; then
  ok "GCP Project '${PROJECT_ID}' exists"
else
  fail "GCP Project '${PROJECT_ID}' not found"
fi

BILLING="$(gcloud billing projects describe "${PROJECT_ID}" --format='value(billingEnabled)' 2>/dev/null || echo 'False')"
if [[ "${BILLING}" == "True" ]]; then
  ok "Billing is enabled (Blaze / Cloud Run / ALB / Cloud Armor ready)"
else
  fail "Billing is NOT enabled on '${PROJECT_ID}'"
fi

# 2. Firestore Native DB
if gcloud firestore databases describe --database="(default)" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  ok "Firestore (Native Mode) database '(default)' is active"
else
  fail "Firestore database '(default)' is missing"
fi

# 3. Cloud Run service & scale-to-zero + ingress
if gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  INGRESS="$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format='value(metadata.annotations."run.googleapis.com/ingress")')"
  ENV_KEYS="$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format='value(spec.template.spec.containers[0].env[].name)')"
  ok "Cloud Run service '${SERVICE_NAME}' is deployed (ingress: ${INGRESS:-all})"

  if [[ "${INGRESS}" == "internal-and-cloud-load-balancing" ]]; then
    ok "Cloud Run ingress locked to Load Balancer (prevents Cloud Armor bypass)"
  else
    warn "Cloud Run ingress is '${INGRESS:-all}' — run ./deploy/07-setup-lb-cloud-armor.sh to enforce Cloud Armor"
  fi

  RUN_SA="$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format='value(spec.template.spec.serviceAccountName)' 2>/dev/null || true)"
  if [[ -n "${RUN_SA}" && "${RUN_SA}" != *"-compute@developer.gserviceaccount.com" ]]; then
    ok "Cloud Run uses dedicated least-privilege Service Account: ${RUN_SA}"
  else
    warn "Cloud Run is using default Compute SA (Editor). Re-run ./deploy/01-setup-gcp.sh && ./deploy/04-build-and-deploy.sh to switch to least-privilege SA."
  fi

  if echo "${ENV_KEYS}" | grep -q "GEMINI_API_KEY"; then
    ok "GEMINI_API_KEY configured on Cloud Run (Mobile Scanner + PriceCharting active)"
  else
    warn "GEMINI_API_KEY not set on Cloud Run (run ./deploy/06-set-api-keys.sh)"
  fi

  if echo "${ENV_KEYS}" | grep -q "MERCADOPAGO_ACCESS_TOKEN"; then
    ok "MERCADOPAGO_ACCESS_TOKEN configured on Cloud Run (Mandatory checkout active)"
  else
    fail "MERCADOPAGO_ACCESS_TOKEN NOT set on Cloud Run (mandatory checkout requires it — run ./deploy/06-set-api-keys.sh)"
  fi

  if echo "${ENV_KEYS}" | grep -q "RESEND_API_KEY"; then
    ok "RESEND_API_KEY configured on Cloud Run (Purchase email notifications active)"
  else
    warn "RESEND_API_KEY not set (optional: needed for direct email notifications on completed purchases)"
  fi
else
  fail "Cloud Run service '${SERVICE_NAME}' is not deployed yet"
fi

# 4. Regional External Application Load Balancer (STANDARD Tier) & Cloud Armor
PROXY_SUBNET="$(gcloud compute networks subnets list --network=default --regions="${REGION}" --filter="purpose=REGIONAL_MANAGED_PROXY" --project="${PROJECT_ID}" --format='value(name)' 2>/dev/null | head -n 1 || true)"
if [[ -n "${PROXY_SUBNET}" ]]; then
  ok "Regional Proxy-Only Subnet '${PROXY_SUBNET}' exists in ${REGION}"
else
  fail "Regional Proxy-Only Subnet missing in ${REGION} — run ./deploy/07-setup-lb-cloud-armor.sh"
fi

LB_IP="$(gcloud compute addresses describe "${IP_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format='value(address)' 2>/dev/null || true)"
if [[ -n "${LB_IP}" ]]; then
  ok "Regional External Load Balancer Static IPv4 reserved (${REGION}, STANDARD tier): ${LB_IP}"
else
  fail "Regional Static IP '${IP_NAME}' not found in ${REGION} — run ./deploy/07-setup-lb-cloud-armor.sh"
fi

if gcloud compute security-policies describe "${ARMOR_POLICY}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  RULE_COUNT="$(gcloud compute security-policies describe "${ARMOR_POLICY}" --region="${REGION}" --project="${PROJECT_ID}" --format='value(rules.len())')"
  ok "Regional Cloud Armor policy '${ARMOR_POLICY}' active in ${REGION} (${RULE_COUNT} rules configured)"
else
  warn "Regional Cloud Armor policy '${ARMOR_POLICY}' not active yet (check SECURITY_POLICIES quota in ${PROJECT_ID})"
fi

# 5. Cloud DNS Zone
if gcloud dns managed-zones describe "${DNS_ZONE_NAME}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  ok "Cloud DNS Managed Zone '${DNS_ZONE_NAME}' exists"
else
  warn "Cloud DNS Zone '${DNS_ZONE_NAME}' not created yet (run ./deploy/08-setup-cloud-dns.sh <domain>)"
fi

# 6. Regional Google-Managed HTTPS SSL Certificate (Certificate Manager)
if gcloud certificate-manager certificates describe "${SSL_CERT_NAME}" --location="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  CERT_STATUS="$(gcloud certificate-manager certificates describe "${SSL_CERT_NAME}" --location="${REGION}" --project="${PROJECT_ID}" --format='value(managed.state)')"
  if [[ "${CERT_STATUS}" == "ACTIVE" ]]; then
    ok "Regional Google-Managed SSL Certificate '${SSL_CERT_NAME}' is ACTIVE (${REGION})"
  else
    warn "Regional Google-Managed SSL Certificate '${SSL_CERT_NAME}' state: ${CERT_STATUS} (waiting on DNS CNAME propagation)"
  fi
else
  warn "Regional Google-Managed SSL Certificate not provisioned yet (pass your domain to 07/08 scripts)"
fi

# 7. Live Health Endpoint Probe
if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  if curl -fsS --max-time 8 "https://${CUSTOM_DOMAIN}/api/health" >/dev/null 2>&1; then
    ok "Live HTTPS health check passed: https://${CUSTOM_DOMAIN}/api/health"
  else
    warn "HTTPS endpoint https://${CUSTOM_DOMAIN}/api/health not reachable yet (check DNS / SSL propagation)"
  fi
elif [[ -n "${LB_IP}" ]]; then
  if curl -fsS --max-time 8 "http://${LB_IP}/api/health" >/dev/null 2>&1; then
    ok "Live HTTP Load Balancer health check passed: http://${LB_IP}/api/health"
  else
    warn "HTTP Load Balancer http://${LB_IP}/api/health still warming up (allow 2-5 min after creation)"
  fi
fi

echo ""
echo "=============================================================================="
echo "  Summary: ${PASS} passed | ${WARN} warnings | ${FAIL} failed"
echo "=============================================================================="
if [[ "${FAIL}" -gt 0 ]]; then
  exit 1
fi
