# Use the official Node image as the final runtime so Node and npm are
# already installed together and do not depend on apt repositories.
FROM node:22-bookworm-slim

# Bring in Java 21 compiler/runtime, Maven, and Gradle from official images.
COPY --from=eclipse-temurin:21-jdk /opt/java/openjdk /opt/java/openjdk
COPY --from=maven:3-eclipse-temurin-21 /usr/share/maven /usr/share/maven
COPY --from=maven:3-eclipse-temurin-21 /usr/bin/mvn /usr/bin/mvn
COPY --from=gradle:8.14-jdk21 /opt/gradle /opt/gradle

ENV JAVA_HOME=/opt/java/openjdk
ENV MAVEN_HOME=/usr/share/maven
ENV PATH="/opt/java/openjdk/bin:/usr/share/maven/bin:/opt/gradle/bin:${PATH}"
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
RUN node --version && npm --version && java -version && javac -version && mvn --version && gradle --version
EXPOSE 3000
CMD ["node","server.js"]
