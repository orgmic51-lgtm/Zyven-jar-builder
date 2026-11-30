FROM node:22-bookworm-slim

# Install Java 21 and Maven from Debian packages. Gradle is installed from
# the official Gradle distribution because Debian's Gradle package is old/unavailable.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl unzip openjdk-21-jdk-headless maven \
 && rm -rf /var/lib/apt/lists/*

ARG GRADLE_VERSION=8.14.3
RUN curl -fsSL "https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip \
 && unzip -q /tmp/gradle.zip -d /opt \
 && rm /tmp/gradle.zip
ENV PATH="/opt/gradle-${GRADLE_VERSION}/bin:${PATH}"
ENV JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
RUN node --version && npm --version && java -version && mvn --version && gradle --version
EXPOSE 3000
CMD ["node","server.js"]
