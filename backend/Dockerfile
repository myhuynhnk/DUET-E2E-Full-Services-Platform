FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /work
COPY pom.xml .
COPY src src
RUN mvn -B -ntp package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd -g 10001 duet && useradd -r -u 10001 -g duet duet && mkdir -p /data/media && chown -R duet:duet /data
COPY --from=build /work/target/duet-api-0.1.0.jar app.jar
COPY src/main/resources/sintel-trailer.mp4 /app/demo.mp4
USER duet
ENTRYPOINT ["sh","-c","mkdir -p \"$MEDIA_ROOT\" && (test -f \"$MEDIA_ROOT/demo.mp4\" || cp /app/demo.mp4 \"$MEDIA_ROOT/demo.mp4\") && exec java -jar /app/app.jar"]
