# Reflections Frontend

## Local development

1. Start the backend from `backend`: `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`.
2. Start this directory with `npm run dev`.
3. Open either `http://localhost:5173` or `http://127.0.0.1:5173`.

The browser always calls the same-origin `/api/v1` path. Vite proxies it to
`http://127.0.0.1:8000` by default. Override the backend target with
`VITE_API_PROXY_TARGET` when necessary.

Backend CORS fallback origins can be configured with the comma-separated
`REFLECTIONS_CORS_ORIGINS` environment variable.

## Verification

- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run test:e2e`

Create requests carry an `Idempotency-Key`; retrying the same payload with the
same key returns the original result instead of creating a duplicate.
