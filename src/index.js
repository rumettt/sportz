import AgentAPI from "apminsight";
AgentAPI.config();

import express from "express";
import http from "http";
import { matchRouter } from "./routes/matches.js";
import { attachWebSocketServer } from "./ws/server.js";
import { securityMiddleware } from "./arcjet.js";
import { commentaryRouter } from "./routes/commentary.js";
import { pool } from "./db/db.js";
import { createCorsMiddleware } from "./cors.js";

const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "0.0.0.0";

const app = express();
const server = http.createServer(app);

const allowedOrigins = (
  (process.env.FRONTEND_ORIGINS || "http://localhost:3000,http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);
app.use(createCorsMiddleware(allowedOrigins));

app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/", (_req, res) => {
  res.json({ message: "Hello from the Sportz server!" });
});

// app.use(securityMiddleware());

app.use("/matches", matchRouter);
app.use("/matches/:id/commentary", commentaryRouter);

const { wss, broadcastMatchCreated, broadcastCommentaryCreated } =
  attachWebSocketServer(server);
app.locals.broadcastMatchCreated = broadcastMatchCreated;
app.locals.broadcastCommentaryCreated = broadcastCommentaryCreated;

server.listen(PORT, HOST, () => {
  console.log(`Server is listening on ${HOST}:${PORT}`);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);

  const forceExit = setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10000);
  forceExit.unref();

  for (const client of wss.clients) {
    client.close(1001, "Server shutting down");
  }

  wss.close((wsError) => {
    if (wsError) console.error("WebSocket shutdown error:", wsError);
    server.close(async (httpError) => {
      if (httpError) console.error("HTTP shutdown error:", httpError);
      try {
        await pool.end();
      } catch (dbError) {
        console.error("Database pool shutdown error:", dbError);
        process.exitCode = 1;
      }
      clearTimeout(forceExit);
      if (httpError || wsError) process.exitCode = 1;
    });
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
