# 🔗 Scalable URL Shortener Service

A production-grade, high-performance URL shortener built with **Node.js**, **Express.js**, **MongoDB**, and **Redis** — fully containerized with **Docker Compose**.

---

## 🏗️ Architecture Overview

```
Client
  │
  ▼
Express.js HTTP Server (Node.js)
  │
  ├── POST /api/urls         → Shorten URL
  │     ├── Rate Limiter (100 req/15min)
  │     ├── Validation (express-validator)
  │     └── URL Service
  │           ├── Atomic Redis INCR Counter
  │           ├── Base62 Encode → shortCode
  │           └── Persist to MongoDB + Cache in Redis
  │
  ├── GET /:shortCode        → Redirect
  │     ├── Cache-First Lookup (Redis)
  │     ├── Fallback to MongoDB (cache miss)
  │     └── Fire-and-forget Analytics (Redis INCR → batch flush to MongoDB)
  │
  ├── GET /api/urls/:code/stats  → Analytics
  └── DELETE /api/urls/:code     → Soft-delete
```

### Key Design Decisions

| Concern | Solution |
|---|---|
| **Unique short codes** | Atomic `INCR` on Redis counter → BigInt → Base62 encoded |
| **Low-latency redirects** | Redis cache-first lookup; MongoDB is hit only on cache miss |
| **Analytics at scale** | Redis `INCR` per click; batch-flushed to MongoDB every 10 clicks |
| **Collision prevention** | Monotonically increasing counter; no random collisions possible |
| **Graceful degradation** | Cache failures are non-fatal (log + continue); DB is always source of truth |
| **Scalability** | Stateless app layer + MongoDB/Redis can be scaled horizontally |

---

## 📁 Folder Structure

```
scalable-url-shortener/
├── src/
│   ├── config/
│   │   ├── db.js          # MongoDB connection (retry logic)
│   │   ├── redis.js       # Redis client singleton
│   │   └── logger.js      # Winston logger (console + file)
│   ├── controllers/
│   │   └── urlController.js
│   ├── middleware/
│   │   ├── errorHandler.js  # Validation interceptor + global error handler
│   │   ├── rateLimiter.js   # express-rate-limit configurations
│   │   └── validate.js      # express-validator rule sets
│   ├── models/
│   │   └── Url.js           # Mongoose schema with indexes
│   ├── routes/
│   │   └── urlRoutes.js
│   ├── services/
│   │   ├── analyticsService.js  # Click counting with batch DB flush
│   │   ├── cacheService.js      # Redis cache abstraction
│   │   └── urlService.js        # Core business logic
│   ├── utils/
│   │   ├── base62.js   # Encode/decode integers to Base62
│   │   └── counter.js  # Atomic Redis counter
│   ├── app.js          # Express app setup
│   └── server.js       # Entry point + graceful shutdown
├── logs/               # Auto-created on startup
├── .env                # Environment variables (not committed)
├── .env.example        # Template for env vars
├── .dockerignore
├── docker-compose.yml
├── Dockerfile
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) & [Docker Compose](https://docs.docker.com/compose/install/) ≥ v2

### 1. Clone & Configure

```bash
git clone <repo-url>
cd scalable-url-shortener

# The .env is pre-configured for Docker Compose (uses service names as hostnames)
# No changes needed to run locally with Docker
```

### 2. Start All Services

```bash
docker compose up --build
```

This starts:
- **app** on `http://localhost:3000`
- **mongo** (MongoDB 7) on `localhost:27017`
- **redis** (Redis 7 Alpine) on `localhost:6379`

### 3. Stop & Clean Up

```bash
# Stop containers, preserve volumes (data)
docker compose down

# Stop and DELETE all data
docker compose down -v
```

---

### Running Without Docker (Local Dev)

```bash
# Install dependencies
npm install

# Configure env (update MONGO_URI and REDIS_URL to localhost)
cp .env.example .env

# Start dev server with hot-reload
npm run dev
```

---

## 📡 API Reference

### Base URL: `http://localhost:3000`

---

### `POST /api/urls` — Shorten a URL

**Request:**
```json
{
  "url": "https://www.example.com/very/long/path?query=value",
  "customAlias": "my-link",    // optional (3–30 chars, alphanumeric/hyphens/underscores)
  "expiresInDays": 30          // optional (1–3650 days)
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "data": {
    "shortCode": "1LOml",
    "shortUrl": "http://localhost:3000/1LOml",
    "originalUrl": "https://www.example.com/very/long/path?query=value",
    "expiresAt": null,
    "createdAt": "2026-03-15T16:00:00.000Z"
  }
}
```

**Error — Invalid URL `422`:**
```json
{
  "success": false,
  "error": "Validation failed.",
  "details": [{ "field": "url", "message": "url must be a valid HTTP or HTTPS URL." }]
}
```

**Error — Alias Taken `409`:**
```json
{
  "success": false,
  "error": "Custom alias \"my-link\" is already in use."
}
```

---

### `GET /:shortCode` — Redirect to Original URL

Performs a **302 redirect** to the original URL.

```bash
curl -L http://localhost:3000/1LOml
# → 302 Found → https://www.example.com/...
```

**Error — Not Found `404`:**
```json
{
  "success": false,
  "error": "Short code \"xyz\" not found."
}
```

**Error — Expired/Deactivated `410`:**
```json
{
  "success": false,
  "error": "Short URL has expired."
}
```

---

### `GET /api/urls/:shortCode/stats` — Get Analytics

**Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "_id": "665f...",
    "shortCode": "1LOml",
    "shortUrl": "http://localhost:3000/1LOml",
    "originalUrl": "https://www.example.com/very/long/path?query=value",
    "clickCount": 42,
    "isActive": true,
    "expiresAt": null,
    "createdAt": "2026-03-15T16:00:00.000Z",
    "updatedAt": "2026-03-15T17:30:00.000Z"
  }
}
```

---

### `DELETE /api/urls/:shortCode` — Deactivate a Short URL

Soft-deletes the URL (sets `isActive: false`). The short code can no longer be used for redirects.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Short URL \"1LOml\" has been deactivated."
}
```

---

### `GET /health` — Health Check

```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2026-03-15T16:00:00.000Z",
  "environment": "production"
}
```

---

## 🧪 Sample curl Commands

```bash
# 1. Health check
curl http://localhost:3000/health

# 2. Shorten a URL
curl -X POST http://localhost:3000/api/urls \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.google.com"}'

# 3. Shorten with custom alias and 7-day expiry
curl -X POST http://localhost:3000/api/urls \
  -H "Content-Type: application/json" \
  -d '{"url": "https://github.com", "customAlias": "github", "expiresInDays": 7}'

# 4. Redirect (follow the redirect)
curl -L http://localhost:3000/1LOml

# 5. Get stats
curl http://localhost:3000/api/urls/1LOml/stats

# 6. Delete (deactivate) a short URL
curl -X DELETE http://localhost:3000/api/urls/1LOml

# 7. Test validation error
curl -X POST http://localhost:3000/api/urls \
  -H "Content-Type: application/json" \
  -d '{"url": "not-a-valid-url"}'
```

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | Environment mode |
| `BASE_URL` | `http://localhost:3000` | Used to construct `shortUrl` in responses |
| `MONGO_URI` | `mongodb://mongo:27017/url_shortener` | MongoDB connection string |
| `REDIS_URL` | `redis://redis:6379` | Redis connection URL |
| `COUNTER_START` | `100000` | Counter seed (avoids trivially short codes) |
| `CACHE_TTL` | `86400` | Redis cache TTL in seconds (default: 24h) |
| `LOG_LEVEL` | `info` | Winston log level |

---

## 📊 Scalability Notes

- **Horizontal scaling**: The app layer is stateless. Run multiple instances behind a load balancer — they all share the same Redis counter and MongoDB.
- **Redis as cache**: Dramatically reduces DB read load. A cache hit costs ~0.5–1ms vs ~10–50ms for a DB read.
- **Batched analytics writes**: Click counts are incremented in Redis and flushed to MongoDB in batches of 10, reducing write amplification by 10×.
- **MongoDB indexes**: `shortCode` has a unique index for O(log n) lookups. A compound index on `(isActive, createdAt)` supports efficient listing queries.
- **Rate limiting**: Protects the shorten endpoint (100/15min) and all API routes (500/15min) per IP.

---

## 📝 Logging

Logs are written to:
- **Console**: Colorized, human-readable
- **`logs/combined.log`**: All levels
- **`logs/error.log`**: Errors only

Log level is controlled via the `LOG_LEVEL` environment variable.
