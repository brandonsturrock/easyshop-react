.PHONY: install build up down logs ps traffic clean env docker-build config restart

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
