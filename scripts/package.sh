#!/usr/bin/env bash
# Builds the app and packages it for Lambda at .next/aws/app.zip.
set -euo pipefail
cd "$(dirname "$0")/.."

npm run build

out=.next/aws
rm -rf "$out" && mkdir -p "$out"
cp -R .next/standalone "$out/app"
cp -R public "$out/app/public"
mkdir -p "$out/app/.next"
cp -R .next/static "$out/app/.next/static"
cp db/migrate.cjs db/schema.sql "$out/app/"
# macOS-only image binaries; image optimization is off. Env files never ship.
rm -rf "$out/app/node_modules/@img" "$out/app/node_modules/sharp"
rm -f "$out/app"/.env*

printf '#!/bin/bash\nexec node server.js\n' > "$out/app/run.sh"
chmod 755 "$out/app/run.sh"
(cd "$out/app" && zip -qry ../app.zip .)
du -h "$out/app.zip"
