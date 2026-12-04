# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:14.21.3-alpine3.17
FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 HUSKY=0

# Source edits reuse the dependency layer; runtime-only packages are declared in dependencies.
FROM base AS dependencies
COPY package.json yarn.lock ./
RUN --mount=type=cache,id=ehv-yarn-v1,target=/usr/local/share/.cache/yarn,sharing=locked \
    yarn install --frozen-lockfile --production=false --ignore-scripts --ignore-engines --non-interactive

COPY scripts/patch-translation-key.js ./scripts/patch-translation-key.js
RUN node scripts/patch-translation-key.js

FROM dependencies AS builder
ARG TARGETARCH
COPY . .
RUN --mount=type=cache,id=ehv-next-${TARGETARCH},target=/app/.next/cache,sharing=locked \
    sh scripts/build-in-docker.sh

FROM dependencies AS production-dependencies
RUN --mount=type=cache,id=ehv-yarn-v1,target=/usr/local/share/.cache/yarn,sharing=locked \
    rm -rf node_modules \
    && yarn install --frozen-lockfile --production=true --offline --ignore-scripts --ignore-engines --non-interactive

RUN node scripts/patch-translation-key.js

# Native code is built for the target platform, never forced onto BUILDPLATFORM.
FROM base AS native-dependencies
RUN apk add --no-cache python3 make g++ imagemagick-dev pkgconf
COPY server/native/package.json server/native/package-lock.json /opt/download-db/
COPY server/native/image-worker.c /tmp/image-worker.c
RUN --mount=type=cache,id=ehv-native-npm-v1,target=/root/.npm,sharing=locked \
    npm ci --prefix /opt/download-db --production --unsafe-perm --no-audit --no-fund --prefer-offline \
    && cp /opt/download-db/node_modules/better-sqlite3/build/Release/better_sqlite3.node /tmp/better_sqlite3.node \
    && rm -rf /opt/download-db/node_modules/better-sqlite3/build \
    && mkdir -p /opt/download-db/node_modules/better-sqlite3/build/Release \
    && mv /tmp/better_sqlite3.node /opt/download-db/node_modules/better-sqlite3/build/Release/ \
    && cc -O2 -Wall -Wextra -Werror /tmp/image-worker.c -o /opt/download-db/image-worker $(pkg-config --cflags --libs MagickWand) -lm \
    && strip /opt/download-db/image-worker

FROM base AS runtime
ENV NODE_ENV=production
RUN apk add --no-cache imagemagick \
    && mkdir -p /app/data /app/library \
    && chmod 700 /app/data
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=native-dependencies /opt/download-db /opt/download-db
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/server/src ./server/src
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/package.json /app/next.config.js /app/next-i18next.config.js /app/LICENSE ./
EXPOSE 8080
CMD ["node", "server/src/server.js"]
