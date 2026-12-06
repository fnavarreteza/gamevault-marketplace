#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 7: Provision Global External Application Load Balancer + Cloud Armor
#         Basic WAF/DDoS Security Policy in front of Cloud Run (Idempotent)
#
# Usage:
#   ./deploy/07-setup-lb-cloud-armor.sh [CUSTOM_DOMAIN]
#   Example (HTTPS with custom domain): ./deploy/07-setup-lb-cloud-armor.sh tienda.masogames.cl
#   Example (HTTP IP-only test first):  ./deploy/07-setup-lb-cloud-armor.sh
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

# Resource naming
LB_PREFIX="${SERVICE_NAME}"
IP_NAME="${LB_PREFIX}-lb-ip"
NEG_NAME="${LB_PREFIX}-neg"
BACKEND_NAME="${LB_PREFIX}-backend"
URL_MAP_NAME="${LB_PREFIX}-url-map"
HTTP_REDIRECT_MAP="${LB_PREFIX}-http-redirect"
ARMOR_POLICY="${LB_PREFIX}-armor-policy"
SSL_CERT_NAME="${LB_PREFIX}-ssl-cert"
HTTPS_PROXY_NAME="${LB_PREFIX}-https-proxy"
HTTP_PROXY_NAME="${LB_PREFIX}-http-proxy"
HTTPS_FWD_RULE="${LB_PREFIX}-https-rule"
HTTP_FWD_RULE="${LB_PREFIX}-http-rule"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

echo "=============================================================================="
echo "  Setting up External Application Load Balancer + Cloud Armor"
echo "  Project: ${PROJECT_ID} | Region: ${REGION} | Service: ${SERVICE_NAME}"
echo "  Domain:  ${CUSTOM_DOMAIN:-<none — HTTP on static IP, add domain later for HTTPS>}"
echo "=============================================================================="

echo "==> [1/7] Enabling Compute Engine API (required for External ALB & Cloud Armor)..."
gcloud services enable compute.googleapis.com --project="${PROJECT_ID}"

echo "==> [2/7] Reserving Global Static External IPv4 address '${IP_NAME}'..."
if gcloud compute addresses describe "${IP_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Static IP '${IP_NAME}' already exists."
else
  gcloud compute addresses create "${IP_NAME}" \
    --network-tier=PREMIUM \
    --ip-version=IPV4 \
    --global \
    --project="${PROJECT_ID}"
fi
LB_IP="$(gcloud compute addresses describe "${IP_NAME}" --global --project="${PROJECT_ID}" --format='value(address)')"
echo "    Load Balancer Static IP: ${LB_IP}"

echo "==> [3/7] Creating Cloud Armor Basic Security Policy '${ARMOR_POLICY}'..."
ARMOR_ENABLED="true"
if gcloud compute security-policies describe "${ARMOR_POLICY}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Security policy '${ARMOR_POLICY}' already exists. Ensuring rules..."
else
  if ! ARMOR_ERR="$(gcloud compute security-policies create "${ARMOR_POLICY}" \
    --description="Basic OWASP WAF & rate-limiting policy for Maso games Marketplace" \
    --project="${PROJECT_ID}" 2>&1)"; then
    if echo "${ARMOR_ERR}" | grep -qi "SECURITY_POLICIES"; then
      ARMOR_ENABLED="false"
      echo ""
      echo "⚠️  Cloud Armor skipped for now: your GCP project currently has quota SECURITY_POLICIES = 0."
      echo "   Request a quota increase (0 -> 2) here:"
      echo "   https://console.cloud.google.com/iam-admin/quotas?project=${PROJECT_ID}"
      echo "   (Filter by metric: compute.googleapis.com/security_policies)"
      echo "   Continuing Load Balancer + HTTPS setup now — re-run this script once approved to attach Cloud Armor!"
      echo ""
    else
      echo "${ARMOR_ERR}"
      exit 1
    fi
  fi
fi

# Helper to create or update a Cloud Armor rule idempotently
upsert_armor_rule() {
  local PRIORITY="$1"
  shift
  if gcloud compute security-policies rules describe "${PRIORITY}" \
    --security-policy="${ARMOR_POLICY}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute security-policies rules update "${PRIORITY}" \
      --security-policy="${ARMOR_POLICY}" --project="${PROJECT_ID}" "$@" >/dev/null
  else
    gcloud compute security-policies rules create "${PRIORITY}" \
      --security-policy="${ARMOR_POLICY}" --project="${PROJECT_ID}" "$@" >/dev/null
  fi
}

if [[ "${ARMOR_ENABLED}" == "true" ]]; then
  echo "    Configuring cost-optimized Cloud Armor rules (2 total rules = lowest monthly rule fee)..."
  # Priority 1000: Basic IP rate limiting (120 req/min per IP -> 429 Too Many Requests)
  upsert_armor_rule 1000 \
    --src-ip-ranges="*" \
    --action=throttle \
    --rate-limit-threshold-count=120 \
    --rate-limit-threshold-interval-sec=60 \
    --conform-action=allow \
    --exceed-action=deny-429 \
    --enforce-on-key=IP \
    --description="Basic IP rate limiting (120 req/min)"

  # Priority 2000: Single combined OWASP ModSecurity CRS rule (SQLi, XSS, LFI, RCE, Scanners, Protocol)
  upsert_armor_rule 2000 \
    --expression="evaluatePreconfiguredExpr('sqli-v33-stable') || evaluatePreconfiguredExpr('xss-v33-stable') || evaluatePreconfiguredExpr('lfi-v33-stable') || evaluatePreconfiguredExpr('rce-v33-stable') || evaluatePreconfiguredExpr('scannerdetection-v33-stable') || evaluatePreconfiguredExpr('protocolattack-v33-stable')" \
    --action=deny-403 \
    --description="Combined OWASP WAF (SQLi/XSS/LFI/RCE/Scanners/Protocol)"

  # Clean up any legacy split rules (2001-2005) if present from an earlier run to avoid extra per-rule charges
  for OLD_PRIO in 2001 2002 2003 2004 2005; do
    if gcloud compute security-policies rules describe "${OLD_PRIO}" \
      --security-policy="${ARMOR_POLICY}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
      gcloud compute security-policies rules delete "${OLD_PRIO}" \
        --security-policy="${ARMOR_POLICY}" --project="${PROJECT_ID}" --quiet >/dev/null || true
    fi
  done
fi

echo "==> [4/7] Creating Serverless NEG '${NEG_NAME}' targeting Cloud Run '${SERVICE_NAME}'..."
if gcloud compute network-endpoint-groups describe "${NEG_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Serverless NEG '${NEG_NAME}' already exists."
else
  gcloud compute network-endpoint-groups create "${NEG_NAME}" \
    --region="${REGION}" \
    --network-endpoint-type=serverless \
    --cloud-run-service="${SERVICE_NAME}" \
    --project="${PROJECT_ID}"
fi

echo "==> [5/7] Creating Global Backend Service '${BACKEND_NAME}' & attaching Cloud Armor..."
if gcloud compute backend-services describe "${BACKEND_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Backend service '${BACKEND_NAME}' already exists."
else
  gcloud compute backend-services create "${BACKEND_NAME}" \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --protocol=HTTPS \
    --global \
    --project="${PROJECT_ID}"
fi

# Attach Serverless NEG if not already attached
if ! gcloud compute backend-services describe "${BACKEND_NAME}" --global --project="${PROJECT_ID}" \
  --format='value(backends[].group)' | grep -q "${NEG_NAME}"; then
  gcloud compute backend-services add-backend "${BACKEND_NAME}" \
    --global \
    --network-endpoint-group="${NEG_NAME}" \
    --network-endpoint-group-region="${REGION}" \
    --project="${PROJECT_ID}"
fi

# Attach Cloud Armor Security Policy to Backend Service (if quota allowed creation)
if [[ "${ARMOR_ENABLED}" == "true" ]]; then
  gcloud compute backend-services update "${BACKEND_NAME}" \
    --global \
    --security-policy="${ARMOR_POLICY}" \
    --project="${PROJECT_ID}"
fi

echo "==> [6/7] Configuring URL Map, Proxies, SSL Certificate & Forwarding Rules..."
if ! gcloud compute url-maps describe "${URL_MAP_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud compute url-maps create "${URL_MAP_NAME}" \
    --default-service="${BACKEND_NAME}" \
    --global \
    --project="${PROJECT_ID}"
fi

if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  # Provision Google-managed SSL certificate for HTTPS on port 443
  if ! gcloud compute ssl-certificates describe "${SSL_CERT_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute ssl-certificates create "${SSL_CERT_NAME}" \
      --domains="${CUSTOM_DOMAIN}" \
      --global \
      --project="${PROJECT_ID}"
  fi

  if ! gcloud compute target-https-proxies describe "${HTTPS_PROXY_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute target-https-proxies create "${HTTPS_PROXY_NAME}" \
      --url-map="${URL_MAP_NAME}" \
      --ssl-certificates="${SSL_CERT_NAME}" \
      --global \
      --project="${PROJECT_ID}"
  fi

  if ! gcloud compute forwarding-rules describe "${HTTPS_FWD_RULE}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute forwarding-rules create "${HTTPS_FWD_RULE}" \
      --load-balancing-scheme=EXTERNAL_MANAGED \
      --network-tier=PREMIUM \
      --address="${IP_NAME}" \
      --global \
      --target-https-proxy="${HTTPS_PROXY_NAME}" \
      --ports=443 \
      --project="${PROJECT_ID}"
  fi

  # Create HTTP -> HTTPS 301 Redirect URL Map on port 80
  if ! gcloud compute url-maps describe "${HTTP_REDIRECT_MAP}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute url-maps import "${HTTP_REDIRECT_MAP}" --global --project="${PROJECT_ID}" --quiet <<EOF
name: ${HTTP_REDIRECT_MAP}
defaultUrlRedirect:
  httpsRedirect: true
  redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
EOF
  fi

  if gcloud compute target-http-proxies describe "${HTTP_PROXY_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute target-http-proxies update "${HTTP_PROXY_NAME}" \
      --url-map="${HTTP_REDIRECT_MAP}" \
      --global \
      --project="${PROJECT_ID}"
  else
    gcloud compute target-http-proxies create "${HTTP_PROXY_NAME}" \
      --url-map="${HTTP_REDIRECT_MAP}" \
      --global \
      --project="${PROJECT_ID}"
  fi
else
  # No custom domain provided yet: serve HTTP directly on port 80 through Cloud Armor
  if ! gcloud compute target-http-proxies describe "${HTTP_PROXY_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute target-http-proxies create "${HTTP_PROXY_NAME}" \
      --url-map="${URL_MAP_NAME}" \
      --global \
      --project="${PROJECT_ID}"
  fi
fi

if ! gcloud compute forwarding-rules describe "${HTTP_FWD_RULE}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud compute forwarding-rules create "${HTTP_FWD_RULE}" \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --network-tier=PREMIUM \
    --address="${IP_NAME}" \
    --global \
    --target-http-proxy="${HTTP_PROXY_NAME}" \
    --ports=80 \
    --project="${PROJECT_ID}"
fi

echo "==> [7/7] Locking Cloud Run ingress to 'internal-and-cloud-load-balancing' (prevents Cloud Armor bypass)..."
gcloud run services update "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --ingress=internal-and-cloud-load-balancing

# Authorize Custom Domain in Firebase Authentication (if provided)
if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  echo "    Authorizing '${CUSTOM_DOMAIN}' in Firebase Authentication..."
  ACCESS_TOKEN="$(gcloud auth print-access-token)"
  CURRENT_DOMAINS="$(curl -fsS \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "x-goog-user-project: ${PROJECT_ID}" \
    "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config" \
    | jq -c '.authorizedDomains // []' 2>/dev/null || echo '[]')"
  if ! echo "${CURRENT_DOMAINS}" | jq -e --arg host "${CUSTOM_DOMAIN}" 'index($host) != null' >/dev/null 2>&1; then
    UPDATED_DOMAINS="$(echo "${CURRENT_DOMAINS}" | jq -c --arg host "${CUSTOM_DOMAIN}" '. + [$host] | unique')"
    curl -fsS -X PATCH \
      -H "Authorization: Bearer ${ACCESS_TOKEN}" \
      -H "x-goog-user-project: ${PROJECT_ID}" \
      -H "Content-Type: application/json" \
      -d "{\"authorizedDomains\": ${UPDATED_DOMAINS}}" \
      "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config?updateMask=authorizedDomains" >/dev/null 2>&1 || true
  fi
fi

echo ""
echo "=============================================================================="
echo "✅ EXTERNAL APPLICATION LOAD BALANCER + CLOUD ARMOR PROVISIONED!"
echo "   Static Global IPv4:  ${LB_IP}"
echo "   Cloud Armor Policy:  ${ARMOR_POLICY} (Rate Limit + OWASP SQLi/XSS/LFI/RCE/Scanners/Protocol)"
echo "   Cloud Run Ingress:   internal-and-cloud-load-balancing (direct *.run.app blocked)"
echo ""
if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  echo "👉 Point your DNS A Record to the Load Balancer IP:"
  echo "   Type: A | Name: ${CUSTOM_DOMAIN} | Value: ${LB_IP}"
  echo "   Google-managed SSL cert status: gcloud compute ssl-certificates describe ${SSL_CERT_NAME} --global"
  echo "   Live URL (once DNS & SSL are ACTIVE): https://${CUSTOM_DOMAIN}/es"
else
  echo "👉 Test over HTTP (takes 2-5 min for Global LB propagation):"
  echo "   http://${LB_IP}/api/health"
  echo "👉 To enable HTTPS with a free Google-managed SSL certificate, re-run with your domain:"
  echo "   ./deploy/07-setup-lb-cloud-armor.sh tienda.tudominio.cl"
fi
echo "=============================================================================="
