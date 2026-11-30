FROM eclipse-temurin:21-jdk

# Maven is available from Debian; Gradle is installed from the official distribution.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl unzip maven \
 && rm -rf /var/lib/apt/lists/*

# Install Node.js 22 for the Express website.
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
 && apt-get install -y nodejs \
 && rm -rf /var/lib/apt/lists/*

ARG GRADLE_VERSION=8.14.3
RUN curl -fsSL "https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip \
 && unzip -q /tmp/gradle.zip -d /opt \
 && rm /tmp/gradle.zip
ENV PATH="/opt/gradle-${GRADLE_VERSION}/bin:${PATH}"
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/data

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
RUN node --version && npm --version && java -version && mvn --version && gradle --version
EXPOSE 3000
CMD ["node","server.js"]
