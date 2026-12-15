# Multi-stage lightweight Dockerfile optimized for 2GB-4GB VPS
FROM node:22-alpine AS builder

WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci

COPY src ./src
COPY stitch-designs ./stitch-designs
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/stitch-designs ./stitch-designs
COPY data ./data

EXPOSE 3000

# Run with Node memory limit to safeguard 2GB-4GB VPS
CMD ["node", "--max-old-space-size=512", "dist/server.js"]

