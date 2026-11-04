# 빌드: 프로젝트의 Maven Wrapper 사용
FROM eclipse-temurin:21-jdk AS build

WORKDIR /app

# Maven 멀티모듈 (S15P31C109-266): 부모 pom + common·api 모듈. batch 모듈이 생기면 같은 방식으로 한 쌍 추가
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
COPY common/pom.xml common/pom.xml
COPY common/src/ common/src/
COPY api/pom.xml api/pom.xml
COPY api/src/ api/src/

RUN bash ./mvnw --batch-mode --no-transfer-progress \
    -DskipTests package

# 실행: 빌드한 JAR만 포함
FROM eclipse-temurin:21-jre

WORKDIR /app

# 실행 jar는 api 모듈에서만 나온다 (common은 라이브러리 jar)
COPY --from=build /app/api/target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]