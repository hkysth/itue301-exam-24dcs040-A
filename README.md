# SwiftParcel — Courier & Parcel Booking System

Full-stack courier and parcel booking platform built with **Express + Mongoose (MongoDB)** and **React + Vite**. See [SPEC.md](SPEC.md) for the full traceability matrix and API contract.

## Prerequisites
- Node.js (v18+ recommended; verified on v24.13.1)
- MongoDB Community Server running standalone at `localhost:27017` (no auth)

## Environment Setup
- **Backend** (`backend/.env` from `backend/.env.example`): `MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel`, `JWT_SECRET=<32+_char_secret>`, `PORT=5000`
- **Frontend** (`frontend/.env` from `frontend/.env.example`): `VITE_API_URL=http://localhost:5000/api/v1`

## MongoDB Setup & Running
```bash
cd backend && npm i && npm run seed && npm start
```
```bash
cd frontend && npm i && npm run dev
```
To run the automated API verification suite (with backend running): `cd backend && npm run verify`.

## Roles & Demo Credentials
| Role | How Created | Pages | Endpoints | Demo Credentials |
| :--- | :--- | :--- | :--- | :--- |
| `customer` | `POST /auth/register` or `seed.js` | `/my-parcels`, `/book` | `POST /parcels`, `GET /parcels/my`, `PATCH /parcels/:id/cancel` | `customer@swiftparcel.com` / `Customer@123` |
| `agent` | `seed.js` | `/agent` | `GET /parcels`, `PATCH /parcels/:id/status`, `PATCH /hubs/:id` | `agent@swiftparcel.com` / `Agent@123` |
| `admin` | `seed.js` | `/agent` (incl. Admin tab) | All agent endpoints + `POST /hubs`, `GET /admin/overview` | `admin@swiftparcel.com` / `Admin@123` |

## API Endpoints (`/api/v1`)
| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Register customer (role forced to `customer`) |
| `POST` | `/auth/login` | Public | Login with optional `portal` check (`403` on mismatch), returns `1h` JWT |
| `GET` | `/hubs` | Public | List hubs (`node-cache` 60s TTL, `X-Cache: MISS/HIT`) |
| `POST` | `/hubs` | `admin` | Create hub and invalidate `hubs:all` cache |
| `PATCH` | `/hubs/:id` | `agent`, `admin` | Toggle `isOperational` and invalidate `hubs:all` |
| `POST` | `/parcels` | `customer` | Book parcel (server charge, emits `parcel-booked`) |
| `GET` | `/parcels/my` | `customer` | List own parcels newest-first with populated hub |
| `GET` | `/parcels` | `agent`, `admin` | List all parcels with customer and hub details |
| `PATCH` | `/parcels/:id/cancel` | Owner | Cancel `booked` parcel |
| `PATCH` | `/parcels/:id/status` | `agent`, `admin` | Advance status forward-only |
| `GET` | `/admin/overview` | `admin` | Aggregated user, parcel, and hub counts |

## Richardson Maturity Model
**Level 2** — The API models distinct resource URIs (`/hubs`, `/parcels`, `/auth`, `/admin/overview`) and uses proper HTTP verbs (`GET`, `POST`, `PATCH`) with semantic status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It does not implement Level 3 hypermedia controls (HATEOAS links).

## Frontend Bundle-Size Comparison (`AgentPanel` Code Splitting)
| Build Mode | Main Bundle (`index-*.js`) | Main Bundle (gzip) | Lazy Chunk (`AgentPanel-*.js`) |
| :--- | :---: | :---: | :---: |
| Before lazy | `187.10 kB` | `59.62 kB` | — |
| After lazy | `182.31 kB` | `58.96 kB` | `5.98 kB` (`1.83 kB` gzip) |

## `GET /api/v1/hubs` Cache Timing Measurements
| Cache State | Run 1 (ms) | Run 2 (ms) | Run 3 (ms) | Average (ms) |
| :--- | :---: | :---: | :---: | :---: |
| `X-Cache: MISS` | 6.28 | 4.67 | 5.56 | **5.50** |
| `X-Cache: HIT` | 1.86 | 1.88 | 1.92 | **1.89** |

Serving `GET /hubs` from `node-cache` reduces response latency by ~66% (from 5.50 ms to 1.89 ms on average) by bypassing MongoDB queries on cache hits.

## Scaling Analysis (3 Instances Behind a Load Balancer)
With 3 backend instances behind a load balancer, `node-cache` is per-process so caches diverge and `PATCH /hubs/:id` on one instance leaves stale data on the others → replace with a shared **Redis** cache. Similarly, the in-process `EventEmitter` fires only on the instance that handled `POST /parcels` and events are lost on crash/restart → replace with a durable queue/broker (**BullMQ**, **RabbitMQ**, or **Kafka**) and worker processes. Following **stateless service design**, keep no mutable state in process memory; externalise cache, events, and sessions (JWT is already stateless).
