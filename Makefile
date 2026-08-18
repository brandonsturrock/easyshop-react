.PHONY: install build up down logs ps traffic clean env docker-build config \
        build-placeholder up-placeholder restart

# Compose invocation for the TEMPORARY placeholder edge image (Wave 4 removes it).
COMPOSE_PLACEHOLDER = docker compose -f docker-compose.yml -f docker-compose.placeholder.yml

install:
	npm install

build:
	npm run build

# compose reads .env for both env_file and ${VAR} interpolation; seed it from
# the example so the stack comes up on a fresh checkout.
env:
	@test -f .env || (cp .env.example .env && echo "created .env from .env.example")

config: env
	docker compose config -q && echo "docker-compose.yml OK"

docker-build: env
	docker compose build

up: env
	docker compose up -d

restart: env
	docker compose restart

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

ps:
	docker compose ps

traffic: env
	docker compose --profile traffic run --rm traffic-generator

clean:
	npm run clean
	docker compose down -v --remove-orphans

# -----------------------------------------------------------------------------
# TEMPORARY — DELETE IN WAVE 4.
# apps/web does not exist yet, so the real edge image cannot build. These two
# targets use ops/nginx/Dockerfile.placeholder instead; everything else in the
# stack is identical.
# -----------------------------------------------------------------------------
build-placeholder: env
	$(COMPOSE_PLACEHOLDER) build

up-placeholder: env
	$(COMPOSE_PLACEHOLDER) up -d
