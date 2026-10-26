# 빌드: 프로젝트의 Maven Wrapper 사용
FROM eclipse-temurin:21-jdk AS build

WORKDIR /app

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
COPY src/ src/

RUN bash ./mvnw --batch-mode --no-transfer-progress \
    -DskipTests package

# 실행: 빌드한 JAR만 포함
FROM eclipse-temurin:21-jre

WORKDIR /app

COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]