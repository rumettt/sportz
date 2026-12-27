import test from "node:test";
import assert from "node:assert/strict";
import { createCorsMiddleware } from "../src/cors.js";

function runMiddleware(origin, method = "GET") {
  const headers = {};
  let statusCode = 200;
  let ended = false;
  let nextCalled = false;
  const res = {
    setHeader: (name, value) => (headers[name] = value),
    status(code) { statusCode = code; return this; },
    end() { ended = true; return this; },
  };
  createCorsMiddleware(["https://front.example"])(
    { headers: { origin }, method }, res, () => { nextCalled = true; },
  );
  return { headers, statusCode, ended, nextCalled };
}

test("CORS reflects only an explicitly allowed origin", () => {
  const result = runMiddleware("https://front.example");
  assert.equal(result.headers["Access-Control-Allow-Origin"], "https://front.example");
  assert.equal(result.headers["Access-Control-Allow-Credentials"], undefined);
  assert.equal(result.nextCalled, true);
});

test("CORS preflight returns 204 and rejects an unknown browser origin", () => {
  const allowed = runMiddleware("https://front.example", "OPTIONS");
  assert.equal(allowed.statusCode, 204);
  assert.equal(allowed.ended, true);
  const rejected = runMiddleware("https://bad.example", "OPTIONS");
  assert.equal(rejected.statusCode, 403);
  assert.equal(rejected.ended, true);
});
