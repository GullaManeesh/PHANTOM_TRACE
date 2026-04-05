FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache dumb-init && \
    addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

RUN npm install -g serve

COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist

USER nodejs

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:4001', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

EXPOSE 4001

ENTRYPOINT ["dumb-init", "--"]

CMD ["serve", "-s", "dist", "-l", "4001"]
