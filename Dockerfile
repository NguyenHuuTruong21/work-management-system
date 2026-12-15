FROM maven:3.9.11-eclipse-temurin-21 AS build

WORKDIR /workspace

COPY pom.xml .
RUN mvn -B -DskipTests dependency:go-offline

COPY src ./src
RUN mvn -B -DskipTests clean package


FROM eclipse-temurin:21-jre-jammy

WORKDIR /app

RUN mkdir -p /app/uploads && chown -R 10001:10001 /app

COPY --from=build --chown=10001:10001 /workspace/target/work-management-*.jar app.jar

ENV FILE_UPLOAD_DIR=uploads
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75.0"

USER 10001:10001

VOLUME ["/app/uploads"]
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
