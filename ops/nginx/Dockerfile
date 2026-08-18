# syntax=docker/dockerfile:1
#
# EasyShop edge image — the real one. This is what the project uses from
# Wave 4 onward, once apps/web exists.
#
# Build context is the REPO ROOT:
#     docker build -f ops/nginx/Dockerfile .
# (docker-compose.yml already sets context: . / dockerfile: ops/nginx/Dockerfile)
#
# Until apps/web is built, use ops/nginx/Dockerfile.placeholder instead — see
# docker-compose.placeholder.yml. That override is TEMPORARY and gets deleted
# in Wave 4.

# ---------------------------------------------------------------------------
# Stage 1 — build the SPA
#
# REQUIRES apps/web (Wave 4, package @easyshop/web) with a `build` script that
# emits apps/web/dist. This stage fails loudly below if that is missing.
# node:22-bookworm-slim, not alpine — same glibc rule as the services.
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS web-build
WORKDIR /app

# Whole workspace: the SPA is an npm workspace member and imports types from
# @easyshop/shared. .dockerignore keeps node_modules/dist/docs/tests out.
COPY . .

RUN test -f apps/web/package.json || { \
      echo ""; \
      echo "ERROR: apps/web/package.json not found."; \
      echo "  The SPA (@easyshop/web) is built in Wave 4 and does not exist yet."; \
      echo "  To build the stack today use the placeholder edge image:"; \
      echo "    docker compose -f docker-compose.yml -f docker-compose.placeholder.yml build"; \
      echo ""; \
      exit 1; \
    }

RUN npm ci

# @easyshop/shared must be built first: apps/web imports its types from
# packages/shared/dist/index.d.ts.
RUN npm run build -w @easyshop/shared \
 && npm run build -w @easyshop/web

RUN test -f apps/web/dist/index.html || { \
      echo "ERROR: @easyshop/web build produced no apps/web/dist/index.html" >&2; \
      exit 1; \
    }

# ---------------------------------------------------------------------------
# Stage 2 — nginx
#
# FROM nginx:1.27 — the official Debian image. NEVER nginx:alpine: OneAgent's
# nginx module does not work on musl and RUM auto-injection then silently
# never happens. Nothing Dynatrace-specific goes in this image; the host's
# full-stack OneAgent instruments the container as-is.
# ---------------------------------------------------------------------------
FROM nginx:1.27

# curl is only here so the compose healthcheck can hit /health.
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*

COPY ops/nginx/nginx.conf /etc/nginx/nginx.conf

# The SPA bundle.
COPY --from=web-build /app/apps/web/dist/ /usr/share/nginx/html/

# The 50 product PNGs, served at /images/products/<slug>.png.
# Uncompressed on purpose — their weight is what produces the 2-4s LCP.
COPY packages/catalog-data/images/ /usr/share/nginx/html/images/products/

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
