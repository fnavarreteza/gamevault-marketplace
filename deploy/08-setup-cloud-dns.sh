#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 8: Create Cloud DNS Managed Zone, Point A Record to Load Balancer IP,
#         and Provision/Verify Google-Managed HTTPS SSL Certificate (Idempotent)
#
# Usage:
#   ./deploy/08-setup-cloud-dns.sh <DOMAIN> [DNS_ROOT_DOMAIN]
#   Example (apex domain): ./deploy/08-setup-cloud-dns.sh masogames.cl
#   Example (subdomain):   ./deploy/08-setup-cloud-dns.sh tienda.masogames.cl masogames.cl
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

DOMAIN="${1:-${CUSTOM_DOMAIN:-}}"
if [[ -z "${DOMAIN}" ]]; then
  echo "Usage: $0 <DOMAIN> [DNS_ROOT_DOMAIN]"
  echo "Example: $0 masogames.cl"
  echo "Example: $0 tienda.masogames.cl masogames.cl"
  exit 1
fi

# Strip any leading protocol or trailing slash/dot
DOMAIN="${DOMAIN#https://}"
DOMAIN="${DOMAIN#http://}"
DOMAIN="${DOMAIN%%/*}"
DOMAIN="${DOMAIN%.}"

# Default root DNS zone domain to DOMAIN if not specified separately
ROOT_DOMAIN="${2:-${DOMAIN}}"
ROOT_DOMAIN="${ROOT_DOMAIN%.}"

PROJECT_ID="${PROJECT_ID:-${NEXT_PUBLIC_FIREBASE_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}}"
SERVICE_NAME="${SERVICE_NAME:-maso-games-marketplace}"
IP_NAME="${SERVICE_NAME}-lb-ip"
DNS_ZONE_NAME="${DNS_ZONE_NAME:-${SERVICE_NAME}-dns-zone}"
SSL_CERT_NAME="${SERVICE_NAME}-ssl-cert"
HTTPS_PROXY_NAME="${SERVICE_NAME}-https-proxy"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

echo "=============================================================================="
echo "  Cloud DNS Zone + Google-Managed HTTPS Certificate Setup"
echo "  Project:     ${PROJECT_ID}"
echo "  App Domain:  ${DOMAIN}"
echo "  DNS Zone:    ${DNS_ZONE_NAME} (${ROOT_DOMAIN}.)"
echo "=============================================================================="

echo "==> [1/5] Enabling Cloud DNS API..."
gcloud services enable dns.googleapis.com --project="${PROJECT_ID}"

echo "==> [2/5] Fetching Global External Load Balancer Static IPv4..."
if ! gcloud compute addresses describe "${IP_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Static IP '${IP_NAME}' not found. Running ./deploy/07-setup-lb-cloud-armor.sh first..."
  bash "${SCRIPT_DIR}/07-setup-lb-cloud-armor.sh" "${DOMAIN}"
fi
LB_IP="$(gcloud compute addresses describe "${IP_NAME}" --global --project="${PROJECT_ID}" --format='value(address)')"
echo "    Load Balancer IP: ${LB_IP}"

echo "==> [3/5] Creating Cloud DNS Public Managed Zone '${DNS_ZONE_NAME}' for '${ROOT_DOMAIN}.'..."
if gcloud dns managed-zones describe "${DNS_ZONE_NAME}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Cloud DNS zone '${DNS_ZONE_NAME}' already exists."
else
  gcloud dns managed-zones create "${DNS_ZONE_NAME}" \
    --description="Public DNS zone for Maso games Marketplace (${ROOT_DOMAIN})" \
    --dns-name="${ROOT_DOMAIN}." \
    --visibility=public \
    --project="${PROJECT_ID}"
fi

echo "==> [4/5] Upserting DNS A record '${DOMAIN}.' -> ${LB_IP}..."
EXISTING_A="$(gcloud dns record-sets list \
  --zone="${DNS_ZONE_NAME}" \
  --name="${DOMAIN}." \
  --type=A \
  --project="${PROJECT_ID}" \
  --format='value(rrdatas[0])' 2>/dev/null || true)"

if [[ "${EXISTING_A}" == "${LB_IP}" ]]; then
  echo "    DNS A record '${DOMAIN}.' already points to ${LB_IP}."
else
  if [[ -n "${EXISTING_A}" ]]; then
    gcloud dns record-sets update "${DOMAIN}." \
      --zone="${DNS_ZONE_NAME}" \
      --type=A \
      --ttl=300 \
      --rrdatas="${LB_IP}" \
      --project="${PROJECT_ID}"
  else
    gcloud dns record-sets create "${DOMAIN}." \
      --zone="${DNS_ZONE_NAME}" \
      --type=A \
      --ttl=300 \
      --rrdatas="${LB_IP}" \
      --project="${PROJECT_ID}"
  fi
  echo "    ✅ DNS A record set: ${DOMAIN}. -> ${LB_IP}"
fi

# If deploying on apex domain (DOMAIN == ROOT_DOMAIN), also add www CNAME -> apex
if [[ "${DOMAIN}" == "${ROOT_DOMAIN}" ]]; then
  WWW_DOMAIN="www.${DOMAIN}"
  if ! gcloud dns record-sets describe "${WWW_DOMAIN}." --type=CNAME --zone="${DNS_ZONE_NAME}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud dns record-sets create "${WWW_DOMAIN}." \
      --zone="${DNS_ZONE_NAME}" \
      --type=CNAME \
      --ttl=300 \
      --rrdatas="${DOMAIN}." \
      --project="${PROJECT_ID}" || true
  fi
fi

echo "==> [5/5] Ensuring Google-Managed HTTPS SSL Certificate & Load Balancer HTTPS Proxy..."
if ! gcloud compute ssl-certificates describe "${SSL_CERT_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
  bash "${SCRIPT_DIR}/07-setup-lb-cloud-armor.sh" "${DOMAIN}"
fi

CERT_STATUS="$(gcloud compute ssl-certificates describe "${SSL_CERT_NAME}" --global --project="${PROJECT_ID}" --format='value(managed.status)' 2>/dev/null || echo 'UNKNOWN')"
NAME_SERVERS="$(gcloud dns managed-zones describe "${DNS_ZONE_NAME}" --project="${PROJECT_ID}" --format='value(nameServers.list())')"

echo ""
echo "=============================================================================="
echo "✅ CLOUD DNS ZONE & GOOGLE-MANAGED SSL CERTIFICATE CONFIGURED!"
echo "   Domain:             https://${DOMAIN}/es"
echo "   Load Balancer IP:   ${LB_IP}"
echo "   SSL Cert Status:    ${CERT_STATUS}"
echo ""
echo "👉 IMPORTANT: Delegate your domain at your registrar (e.g. NIC Chile / GoDaddy / Namecheap)"
echo "   by setting these Google Cloud DNS Name Servers:"
echo "${NAME_SERVERS}" | tr ',' '\n' | sed 's/^/     - /'
echo ""
echo "   Once nameservers propagate (~10-30 min), Google automatically activates the SSL cert."
echo "   Verify readiness anytime with: ./deploy/09-verify-readiness.sh ${DOMAIN}"
echo "=============================================================================="
