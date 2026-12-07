# TaskQueue

Small Node.js utility that stores tasks in Amazon RDS (Aurora PostgreSQL).

## Quick start
```bash
cd Aurora
cp .env.example .env   # add API keys only for features that need them
npm install
npm run local
```

Open <http://localhost:3000>. This local command serves the bundled frontend
and API from the same process and uses SQLite, with no IPFS or AWS/RDS setup.
See [`../RUNNING.md`](../RUNNING.md) for the complete from-scratch guide and
troubleshooting. `npm start` remains the task-import entry point; it is not the
local web server command.

### Environment variables

| Name             | Purpose                                               |
| ---------------- | ----------------------------------------------------- |
| `OPENAI_API_KEY` | OpenAI API key for AI features ([get here](https://platform.openai.com/api-keys)) |
| `KAT_API_KEY` | API key for the OpenAI-compatible KAT text-chat server |
| `KAT_BASE_URL` | Base URL for the OpenAI-compatible KAT text-chat server |
| `KAT_CA_CERT` | (Optional) Path to a PEM CA certificate used to verify the KAT server's TLS certificate. Loaded after `.env`, so it works from `.env` unlike `NODE_EXTRA_CA_CERTS` |
| `KAT_TLS_INSECURE` | (Optional) Set to `true` to skip TLS certificate verification for KAT requests only. Use when the KAT certificate is expired or self-signed and trust cannot be fixed; prefer `KAT_CA_CERT` |
| `OPENROUTER_API_KEY` | Legacy fallback for `KAT_API_KEY` and `OPENROUTER_IMAGE_API_KEY` |
| `OPENROUTER_IMAGE_API_KEY` | (Recommended for split providers) OpenRouter key used only for image generation |
| `OPENROUTER_IMAGE_BASE_URL` | (Optional) Image-only OpenRouter endpoint (default: `https://openrouter.ai/api/v1`) |
| `OPENROUTER_IMAGE_MODEL` | (Optional) OpenRouter image-capable model ID used when the saved image model is not set |
| `IMAGE_GEN_SERVICE` | (Optional) Force the image service at startup (`openai`, `openrouter`, or `stable-diffusion`) |
| `IMAGE_GEN_MODEL` | (Optional) Force the image model ID at startup; useful for non-interactive local configuration |
| `AI_MODEL`   | (Optional) Default AI model used if the database has no value (default: openrouter/openai/gpt-5-mini) |
| `STABILITY_API_KEY` | (Optional) API key for the Stability AI upscaler |
| `PRINTIFY_SCRIPT_PATH` | (Optional) Path to the Printify submission script. Defaults to the included run.sh |
| `PRINTIFY_PRICE_SCRIPT_PATH` | (Optional) Path to the Printify price update script. Defaults to `/home/your-user/Puppets/PrintifyPricePuppet/run.sh` |
| `PRINTIFY_TITLE_FIX_SCRIPT_PATH` | (Optional) Path to the script used for the Printify API Title Fix step. Defaults to `scripts/printifyTitleFix.js`. The script now also receives the current image title for additional context. |
| `PROGRAMATIC_PUPPET_API_BASE` | (Optional) Base URL for the ProgramaticPuppet API used for Fix Mockups and Finalize steps (default: `https://localhost:3005`) |
| `PRINTIFY_API_TOKEN` | (Optional) API token for Printify REST API (legacy `PRINTIFY_TOKEN` also supported) |
| `PRINTIFY_SHOP_ID` | (Required for Printify features) Shop ID for Printify API requests |
| `SFTP_URL` | Private SFTP destination Aurora uses to upload generated eBay images (for example, `sftp://user@host:22/directory`) |
| `SFTP_KEY_FILE_PATH` | Path to the readable PEM private key Aurora uses to authenticate to SFTP |
| `FTP_HTTP_BASE_URL` | Public, unauthenticated HTTP(S) base URL Aurora verifies and eBay uses to retrieve uploaded images; defaults to `http://<SFTP host>/<SFTP directory>` |
| `EBAY_API_BASE` | (Optional) eBay API origin; defaults to production (`https://api.ebay.com`) |
| `EBAY_OAUTH_TOKEN` | eBay user OAuth access token used by the Inventory API |
| `EBAY_MARKETPLACE_ID` | (Optional) eBay marketplace ID (default: `EBAY_US`) |
| `EBAY_CATEGORY_TREE_ID` | (Optional) eBay taxonomy category tree ID override; by default Aurora asks eBay for the current tree used by `EBAY_MARKETPLACE_ID` |
| `EBAY_MERCHANT_LOCATION_KEY` | eBay inventory location key used by listing offers |
| `EBAY_TSHIRT_CATEGORY_ID` | (Optional) eBay leaf-category ID for T-shirt offers (default: `15709`); parent categories are rejected before inventory resources are created |
| `EBAY_FULFILLMENT_POLICY_ID` | eBay fulfillment business-policy ID |
| `EBAY_PAYMENT_POLICY_ID` | eBay payment business-policy ID |
| `EBAY_RETURN_POLICY_ID` | eBay return business-policy ID |
| `EBAY_CURRENCY` | (Optional) Listing currency (default: `USD`) |
| `RIBT_SCRIPT_PATH` | (Optional) Path to the LogisticaRIBT `run.sh` script executed after upscale jobs (default: `/home/your-user/git/LogisticaRIBT/run.sh`) |
| `STABLE_DIFFUSION_URL` | (Optional) Base URL for a self-hosted Stable Diffusion API |
| `STERLING_BASE_URL` | (Optional) Base URL for SterlingLink. API endpoints are resolved under `${STERLING_BASE_URL}/api`. |
| `HTTPS_KEY_PATH` | (Optional) Path to SSL private key for HTTPS |
| `HTTPS_CERT_PATH` | (Optional) Path to SSL certificate for HTTPS |
| `AURORA_PORT` | (Optional) Port for the web server (default: 3000) |
| `AURORA_SERVE_ROOT_FRONTEND` | (Optional) Set to `true` to restore legacy single-process behavior where frontend shell routes such as `GET /`, `/chat`, and `/chat/:tabUuid` serve/redirect into the bundled Aurora frontend. Defaults to `false`, so these routes return backend JSON for the hosted IPFS-frontend/API split. |
| `AURORA_FRONTEND_PUBLIC_URL` | (Optional) Public frontend URL included in backend JSON info responses when `AURORA_SERVE_ROOT_FRONTEND=false`, for example `https://chat.alfmir.net` or `https://chat.alfmi.ai`. |
| `IMAGES_ENABLED_2026` | (Optional) Controls whether Image Design creation controls are enabled (default: `true`). The primary Image Design navigation remains visible so users can discover the workspace and receive sign-in/availability messaging. |
| `DESIGN_TAB_FOR_ALL_PLANS` | (Optional) Set to `true` to allow Image Design tabs for all plans/users, including signed-out users, rather than requiring a Pro/Ultimate account (default: `false`). Image Design also remains usable when the accounts service itself is disabled. |
| `UNLIMITED_IMAGE_GENERATIONS` | (Optional) Set to `true` to disable Aurora's image-generation session limit (default: `false`) |
| `SEARCH_ENABLED_2026` | (Optional) Controls whether Search tab/UI is visible (default: `true`) |
| `DISABLE_2FA` | (Optional) Set to `true` to skip TOTP verification during login |
| `AWS_DB_URL` | PostgreSQL connection string for AWS RDS (Aurora) |
| `AWS_DB_HOST` | Hostname for AWS RDS (used with the credentials below when `AWS_DB_URL` is not set) |
| `AWS_DB_USER` | Username for AWS RDS |
| `AWS_DB_PASSWORD` | Password for AWS RDS |
| `AWS_DB_NAME` | Database name for AWS RDS |
| `AWS_DB_PORT` | Port for AWS RDS (default: 5432) |
| `WHITELIST_IP` | (Optional) Comma-separated list of IP addresses allowed to access the UI. Requests from `localhost` are always permitted |

Run `../setup_certbot.sh <domain> <email>` to quickly generate these files with
Let's Encrypt. After generation, execute `../setup_ssl_permissions.sh <domain> [user]`
so the specified user can access the key and certificate without root.

For `chat.alfe.sh`, the setup commands look like:
```bash
sudo ../setup_certbot.sh chat.alfe.sh <email>
sudo ../setup_ssl_permissions.sh chat.alfe.sh [user]
export HTTPS_KEY_PATH="/etc/letsencrypt/live/chat.alfe.sh/privkey.pem"
export HTTPS_CERT_PATH="/etc/letsencrypt/live/chat.alfe.sh/fullchain.pem"
```

### Enabling the **Image Design** tab

The primary **Image Design** navigation is always visible. To enable Image Design
creation controls and new-tab options:

1. Ensure the Aurora server process has `IMAGES_ENABLED_2026=true`.
2. Restart the server after changing env vars.
3. Hard-refresh the browser (or open a new private/incognito window) so `/aurora-config.js` is reloaded.

The frontend asset and service-worker URLs are release-versioned, so deployments
containing the Image Design access fix replace older cached JavaScript rather
than continuing to run the pre-fix click handler.

Example:

```bash
export IMAGES_ENABLED_2026=true
npm start
```

To generate designs through OpenRouter, set `OPENROUTER_IMAGE_API_KEY`,
`IMAGE_GEN_SERVICE=openrouter`, and `IMAGE_GEN_MODEL` to an image-capable model
ID in `.env`. Alternatively, select **OpenRouter** under **Chat Settings → Image
Service** and select the image model in Global AI Settings. Current image-output
models are listed at <https://openrouter.ai/models?output_modalities=image>.

The image-specific credentials are independent of the KAT chat credentials.
This allows chat to use an internal OpenAI-compatible server while images use
public OpenRouter. The old `OPENROUTER_API_KEY` and `OPENAI_BASE_URL` chat
configuration remains supported as a fallback. For example:

```dotenv
KAT_BASE_URL=https://kat.internal:8081/v1
KAT_API_KEY=internal-kat-key
# Only needed when the KAT endpoint uses a private/self-signed CA.
# KAT_CA_CERT=/home/your-user/caddy-kat-root.crt
OPENROUTER_IMAGE_API_KEY=sk-or-v1-your-public-openrouter-key
OPENROUTER_IMAGE_BASE_URL=https://openrouter.ai/api/v1
IMAGE_GEN_SERVICE=openrouter
IMAGE_GEN_MODEL=google/gemini-2.5-flash-image
```

For a self-hosted HTTPS KAT endpoint, set `KAT_CA_CERT` to the PEM root CA that
signed the server certificate. It is loaded at runtime after `.env` is read, so
it works from `.env`; `NODE_EXTRA_CA_CERTS` does not, because Node only reads it
at process startup.

If the KAT certificate is expired (for example, a Caddy `tls internal`
certificate that lapsed while Caddy was stopped) and you cannot renew it
immediately, set `KAT_TLS_INSECURE=true` as a last resort:

```dotenv
KAT_TLS_INSECURE=true
```

This disables verification for the KAT client only; other outbound TLS
connections keep normal verification. Restarting Caddy
(`sudo systemctl restart caddy`) renews an internal certificate, which is the
preferred fix.

### Publishing generated images as an eBay T-shirt listing

The **Image Design** sidebar shows an **eBay Upload** button beside each
generated image. The listing form can attach up to 12 generated images to a
fixed-price T-shirt listing; the image whose button opened the form is placed
first and becomes the primary product image. Before upload, Aurora scales each
selected design proportionally into the white print square of the bundled
black T-shirt template. Only the combined mockup images are sent to eBay.

Aurora publishes the selected images in two distinct steps:

1. Aurora uploads the files to the server and directory configured by
   `SFTP_URL`, authenticating with the key at `SFTP_KEY_FILE_PATH`.
2. Aurora retrieves each uploaded file from its anonymous public HTTP(S) URL
   before passing those URLs to the eBay Inventory API. eBay does not retrieve
   product images through FTP.

A bare IPv4 address works for the SFTP host. The same machine must also expose
the uploaded files through a publicly reachable web server on HTTP or HTTPS.
The variables have different jobs: `SFTP_URL` contains the SFTP username, host,
port, and upload directory, `SFTP_KEY_FILE_PATH` selects the PEM private key,
and `FTP_HTTP_BASE_URL` must be the
credential-free URL that an external eBay server can open. Using the same IP in
both variables is valid.
For example, if the SSH account is not chrooted and the upload directory is
`/home/uploads/ebay-images`, use its absolute filesystem path in `SFTP_URL`:

```dotenv
SFTP_URL=sftp://user@your-sftp-host.example/home/uploads/ebay-images
SFTP_KEY_FILE_PATH=/run/secrets/ebay-images.pem
FTP_HTTP_BASE_URL=http://your-sftp-host.example/listing-images
```

This uploads a generated file to
`/home/uploads/ebay-images/example.png`, while giving eBay the distinct public
URL `http://your-sftp-host.example/listing-images/example.png`. Do not use
`sftp://user@your-sftp-host.example/ebay-images` for this setup: because `admin` is not
chrooted, that path means `/ebay-images` at the filesystem root.

If nginx, Apache, or another web server exposes a different host, port, or
path, configure that mapping explicitly. The upload path and public URL path
do not need to match:

```dotenv
SFTP_URL=sftp://user@your-sftp-host.example/home/uploads/ebay-images
SFTP_KEY_FILE_PATH=/run/secrets/ebay-images.pem
FTP_HTTP_BASE_URL=http://your-sftp-host.example/listing-images
```

The HTTP(S) image route must be reachable without authentication. Before using
the eBay button, confirm an uploaded image returns a successful response from
outside the server:

```bash
curl -I http://your-sftp-host.example/listing-images/example.png
```

SFTP port 22 alone is not enough; the HTTP/HTTPS port must also be allowed
through the firewall.

Configure the eBay user token, inventory location, and business-policy IDs in
`Aurora/.env`:

```dotenv
EBAY_API_BASE=https://api.ebay.com
EBAY_OAUTH_TOKEN=your-ebay-user-access-token
EBAY_MARKETPLACE_ID=EBAY_US
EBAY_MERCHANT_LOCATION_KEY=your-inventory-location-key
EBAY_TSHIRT_CATEGORY_ID=15709
EBAY_TSHIRT_COLORS=Black
EBAY_FULFILLMENT_POLICY_ID=your-fulfillment-policy-id
EBAY_PAYMENT_POLICY_ID=your-payment-policy-id
EBAY_RETURN_POLICY_ID=your-return-policy-id
EBAY_CURRENCY=USD
```

`EBAY_TSHIRT_COLORS` is a comma-separated list of the choices shown by the
listing form. If it is omitted, Aurora offers `Black`, `White`, and `Grey`.
Set it to `Black` (as above) to start with only black shirts; later, use
`Black,White,Grey` to enable all three choices. The server also rejects colors
that are not in this list, so the form and submitted eBay listing stay aligned.

Use `https://api.sandbox.ebay.com` for `EBAY_API_BASE` while testing with eBay
sandbox credentials. The user access token must have the eBay Sell Inventory
and Account permissions required to create inventory items and publish offers.

#### Shirt pricing references

- [Shirt Pricing Tables](shirt-pricing/SHIRT_PRICING_TABLES.md) — corrected self-production,
  heat-press, and self-shipped USPS economics plus a placeholder table for
  Printify production and fulfillment.
- [Shirt Design Themes](shirt-pricing/SHIRT_DESIGN_THEMES.md) — prioritized evergreen,
  seasonal, and esoteric design categories with a suggested catalog split and
  execution guidance.
- [Shirt Design Chat](https://lumo.proton.me/u/13/c/a7cccd3e-77de-4f68-a7a8-2a28405fffed)
- [Shirt Chat and Pricing Table v1](https://lumo.proton.me/u/13/c/7318174c-dbd2-4063-8a53-08f92f5e2e95)
- [Shirt Chat and Pricing Table v2](https://lumo.proton.me/u/13/c/0bad3b4d-9560-4877-ba39-a2e14df91dd4)

### Obtaining API Keys
1. **OpenAI API Key**:
   - Visit [OpenAI API Keys](https://platform.openai.com/api-keys)
   - Create new secret key and paste into `.env`


### Deployment: public HTTPS on 443 with Caddy (Aurora runs non-root)

If Aurora runs as a non-root user, keep Aurora on unprivileged ports (for example `AURORA_PORT=8443` and `AURORA_HTTP_REDIRECT_PORT=8080`) and place Caddy in front for public `:443`.

1. Install Caddy (Ubuntu/Debian):

```bash
sudo apt update
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

2. Point DNS to your server and allow inbound `80/tcp` and `443/tcp`.

3. Configure Caddy reverse proxy (replace domain/IP values):

```caddyfile
chat.alfe.bot {
    tls /etc/caddy/certs/chat.alfe.bot/fullchain.pem /etc/caddy/certs/chat.alfe.bot/privkey.pem

    # Optional: IP allowlist for admin routes
    @admin path /db* /jobs* /settings*
    @admin_allowed {
        path /db* /jobs* /settings*
        remote_ip 203.0.113.10
    }
    handle @admin_allowed {
        reverse_proxy 127.0.0.1:8443
    }
    handle @admin {
        respond "Forbidden" 403
    }

    # Default app traffic
    handle {
        reverse_proxy 127.0.0.1:8443
    }
}
```

Then enable and reload Caddy:

```bash
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

`enable` is required for Caddy to start again after a reboot. Without it, the
HTTPS port stays closed and Caddy has to be started by hand each time.

4. Run Aurora as non-root:

```bash
cd Aurora
AURORA_PORT=8443 AURORA_HTTP_REDIRECT_PORT=8080 HTTPS_PUBLIC_PORT=443 ./run_server.sh
```

Aurora runs on port `8443` with a `443` redirect. In case of issues, to run with sudo on `443` manually:

```bash
sudo env \
  AURORA_PORT=443 \
  PORT=443 \
  AURORA_HTTP_REDIRECT_PORT=80 \
  HTTPS_PUBLIC_PORT=443 \
  ./run_server.sh
```


### Deployment: optional IPFS frontend shell

Aurora can export a static frontend shell to `dist-ipfs/` for IPFS gateway or DNSLink hosting. This only moves the browser shell and public assets to IPFS; dynamic API, chat, account, upload, job, and image-generation behavior still requires a live Aurora backend.

The current hosted Alfmir/Aurora deployment uses this split by default: the public frontend is served from IPFS, and the Aurora Node.js process is treated as the API/backend. Because of that, frontend shell routes on the backend (`/`, `/chat`, and `/chat/:tabUuid`) return a small JSON info/health payload instead of returning the full frontend HTML shell. This makes backend probes and API-origin checks unambiguous and avoids accidentally serving the non-IPFS frontend from the API host.

Recommended topology:

- `chat.alfmir.net` / `chat.alfmi.ai` → IPFS gateway or DNSLink static Aurora frontend shell.
- `chat-api.alfmir.net` → real Aurora backend running `./run_server.sh`.

#### How the IPFS frontend reaches the database

The IPFS-hosted Aurora frontend **does not connect to the database directly**. IPFS only serves static HTML, CSS, JavaScript, images, and the runtime shim. Database credentials must never be shipped inside the IPFS bundle.

The connection path is:

```text
Browser on IPFS gateway/DNSLink
  -> Aurora HTTP API backend (`AURORA_IPFS_API_BASE`)
  -> Aurora server DB layer
  -> PostgreSQL/Aurora/RDS via `AWS_DB_URL` or `AWS_DB_*`
```

So the real Aurora backend must stay online, keep its normal database configuration, and expose the API origin used at export time. The IPFS runtime rewrites dynamic browser calls to that backend API origin.

Backend `.env` example for an IPFS frontend/API split:

```bash
AWS_DB_URL=postgres://user:password@hostname:5432/dbname
AURORA_ALLOWED_FRONTEND_ORIGINS=https://chat.alfmir.net,https://chat.alfmi.ai,http://chat.alfmir.net,https://bafyYOURCID.ipfs.dweb.link
AURORA_CROSS_SITE_COOKIES=true
# Default/hosted behavior: / and /chat/* return backend JSON; frontend is served from IPFS/static host.
AURORA_SERVE_ROOT_FRONTEND=false
AURORA_FRONTEND_PUBLIC_URL=https://chat.alfmir.net
```

If you are self-hosting a single Aurora process and want the old behavior where frontend routes such as `GET /`, `/chat`, and `/chat/:tabUuid` serve or redirect into the bundled frontend/chat UI, set:

```bash
AURORA_SERVE_ROOT_FRONTEND=true
```

Leave it unset or set it to `false` when the frontend is hosted separately through IPFS/DNSLink, a static web host, a desktop app shell, or an IDE/plugin webview.

> **HTTPS frontend recommendation:** use `https://chat.alfmir.net` for production. A plain `http://chat.alfmir.net` page can call an HTTPS API, but it is a different origin from `https://chat.alfmir.net`, must be listed explicitly in `AURORA_ALLOWED_FRONTEND_ORIGINS`, and can break browser features that require a secure context. Cross-site login/session requests also require `AURORA_CROSS_SITE_COOKIES=true` so Aurora sets `SameSite=None; Secure` cookies that are sent back to `https://chat-api.alfmir.net`.

For the current deployment, the frontend may be served from either `.net` or `.ai`, but the API backend is `.net` only. The minimum backend environment should include:

```bash
AURORA_ALLOWED_FRONTEND_ORIGINS=https://chat.alfmir.net,https://chat.alfmi.ai,http://chat.alfmir.net
AURORA_CROSS_SITE_COOKIES=true
AURORA_SERVE_ROOT_FRONTEND=false
AURORA_FRONTEND_PUBLIC_URL=https://chat.alfmir.net
```

Then export/publish the IPFS frontend with the same public API origin:

```bash
cd Aurora
AURORA_IPFS_API_BASE=https://chat-api.alfmir.net npm run export:ipfs
# or use ./ipfs_publish.sh, which uses https://chat-api.alfmir.net
```

After switching the frontend to HTTPS, you may remove `http://chat.alfmir.net` from `AURORA_ALLOWED_FRONTEND_ORIGINS` once no users are loading the HTTP version. Keep both `https://chat.alfmir.net` and `https://chat.alfmi.ai` if both frontend domains remain active.

#### Self-hosted LAN backend + PostgreSQL notes

Do **not** reverse proxy PostgreSQL itself to the public internet. Keep PostgreSQL bound to localhost or a private LAN interface, and reverse proxy only the Aurora HTTP backend. The backend is the trusted process that owns `AWS_DB_URL` / `AWS_DB_*` and talks to PostgreSQL locally.

Typical self-hosted LAN topology:

```text
IPFS/DNSLink frontend in the browser
  -> HTTPS public API domain, for example https://chat-api.example.com
  -> Caddy/Nginx/Cloudflare Tunnel on the LAN host or router
  -> Aurora Node backend on 127.0.0.1:8443
  -> PostgreSQL on 127.0.0.1:5432 or private LAN only
```

Backend `.env` shape on the LAN host:

```bash
# PostgreSQL is local/private. Do not publish this port.
AWS_DB_URL=postgres://aurora_user:strong_password@127.0.0.1:5432/aurora

# Public API origin reached by the IPFS-hosted frontend.
AURORA_PORT=8443
AURORA_ALLOWED_FRONTEND_ORIGINS=https://chat.alfmir.net,https://chat.alfmi.ai,https://bafyYOURCID.ipfs.dweb.link
AURORA_CROSS_SITE_COOKIES=true
```

Caddy example when your router forwards public `443/tcp` to the LAN host:

```caddyfile
chat-api.example.com {
    reverse_proxy 127.0.0.1:8443
}
```

If you cannot or do not want to port-forward from a residential internet connection, use a tunnel service such as Cloudflare Tunnel, Tailscale Funnel, or another HTTPS tunnel. In that setup, the tunnel exposes only the Aurora HTTP backend domain; PostgreSQL still remains local/private and is never exposed directly.

When exporting the IPFS frontend, point it at the public backend API domain:

```bash
cd Aurora
AURORA_IPFS_API_BASE=https://chat-api.example.com npm run export:ipfs
```

Export the static shell:

```bash
cd Aurora
AURORA_IPFS_API_BASE=https://chat-api.alfmir.net npm run export:ipfs
```

Customize snapshotted shell routes with `AURORA_IPFS_ROUTES`:

```bash
cd Aurora
AURORA_IPFS_ROUTES="/,/chat,/code" \
AURORA_IPFS_API_BASE=https://chat-api.alfmir.net \
npm run export:ipfs
```

Publish with local Kubo/IPFS:

```bash
cd Aurora
export IPFS_HOME="$HOME/ipfs"
export IPFS_PATH="$IPFS_HOME/repo"
"$IPFS_HOME/kubo/ipfs" daemon
```

In another terminal:

```bash
cd Aurora
AURORA_IPFS_API_BASE=https://chat-api.alfmir.net npm run publish:ipfs
```

The publish command writes the resulting CID to `dist-ipfs.cid` and prints a gateway URL plus a DNSLink TXT record. Logged-in/account features require `AURORA_ALLOWED_FRONTEND_ORIGINS` and `AURORA_CROSS_SITE_COOKIES=true` on the backend when the IPFS frontend and backend use different origins.


#### Updating the existing production IPNS name

If NGINX points at the existing production IPNS name, for example:

```nginx
proxy_pass http://127.0.0.1:8080/ipns/k2k4r8nnce27y2pt1hbau0qs0guydof2n0iavnr25ytfkt0np6mkrt1e/;
```

run the update script from the machine/IPFS repo that has the matching IPNS private key:

```bash
cd Aurora
./ipfs_update.sh
```

`ipfs_update.sh` exports the frontend, adds `dist-ipfs/` to IPFS, pins the new CID, verifies that `AURORA_IPNS_KEY_NAME` maps to `AURORA_EXPECTED_IPNS_ID`, then publishes the new CID to the same IPNS name. By default it expects:

```bash
AURORA_IPNS_KEY_NAME=aurora-chat
AURORA_EXPECTED_IPNS_ID=k2k4r8nnce27y2pt1hbau0qs0guydof2n0iavnr25ytfkt0np6mkrt1e
AURORA_IPFS_API_BASE=https://chat-api.alfmir.net
```

Override those variables only if the production key name or backend API origin changes.


### Deployment: set up Printify API env vars for Aurora

If you use Aurora's Printify API endpoints (for example **Printify API Updates**, **Title Fix**, **Fix Mockups**, or **Finalize**), configure these on the machine that runs `Aurora/src/server.js`:

```bash
# in Aurora/.env
PRINTIFY_API_TOKEN=ptfy_your_token_here
PRINTIFY_SHOP_ID=12345678
```

### Deployment: install and configure LogisticaRIBT for Aurora upscale pipeline

Aurora's `/api/upscale` flow calls a RIBT post-processing script after the upscaled image is produced. On new servers, deploy `LogisticaRIBT` and point Aurora to its `run.sh` so the step does not fail with `ENOENT`.

```bash
# as the user that runs Aurora
mkdir -p /home/your-user/git
cd /home/your-user/git
git clone https://alfmi.ai/LogisticaRIBT.git
chmod +x /home/your-user/git/LogisticaRIBT/run.sh

# in Aurora/.env (recommended, even if using the default path)
RIBT_SCRIPT_PATH=/home/your-user/git/LogisticaRIBT/run.sh
```

Then restart Aurora and verify the configured path exists:

```bash
test -x /home/your-user/git/LogisticaRIBT/run.sh && echo "RIBT script ready"
```


### Job Queue Node API
A small helper class is provided for interacting with the printify pipeline queue from other Node.js processes. This allows running another Aurora server instance on a different machine and enqueueing jobs remotely.

```javascript
import JobQueueApi from './src/jobQueueApi.js';

const api = new JobQueueApi({ baseURL: 'http://remote-host:3000' });

// Add a job
await api.enqueue('image.png', 'upscale');

// Check current queue
const queue = await api.list();
console.log(queue);
```

All queue endpoints exposed by `server.js` are available through this API: `enqueue`, `remove`, `removeByDbId`, `removeFinished`, `stopAll`, `pause`, `resume`, and `state`.

## Using Amazon RDS (Aurora)

Aurora requires Amazon RDS (PostgreSQL/Aurora). Set `AWS_DB_URL` or the set of `AWS_DB_HOST`, `AWS_DB_USER`, `AWS_DB_PASSWORD`, `AWS_DB_NAME` and optionally `AWS_DB_PORT`. See `RDS_SETUP.md` for setup instructions.
