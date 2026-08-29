# ==========================================
# Stage 1: Build Frontend
# ==========================================
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories
RUN npm config set registry https://registry.npmmirror.com

COPY frontend/package*.json ./
RUN npm install

COPY frontend/ ./
RUN npm run build

# ==========================================
# Stage 2: Build Backend
# ==========================================
FROM node:20-alpine AS backend-builder
WORKDIR /app/backend

RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories
RUN apk add --no-cache openssl
RUN npm config set registry https://registry.npmmirror.com

COPY backend/package*.json ./
RUN npm install

COPY backend/prisma ./prisma
RUN npx prisma generate

COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npx tsc

# ==========================================
# Stage 3: Production Runner
# ==========================================
FROM node:20-alpine AS runner
WORKDIR /app

RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories
RUN apk add --no-cache openssl dumb-init tzdata
RUN npm config set registry https://registry.npmmirror.com

ENV TZ=Asia/Shanghai
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV ROOT_DIR=/app
ENV DATA_DIR=/app/data
ENV DATABASE_URL="file:/app/data/youzi.db"

# Copy built backend
COPY backend/package*.json ./backend/
WORKDIR /app/backend
RUN npm install --omit=dev

COPY backend/prisma ./prisma
RUN npx prisma generate

COPY --from=backend-builder /app/backend/dist ./dist

# Copy built frontend into dist folder served by backend or reverse proxy
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

# Create storage directories
RUN mkdir -p /app/data/files /app/data/temp

VOLUME ["/app/data"]

EXPOSE 3000

# Start script: run prisma db push and start server
CMD ["dumb-init", "node", "-e", "const { execSync } = require('child_process'); execSync('npx prisma db push --skip-generate', { stdio: 'inherit' }); require('./dist/server.js');"]
