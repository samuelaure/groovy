# Multi-stage build: compile with the full JDK + Gradle wrapper, run on a
# slim JRE. The wrapper is committed (gradle/wrapper/), so the build never
# depends on a Gradle installation being present on the host or in CI.
FROM eclipse-temurin:17-jdk AS build
WORKDIR /workspace

COPY gradlew gradlew.bat settings.gradle gradle.properties build.gradle ./
COPY gradle gradle
RUN ./gradlew --version

COPY grails-app grails-app
COPY src src

RUN ./gradlew assemble --no-daemon --console=plain \
    # `war` (plain, not executable) and `bootWar` (executable) both land in
    # build/libs/ - keep only the executable one, under a fixed name.
    && cp $(ls build/libs/*.war | grep -v -- '-plain.war') /workspace/app.war

FROM eclipse-temurin:17-jre
WORKDIR /app

# bootWar produces an executable Spring Boot WAR - runnable with `java -jar`
# just like a fat jar would be.
COPY --from=build /workspace/app.war app.war

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.war"]
