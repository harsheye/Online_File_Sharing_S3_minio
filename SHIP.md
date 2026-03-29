# Shipping With Docker

Run the full application stack:

```bash
docker compose up -d --build
```

Endpoints:

- App: http://localhost
- API: http://localhost/api
- MinIO Console: http://localhost:9001

Services included:

- `postgres`
- `minio`
- `backend`
- `frontend`
- `nginx`

Notes:

- The frontend is built for production and served from Nginx inside the `frontend` container.
- The public reverse proxy is the top-level `nginx` service on port `80`.
- The frontend talks to the backend through `/api`, so the app runs on a single origin when shipped.
