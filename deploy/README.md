# Google Cloud Shell Automated Deployment Scripts

Run these scripts directly inside **Google Cloud Shell** (pre-authenticated with `gcloud`, `node`, `npm`, `git`, and `jq`) to deploy **Maso games** end-to-end.

## Quick Start in Google Cloud Shell

```bash
# 1. Clone the repository
git clone https://github.com/fnavarreteza/gamevault-marketplace.git
cd gamevault-marketplace

# 2. (Optional) Pre-configure variables, or let deploy-all.sh prompt you
cp deploy/config.env.example deploy/config.env

# 3. Run the full automated deployment (Steps 01 -> 04)
./deploy/deploy-all.sh
```

## Individual Scripts

You can also run any stage independently:

| Script | Purpose |
| :--- | :--- |
| `./deploy/01-setup-gcp.sh` | Sets/creates the GCP project, verifies billing, enables required APIs, creates Firestore Native DB & Artifact Registry repo |
| `./deploy/02-setup-firebase.sh` | Binds Firebase to the GCP project, creates a Web App, auto-generates `.env.local`, and deploys `firestore.rules`, `firestore.indexes.json`, and `storage.rules` |
| `./deploy/03-seed-data.sh` | Installs npm packages and seeds the 6 bilingual sample listings (3 Buy It Now, 3 Live Auctions) into Firestore |
| `./deploy/04-build-and-deploy.sh` | Builds the multi-stage container with Cloud Build (`cloudbuild.yaml`), deploys `firestore.rules`, deploys to Cloud Run scale-to-zero (`--min-instances=0`), and verifies `/api/health` |
| `./deploy/05-promote-admin.sh <email>` | Promotes a registered buyer account to `role: "admin"` directly in Firestore without using the Console UI |
| `./deploy/06-set-api-keys.sh <gemini> [mp]` | Sets `GEMINI_API_KEY`, `MERCADOPAGO_ACCESS_TOKEN`, and optional `PRICECHARTING_API_KEY` directly on Cloud Run in ~5 seconds |
| `./deploy/07-setup-lb-cloud-armor.sh [domain]` | Provisions a **Regional External Application Load Balancer (`EXTERNAL_MANAGED`, `STANDARD` tier)** + Regional Proxy-Only Subnet + **Regional Cloud Armor** (2 consolidated rules, graceful skip if quota=0) + Regional Certificate Manager SSL, and locks Cloud Run ingress to `internal-and-cloud-load-balancing` |
| `./deploy/08-setup-cloud-dns.sh <domain>` | Creates a public **Cloud DNS Managed Zone**, points the `A` record to the Regional Load Balancer IP, automatically adds the **Regional Certificate Manager DNS Authorization `CNAME`** record, and prints the 4 Google Cloud DNS nameservers |
| `./deploy/09-verify-readiness.sh [domain]` | Runs a full **Production Readiness Audit** across GCP, Firestore, Cloud Run, secrets, Regional Load Balancer, Proxy Subnet, Regional Cloud Armor, Cloud DNS, Regional SSL certificate, and `/api/health` |

## After Deploying

1. **Enable Auth Providers** (one-time in Firebase Console):
   - Open `All products → Build → Authentication → Get started → Sign-in method` and enable **Email/Password** and **Google**.
2. **Authorize Your Cloud Run Domain**:
   - In `Authentication → Settings → Authorized domains`, add the Cloud Run hostname printed at the end of Step 04.
3. **Promote Your Owner Account to Admin**:
   - Sign in on your live site once, then run:
     ```bash
     ./deploy/05-promote-admin.sh your-email@example.com
     ```
