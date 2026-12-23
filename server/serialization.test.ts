import assert from "node:assert/strict";
import test from "node:test";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { contentToText, errorMessage, messageIdentity, serializeMessage } from "./serialization.js";

test("contentToText extracts text blocks and ignores other content", () => {
  assert.equal(
    contentToText([
      { type: "text", text: "Hallo" },
      { type: "image", data: "abc", mimeType: "image/png" },
      { type: "text", text: " Welt" },
    ]),
    "Hallo Welt",
  );
  assert.equal(contentToText("Direkter Text"), "Direkter Text");
  assert.equal(contentToText(undefined), "");
});

test("serializeMessage keeps user message data", () => {
  const message = {
    role: "user",
    content: "Hallo Pi",
    timestamp: 123,
  } as AgentSession["messages"][number];

  assert.deepEqual(serializeMessage(message, "message-1"), {
    id: "message-1",
    role: "user",
    content: "Hallo Pi",
    timestamp: 123,
  });
});

test("messageIdentity is stable across copied event messages", () => {
  const message = {
    role: "user",
    content: "Hallo",
    timestamp: 123,
  } as AgentSession["messages"][number];
  const copied = { ...message } as AgentSession["messages"][number];

  assert.equal(messageIdentity(message), messageIdentity(copied));
  assert.notEqual(messageIdentity(message), messageIdentity({ ...copied, timestamp: 124 } as AgentSession["messages"][number]));
});

test("errorMessage normalizes unknown errors", () => {
  assert.equal(errorMessage(new Error("Fehler")), "Fehler");
  assert.equal(errorMessage("Stringfehler"), "Stringfehler");
});
