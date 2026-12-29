#!/bin/bash
# The backend for the stories, on 18083, against a throwaway Mongo on 28017. See README.md.
cd "$(dirname "$0")" && mkdir -p .tmp
export SERVER_PORT=18083 SPRING_APPLICATION_NAME=e2e APP_JWT_SECRET=$(openssl rand -hex 48) APP_JWT_EXPIRATION=86400000 \
  SPRING_DATA_MONGODB_URI=mongodb://127.0.0.1:28017/e2e GAME_ROUND_END_DELAY=1500 GAME_PLAYER_TIMEOUT_DELAY=30000 GOOGLE_CLIENT_ID=e2e
nohup java -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=18090 -Djavax.net.ssl.trustStore=.tmp/g.p12 -Djavax.net.ssl.trustStorePassword=changeit \
  -jar ../../backend/build/libs/backend-0.0.1-SNAPSHOT.jar > .tmp/be.log 2>&1 & echo $! > .tmp/be.pid
