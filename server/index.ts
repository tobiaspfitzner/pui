import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import next from "next";
import type { StreamEvent } from "../shared/types.js";
import { PiService } from "./pi.js";
import { errorMessage } from "./serialization.js";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);
const pi = new PiService();

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 1_000_000) throw new Error("Request body ist zu groß");
    chunks.push(buffer);
  }
  if (chunks.length === 0) return {};
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("JSON body muss ein Objekt sein");
  }
  return parsed as Record<string, unknown>;
}

function requiredString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Feld ${key} ist erforderlich`);
  }
  return value;
}

async function handleApi(req: IncomingMessage, res: ServerResponse, pathname: string): Promise<boolean> {
  if (!pathname.startsWith("/api/")) return false;

  if (pathname === "/api/health" && req.method === "GET") {
    sendJson(res, 200, { ok: true, workspace: pi.cwd });
    return true;
  }

  if (pathname === "/api/workspace" && req.method === "GET") {
    sendJson(res, 200, { cwd: pi.cwd, agentDir: pi.agentDir });
    return true;
  }

  if (pathname === "/api/sessions" && req.method === "GET") {
    sendJson(res, 200, await pi.listSessions());
    return true;
  }

  if (pathname === "/api/sessions" && req.method === "POST") {
    sendJson(res, 201, await pi.createSession());
    return true;
  }

  if (pathname === "/api/sessions/open" && req.method === "POST") {
    const body = await readJson(req);
    sendJson(res, 200, await pi.openSession(requiredString(body, "path")));
    return true;
  }

  if (pathname === "/api/session" && req.method === "GET") {
    sendJson(res, 200, await pi.getActiveSession());
    return true;
  }

  if (pathname === "/api/chat" && req.method === "POST") {
    const body = await readJson(req);
    const message = requiredString(body, "message");
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    });
    res.write("retry: 3000\n\n");
    const send = (event: StreamEvent) => {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    res.on("close", () => {
      if (!res.writableEnded) void pi.abort();
    });
    await pi.prompt(message, send);
    res.end();
    return true;
  }

  if (pathname === "/api/chat/abort" && req.method === "POST") {
    await pi.abort();
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (pathname === "/api/resources" && req.method === "GET") {
    sendJson(res, 200, await pi.getResources());
    return true;
  }

  if (pathname === "/api/resources/reload" && req.method === "POST") {
    sendJson(res, 200, await pi.reloadResources());
    return true;
  }

  if (pathname === "/api/resource" && req.method === "GET") {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    sendJson(res, 200, await pi.readResource(url.searchParams.get("path") ?? ""));
    return true;
  }

  if (pathname === "/api/resource/skill" && req.method === "PUT") {
    const body = await readJson(req);
    const path = requiredString(body, "path");
    const content = body.content;
    if (typeof content !== "string") throw new Error("Feld content muss ein Text sein");
    await pi.writeSkill(path, content);
    sendJson(res, 200, { ok: true });
    return true;
  }

  sendJson(res, 404, { error: "API-Endpunkt nicht gefunden" });
  return true;
}

async function main(): Promise<void> {
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    void handleApi(req, res, url.pathname)
      .then((handled) => {
        if (!handled) return handle(req, res);
      })
      .catch((error: unknown) => {
        if (!res.headersSent) sendJson(res, 500, { error: errorMessage(error) });
        else if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: "error", error: errorMessage(error) })}\n\n`);
          res.end();
        }
      });
  });

  server.listen(port, hostname, () => {
    console.log(`pui läuft auf http://${hostname}:${port}`);
    console.log(`Workspace: ${pi.cwd}`);
  });

  const shutdown = () => {
    void pi.dispose().finally(() => server.close(() => process.exit(0)));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void main();
