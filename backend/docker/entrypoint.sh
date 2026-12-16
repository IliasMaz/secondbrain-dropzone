#!/bin/sh
set -eu

if [ -z "${APP_KEY:-}" ]; then
  export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
fi

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  i=0
  until php artisan migrate --force; do
    i=$((i + 1))
    if [ "$i" -ge 30 ]; then
      echo "migrations failed" >&2
      exit 1
    fi
    sleep 2
  done
fi

exec "$@"
