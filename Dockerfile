FROM node:22-bookworm-slim
# Copy the official Java 21 JDK without relying on apt repositories.
COPY --from=eclipse-temurin:21-jdk /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="/opt/java/openjdk/bin:${PATH}"
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt CURL_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt
WORKDIR /app
COPY package*.json ./
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl gradle maven unzip zip coreutils && update-ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm install --omit=dev
COPY . .
RUN mkdir -p /var/cache/zyven && node --version && java -version && gradle --version && mvn --version
EXPOSE 3000
CMD ["node","server.js"]
