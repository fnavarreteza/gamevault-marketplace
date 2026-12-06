# Google Cloud Shell — 3-Phase Automated Deployment

Run these scripts directly inside **Google Cloud Shell** (pre-authenticated with `gcloud`, `node`, `npm`, `git`, and `jq`) to deploy and operate **Maso Games** across **3 clean phases**.

---

## Phase 1: Deploy Publicly on Cloud Run (`$0` Idle Cost)

Provisions GCP, Firebase, Firestore, Artifact Registry, least-privilege Service Accounts, seeds initial catalog data, builds the container, and exposes the app publicly at `https://<service>.a.run.app/es`:

```bash
git clone https://github.com/fnavarreteza/gamevault-marketplace.git
cd gamevault-marketplace

./deploy/phase1-deploy-public-cloudrun.sh
```

After Phase 1 finishes:
1. Enable **Email/Password** and **Google** Sign-In in Firebase Console (`Authentication → Sign-in method`).
2. Set runtime API keys (Gemini, MercadoPago, optional Resend):
   ```bash
   ./deploy/06-set-api-keys.sh <GEMINI_API_KEY> <MERCADOPAGO_ACCESS_TOKEN>
   ```
3. Sign in once on the site, then promote your account to admin:
   ```bash
   ./deploy/05-promote-admin.sh your-email@example.com
   ```

---

## Phase 2: Regional External Load Balancer + Custom Domain + Cloud Armor

Moves your public Cloud Run service behind a **Regional External Application Load Balancer (`EXTERNAL_MANAGED`, `STANDARD` tier)** with a custom domain, **Cloud DNS**, **Regional Google-Managed SSL (Certificate Manager)**, and **Regional Cloud Armor** WAF/rate-limiting policies, then locks Cloud Run ingress to `internal-and-cloud-load-balancing`:

```bash
# Apex domain:
./deploy/phase2-regional-lb-domain-armor.sh masogames.cl

# Or subdomain (passing root DNS zone as 2nd argument):
./deploy/phase2-regional-lb-domain-armor.sh tienda.masogames.cl masogames.cl
```

At the end, update your domain registrar (e.g. NIC Chile / Namecheap / GoDaddy) with the 4 printed Google Cloud DNS nameservers. Re-check SSL & readiness anytime with:

```bash
./deploy/09-verify-readiness.sh masogames.cl
```

---

## Phase 3: Continuous Deployment Pipeline (`git pull`)

Whenever you push new changes to GitHub, run the Phase 3 pipeline in Cloud Shell to pull the latest commits, sync changed Firestore/Storage rules, build a commit-SHA-tagged container image, roll out a zero-downtime Cloud Run revision (preserving your Phase 1/2 ingress and all runtime secrets), and verify `/api/health`:

```bash
./deploy/phase3-git-pull-pipeline.sh
```

Useful flags:
- `--force` (`-f`): Rebuild and redeploy even if `git pull` is already up to date.
- `--branch <name>` (`-b`): Deploy from a specific branch (defaults to `main`).
- `--skip-rules`: Skip deploying `firestore.rules` / `storage.rules`.

---

## Individual Building-Block Scripts

All underlying steps remain individually runnable if needed:

| Script | Phase | Purpose |
| :--- | :---: | :--- |
| `./deploy/01-setup-gcp.sh` | 1 | Sets/creates GCP project, checks billing, enables APIs, creates least-privilege SAs (`maso-games-run-sa`, `maso-games-build-sa`), Firestore Native DB, and Artifact Registry (`keepCount=2`) |
| `./deploy/02-setup-firebase.sh` | 1 | Binds Firebase, creates Web App, generates `.env.local`, deploys `firestore.rules`, `firestore.indexes.json`, and `storage.rules` |
| `./deploy/03-seed-data.sh` | 1 | Installs npm dependencies and seeds initial sample listings into Firestore |
| `./deploy/04-build-and-deploy.sh` | 1 | Builds container via Cloud Build and deploys to Cloud Run scale-to-zero (`--min-instances=0`) |
| `./deploy/05-promote-admin.sh <email>` | 1 | Promotes a registered user to `role: "admin"` directly in Firestore |
| `./deploy/06-set-api-keys.sh <gemini> [mp]` | 1 | Sets `GEMINI_API_KEY`, `MERCADOPAGO_ACCESS_TOKEN`, and optional `PRICECHARTING_API_KEY` on Cloud Run |
| `./deploy/07-setup-lb-cloud-armor.sh [domain]` | 2 | Provisions Regional Proxy-Only Subnet, Regional Static IPv4 (`STANDARD`), Regional Cloud Armor (2 rules; graceful skip if quota=0), Regional Backend/Proxies/SSL, and locks Cloud Run ingress |
| `./deploy/08-setup-cloud-dns.sh <domain>` | 2 | Creates Cloud DNS zone, `A` record → Regional IP, and Regional Certificate Manager DNS Authorization `CNAME` |
| `./deploy/09-verify-readiness.sh [domain]` | 2 | Runs end-to-end production readiness verification across all GCP/Firebase/LB/DNS/SSL checks |
