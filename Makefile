.PHONY: install build up down logs ps traffic clean

install:
	npm install

build:
	npm run build

up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

ps:
	docker compose ps

traffic:
	docker compose run --rm traffic-generator

clean:
	npm run clean
	docker compose down -v --remove-orphans
