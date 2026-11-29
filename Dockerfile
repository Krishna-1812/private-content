# My Wallet on Railway: one service that serves the web app (the home-screen
# app shared with friends) and the end-to-end encrypted cloud copy API.
# Native iOS/Android builds don't use this; they're built with EAS.

FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build:web

FROM node:22-bookworm-slim AS server-deps
WORKDIR /srv
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
ENV NODE_ENV=production STATIC_DIR=/srv/dist
WORKDIR /srv
COPY --from=server-deps /srv/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY --from=web /app/dist ./dist
USER node
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "src/main.ts"]
