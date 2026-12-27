# Sportz API

## CORS deployment setting

Set `FRONTEND_ORIGINS` in Render to a comma-separated list of exact browser origins, with no trailing slash. Include every production Vercel domain that serves the app and any Vercel preview domain you intend to support. For example:

```text
FRONTEND_ORIGINS=https://your-production-domain.vercel.app,https://your-custom-domain.example
```

Local development defaults to `http://localhost:3000` and `http://localhost:5173`. Set those explicitly if overriding the default. The API allows `GET`, `POST`, and `OPTIONS`, and the `Content-Type` request header. It does not enable credentialed CORS.

## HTTP and WebSocket contract

- `GET /health` returns `{ "status": "ok" }`.
- `GET /matches?limit=100` returns `{ "data": Match[] }`.
- `GET /matches/:id/commentary?limit=100` returns `{ "data": Commentary[] }`.
- WebSocket clients connect to `/ws`, then send `{ "type": "subscribe", "matchId": number }` and `{ "type": "unsubscribe", "matchId": number }`.
- The server sends `welcome`, `subscribed`, and `unsubscribed` acknowledgements. New entries are sent to subscribers as `{ "type": "commentary_created", "data": Commentary }`.
- Score updates are not currently published over WebSocket; match scores remain available from the polled matches endpoint.

Run focused integration tests with `npm test`.
