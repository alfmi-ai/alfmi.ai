# Alfmi.ai v4.1
## On-premise & Cloud AI
AI code agent for full-project workflows.

Alfmi.ai runs real end-to-end coding jobs against full repositories: it checks out code, executes an agent run from your prompt, and produces a reviewable diff you can merge. It’s open-source, available under a custom license (see LICENSE), with a hosted cloud experience plus a self-host path.

**An entire AI workspace for building. Code, Chat, Image Design.**

## Quick links

- [Key features](#key-features)
- [Screenshots](#screenshots)
- [Getting started and deploy](#getting-started-and-deploy)
- [Downloadable app](#downloadable-app)
- [License](#license)
- [Architecture](#architecture)
- [System backup references](#system-backup-references)
- [Company](#company)

## Key features

### Fully Available
- **AI code agent (primary): full-project workflows**
  - Runs against git repos (branch-based runs, patch generation, diff review, merge workflow).
  - Optimized for “do the work” prompts rather than chat-only assistance.
- **AI chat**
  - Workspace chat for planning and iteration.

### Available Partially in Code
- **Project management (GitHub-style tasks)**
  - Lightweight task boards / project management.
- **AI image design**
  - Generate and iterate on images inside the Chat workspace.
- **AI search (included in chat)**
  - Fast search.
- **Git hosting / repo workflows**
  - Repo operations for standard git collaboration.
- **Printify Integration**
  - Use your Printify API key to add designs to your stores.
- **Alfmi Shell | ALSH**
  - Bash Shell modifications with Alfmi.ai integration.

## Screenshots

See https://lochner.tech/alfmi.ai.html

## Getting started and deploy

The full source code is available under the MIT License (see [`LICENSE`](LICENSE)), but **self-deployment documentation is still being improved, with plans for easier options such as Docker, Snap, and Flatpak**. If you want to run your own instance today, start with the existing technical docs and scripts in this repo:

- **AlfeCode (code UI / code agent / repo execution)**
  - Debian standardized deployment guide: [`AlfeCode/deploy/debian/README.md`](AlfeCode/deploy/debian/README.md)
  - Related scripts live alongside the guide (e.g., bootstrap + installers).
- **Aurora (chat workspace UI / services)**
  - Current run notes: [`RUNNING.md`](RUNNING.md)
  - Service-level notes: [`Aurora/README.md`](Aurora/README.md) and [`Aurora/.env.example`](Aurora/.env.example)
- **LLM routing / proxy configuration**
  - LiteLLM notes: [`litellm/readme.md`](litellm/readme.md)
  - Model config example: [`litellm/litellm-config.yaml`](litellm/litellm-config.yaml)
  - Running KAT Coder on a backend server: [`AlfeCode/deploy/debian/README.md`](AlfeCode/deploy/debian/README.md#running-kat-on-a-backend-server)
- **Desktop boot autostart (IPFS, KAT Coder, Caddy)**
  - Systemd units, config, and verification: [`desktop-autostart/README.md`](desktop-autostart/README.md)
- **App boot autostart (AlfeCode, Aurora, ProjectView)**
  - AlfeCode: [`AlfeCode/scripts/alfecode-screen.sh`](AlfeCode/scripts/alfecode-screen.sh) and [`AlfeCode/scripts/alfecode-screen.service`](AlfeCode/scripts/alfecode-screen.service) (install steps in [`AlfeCode/deploy/debian/README.md`](AlfeCode/deploy/debian/README.md#71-optional-start-alfecode-at-boot-screen-service))
  - Aurora: [`Aurora/scripts/aurora-screen.sh`](Aurora/scripts/aurora-screen.sh)
  - ProjectView: [`ProjectViewStandalone/scripts/projectview-screen.sh`](ProjectViewStandalone/scripts/projectview-screen.sh)

If you hit gaps or outdated steps, please **open an issue**—tightening the self-host flow is an active effort.

## Downloadable App

A downloadable AlfeCode + Aurora app is currently being prototyped in this PR and is not complete yet. The in-progress packaging work lives under [`packaging/alfe-aurora-app`](packaging/alfe-aurora-app/README.md) and is intended to explore a single local app that runs AlfeCode and Aurora together without IPFS, using one local frontend/backend gateway and local SQLite persistence.

The current direction is:

- **Desktop:** Electron + electron-builder targets for Windows, Linux, and macOS installers/packages.
- **Mobile:** Capacitor preparation for Android and iOS shells.
- **Local mode:** Aurora can be started with a SQLite backend for packaged/offline-style use.
- **Single local origin:** the app shell is intended to route Aurora and AlfeCode through one local gateway instead of separate public services.

This section is intentionally worded as incomplete: build outputs, installer signing/notarization, mobile-store readiness, dependency bundling, and full end-to-end packaging validation are still in progress.

## License

MIT License - see [`LICENSE`](LICENSE). 
Payments modules will be source-available but not licensed for commercial use.

## Architecture

Alfmi.ai’s value is the **agent + workflow layer**: repo execution, branching, diffs, task/workspace integration, and the UI that ties it together. Models are **swappable backends**—you should be able to choose based on speed, cost, and privacy requirements.

### Premium model path

- **Default engine (paid/cloud):** **KAT-Coder V2.5**
- KAT is the premium default today, but it’s not the product—Alfmi.ai is designed to keep model backends interchangeable over time.

### Qwen CLI compatibility

The following Qwen CLI version has been exercised with the hosted KAT endpoint:

| Qwen CLI version | KAT model | Status | Notes |
| --- | --- | --- | --- |
| `0.8.1` | KAT Coder V2.5 | ✅ Working | Confirmed from a launch reporting `qwen -v: 0.8.1`; no compatibility issues observed. |

This table records tested combinations rather than declaring other Qwen CLI
versions incompatible. See the [AlfeCode Qwen setup notes](AlfeCode/README.md#qwen-cli-compatibility)
for the runtime configuration.

### Self-hosted and open model path

- **Supported open path:** **Qwen3-Coder-30B-A3B**
- Secondary path (capacity-limited)

### Server architecture

Server Architecture is divided into separate components. For code.alfmi.ai, it has separate front-end servers, a back-end working-environment server, a git host, a separate database server, and a separate LiteLLM proxy server.

The front-end is hosted as multiple round-robin webservers for easy scalability. The front-end servers do not retain any user information, so it is easy to scale up as many as needed, and it does not matter which front-end server the user connects to. The chat.alfmi.ai has a separate front-end server, but shares the database server.

The back-end working-environment server, to start, hosts the users working environment and runs the AI code agent on the working environment, it also hosts the Qwen 30b LLM model on the GPU. As users grow, multiple back-end servers will be scaled similar to the front-end. The LiteLLM proxy server routes for the chat.alfmi.ai front-end and for the advanced Kwaipilot: KAT-Coder-Pro V2 model for the code agent.

The AI agent that runs on user code is ran unpriveledged, and sandboxed, isolating operations to read/write on the users files only, and git operations. Preventing any code execution or directory escape.

### Privacy and security

Alfmi.ai is built with a focus on privacy and security. User data sent in chats/LLM prompts is encrypted on disk/in database using a zero-access-style approach, so the data is not accessible by Alfmi.ai when it is not actively in use by Alfmi.ai services. User git working directories are encrypted the same way whenever the AI agent is not actively working in a user’s directory (This allows user code to remain as private as possible, if the user uses an external git integration like GitHub instead of the Alfmi.ai git host.). Redaction controls are applied to reduce accidental exposure in logs and operational telemetry.


### 🛡️ Decentralized Infrastructure & Security Posture / IPFS frontend and backend root behavior

This project utilizes static IPFS frontends for improved security: frontend releases are immutable, content-addressed, and independently verifiable by CID through compatible gateways when providers retain a copy. The following security and compliance controls mitigate potential risks associated with peer-to-peer network participation.

See package https://github.com/alfmi-ai/IPFSVerifier for details on front-end code verification.

For the hosted Alfmi deployment, we are currently serving the Aurora browser frontend from IPFS and using the Node.js Aurora process as the live API/backend only. In that hosted mode, the backend root path (`/`) should not return the full frontend HTML shell; all requests to `/` return a small JSON backend info payload instead. Dynamic browser requests from the IPFS frontend still go to the Aurora HTTP API backend for chat, account, upload, image generation, job, and database-backed behavior.

This split keeps the static UI cacheable on IPFS while ensuring database credentials and mutable application state remain only on the trusted backend server. The IPFS frontend never connects directly to PostgreSQL/Aurora/RDS; it calls the configured Aurora API origin, and the backend owns database access.

Self-hosters, desktop-app experiments, IDE/plugin integrations, and future packaged deployments may still want the old single-process behavior where Aurora serves the browser shell from `/`. To restore that behavior, run the Aurora backend with:

```bash
AURORA_SERVE_ROOT_FRONTEND=true
```

When `AURORA_SERVE_ROOT_FRONTEND=true`, `GET /` uses the legacy frontend/chat-tab flow. When the variable is omitted or set to `false`, `/` is backend metadata JSON and the frontend should be served separately, for example from IPFS, DNSLink, a desktop shell, an IDE/plugin webview, or another static host.

#### Configuration Safeguards

| Factor | Implementation | Status |
| --- | --- | --- |
| Content Ownership | Hosts only officially deployed assets (Alfmi, Lochner). | ✅ Verified |
| Providing Strategy | `Provide.Strategy="pinned"` (advertises explicit pins only). | ✅ Active |
| Public Gateway | Port 8080/8088 blocked; node not open to random requests. | ✅ Secured |
| Intent | No known distribution of unauthorized material. | ✅ Compliant |

#### Operational Security Model

**Active Providing vs. Passive Caching** Liability in P2P networks typically attaches to voluntary distribution rather than incidental storage. By configuring `Provide.Strategy="pinned"`, the node programmatically restricts advertisement to explicitly authorized content. Unreferenced data remains local cache indistinguishable from standard browser artifacts.

**Network Isolation** The node does not function as a public gateway. Incoming connections on HTTP ports (8080/8088) are denied at the firewall level. All external traffic is routed through a hardened VPS reverse proxy, ensuring that raw peer-to-peer interactions are minimized and controlled.

**Audit Trail** Periodic cleanup scripts verify pinned objects against trusted CIDs. Any deviation triggers garbage collection to maintain alignment with the intended content manifest.

> Note: This configuration reflects a secure-by-design approach to IPFS integration. It minimizes attack surface and ensures the node serves only project-approved materials.

### IPFS node maintenance for pinned Alfmi/Aurora sites

Detailed Kubo/IPFS pinned-site maintenance instructions now live in [`IPFS_NODE_MAINTENANCE.md`](IPFS_NODE_MAINTENANCE.md).

## System backup references

- **Clonezilla disk backup / clone procedure**: [`CLONEZILLA_BACKUP.md`](CLONEZILLA_BACKUP.md) — verified runbook for creating the Clonezilla Live USB, disk-to-disk cloning, disk-to-image backups, image splitting/upload, and restore steps.
- **Clonezilla backup walkthrough (original discussion)**: <https://lumo.proton.me/u/13/c/56fa9bdd-699e-4a2e-a9e7-a394e81202d1> — Proton Lumo conversation link; it only opens in a browser signed in to a Proton account with access to that conversation and cannot be fetched as a public page.
- **Kat Server Backups Folder (Proton Drive)**: <https://drive.proton.me/u/13/dT4nhvauNfp4II2IMUkNkEYoXMFoAnILhfqfDiWnIxU5VcW_OwNeEs8jRX5dfOaY7G4m6YwIm9FqDBDd1KWgPw==/folder/Dr3wAdoj7D1wo9FFW7ss98y3mD3Xp0CYjGPMd1W_wr1Nvfy19M0x6aTbNP__uUvb-R0VK89RlxGKzj9amMW2Mw==?r=/dT4nhvauNfp4II2IMUkNkEYoXMFoAnILhfqfDiWnIxU5VcW_OwNeEs8jRX5dfOaY7G4m6YwIm9FqDBDd1KWgPw==/folder/RA7IXt2QPjwoeu4ZbANOQw5DIQES0hydtgq3Qtb3ZIuDqlRwoYY1rW_GYiLcUuH-O89gjNb6oVR6c7MlPVd0Kg==> — Proton Drive folder holding the Kat Server backups. Direct folder link; requires a browser signed in to a Proton account with access to the folder and cannot be fetched as a public page.

## Company

Built by Lochner Technology ([lochner.tech](https://lochner.tech)).
