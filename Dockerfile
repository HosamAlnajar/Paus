# syntax=docker/dockerfile:1
# Paus production image (see DEPLOY.md). One image: the built app plus the Prisma CLI,
# so it can run migrations on start and the admin script with `docker compose exec`.
# The SQLite database lives in the /data volume, never in the image.

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# --ignore-scripts: skip postinstall (it would write a .env with secrets into the image).
# better-sqlite3's native binding is then installed explicitly.
RUN npm ci --ignore-scripts && npm rebuild better-sqlite3
COPY . .
# Build-time placeholders only (not secrets); real values come from the server's .env.
RUN DATABASE_URL="file:/tmp/build.db" \
    BETTER_AUTH_SECRET="build-only-placeholder-not-a-secret-0123456789" \
    BETTER_AUTH_URL="http://localhost:3000" \
    PAUS_SECRET="build-only-placeholder-not-a-secret" \
    npm run build \
 && rm -f /tmp/build.db

FROM node:22-bookworm-slim AS app
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
COPY --from=build --chown=node:node /app ./
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/integritet').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# Apply pending migrations, then start a single Node process (the event bus is in memory).
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node_modules/.bin/next start -H 0.0.0.0 -p 3000"]
