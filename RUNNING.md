# Run Aurora locally (without IPFS)

Aurora can run as one local Node.js process: Express serves both the bundled
web interface and its API, while SQLite stores application data. This setup
does not install, start, export to, or publish through IPFS. PostgreSQL and AWS
credentials are not required.

## Prerequisites

- Git
- Node.js 20 or newer and npm

Check them with:

```bash
git --version
node --version
npm --version
```

## First-time setup

```bash
git clone https://github.com/alfmi-ai/alfmi.ai.git
cd alfmi.ai/Aurora
npm install
cp .env.example .env
```

API keys are optional for opening and exploring the local interface. To use AI
chat features, edit `Aurora/.env` and set `OPENAI_API_KEY` (and, if desired,
`AI_MODEL`). Do not put secrets in Git.

## Start Aurora

From the `Aurora` directory, run:

```bash
npm run local
```

Then open <http://localhost:3000>. Stop the server with **Ctrl+C**.

The local launcher sets the required options for you:

- `AURORA_SERVE_ROOT_FRONTEND=true` serves the included UI directly instead
  of the production API-only root used with the IPFS deployment.
- `DEFAULT_TO_AWS_RDS=false` selects the local SQLite database.
- `SQLITE_DB_PATH=./data/aurora-local.sqlite` keeps local state under
  `Aurora/data/`.
- `AURORA_PORT=3000` provides a predictable local URL.

No IPFS command or daemon is involved.

## Customize the port or database location

Environment variables placed before the command override launcher defaults:

```bash
AURORA_PORT=4000 npm run local
SQLITE_DB_PATH="$HOME/.local/share/aurora/issues.sqlite" npm run local
```

Open the matching port in your browser. The launcher creates the database's
parent directory when necessary.

## Run without the helper script

The equivalent direct command is:

```bash
DEFAULT_TO_AWS_RDS=false \
AURORA_SERVE_ROOT_FRONTEND=true \
AURORA_PORT=3000 \
SQLITE_DB_PATH="$PWD/data/aurora-local.sqlite" \
node src/server.js
```

## Troubleshooting

- **The root URL displays JSON:** make sure `AURORA_SERVE_ROOT_FRONTEND=true`,
  or use `npm run local`, which sets it automatically.
- **Aurora tries to connect to PostgreSQL:** make sure
  `DEFAULT_TO_AWS_RDS=false`. Values in `.env` do not override the local
  launcher's exported setting.
- **Port already in use:** choose another one, for example
  `AURORA_PORT=4000 npm run local`.
- **Native `better-sqlite3` install error:** install your platform's C/C++ build
  tools and Python, remove `node_modules`, and run `npm install` again.
- **Chat requests fail:** add a valid `OPENAI_API_KEY` to `.env`; basic local UI
  startup itself does not require one.
