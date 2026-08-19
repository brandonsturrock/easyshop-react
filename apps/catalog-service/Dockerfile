# syntax=docker/dockerfile:1
#
# catalog-service — products, categories, search, merchandising
#
# Base is node:22-bookworm-slim (glibc/Debian) on BOTH stages, never alpine:
# Dynatrace OneAgent's Node module does not attach to musl builds, and the
# failure is silent — the service runs, no traces ever appear.
#
# Nothing Dynatrace-specific belongs in this file. The host runs a full-stack
# OneAgent which auto-instruments the container with no image changes.
#
# Build context is the REPO ROOT (see docker-compose.yml), because this is an
# npm workspace: the service is built together with @easyshop/shared.

# ---------------------------------------------------------------------------
# Stage 1 — build
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Manifests first so the `npm ci` layer stays cached until dependencies change.
# npm ci validates package-lock.json against EVERY workspace, so all of them
# must be present even though this image only builds one service.
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json         packages/shared/
COPY packages/catalog-data/package.json   packages/catalog-data/
COPY apps/auth-service/package.json       apps/auth-service/
COPY apps/cart-service/package.json       apps/cart-service/
COPY apps/catalog-service/package.json    apps/catalog-service/
COPY apps/checkout-service/package.json   apps/checkout-service/
COPY apps/payment-sim/package.json        apps/payment-sim/
COPY apps/storefront-api/package.json     apps/storefront-api/
COPY apps/traffic-generator/package.json  apps/traffic-generator/
COPY apps/web/package.json                apps/web/
# The traffic-generator workspace depends on playwright, whose postinstall would
# otherwise download ~1GB of browsers into a service image that never uses them.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci

# Sources: the workspace packages this service links against, then the service.
# packages/catalog-data/images/ is intentionally not copied — those PNGs are
# served by nginx, no Node service reads them.
COPY packages/shared/tsconfig.json        packages/shared/
COPY packages/shared/src                  packages/shared/src
COPY packages/catalog-data/tsconfig.json  packages/catalog-data/
COPY packages/catalog-data/src            packages/catalog-data/src
COPY apps/catalog-service/tsconfig.json             apps/catalog-service/
COPY apps/catalog-service/src                       apps/catalog-service/src

RUN npm run build -w @easyshop/shared \
 && npm run build -w @easyshop/catalog-data \
 && npm run build -w @easyshop/catalog-service

# Strip devDependencies (typescript, @types/*, rimraf) from the runtime tree.
RUN npm prune --omit=dev

# ---------------------------------------------------------------------------
# Stage 2 — runtime
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

# node_modules/@easyshop/* are workspace symlinks into packages/ and apps/,
# so the same relative layout has to exist in the runtime image.
COPY --from=build --chown=node:node /app/package.json                      ./package.json
COPY --from=build --chown=node:node /app/node_modules                      ./node_modules
COPY --from=build --chown=node:node /app/packages/shared/package.json      ./packages/shared/package.json
COPY --from=build --chown=node:node /app/packages/shared/dist              ./packages/shared/dist
COPY --from=build --chown=node:node /app/packages/catalog-data/package.json ./packages/catalog-data/package.json
COPY --from=build --chown=node:node /app/packages/catalog-data/dist        ./packages/catalog-data/dist
COPY --from=build --chown=node:node /app/apps/catalog-service/package.json           ./apps/catalog-service/package.json
COPY --from=build --chown=node:node /app/apps/catalog-service/dist                   ./apps/catalog-service/dist

# Non-root. `node` (uid 1000) ships with the official image.
USER node
WORKDIR /app/apps/catalog-service

EXPOSE 3001

# Compose sets `init: true`, so PID 1 is a real init and SIGTERM reaches node —
# the graceful shutdown the service implements actually runs.
CMD ["node", "dist/index.js"]
