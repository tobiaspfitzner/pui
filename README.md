# pui

A local web UI for the [Pi coding agent](https://github.com/earendil-works/pi).

## MVP

- Chat with streaming responses and tool events
- List, open, and create Pi sessions
- Browse discovered skills and extensions
- Read and edit discovered `SKILL.md` files

The browser talks to a Node.js backend. The backend uses `@earendil-works/pi-coding-agent` through its TypeScript SDK. Pi therefore runs in the backend process and needs the usual Pi credentials and configuration.

## Development

Requirements: Node.js 22.19 or newer.

```bash
npm install --ignore-scripts
npm run dev
```

Open `http://127.0.0.1:3000`.

Set `PUI_WORKDIR` to the project directory Pi should work in. Set `PI_CODING_AGENT_DIR` if Pi should use a custom agent configuration directory.

```bash
PUI_WORKDIR=/path/to/project PI_CODING_AGENT_DIR=/path/to/pi/agent npm run dev
```

## Production

```bash
npm run build
npm start
```

The server binds to `127.0.0.1` by default. `HOST` and `PORT` can override the bind address and port.

## Open WebUI + Pi Starter (macOS)

`bin/pi-web` starts Open WebUI and Open Terminal without Docker and opens the browser. Pi must already be installed and available as `pi`.

```bash
mkdir -p "$HOME/.local/bin"
curl -fsSL https://raw.githubusercontent.com/tobiaspfitzner/pui/main/bin/pi-web -o "$HOME/.local/bin/pi-web"
chmod +x "$HOME/.local/bin/pi-web"

pi-web
```

The default workspace is the current directory. If you run `pi-web` in another directory, Open Terminal restarts with the new workspace. By default, `OPEN_TERMINAL_AGENTS=pi` is set, so only Pi agent models are offered. To allow other agents, set `PI_WEB_OPEN_TERMINAL_AGENTS`, for example `PI_WEB_OPEN_TERMINAL_AGENTS="claude-code,pi" pi-web`; an empty value allows all agents.

Use another directory explicitly with:

```bash
pi-web /path/to/project
```

Further commands:

```bash
pi-web status
pi-web stop
```

The API key is stored in `$HOME/.open-terminal-api-key`. Logs and PID files are stored in `$HOME/.pi-web`.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Security

Pi extensions and tools can access files, credentials, and processes with the permissions of the backend user. Only load extensions from sources you trust. Keep pui on loopback unless you have added appropriate authentication and transport security.
