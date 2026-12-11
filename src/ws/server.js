import { WebSocket, WebSocketServer } from "ws";
import { wsArcjet } from "../arcjet.js";

function sendJson(socket, payload) {
  if (socket.readyState !== WebSocket.OPEN) return;

  socket.send(JSON.stringify(payload));
}

function broadcast(wss, payload) {
  for (const client of wss.clients) {
    if (client.readyState !== WebSocket.OPEN) continue;

    client.send(JSON.stringify(payload));
  }
}

export function attachWebSocketServer(server) {
  const wss = new WebSocketServer({
    noServer: true,
    path: "/ws",
    maxPayload: 1024 * 1024,
  });

  server.on("upgrade", async (req, rawSocket, head) => {
    // This WebSocket server only owns /ws. Leave other upgrade requests to
    // any other listeners installed on the HTTP server.
    if (new URL(req.url, "http://localhost").pathname !== "/ws") return;

    if (wsArcjet) {
      try {
        const decision = await wsArcjet.protect(req);
        if (decision.isDenied()) {
          const rateLimited = decision.reason.isRateLimit();
          const status = rateLimited ? "429 Too Many Requests" : "403 Forbidden";
          const message = rateLimited ? "Rate limit exceeded" : "Access denied";
          rawSocket.write(
            `HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${Buffer.byteLength(message)}\r\n\r\n${message}`,
          );
          rawSocket.destroy();
          return;
        }
      } catch (error) {
        console.error("WS upgrade error", error);
        rawSocket.destroy();
        return;
      }
    }

    wss.handleUpgrade(req, rawSocket, head, (socket) => {
      wss.emit("connection", socket, req);
    });
  });

  wss.on("connection", (socket) => {
    socket.isAlive = true;

    socket.on("pong", () => {
      socket.isAlive = true;
    });

    sendJson(socket, { type: "welcome" });

    socket.on("error", console.error);
  });

  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) return ws.terminate();

      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on("close", () => clearInterval(interval));

  function broadcastMatchCreated(match) {
    broadcast(wss, { type: "match_created", data: match });
  }

  return { broadcastMatchCreated };
}
