#!/bin/sh
set -eu
# Dependencies are installed in their own Docker stage. Always rebuild the application.
if [ ! -x node_modules/.bin/next ]; then
  echo 'Build dependencies are missing; use the Dockerfile builder stage.' >&2
  exit 1
fi
node scripts/buildTime.js
yarn build
