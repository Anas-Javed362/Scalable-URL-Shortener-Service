# ─── Stage 1: Build / Install Dependencies ────────────────────────────────────
FROM node:20-alpine AS deps

WORKDIR /app

# Copy only manifests first to leverage Docker layer cache
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production --silent

# ─── Stage 2: Production Image ────────────────────────────────────────────────
FROM node:20-alpine AS runtime

# Add non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# Copy installed modules from build stage
COPY --from=deps /app/node_modules ./node_modules

# Copy application source
COPY src/ ./src/

# Copy other necessary files
COPY package.json .env.example ./

# Create logs directory and set ownership
RUN mkdir -p logs && chown -R appuser:appgroup /app

USER appuser

EXPOSE 3000

# Use numeric signals so Docker can forward SIGTERM correctly
CMD ["node", "src/server.js"]
