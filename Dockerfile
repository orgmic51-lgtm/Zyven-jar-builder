FROM node:22-bookworm-slim
# Copy the official Java 21 JDK without relying on apt repositories.
COPY --from=eclipse-temurin:21-jdk /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="/opt/java/openjdk/bin:${PATH}"
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data
WORKDIR /app
COPY package*.json ./
RUN apt-get update && apt-get install -y --no-install-recommends clamav clamav-freshclam && rm -rf /var/lib/apt/lists/*
RUN npm install --omit=dev
COPY . .
RUN node --version && java -version
EXPOSE 3000
CMD ["sh","-c","freshclam --quiet || true; exec node server.js"]
