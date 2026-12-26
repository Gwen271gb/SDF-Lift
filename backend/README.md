# Motion API

FastAPI + SQLAlchemy 2 + SQLite. Server key + JWT auth, simple per-user document sync.
Deployment on a Raspberry Pi: see `../DEPLOY.md`.

## Run locally
```powershell
python -m venv .venv; .\.venv\Scripts\pip install -r requirements-dev.txt
$env:JWT_SECRET=(python -c "import secrets; print(secrets.token_urlsafe(48))"); $env:SERVER_KEY="friends"
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\uvicorn app.main:app --reload
```
Tests: `.\.venv\Scripts\pytest -q`. Docs at `/api/docs` only when `ENABLE_DOCS=true`.

## Env
`JWT_SECRET` (required, >=32 random chars, no placeholders), `SERVER_KEY` (required, cannot be `change-me`; legacy name `INVITE_CODE` accepted), `DATABASE_URL` (default `sqlite:///./data/sdf_lift.db`), `CORS_ORIGINS` (comma separated), `ENABLE_DOCS` (`true` to enable `/api/docs`, `/api/redoc`, `/api/openapi.json`; disabled by default), `RATE_LIMIT_ENABLED` (default `true`), `RATE_LIMIT_PER_MINUTE` (default `5`), `RATE_LIMIT_PER_HOUR` (default `30`).

## Server key & auth
- `GET /api/server/info` (public) -> `{app: "motion", api_version: 2}`: lets the app recognise a Motion server.
- `POST /api/server/unlock` with header `X-Server-Key` -> 204, or 403 if wrong.
- `POST /api/auth/register` `{username, password}` and `POST /api/auth/login` `{username, password}` also require `X-Server-Key` (403 if wrong) -> `{access_token, token_type, expires_in}`.
- Unlock/login/register/password change share the per-IP rate limit (5/min, 30/h), so the key cannot be brute-forced.
- Tokens carry a keyed fingerprint of the server key (`kh` claim). Changing `SERVER_KEY` makes every token fail with 401 `{"detail": "server_key_changed"}`: the app sends the user back to the key step.

## Sync contract
Docs are `{kind, id, updated_at (client ms), deleted, data}`; kinds: `workout_log, template, program, custom_exercise, settings`.
- `GET /api/sync?since=<server ms>` -> `{docs:[...], server_time}`. `since` compares with the server write time; store `server_time` and use it next pull.
- `POST /api/sync` `{docs:[...]}` (max 500, each data <= 256 KB) -> `{accepted:[{kind,id}], rejected:[{kind,id,reason:"stale"}], server_time}`. Last-write-wins on `updated_at`; deletes are tombstones (`deleted:true`, data cleared).
## Account, friends, admin CLI
- `GET /api/me` -> `{id, username, display_name|null, share_with_friends}`.
- `PATCH /api/me` `{display_name?, share_with_friends?}` (empty display_name clears it) -> same shape as GET.
- `POST /api/me/password` `{current_password, new_password(>=8)}` -> 200 `{access_token, token_type, expires_in}` (revokes all previous tokens via `token_version` bump and returns a fresh token for the current device); 400 if current is wrong.
- `GET /api/friends` -> `[{username, display_name, workouts_last_30d, last_workout_at(ISO|null)}]` (sharing users except me).
- `GET /api/friends/feed?limit=30&before=<iso>` -> `[{username, display_name, id, title, startedAt, durationMinutes, colorId, exercises:[{exerciseId, sets:[{weightKg, reps, type}]}]}]`, newest `startedAt` first; limit 1..100; bad `before` -> 422. Users with sharing off are neither listed nor in the feed, but can still view others.
- CLI: `python -m app.cli list-users | reset-password <u> | delete-user <u> --yes`.
