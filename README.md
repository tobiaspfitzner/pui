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

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Security

Pi extensions and tools can access files, credentials, and processes with the permissions of the backend user. Only load extensions from sources you trust. Keep pui on loopback unless you have added appropriate authentication and transport security.
