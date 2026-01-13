.PHONY: help build run test clean docker-build docker-up docker-down

help:
	@echo "Gateway Service - Available Commands"
	@echo "===================================="
	@echo "make build          - Build project with Maven"
	@echo "make run            - Run application (dev profile)"
	@echo "make run-prod       - Run application (prod profile)"
	@echo "make test           - Run tests"
	@echo "make clean          - Clean build artifacts"
	@echo "make docker-build   - Build Docker image"
	@echo "make docker-up      - Start Docker containers"
	@echo "make docker-down    - Stop Docker containers"
	@echo "make logs           - View application logs"
	@echo "make health         - Check gateway health"

build:
	mvn clean package -DskipTests

run:
	mvn spring-boot:run -Dspring-boot.run.arguments="--spring.profiles.active=dev"

run-prod:
	java -jar target/gateway-service-1.0.0.jar --spring.profiles.active=prod

test:
	mvn test

clean:
	mvn clean
	rm -rf logs/

docker-build:
	docker build -t gateway-service:1.0.0 .

docker-up:
	docker-compose up -d

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f gateway-service

logs:
	tail -f logs/gateway-service.log

health:
	curl http://localhost:8080/gateway/health

info:
	curl http://localhost:8080/gateway/info

actuator:
	curl http://localhost:8080/actuator/health

metrics:
	curl http://localhost:8080/actuator/metrics

# Code Formatting Commands
format:
	mvn spotless:apply formatter:format impsort:sort

format-java:
	mvn spotless:apply

organize-imports:
	mvn impsort:sort

check-format:
	mvn spotless:check formatter:validate impsort:check

check-style:
	mvn checkstyle:check
