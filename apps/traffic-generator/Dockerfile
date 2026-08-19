# syntax=docker/dockerfile:1
#
# traffic-generator — Playwright driving real Chromium/Firefox/WebKit sessions
# against nginx from inside the compose network.
#
# Base is the official Playwright image, which already contains the three
# browser engines and every system library they need. The tag MUST match the
# `playwright` version in apps/traffic-generator/package.json — Playwright
# refuses to drive browsers it was not built against. It is a Ubuntu (glibc)
# image, which is also what OneAgent needs.
#
# This container is not instrumented as an application: it is the shopper. The
# RUM data comes from the pages it loads, which OneAgent injected at the edge.
#
# Build context is the REPO ROOT (see docker-compose.yml) — npm workspace.

# ---------------------------------------------------------------------------
# Stage 1 — build
# ---------------------------------------------------------------------------
FROM mcr.microsoft.com/playwright:v1.62.1-jammy AS build
WORKDIR /app

# The browsers are already in the image at $PLAYWRIGHT_BROWSERS_PATH; the npm
# postinstall must not download a second copy into the layer.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# Manifests first so the `npm ci` layer stays cached until dependencies change.
# npm ci validates package-lock.json against EVERY workspace, so all of them
# must be present even though this image only builds one.
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json           packages/shared/
COPY packages/catalog-data/package.json     packages/catalog-data/
COPY apps/auth-service/package.json         apps/auth-service/
COPY apps/cart-service/package.json         apps/cart-service/
COPY apps/catalog-service/package.json      apps/catalog-service/
COPY apps/checkout-service/package.json     apps/checkout-service/
COPY apps/payment-sim/package.json          apps/payment-sim/
COPY apps/storefront-api/package.json       apps/storefront-api/
COPY apps/traffic-generator/package.json    apps/traffic-generator/
COPY apps/web/package.json                  apps/web/
RUN npm ci

# Sources: the workspace packages this app links against, then the app itself.
# catalog-data's images/ are not copied — the generator only needs the slugs.
COPY packages/shared/tsconfig.json          packages/shared/
COPY packages/shared/src                    packages/shared/src
COPY packages/catalog-data/tsconfig.json    packages/catalog-data/
COPY packages/catalog-data/src              packages/catalog-data/src
COPY apps/traffic-generator/tsconfig.json   apps/traffic-generator/
COPY apps/traffic-generator/src             apps/traffic-generator/src

RUN npm run build -w @easyshop/shared \
 && npm run build -w @easyshop/catalog-data \
 && npm run build -w @easyshop/traffic-generator

# Strip devDependencies (typescript, @types/*, rimraf, and the whole SPA
# toolchain) from the runtime tree.
RUN npm prune --omit=dev

# ---------------------------------------------------------------------------
# Stage 2 — runtime
# ---------------------------------------------------------------------------
FROM mcr.microsoft.com/playwright:v1.62.1-jammy AS runtime
ENV NODE_ENV=production
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
WORKDIR /app

# node_modules/@easyshop/* are workspace symlinks into packages/ and apps/,
# so the same relative layout has to exist in the runtime image.
COPY --from=build --chown=pwuser:pwuser /app/package.json                        ./package.json
COPY --from=build --chown=pwuser:pwuser /app/node_modules                        ./node_modules
COPY --from=build --chown=pwuser:pwuser /app/packages/shared/package.json        ./packages/shared/package.json
COPY --from=build --chown=pwuser:pwuser /app/packages/shared/dist                ./packages/shared/dist
COPY --from=build --chown=pwuser:pwuser /app/packages/catalog-data/package.json  ./packages/catalog-data/package.json
COPY --from=build --chown=pwuser:pwuser /app/packages/catalog-data/dist          ./packages/catalog-data/dist
COPY --from=build --chown=pwuser:pwuser /app/apps/traffic-generator/package.json ./apps/traffic-generator/package.json
COPY --from=build --chown=pwuser:pwuser /app/apps/traffic-generator/dist         ./apps/traffic-generator/dist

# pwuser (uid 1000) ships with the Playwright image and owns the browser cache.
# Running Chromium as root would need --no-sandbox, which we do not want.
USER pwuser
WORKDIR /app/apps/traffic-generator

# Compose sets `init: true`, so PID 1 is a real init: SIGTERM reaches node, the
# loop drains its in-flight sessions and closes the browsers instead of leaving
# zombie Chromium processes behind.
CMD ["node", "dist/index.js"]
