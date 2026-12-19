#!/bin/sh
set -e

# Apply database migrations (idempotent — tracked in schema_migrations).
# Retry while MySQL finishes warming up.
cd /app/api
i=0
until node scripts/init-db.js; do
  i=$((i + 1))
  if [ "$i" -ge 30 ]; then
    echo "init-db failed after $i attempts" >&2
    exit 1
  fi
  echo "init-db attempt $i failed; retrying in 2s" >&2
  sleep 2
done

# Express API — internal only; only the frontend port is published.
node dist/index.js &

# Next.js standalone server on :3000; proxies /api/* to the API above.
cd /app/web
exec node frontend/server.js
