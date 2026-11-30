FROM gradle:8.10-jdk21
USER root
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl gnupg maven unzip zip coreutils \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /worker
COPY builder.js ./builder.js
RUN chown -R gradle:gradle /worker
USER gradle
ENV NODE_ENV=production PORT=10000
EXPOSE 10000
CMD ["node","builder.js"]
