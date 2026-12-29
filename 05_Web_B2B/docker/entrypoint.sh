#!/bin/sh
# Container entrypoint: wait for MySQL, install/upgrade the schema once, then run Apache.
set -e

cd /var/www/html

echo "[b2b] waiting for database ${DB_HOST:-db}:${DB_PORT:-3306} ..."
i=0
until php -r '
$h = getenv("DB_HOST") ?: "db"; $p = (int)(getenv("DB_PORT") ?: 3306);
$s = @fsockopen($h, $p, $errno, $errstr, 2);
exit($s ? 0 : 1);
' 2>/dev/null; do
  i=$((i+1))
  if [ "$i" -gt 60 ]; then echo "[b2b] database not reachable, giving up" >&2; exit 1; fi
  sleep 2
done

# The install command is idempotent: it creates tables/seed data only when they are missing.
php bin/console.php install --quiet || echo "[b2b] install skipped/failed (see above)" >&2

# Make the writable directories writable by Apache (no-op when already owned by www-data).
mkdir -p storage/cache storage/logs public/media/uploads
chown -R www-data:www-data storage public/media/uploads 2>/dev/null || true

exec "$@"
