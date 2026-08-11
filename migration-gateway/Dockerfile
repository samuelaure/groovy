# Multi-stage build: compile with the full JDK + Gradle wrapper, run on a
# slim JRE. The wrapper is committed (gradle/wrapper/), so the build never
# depends on a Gradle installation being present on the host or in CI.
FROM eclipse-temurin:17-jdk AS build
WORKDIR /workspace

COPY gradlew gradlew.bat settings.gradle build.gradle ./
COPY gradle gradle
RUN ./gradlew --version

COPY src src

RUN ./gradlew bootJar --no-daemon --console=plain

FROM eclipse-temurin:17-jre
WORKDIR /app

COPY --from=build /workspace/build/libs/migration-gateway-0.1.jar app.jar

# routing.yml is baked in as a default here, but docker-compose.yml bind-
# mounts the repo's copy over this path - so editing routing.yml and
# restarting the container is enough to change routing, no rebuild needed.
COPY config config

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
