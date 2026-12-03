FROM node:22-bookworm-slim
COPY --from=gradle:9.8.1-jdk21 /opt/gradle /opt/gradle
# Copy the official Java 21 JDK without relying on apt repositories.
COPY --from=eclipse-temurin:21-jdk /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="/opt/gradle/bin:/opt/java/openjdk/bin:${PATH}"
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt CURL_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt
WORKDIR /app
COPY package*.json ./
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl maven unzip zip coreutils util-linux && update-ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm install --omit=dev
COPY . .
RUN mkdir -p /var/cache/zyven && node --version && java -version && gradle --version && mvn --version
EXPOSE 3000
CMD ["node","server.js"]
