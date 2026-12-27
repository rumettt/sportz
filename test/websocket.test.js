import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { WebSocket } from "ws";
process.env.ARCJET_KEY ||= "ajkey_test_00000000000000000000000000000000";
const { attachWebSocketServer } = await import("../src/ws/server.js");

test("clients subscribe and unsubscribe to match commentary", async (t) => {
  const server = http.createServer();
  const { wss, broadcastCommentaryCreated } = attachWebSocketServer(server, { protect: false });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  const client = new WebSocket(`ws://127.0.0.1:${address.port}/ws?all=1`);
  const messages = [];
  const waitFor = (predicate) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out waiting for WebSocket message")), 2000);
    const check = (message) => {
      if (!predicate(message)) return;
      clearTimeout(timer);
      client.off("message", onMessage);
      resolve(message);
    };
    const onMessage = (data) => check(JSON.parse(data.toString()));
    client.on("message", onMessage);
    for (const message of messages) check(message);
  });
  client.on("message", (data) => messages.push(JSON.parse(data.toString())));
  t.after(async () => {
    client.close();
    await new Promise((resolve) => wss.close(resolve));
    await new Promise((resolve) => server.close(resolve));
  });

  await once(client, "open");
  await waitFor((message) => message.type === "welcome");
  client.send(JSON.stringify({ type: "subscribe", matchId: "42" }));
  await waitFor((message) => message.type === "subscribed");
  assert.ok(messages.some((message) => message.type === "subscribed" && message.matchId === 42));

  const entry = { id: 9, matchId: 42, message: "Test event" };
  broadcastCommentaryCreated(42, entry);
  await waitFor((message) => message.type === "commentary_created" && message.data.id === 9);
  assert.ok(messages.some((message) => message.type === "commentary_created" && message.data.id === 9));

  client.send(JSON.stringify({ type: "unsubscribe", matchId: 42 }));
  await waitFor((message) => message.type === "unsubscribed");
  broadcastCommentaryCreated(42, { ...entry, id: 10 });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(!messages.some((message) => message.type === "commentary_created" && message.data.id === 10));
});
