# Debian From-Scratch Deployment (Standardized)

This guide standardizes a fresh Debian deployment for **AlfeCode**.

It keeps app code and user repos separate:

- **User repo workspace root:** `/git/sterling`

That separation avoids collisions with repositories cloned by AlfeCode during normal usage.

---

## Option A (recommended): One-command bootstrap script

Run on a fresh Debian host after cloning this repository:

```bash
sudo apt-get update
sudo apt-get install -y git
git clone https://alfmi.ai/Alfmi.ai.git
cd Alfmi.ai
sudo bash ./AlfeCode/deploy/debian/bootstrap_alfecode_debian.sh
```

For split frontend/CNC + worker deployment, run the bootstrap on **both servers** with role-specific mode:

- **Frontend/CNC server:** use default standard mode (no split flag):

```bash
sudo bash ./AlfeCode/deploy/debian/bootstrap_alfecode_debian.sh
```

- **Worker server:** use split mode:

```bash
sudo bash ./AlfeCode/deploy/debian/bootstrap_alfecode_debian.sh --split-deployment
```

> Important: `--split-deployment` is for worker-oriented installs and skips local git-daemon demo setup.

### **After deployment, Run:**

[Jump to Running AlfeCode Step](https://alfmi.ai/Alfmi.ai/blob/main/AlfeCode/deploy/debian/README.md#7-run-alfecode)

What the script does:

1. Installs required system packages (`git`, `nodejs`, `npm`, `build-essential`, etc.).
2. Uses your existing checked-out repository (or `INSTALL_PATH` if set).
3. Creates `/git/sterling` for user repositories.
4. Runs `npm install` in `<your-checkout>/AlfeCode`.
5. Runs `install-qwen-0.10.1-from-git.sh` to install and link `qwen`.
6. Verifies `qwen --version` succeeds.
7. Configures local git host + demo repo (standard mode only).
8. Creates `data/config/repo_config.json` if missing.
9. In `--split-deployment` mode, skips local git-daemon demo setup for worker-oriented installs.

---

## Option B: Manual step-by-step deployment

### 1) Install system dependencies

```bash
sudo apt-get update
sudo apt-get install -y \
  ca-certificates curl git openssh-client npm nodejs build-essential
```

### 2) Create `/git` layout and clone AlfeCode repository

```bash
sudo mkdir -p /git
sudo git clone https://alfmi.ai/Alfmi.ai.git /git/alfe-ai
sudo mkdir -p /git/sterling
sudo chown -R "$USER:$USER" /git/alfe-ai /git/sterling
```

### 3) Install AlfeCode node dependencies

```bash
cd /git/alfe-ai/AlfeCode
npm install
```

### 4) Install Qwen CLI from project installer

```bash
cd /git/alfe-ai/AlfeCode
sudo bash ./install-qwen-0.10.1-from-git.sh
qwen --version
```

Expected: `qwen` prints a version and exits successfully.

### 5) Local git host server for demo repos (included in bootstrap)

If you are using manual setup, run:

```bash
cd /git/alfe-ai/AlfeCode
sudo bash ./githost/git-server.sh install
sudo bash ./githost/git-server.sh create-repo demo-repo
sudo bash ./githost/git-server.sh start-daemon
```

Demo clone URL from the same machine:

```bash
git clone git://127.0.0.1/demo-repo.git
```

### 6) Prepare runtime config + secrets

```bash
mkdir -p /git/alfe-ai/AlfeCode/data/config
touch /git/alfe-ai/AlfeCode/data/config/repo_config.json
```

Create `.env` in `/git/alfe-ai/AlfeCode` and set required keys.

### 7) Run AlfeCode

```bash
cd /git/alfe-ai/AlfeCode
./run.sh
```

#### HTTPS when running as a non-root user

`run.sh` supports non-root HTTPS by default using unprivileged ports:

- HTTPS app listener: `8443`
- HTTP→HTTPS redirect listener: `8080`
- Internal HTTP app listener: `3333`

Open locally:

- `https://localhost:8443`
- `http://localhost:8080` (redirects to HTTPS)

If you must expose standard public ports (`443`/`80`) while still running AlfeCode as non-root, place a reverse proxy in front.

#### Step-by-step: NGINX in front of AlfeCode (`8443`/`8080`)

1. **Run AlfeCode as a non-root user** and keep the default ports from `run.sh`:
   - HTTPS app listener: `8443`
   - HTTP→HTTPS redirect listener: `8080`

2. **Install NGINX + Certbot** (Debian/Ubuntu):

   ```bash
   sudo apt update
   sudo apt install -y nginx certbot python3-certbot-nginx
   ```

3. **TLS choice (production vs staging/dev)**:
   - **Production (public HTTPS):** issue/renew a certificate (replace with your real hostname):

     ```bash
     sudo certbot certonly --nginx -d your-host.example
     ```

   - **Staging/dev (HTTPS with no Certbot):** use AlfeCode's built-in self-signed cert flow:

     ```bash
     ENABLE_HTTPS=true HTTPS_PORT=8443 HTTP_TO_HTTPS_REDIRECT_PORT=8080 ./run.sh
     ```

     AlfeCode auto-generates `data/config/selfsigned-key.pem` and `data/config/selfsigned-cert.pem` if missing.

4. **Create a site config** at `/etc/nginx/sites-available/alfe-code.conf`:
   - **Production (with cert):**

   ```nginx
   server {
     listen 80;
     listen [::]:80;
     server_name your-host.example;

     return 301 https://$host$request_uri;
   }

   server {
     listen 443 ssl http2;
     listen [::]:443 ssl http2;
     server_name your-host.example;

     ssl_certificate     /etc/letsencrypt/live/your-host.example/fullchain.pem;
     ssl_certificate_key /etc/letsencrypt/live/your-host.example/privkey.pem;

     location / {
       proxy_pass https://127.0.0.1:8443;

       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto https;

       proxy_http_version 1.1;
       proxy_read_timeout 300;
     }
   }
   ```

   - **Staging/dev (HTTPS passthrough, no Certbot):**

   ```nginx
   server {
     listen 80;
     listen [::]:80;
     server_name your-host.example;

     return 301 https://$host$request_uri;
   }

   server {
     listen 443 ssl http2;
     listen [::]:443 ssl http2;
     server_name your-host.example;

     # Temporary internal/staging cert loaded by NGINX itself.
     # This is NOT from Certbot; provide your own local cert/key paths.
     ssl_certificate     /etc/nginx/ssl/staging.crt;
     ssl_certificate_key /etc/nginx/ssl/staging.key;

     location / {
       proxy_pass https://127.0.0.1:8443;

       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto https;

       proxy_http_version 1.1;
       proxy_read_timeout 300;

       proxy_ssl_verify off;  # staging/dev only: upstream uses self-signed cert
     }
   }
   ```

5. **Enable the site and validate config**:

   ```bash
   sudo ln -sf /etc/nginx/sites-available/alfe-code.conf /etc/nginx/sites-enabled/alfe-code.conf
   sudo nginx -t
   ```

6. **Reload NGINX**:

   ```bash
   sudo systemctl reload nginx
   ```

7. **Confirm end-to-end behavior**:
   - **Production:** `http://your-host.example` redirects to HTTPS (`301`), and `https://your-host.example` serves AlfeCode through NGINX on port `443` while app runs non-root on `127.0.0.1:8443`.
   - **Staging/dev (no Certbot):** `http://your-host.example` redirects to HTTPS (`301`), and `https://your-host.example` serves AlfeCode through NGINX on `443` while AlfeCode runs with a self-signed cert on `127.0.0.1:8443`.

> Notes:
> - If your DNS is not pointed yet, cert issuance will fail.
> - Keep firewall open for inbound `80` and `443`.
> - If you changed `HTTPS_PORT` in `run.sh`, update `proxy_pass` accordingly.
> - For staging/dev, you can avoid Certbot and still keep HTTPS by using self-signed certificates.
> - `proxy_ssl_verify off` should only be used in trusted staging/dev environments.

Optional override example:

```bash
ENABLE_HTTPS=true HTTPS_PORT=9443 HTTP_TO_HTTPS_REDIRECT_PORT=9080 ./run.sh
```

### 7.1) Optional: start AlfeCode at boot (screen service)

`AlfeCode/scripts/alfecode-screen.sh` starts `./run.sh` in a detached `screen`
session named `alfecode`, and `alfecode-screen.service` starts it as a systemd
user unit. This mirrors the Aurora (`aurora-screen.sh`) and ProjectView
(`projectview-screen.sh`) laptop setups.

Install as the user that owns the checkout (not root):

```bash
mkdir -p ~/.local/bin ~/.config/systemd/user
cp AlfeCode/scripts/alfecode-screen.sh ~/.local/bin/
cp AlfeCode/scripts/alfecode-screen.service ~/.config/systemd/user/
chmod +x ~/.local/bin/alfecode-screen.sh
# Edit ALFECODE_DIR in ~/.local/bin/alfecode-screen.sh if the checkout is elsewhere.

systemctl --user daemon-reload
systemctl --user enable --now alfecode-screen.service

# Let user services run at boot without a login session:
sudo loginctl enable-linger "$USER"
```

Check and manage:

```bash
screen -r alfecode                              # attach; Ctrl-a d to detach
systemctl --user status alfecode-screen --no-pager
journalctl --user -u alfecode-screen -n 50 --no-pager
tail -f ~/.local/state/alfecode/alfecode.log
systemctl --user restart alfecode-screen
```

Notes:

- `run.sh` runs `git fetch`, `git pull` and `npm install` before starting the
  server, so boot needs the network and any credentials the remote requires.
  The unit orders after `network-online.target`, and the script waits up to
  `NETWORK_WAIT_SECONDS` (default 60) for the git remote before launching.
- `node_modules` must already exist in the checkout; autostart does not install
  dependencies.
- The script exports `HTTPS_PORT` (default `8443`), `HTTP_TO_HTTPS_REDIRECT_PORT`
  (default `8080`) and `SERVER_PORT` (default `3333`), matching `run.sh`'s
  non-root defaults. Override them in the environment if needed.
- Ports must be free: stop any manual `./run.sh` or `screen -S alfecode` first.

### 8) Optional IPFS frontend shell deployment

The existing deployment mode still works. Keep using `./run.sh` and the NGINX reverse-proxy setup above when you want the server to serve the full Express/EJS AlfeCode app and backend from one host. IPFS mode is optional: it only publishes a static frontend shell to IPFS while the real dynamic AlfeCode backend continues to run in the standard mode.

Recommended production topology for the IPFS frontend option:

- `code.alfmi.ai` → IPFS gateway or DNSLink static frontend shell.
- `code-api.alfmi.ai` → real AlfeCode backend server running `./run.sh`.
- Dynamic API/account/git/agent routes still require the backend server; IPFS does not decentralize that backend behavior.

#### IPFS frontend prerequisites

- Node.js 18 or newer. The IPFS export script uses Node's built-in `fetch`.
- AlfeCode dependencies installed:

  ```bash
  cd /git/alfe-ai/AlfeCode
  npm install
  ```

- A working backend deployment reachable at the API base URL, for example `https://code-api.alfmi.ai`.
- Backend cross-domain session support when the IPFS frontend and API backend use different domains. Set `ALFE_ALLOWED_FRONTEND_ORIGINS` and `ALFE_CROSS_SITE_COOKIES=true` on the backend so login/session requests from IPFS gateways can use credentialed CORS and `SameSite=None; Secure` cookies.
- For local publishing, use the official Kubo/IPFS binary. You do **not** need to install it into `/usr/local/bin`; you can run it directly from the extracted `kubo/` directory and keep the IPFS repo/cache on a larger disk.

Backend `.env` example for a split IPFS frontend/API deployment:

```bash
ALFE_ALLOWED_FRONTEND_ORIGINS=https://code.alfmi.ai,https://bafyYOURCID.ipfs.dweb.link
ALFE_CROSS_SITE_COOKIES=true
```

#### Install Kubo/IPFS without writing to `/usr/local/bin`

This is useful on machines where `/` is low on space, or when you do not want to install the `ipfs` binary globally.

Choose an install/cache location on a disk with enough space. Example:

```bash
export IPFS_HOME="$HOME/ipfs"
mkdir -p "$IPFS_HOME"
cd "$IPFS_HOME"
```

Download Kubo and its SHA512 checksum:

```bash
wget https://dist.ipfs.tech/kubo/v0.41.0/kubo_v0.41.0_linux-amd64.tar.gz
wget https://dist.ipfs.tech/kubo/v0.41.0/kubo_v0.41.0_linux-amd64.tar.gz.sha512
sha512sum -c kubo_v0.41.0_linux-amd64.tar.gz.sha512
```

Expected checksum result:

```txt
kubo_v0.41.0_linux-amd64.tar.gz: OK
```

Extract it:

```bash
tar -xvzf kubo_v0.41.0_linux-amd64.tar.gz
cd kubo
./ipfs --version
```

Do **not** run the global install script when you want to avoid writing to `/usr/local/bin`:

```bash
# Do not run this on low-root-space systems:
# sudo bash install.sh
```

Instead, run the extracted binary directly:

```bash
./ipfs --version
```

Create a separate IPFS repo/cache directory outside the extracted binary directory. From the AlfeCode checkout you can use the idempotent helper script; it creates the missing repo directory and only runs `ipfs init` when the repo is not already initialized:

The short `init:ipfs` and `publish:ipfs` npm scripts are aliases for the Kubo helpers. They keep the older command examples working while still using the extracted Kubo/IPFS flow.

```bash
cd /git/alfe-ai/AlfeCode
export IPFS_HOME="$HOME/ipfs"
export IPFS_PATH="$IPFS_HOME/repo"
npm run init:ipfs
```

Manual equivalent:

```bash
mkdir -p "$IPFS_HOME/repo"
export IPFS_PATH="$IPFS_HOME/repo"
ipfs init
```

Start the daemon:

```bash
export IPFS_HOME="$HOME/ipfs"
export IPFS_PATH="$IPFS_HOME/repo"
"$IPFS_HOME/kubo/ipfs" daemon
```

Keep that terminal open while publishing.

Optional shell convenience so `ipfs` works without typing the full path:

```bash
echo 'export IPFS_HOME="$HOME/ipfs"' >> ~/.bashrc
echo 'export IPFS_PATH="$IPFS_HOME/repo"' >> ~/.bashrc
echo 'export PATH="$IPFS_HOME/kubo:$PATH"' >> ~/.bashrc
source ~/.bashrc

which ipfs
ipfs --version
echo "$IPFS_PATH"
```

Expected shape:

```txt
$HOME/ipfs/kubo/ipfs
ipfs version 0.41.0
$HOME/ipfs/repo
```

#### Export the static frontend shell

```bash
cd /git/alfe-ai/AlfeCode
ALFE_IPFS_API_BASE=https://code-api.alfmi.ai npm run export:ipfs
```

The export writes the static shell and copied public assets to `dist-ipfs/`. Exported pages include a small runtime shim that sends dynamic requests such as `/api`, `/vm_runs`, `/auth`, `/support`, and `/agent` to `ALFE_IPFS_API_BASE`.

To customize which routes are snapshotted into `dist-ipfs/`, set `ALFE_IPFS_ROUTES` as a comma-separated list:

```bash
cd /git/alfe-ai/AlfeCode
ALFE_IPFS_ROUTES="/,/agent/settings,/repositories" \
ALFE_IPFS_API_BASE=https://code-api.alfmi.ai \
npm run export:ipfs
```

#### Publish with local extracted Kubo/IPFS

Make sure the daemon is running in another terminal first:

```bash
export IPFS_HOME="$HOME/ipfs"
export IPFS_PATH="$IPFS_HOME/repo"
"$IPFS_HOME/kubo/ipfs" daemon
```

Then publish from the AlfeCode directory.

If you added Kubo to `PATH`, or exported `IPFS_HOME` so the scripts can find `$IPFS_HOME/kubo/ipfs`:

```bash
cd /git/alfe-ai/AlfeCode
ALFE_IPFS_API_BASE=https://code-api.alfmi.ai npm run publish:ipfs
```

If you did **not** add Kubo to `PATH`, run the equivalent command with the full binary path:

```bash
cd /git/alfe-ai/AlfeCode
ALFE_IPFS_API_BASE=https://code-api.alfmi.ai npm run export:ipfs
CID="$(IPFS_PATH="$HOME/ipfs/repo" \
  "$HOME/ipfs/kubo/ipfs" add -Qr --cid-version=1 dist-ipfs | tail -n1)"
echo "$CID" > dist-ipfs.cid
echo "CID: $CID"
echo "Gateway:"
echo "https://${CID}.ipfs.dweb.link"
echo
echo "DNSLink TXT:"
echo "_dnslink.code.alfmi.ai TXT dnslink=/ipfs/${CID}"
```

The publish flow:

1. Runs `npm run export:ipfs`.
2. Runs `npm run init:ipfs` to create and initialize the configured IPFS repo if it is missing.
3. Adds `dist-ipfs/` to IPFS with CIDv1.
4. Writes the resulting CID to `dist-ipfs.cid`.
5. Prints a gateway URL and DNSLink TXT record.

Manual equivalent when `ipfs` is on `PATH` (keep `IPFS_PATH` exported if your repo should live outside `$HOME/.ipfs`):

```bash
cd /git/alfe-ai/AlfeCode
ALFE_IPFS_API_BASE=https://code-api.alfmi.ai npm run export:ipfs
ipfs add -Qr --cid-version=1 dist-ipfs
```

Manual equivalent when running from the extracted Kubo directory:

```bash
cd /git/alfe-ai/AlfeCode
ALFE_IPFS_API_BASE=https://code-api.alfmi.ai npm run export:ipfs
IPFS_PATH="$HOME/ipfs/repo" \
  "$HOME/ipfs/kubo/ipfs" add -Qr --cid-version=1 dist-ipfs
```

#### DNSLink example

After publishing, set a DNS TXT record similar to this, replacing `<CID>` with the CID printed by Kubo:

```txt
_dnslink.code.alfmi.ai TXT dnslink=/ipfs/<CID>
```

The exact DNS provider UI varies. Some providers want only `_dnslink` as the host when you are editing the `code.alfmi.ai` zone; others want the full `_dnslink.code.alfmi.ai` name.

When moving a host from the previous `alfmir.ai` domain, add the `_dnslink` record for the new name first and leave the old record and certificate in place until traffic drains, so the old name keeps resolving to the same CID. Also extend `ALFE_ALLOWED_FRONTEND_ORIGINS` (and `AURORA_ALLOWED_FRONTEND_ORIGINS` for chat) with the new origins before switching the canonical URLs, otherwise the IPFS frontend will fail CORS against the backend.

#### Validate the IPFS frontend

1. Open the printed gateway URL, for example `https://<CID>.ipfs.dweb.link`.
2. Confirm the static pages load from IPFS.
3. In browser developer tools, confirm dynamic calls for `/api`, `/vm_runs`, `/auth`, `/support`, or `/agent` are rewritten to the configured backend such as `https://code-api.alfmi.ai`.
4. Important: logged-in/account features require backend CORS and cross-site cookie settings when the IPFS frontend and API backend are on different domains. Set `ALFE_ALLOWED_FRONTEND_ORIGINS` and `ALFE_CROSS_SITE_COOKIES=true` on the backend; otherwise login/session requests from the IPFS gateway will fail.

#### Roll back to old/full-server mode

To return to the old mode, point `code.alfmi.ai` back to the server/NGINX deployment and keep running AlfeCode with `./run.sh`. No code change is required. The IPFS frontend deployment removes the frontend shell from the server path, but the backend remains the normal AlfeCode server.

### 9) Optional split deployment wiring (frontend/CNC + worker)

If this machine is the **worker node**, set in `.env`:

```bash
ALFECODE_NODE=true
ALFECODE_CNC_IP=https://<frontend-cnc-host>
ALFECODE_NODE_PING_KEY=<shared-secret>
ALFECODE_NODE_ID=worker-01
SESSION_GIT_BASE_PATH=/git/sterling
```

If this machine is the **frontend/CNC**, set in `.env`:

```bash
ALFECODE_NODE_PING_KEY=<shared-secret>
ALFECODE_VM_HOST=<worker-host-or-ip>
ALFECODE_VM_SSH_PORT=22
ALFECODE_VM_USER=<worker-ssh-user>
```

---

## Quick validation checklist

```bash
test -d /git/alfe-ai && echo "OK: /git/alfe-ai exists" # Only if using this directory, you can install in a different directory
test -d /git/alfe-ai/AlfeCode && echo "OK: app directory exists"
test -d /git/sterling && echo "OK: /git/sterling (user repos root) exists"
command -v qwen && echo "OK: qwen is on PATH"
qwen --version
```

If using local git host for demo repos:

```bash
test -d /srv/git/repositories/demo-repo.git && echo "OK: demo-repo exists"
systemctl is-active git-daemon || systemctl is-active git-daemon.service
```

If any command fails, re-run the bootstrap script and inspect output.

---

## Split deployment: frontend/CNC + worker node (recommended for scale)

Use this pattern when you want user working directories and Qwen execution to run on a separate server from the AlfeCode web frontend.

### Server roles

- **Frontend/CNC server**
  - Runs AlfeCode web UI/API.
  - Receives worker heartbeat pings at `/vm_runs/ping`.
  - Triggers agent/Qwen runs over SSH to worker nodes.
- **Worker server**
  - Hosts user repo workspace (for example `/git/sterling`).
  - Runs Qwen CLI and agent execution workload.
  - Sends heartbeat pings to frontend/CNC.

### Frontend/CNC setup (`/git/alfe-ai/AlfeCode/.env`)

```bash
ALFECODE_NODE_PING_KEY=<shared-secret>
ALFECODE_VM_HOST=<worker-host-or-ip>
ALFECODE_VM_SSH_PORT=22
ALFECODE_VM_USER=<worker-ssh-user>
```

### Worker setup (`/git/alfe-ai/AlfeCode/.env`)

```bash
ALFECODE_NODE=true
ALFECODE_CNC_IP=https://<frontend-cnc-host>
ALFECODE_NODE_PING_KEY=<shared-secret>
ALFECODE_NODE_ID=worker-01
SESSION_GIT_BASE_PATH=/git/sterling
```

### Worker SSH prerequisites

On the worker, ensure the SSH user can:

- read/write the user workspace root (`/git/sterling`), and
- execute `node`, `npm`, and `qwen`.

### Split deployment validation

From worker:

```bash
command -v qwen && qwen --version
curl -k -X POST "https://<frontend-cnc-host>/vm_runs/ping" \
  -H "Content-Type: application/json" \
  -H "x-alfecode-node-key: <shared-secret>" \
  -d '{"hostname":"worker-01","nodeId":"worker-01"}'
```

From frontend:

```bash
ssh -p 22 <worker-ssh-user>@<worker-host-or-ip> 'command -v qwen && qwen --version'
```

## Running KAT on a backend server

Instructions for running KAT Coder Pro V2.5 on a backend server are captured in
these chats:

- [Running KAT on the backend server](https://lumo.proton.me/u/13/c/40cf585c-d8a9-490e-aabb-f57b0938d32f)
- [KAT 2.5 HTTPS setup (Kilo chat)](https://app.kilo.ai/cloud/chat?sessionId=ses_ebb994aabfffx7ej97EvaAQYAJ)

Start the KAT Coder server with `llama-server`. Bind it to loopback so only the
local TLS proxy below can reach it:

```bash
cd ~/llama/llama-b10809
screen -S katcoder
./llama-server -m ~/models/Kwaipilot_KAT-Coder-V2.5-Dev-Q4_K_M.gguf \
  --device Vulkan1 -ngl 99 --n-cpu-moe 15 --load-mode none \
  -c 131072 -fa on --jinja \
  --api-key "$KAT_API_KEY" \
  --host 127.0.0.1 --port 8082
```

Or use the wrapper script (set `--host 127.0.0.1 --port 8082` there as well):

```bash
cd ~/llama/llama-b10809
screen -S katcoder
./runcommand.sh
```

These examples use `8082` because Caddy below reuses `8081`. If you are not
putting Caddy in front, run on `0.0.0.0:8081` instead — but then the API key and
prompts travel in cleartext off-LAN.

### Exposing KAT over HTTPS (Caddy TLS reverse proxy)

`llama-server` only speaks plain HTTP. Put a TLS-terminating reverse proxy in
front of it so the API key and prompts are encrypted. Caddy is used here because
it can issue a self-signed certificate for an IP address (no domain required),
streams SSE responses natively, and forwards the `Authorization` header by
default.

Topology:

- `llama-server` -> `127.0.0.1:8082` (loopback only).
- Caddy -> `0.0.0.0:8081` (TLS), `reverse_proxy 127.0.0.1:8082`.
- The router's existing external `8081` forward points at this host's `8081`.
- No domain is needed: the certificate carries the public IP as an IP SAN.

> **Port conflicts.** If this desktop also hosts Lemmy, its `443` (TLS proxy) and
> `4002` (Lemmy backend) are already taken. Do not bind Caddy to `443` or `4002`
> for KAT. Reusing the already-forwarded `8081` avoids adding a second WAN port.

#### 1) Install Caddy

`apt install caddy` alone only works on some distributions. Use Caddy's official
apt repository:

```bash
sudo apt install --yes debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg
sudo chmod o+r /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install --yes caddy
```

#### 2) Configure Caddy

Replace `/etc/caddy/Caddyfile` (substitute your public IP for `<PUBLIC_IP>`):

```caddy
{
        auto_https disable_redirects
        default_sni <PUBLIC_IP>
}

https://<PUBLIC_IP>:8081, https://127.0.0.1:8081 {
        tls internal
        reverse_proxy 127.0.0.1:8082
}
```

Why each line matters:

- `tls internal` issues a self-signed certificate from Caddy's local CA, so no
  domain or ACME challenge is required.
- `default_sni` is required for IP-based clients. Browsers and Node do not send
  SNI when the URL contains an IP literal. Without a default, Caddy cannot choose
  a certificate and aborts the handshake with `alert 80 (internal_error)`.
- The certificate is bound to the IP. If the ISP rotates the public IP, update
  the site address, restart Caddy, and update the client URL. The root CA does
  not change, so clients do not need a new CA file.

Format, validate, then **enable and restart** (not `reload`; `caddy reload` can
hang when the admin API is unreachable):

```bash
sudo caddy fmt --overwrite /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable caddy
sudo systemctl restart caddy
sudo journalctl -u caddy --no-pager -n 40
sudo ss -tlnp | grep -E ':(8081|8082)\b'
```

Expect `8081` owned by `caddy` and `8082` by `llama-server`.

> **Caddy does not autostart at boot unless it is enabled.** Installing the
> package does not guarantee the unit is enabled in this setup, and a Caddy that
> was only started by hand does not come back after a reboot. When that happens
> the KAT HTTP endpoint on `8082` keeps answering while HTTPS on `8081` refuses
> connections, which looks like a TLS or certificate fault but is just a stopped
> service. Enable it once and verify:
>
> ```bash
> sudo systemctl enable --now caddy
> systemctl is-enabled caddy   # expect: enabled
> systemctl is-active caddy    # expect: active
> ```

#### 3) Router and firewall

- Router: forward external `8081` to this host's `8081`. If the existing KAT
  port-forward already works, reuse it; no new rule is needed.
- `ufw`: allow `8081` from the client only, then deny the rest:

```bash
sudo ufw allow from <CLIENT_IP> to any port 8081 proto tcp
sudo ufw deny 8081/tcp
sudo ufw status numbered
```

Keep the allow rule above the deny rule. With NAT, the source address the host
sees may be the router rather than the client; verify with
`sudo ss -tn 'sport = :8081'` while the client connects.

#### 4) Extract the CA for clients

Caddy's root CA is stored at:

```
/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt
```

The parent directory is `0700 caddy:caddy`; copy the root out instead of
changing its permissions:

```bash
sudo install -o "$USER" -g "$(id -gn)" -m 0644 \
  /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt \
  "$HOME/caddy-kat-root.crt"
```

Copy that file to each client. Clients must trust this **root**, not the leaf or
the intermediate.

#### 5) Point Aurora at the HTTPS endpoint

In `Aurora/.env`:

```dotenv
KAT_BASE_URL=https://<PUBLIC_IP>:8081/v1
KAT_API_KEY=sk-kat-...
KAT_CA_CERT=/home/<user>/caddy-kat-root.crt
```

`KAT_CA_CERT` is read by Aurora **after** `.env` is loaded and is applied to
Node's TLS trust store at runtime. Use it instead of `NODE_EXTRA_CA_CERTS`:
Node reads `NODE_EXTRA_CA_CERTS` once at process startup, before `dotenv` runs,
so a value placed in `.env` has no effect. (`NODE_EXTRA_CA_CERTS` still works if
exported in the shell before starting Aurora.)

The same `sk-kat-...` API key passes through Caddy to `llama-server`.

If the KAT certificate has expired because Caddy was not running long enough to
renew it, restart Caddy first (`sudo systemctl restart caddy`). As a last resort
for Aurora, `KAT_TLS_INSECURE=true` in `Aurora/.env` disables certificate
verification for KAT requests only.

Other clients that call the same endpoint (for example the
`AlfeCode/agent-tools` CLIs) must also trust the root CA. Export
`NODE_EXTRA_CA_CERTS=/path/to/caddy-kat-root.crt` in the environment that
launches them.

#### 6) Verify

Copy `caddy-kat-root.crt` to the client first, then:

```bash
openssl s_client -connect <PUBLIC_IP>:8081 </dev/null   # shows the cert
curl --cacert "$HOME/caddy-kat-root.crt" \
  https://<PUBLIC_IP>:8081/v1/models \
  -H "Authorization: Bearer $KAT_API_KEY"
```

A `200` with a model list means TLS, trust, routing, and the upstream all work.

Symptom guide:

| Symptom | Cause | Fix |
| --- | --- | --- |
| HTTPS on `8081` fails after a reboot while HTTP on `8082` still works | Caddy is not enabled, so it did not start at boot | `sudo systemctl enable --now caddy`; confirm with `systemctl is-enabled caddy` |
| TCP connects, then `read 0 bytes` + `errno=104` (bare reset) | The port-forward is not reaching Caddy | Check the router rule and run `sudo tcpdump -ni any 'tcp port 8081'` |
| `alert 80 (internal_error)` | Caddy received the ClientHello but could not select a certificate | Add `default_sni <PUBLIC_IP>` |
| `unable to get local issuer certificate` | Client does not trust the Caddy root | Set `KAT_CA_CERT` (or exported `NODE_EXTRA_CA_CERTS`) to the current root |
| `ECONNRESET` from one network only | Hairpin NAT or VPN path | Test from another network, or use the LAN IP |
| Name mismatch on `127.0.0.1` | Certificate SAN is the public IP | Use `--insecure` for local tests, or test via the public IP |

> Alternative: a WireGuard tunnel between client and server also avoids
> cleartext. It is more fiddly with full-tunnel VPNs such as Proton and loses the
> IP-based certificate. Caddy on the already-forwarded port is simpler.

## GitServer   
GitServer may also need to be deployed depending on your use case. Instructions for GitServer deployment can be found in the GitServer directory.
