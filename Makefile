.PHONY: install build up down logs ps traffic traffic-up traffic-smoke traffic-logs traffic-stop measure clean env docker-build config restart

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

# Foreground; Ctrl-C drains in-flight sessions and stops.
traffic: env
	docker compose --profile traffic run --rm traffic-generator

# Background, for a demo that should keep producing load.
traffic-up: env
	docker compose --profile traffic up -d traffic-generator

traffic-logs:
	docker compose --profile traffic logs -f --tail=100 traffic-generator

traffic-stop:
	docker compose --profile traffic stop traffic-generator

# Eight sessions back to back, then exit — the quickest proof the generator,
# the SPA and the services all still agree with each other.
traffic-smoke: env
	docker compose --profile traffic run --rm \
	  -e MAX_SESSIONS=8 -e SESSIONS_PER_HOUR=3600 -e CONCURRENT_SESSIONS=2 \
	  traffic-generator

# P9: measures LCP and API XHR timings through the same throttling the
# generator uses, and prints p50/p75/p95 against the targets. Re-run after any
# LAT_* or cache-TTL change.
measure: env
	docker compose --profile traffic run --rm --entrypoint node traffic-generator dist/measure.js

clean:
	npm run clean
	docker compose down -v --remove-orphans
