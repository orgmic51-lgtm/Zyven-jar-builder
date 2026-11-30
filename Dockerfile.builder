FROM gradle:8.10-jdk21
USER root
RUN apt-get update && apt-get install -y --no-install-recommends nodejs npm maven unzip zip coreutils && rm -rf /var/lib/apt/lists/*
WORKDIR /worker
COPY builder.js ./builder.js
RUN chown -R gradle:gradle /worker
USER gradle
ENV NODE_ENV=production PORT=10000
EXPOSE 10000
CMD ["node","builder.js"]
