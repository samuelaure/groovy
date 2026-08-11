# Multi-stage build: install + compile with full devDependencies (needed
# for the Prisma CLI and the Nest compiler), then run from that same
# node_modules in a stage that doesn't reinstall - simplest way to avoid
# the Prisma client going stale between build and runtime.
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma prisma
RUN npx prisma generate

COPY tsconfig*.json nest-cli.json ./
COPY src src
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY package*.json ./
COPY prisma prisma

EXPOSE 3000
# Applies pending migrations before every start - safe to run on an
# already-up-to-date database (a no-op), and keeps schema and code in
# lockstep without a separate manual migration step per deploy.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
