# Bring in Node.js, Gradle, and Maven from their maintained official images.
FROM node:22-bookworm-slim AS node
FROM gradle:8.14-jdk21 AS gradle
FROM maven:3-eclipse-temurin-21

# Node runtime and npm (without running apt-get in the final image).
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/bin/npm /usr/local/bin/npm
COPY --from=node /usr/local/bin/npx /usr/local/bin/npx
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules

# Gradle CLI. Projects with a Gradle Wrapper still use their pinned wrapper version.
COPY --from=gradle /opt/gradle /opt/gradle
ENV PATH="/opt/gradle/bin:/usr/local/bin:${PATH}"
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev && node --version && npm --version && mvn --version && gradle --version
COPY . .
EXPOSE 3000
CMD ["node","server.js"]
