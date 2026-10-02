SHELL := /bin/sh

COMPOSE := docker compose
DB_SERVICE := colombina_db
-include .env
DB_USER := $(or $(SPRING_DATASOURCE_USERNAME),sa)
DB_PASSWORD := $(or $(MSSQL_SA_PASSWORD),Colombina123!)
DB_NAME := colombina_db
SQLCMD := /opt/mssql-tools18/bin/sqlcmd

export SPRING_DATASOURCE_URL SPRING_DATASOURCE_USERNAME SPRING_DATASOURCE_PASSWORD

.PHONY: help dev dev-build app-up app-down app-logs db-up db-down db-restart db-status db-logs db-health db-init db-shell db-reset

help:
	@echo "Available commands:"
	@echo "  make help        Show this help message"
	@echo "  make dev         Run the Spring Boot application locally"
	@echo "  make dev-build   Clean and build the application"
	@echo "  make app-up      Build and start the API container"
	@echo "  make app-down    Stop the API container"
	@echo "  make app-logs    Follow API container logs"
	@echo "  make db-up       Start SQL Server and initialize colombina_db"
	@echo "  make db-down     Stop and remove the Compose containers"
	@echo "  make db-restart  Restart SQL Server and initialize colombina_db"
	@echo "  make db-status   Show the status of Compose containers"
	@echo "  make db-logs     Follow SQL Server logs"
	@echo "  make db-health   Check SQL Server connectivity"
	@echo "  make db-init     Create colombina_db if it does not exist"
	@echo "  make db-shell    Open a SQL shell connected to colombina_db"
	@echo "  make db-reset    Delete the database volume and recreate it"

dev:
	./gradlew bootRun

dev-build:
	./gradlew clean build

app-up:
	$(COMPOSE) up -d --build colombina_api

app-down:
	$(COMPOSE) stop colombina_api

app-logs:
	$(COMPOSE) logs -f colombina_api

db-up:
	$(COMPOSE) up -d --wait $(DB_SERVICE)
	$(MAKE) db-init

db-down:
	$(COMPOSE) down

db-restart:
	$(COMPOSE) restart $(DB_SERVICE)
	$(MAKE) db-init

db-status:
	$(COMPOSE) ps

db-logs:
	$(COMPOSE) logs -f $(DB_SERVICE)

db-health:
	$(COMPOSE) exec -T $(DB_SERVICE) $(SQLCMD) -S localhost -U $(DB_USER) -P '$(DB_PASSWORD)' -Q "SELECT 1 AS healthy" -C

db-init:
	$(COMPOSE) exec -T $(DB_SERVICE) $(SQLCMD) -S localhost -U $(DB_USER) -P '$(DB_PASSWORD)' -d master -Q "IF DB_ID(N'$(DB_NAME)') IS NULL CREATE DATABASE [$(DB_NAME)]" -C

db-shell:
	$(COMPOSE) exec $(DB_SERVICE) $(SQLCMD) -S localhost -U $(DB_USER) -P '$(DB_PASSWORD)' -d $(DB_NAME) -C

db-reset:
	$(COMPOSE) down -v
	$(MAKE) db-up
