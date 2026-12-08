# SwiftParcel — Courier & Parcel Booking System

Full-stack courier and parcel booking platform built with **Express + Mongoose (MongoDB)** and **React + Vite**.

## Prerequisites
- Node.js (v18+ recommended; verified on v24.13.1)
- MongoDB Community Server running standalone at `localhost:27017` (no auth)

## Environment Setup
1. **Backend** (`backend/.env` — copy from `backend/.env.example`):
   ```env
   MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
   JWT_SECRET=<32+_char_random_secret>
   PORT=5000
   ```
2. **Frontend** (`frontend/.env` — copy from `frontend/.env.example`):
   ```env
   VITE_API_URL=http://localhost:5000/api/v1
   ```

## MongoDB Setup & Seeding
Ensure MongoDB is listening on `127.0.0.1:27017`, then seed the `swiftparcel` database (idempotent — clears and reinserts 4 hubs, 1 agent, 1 customer, and 6 demo parcels):
```bash
cd backend
npm i
npm run seed
```

## Running the Application
- **Backend** (port `5000`):
  ```bash
  cd backend && npm i && npm start
  ```
- **Frontend** (Vite dev server):
  ```bash
  cd frontend && npm i && npm run dev
  ```

## Demo Credentials
| Role | Email | Password |
| :--- | :--- | :--- |
| Agent | `agent@swiftparcel.com` | `Agent@123` |
| Customer | `customer@swiftparcel.com` | `Customer@123` |

## API Endpoints (`/api/v1`)
| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Register a new customer (role forced to `customer`) |
| `POST` | `/auth/login` | Public | Authenticate and return JWT (`1h`) + customer profile |
| `GET` | `/hubs` | Public | List all hubs (`X-Cache: MISS` / `HIT`, 60s TTL) |
| `PATCH` | `/hubs/:id` | Agent | Toggle `isOperational` and invalidate `hubs:all` cache |
| `POST` | `/parcels` | Customer | Book parcel (server-side charge, emits `parcel-booked`) |
| `GET` | `/parcels/my` | Customer | List logged-in customer's parcels newest-first |
| `GET` | `/parcels` | Agent | List all parcels for operations |
| `PATCH` | `/parcels/:id/cancel` | Owner | Cancel parcel when status is `booked` |
| `PATCH` | `/parcels/:id/status` | Agent | Advance parcel status forward-only |

## Richardson Maturity Model
**Level 2** — The API models distinct resource URIs (`/hubs`, `/parcels`, `/auth`) and uses proper HTTP verbs (`GET`, `POST`, `PATCH`) with semantic status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It does not implement Level 3 hypermedia controls (HATEOAS links).

## Frontend Bundle-Size Comparison (`AgentPanel` Code Splitting)
| Build Mode | Main Bundle (`index-*.js`) | Main Bundle (gzip) | Lazy Chunk (`AgentPanel-*.js`) |
| :--- | :---: | :---: | :---: |
| Before lazy | `177.04 kB` | `56.95 kB` | — |
| After lazy | `175.39 kB` | `56.97 kB` | `2.88 kB` (`1.02 kB` gzip) |

## `GET /api/v1/hubs` Cache Timing Measurements
| Cache State | Run 1 (ms) | Run 2 (ms) | Run 3 (ms) | Average (ms) |
| :--- | :---: | :---: | :---: | :---: |
| `X-Cache: MISS` | 3.58 | 4.85 | 3.48 | **3.97** |
| `X-Cache: HIT` | 1.05 | 1.44 | 1.24 | **1.24** |

Serving `GET /hubs` from `node-cache` cuts response latency by ~69% (from 3.97 ms to 1.24 ms on average) by avoiding MongoDB round-trips on cache hits.

## Scaling Analysis (3 Instances Behind a Load Balancer)
With 3 backend instances behind a load balancer, `node-cache` lives in each process's memory, so caches diverge across instances and `PATCH /hubs/:id` invalidating one instance leaves stale data on the other two → replace `node-cache` with a shared **Redis** cache. Similarly, the in-process `EventEmitter` only fires on the instance that handled `POST /parcels` and pending notifications are lost on crash or restart → replace it with a durable message queue/broker (**BullMQ**, **RabbitMQ**, or **Kafka**) consumed by dedicated worker processes. Following **stateless service design**, no mutable state (cache, event queues, or sessions; JWT is already stateless) should reside in application process memory.
