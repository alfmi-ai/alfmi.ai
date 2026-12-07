Place files in /opt/litellm 

https://chatgpt.com/c/697f7707-9164-832e-83b4-7599ad9f2bdf

2) Restart LiteLLM

   cd /opt/litellm
   docker compose restart litellm
   docker compose logs -f --tail=200 litellm


3) Test fallback works (force it)

LiteLLM supports forcing fallbacks by sending mock_testing_fallbacks: true in the request body.

MASTER=$(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)

curl -sS http://127.0.0.1:4000/v1/chat/completions \
-H "Content-Type: application/json" \
-H "Authorization: Bearer $MASTER" \
-d '{
"model": "glm-4.5-air",
"messages": [{"role":"user","content":"ping"}],
"mock_testing_fallbacks": true
}' | head -c 1000 && echo



## Adding a self-hosted KAT server

KAT Coder Pro V2.5 is routed to a self-hosted `llama-server` (see
`AlfeCode/deploy/debian/README.md`). LiteLLM reaches it through the
`kwaipilot/kat-coder-pro-v2.5` entry in `litellm-config.yaml`, which reads two
environment variables.

1) Point LiteLLM at the server in `/opt/litellm/.env`:

```dotenv
KAT_BASE_URL=https://<PUBLIC_IP>:8081/v1
KAT_API_KEY=sk-kat-...
```

`KAT_BASE_URL` must include `/v1`; LiteLLM appends `/chat/completions`.
`KAT_API_KEY` must be the same key `llama-server` was started with.

2) If the endpoint uses the Caddy self-signed CA, make the container trust it.
Copy the Caddy root into `./certs`, build a bundle with the public roots, and
set the Python trust variables:

```bash
cat /etc/ssl/certs/ca-certificates.crt /opt/litellm/certs/caddy-kat-root.crt \
  > /opt/litellm/certs/bundle.pem
```

```dotenv
SSL_CERT_FILE=/app/certs/bundle.pem
REQUESTS_CA_BUNDLE=/app/certs/bundle.pem
DISABLE_AIOHTTP_TRANSPORT=True
```

`./certs` is mounted at `/app/certs` by `docker-compose.yml`, so these paths are
container paths. See `certs/README.md`.

`DISABLE_AIOHTTP_TRANSPORT=True` is required on this build. The aiohttp transport
ignores the CA setting, so KAT requests fail with `CERTIFICATE_VERIFY_FAILED`
without it. The per-model `ssl_verify` option in `litellm-config.yaml` is not
applied on the `openai/` route, so do not rely on it.

Temporary stopgap while the CA is not in place: `SSL_VERIFY=False` in `.env`.
It turns off certificate checks for every upstream, including OpenRouter.

3) Recreate the container, not just restart, so new env and mounts apply:

```bash
cd /opt/litellm
docker compose up -d litellm
docker compose logs -f --tail=200 litellm
```

4) Verify through the proxy:

```bash
MASTER=$(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)

curl -sS http://127.0.0.1:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $MASTER" \
  -d '{
    "model": "kwaipilot/kat-coder-pro-v2.5",
    "messages": [{"role":"user","content":"ping"}],
    "max_tokens": 32
  }' | head -c 1000 && echo
```

### Troubleshooting

| Symptom | Cause |
| --- | --- |
| `unable to get local issuer certificate` in logs | `SSL_CERT_FILE` / `REQUESTS_CA_BUNDLE` missing, or the CA path is a host path instead of `/app/certs/...` |
| `Connection error` in logs, with `CERTIFICATE_VERIFY_FAILED` under `ssl:True` in the traceback | `DISABLE_AIOHTTP_TRANSPORT=True` missing from `.env` |
| `ssl_verify` set in `litellm-config.yaml` has no effect | Expected on the `openai/` route; use `SSL_CERT_FILE`, or `SSL_VERIFY` as a temporary stopgap |
| Timeouts on long agent prompts | The KAT deployment overrides the 30s global `request_timeout` with `timeout: 300`; raise it further for very large prompts |
| `400` about an unsupported parameter | Keep `drop_params: true` on the KAT deployment |
| `404` / model not found | `KAT_BASE_URL` missing `/v1`, or the upstream model id does not match `--alias` on `llama-server` |
| Works with `curl` on the host but 502s through LiteLLM | Container networking or TLS trust; test with `docker compose exec litellm curl ...` |

To add a *second* KAT box for the same model, repeat the `model_name` with a
different `api_base`/`api_key`; LiteLLM load-balances across deployments that
share a `model_name`.

Recommended: HTTPS via Caddy (real domain)
1) Install Caddy (Ubuntu 22.04)
   sudo apt update
   sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
   curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
   curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
   sudo apt update
   sudo apt install -y caddy

2) Point DNS to your server

Create an A record like litellm.alfe.sh -> <your public IP>.

Open inbound ports in your security group/firewall:

80/tcp and 443/tcp (for cert issuance + HTTPS)

Keep 4000 closed publicly

3) Configure Caddy reverse proxy
cat /etc/caddy/Caddyfile
   litellm.alfe.sh {
   tls /etc/caddy/certs/litellm.alfe.sh/fullchain.pem /etc/caddy/certs/litellm.alfe.sh/privkey.pem

        # --- UI allowlist ---
        # allows admin page 
        @ui path /ui*

        @ui_allowed {
                path /ui*
                remote_ip xx.xx.xx.xx
        }

        # Allowed IPs can access /ui
        handle @ui_allowed {
                reverse_proxy 127.0.0.1:4000
        }

        # Everyone else gets blocked from /ui
        handle @ui {
                respond "Forbidden" 403
        }

        # --- everything except /ui allowlist ---
        @non_ui {
                not path /ui /ui/*
        }

        # this allows for the LLM prompts 
        @non_ui_allowed {
                not path /ui /ui/*
                remote_ip xx.xx.xx.xx
        }

        handle @non_ui_allowed {
                reverse_proxy 127.0.0.1:4000
        }

        handle @non_ui {
                respond "Forbidden" 403
        }
}


sudo systemctl enable --now caddy
sudo systemctl reload caddy


Add -k flag to curl (equiv to --insecure) if testing with self-signed certs.

curl -k -sS https://localhost/v1/chat/completions \
-H "Content-Type: application/json" \
-H "Authorization: Bearer $MASTER" \
-d '{
"model": "glm-4.5-air",
"messages": [{"role":"user","content":"ping"}],
"mock_testing_fallbacks": true
}' | head -c 1000 && echo


## Expired key error (`Authentication Error - Expired Key`)

If you see an error like:

`[API Error: 400 Authentication Error - Expired Key ...]`

and your provider key (for example OpenRouter) is still active, this usually means a **LiteLLM proxy key** expired (not your upstream provider key).

### 1) Generate a new LiteLLM master key (Linux/Mac)

```bash
export LITELLM_MASTER_KEY="sk-$(openssl rand -base64 32 | tr -d '\n')"
echo "$LITELLM_MASTER_KEY"
```

If you run with Docker Compose, put this value in `/opt/litellm/.env` as `LITELLM_MASTER_KEY=...` and restart:

```bash
cd /opt/litellm
docker compose restart litellm
docker compose logs -f --tail=200 litellm
```

### 2) Use the master key to generate a new virtual key

```bash
MASTER=$(grep '^LITELLM_MASTER_KEY=' /opt/litellm/.env | cut -d= -f2)

curl -sS -X POST http://127.0.0.1:4000/key/generate \
  -H "Authorization: Bearer $MASTER" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "default-user",
    "models": ["openrouter/*"],
    "duration": null
  }'
```

Set `"duration": null` to avoid automatic expiry for that generated key.

### 3) Confirm where the error is coming from

The timestamped expiry message format indicates LiteLLM key management rejected the proxy key before/while routing the request.  
Check LiteLLM logs:

```bash
cd /opt/litellm
docker compose logs -f --tail=200 litellm
```
