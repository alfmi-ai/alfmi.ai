# Alfe AI  

## [Alfe AI](https://alfe.sh) Version 1: Sterling  


### FOSS AI Software Development Platform

![image](https://github.com/user-attachments/assets/62754c8a-d4a4-441f-9050-aeed4157926a)

#### System Requirements:
Linux, Debian, Ubuntu, and similar.

Windows Support is untested, official Windows support is planned.

Scripts to assist with setup of a Debian VM with QEMU are here: https://alfmi.ai

Standardized Debian deployment (from scratch, with app code in `/git/alfe-ai`, user repos in `/git/sterling`, Qwen CLI, and local git host demo setup): `deploy/debian/README.md`

---

1. Configure SSH key for GitHub. This script may be used: https://alfmi.ai
```
user@host:~/git$ ./generate_github_ssh_key.sh 
Generating public/private rsa key pair.
Enter file in which to save the key (/home/user/.ssh/id_rsa): /home/user/.ssh/id_rsa_test2
Enter passphrase (empty for no passphrase): 
Enter same passphrase again: 
Your identification has been saved in /home/user/.ssh/id_rsa_test2
Your public key has been saved in /home/user/.ssh/id_rsa_test2.pub
The key fingerprint is:
SHA256:<your-key-fingerprint> user@host
The key's randomart image is:
+---[RSA 4096]----+
|              *oo|
|       . + . = o.|
|        o X *   o|
|       + * O +  .|
|      + S . + o..|
|     . o   . =.o |
|        o   o.+ .|
|         o.o o.oo|
|        E...+.=BB|
+----[SHA256]-----+
user@host:~/git$ cat /home/user/.ssh/id_rsa_test2.pub
ssh-rsa AAAAB3NzaC1yc2E...<your-public-key>... user@host
user@host:~/git$ 
```

1.1. Copy the entire contents of your '.pub' file (Beginning with 'ssh-rsa') to a new SSH key within GitHub:  
https://github.com/settings/ssh/new  
https://github.com/settings/keys  

2. Ensure you have `nodejs` and `npm` installed on your system. On Debian, you can install them with:
```
sudo apt-get update
sudo apt-get install nodejs npm
```

3. Run `npm install` from the project root dir, you should see something similar to:
```
user@host(f73c49f, 0 changes):~/.alfe/git/alfe-ai-org/alfe-dev$ npm install

up to date, audited 410 packages in 2s

56 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
```

4. Copy `sample.env` to `.env`, and update it with your API keys.

5. Run `./run.sh` to run as the Development Environment.

6. Access the server at http://localhost:3001

7. Add a git repository to work on with http://localhost:3001/repositories/add , paste in the SSH url for the git repository to work on.

### Qwen CLI upgrade notes

For comments and implementation touchpoints related to Qwen run behavior, see this thread with upgrade instructions: 
https://chatgpt.com/c/698edc81-5688-8325-8c87-908e3b273373

#### Qwen CLI compatibility

| Qwen CLI version | KAT model | Status | Verification |
| --- | --- | --- | --- |
| `0.8.1` | KAT Coder Pro V2.5 | ✅ Working | AlfeCode launched the CLI and reported `[info] qwen -v: 0.8.1`; no issues have been observed. |

This is a record of a known-working combination, not a requirement that every
deployment pin Qwen CLI `0.8.1`. When validating another release, check the
version with `qwen -v` and add the tested result to this table.

#### Use the LiteLLM endpoint with Qwen

The enabled **KwaiPilot: KAT Coder Pro V2.5** model is configured to run the Qwen
CLI against the LiteLLM model name `kwaipilot/kat-coder-pro-v2.5` at
`https://litellm.alfe.sh/v1`. Put the proxy host and API key (this file is
ignored by Git) in `AlfeCode/.env`:

```dotenv
LITELLM_HOST=https://litellm.alfe.sh
LITELLM_API_KEY=sk-...
```

Start AlfeCode with `./run.sh`, open the Agent page, select **KwaiPilot: KAT Coder
Pro V2.5**, and choose **Qwen** as the engine. The runner maps `LITELLM_API_KEY` to
the `OPENAI_API_KEY` variable expected by Qwen for only that process; do not put
the actual secret in `model_only_models.json` or commit `.env`.

For running the KAT backend server itself, see the Debian deployment guide:
[`deploy/debian/README.md#running-kat-on-a-backend-server`](deploy/debian/README.md#running-kat-on-a-backend-server).

<!-- 8. In new chats, you can copy Agent Instructions from here: https://alfmi.ai (This will soon be integrated with the app)--><!--, I implemented this in an older branch, multiple agent support.)-->

### Environment variables

AlfeCode optionally loads the shared `shopify-integration` package for Shopify customer-account login and subscription checkout. Set `SHOPIFY_INTEGRATION_ENABLED=false` in `.env` to run without that package (for example, local development or stripped deployments). When unset it defaults to `true`; if the package is missing, AlfeCode logs a startup warning and disables Shopify routes instead of failing to start.

To run the web server over HTTPS, provide paths to your SSL certificate files:

- `HTTPS_KEY_PATH` – path to your private key
- `HTTPS_CERT_PATH` – path to your certificate

If both files exist the server starts in HTTPS mode, otherwise it falls back to HTTP.
You can generate a certificate automatically with `../setup_certbot.sh <domain> <email>`.

When HTTPS is active, AlfeCode also starts an HTTP redirect listener (default port `80`) that sends
all requests to HTTPS. This is controlled by:

- `ENABLE_HTTP_TO_HTTPS_REDIRECT` – defaults to `true`; set to `false` to disable HTTP redirects
- `HTTP_TO_HTTPS_REDIRECT_PORT` – defaults to `80`

To authenticate node heartbeat pings, set a shared key in `.env` using `ALFECODE_NODE_PING_KEY`.
On Debian/Ubuntu shells you can generate a 32-byte hex key with:
```
openssl rand -hex 32
```
Then add it to `.env` (same value on the CNC server and each node):
```
ALFECODE_NODE_PING_KEY=your_generated_value_here
```

To run the frontend/CNC separately from worker nodes, use these additional variables:

- `ALFECODE_NODE=true` on worker nodes so they send heartbeats.
- `ALFECODE_CNC_IP=https://your-frontend-host` on worker nodes so heartbeat posts to `/vm_runs/ping`.
- `ALFECODE_NODE_ID=worker-name-01` (optional worker identifier shown in node ping records).
- `ALFECODE_VM_HOST=worker-host-or-ip` on frontend/CNC to route agent and Qwen VM runs over SSH.
- `ALFECODE_VM_SSH_PORT=22` on frontend/CNC to enable VM/worker SSH execution.
- `ALFECODE_VM_USER=your-worker-user` on frontend/CNC for SSH login user.

For `/agent` prompt image recognition, configure these image-specific OpenAI variables:

- `ALFECODE_IMAGE_OPENAI_API_ENDPOINT` – OpenAI-compatible endpoint for image analysis (default: `https://api.openai.com/v1/responses`)
- `ALFECODE_IMAGE_OPENAI_API_KEY` – API key for the image-analysis endpoint
- `ALFECODE_IMAGE_MAX_UPLOAD_BYTES` – optional upload cap in bytes for image analysis (default: `10485760`, max allowed: `536870912`)
- `ALFECODE_IMAGE_ALLOW_NON_RESPONSES_ENDPOINT` – optional safety override; set `true` only if intentionally targeting a non-`/v1/responses` endpoint

The `/agent` image prompt helper uses model `gpt-5.4`.

### Related Repositories:  
Alfe AI / Agent Instructions: https://alfmi.ai

---

See the [LICENSE](https://alfmi.ai) file.

**Copyright (c) 2022-2026 [Nicholas Lochner](https://lochner.tech)**  
https://github.com/lochner-technology
