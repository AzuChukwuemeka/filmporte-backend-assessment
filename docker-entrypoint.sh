#!/bin/sh
set -e

echo "[entrypoint] Waiting for database (for filmporte) to accept connections..."
sleep 2

echo "[entrypoint] Database migrations are being ran"
node ./node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js

echo "[entrypoint] MIgrations are complete, filmporte-ticket-service application is starting up"
exec "$@"