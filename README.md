# SwiftParcel — Courier & Parcel Booking System

Full-stack courier and parcel booking platform built with **Express + Mongoose (MongoDB)** and **React + Vite**.

## Prerequisites
- Node.js (v18+ recommended; verified on v24.13.1)
- MongoDB Community Server running standalone at `localhost:27017` (no auth)

## Environment Setup
- **Root** (`.env.example`) / **Backend** (`backend/.env` from `backend/.env.example`):
  `MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel`, `JWT_SECRET=<32+_char_secret>`, `PORT=5000`
- **Frontend** (`frontend/.env` from `frontend/.env.example`):
  `VITE_API_URL=http://localhost:5000/api/v1`

## MongoDB Setup, Running & Verification
```bash
cd backend && npm i && npm run seed && npm start
```
```bash
cd frontend && npm i && npm run dev
```
To run the automated API verification suite (with the backend running):
```bash
cd backend && npm run verify
```

## Roles & Demo Credentials
| Role | How Created | Home Route | Pages | Endpoints | Demo Credentials |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `customer` | `POST /auth/register` or `seed.js` | `/my-parcels` | `/my-parcels`, `/book` | `POST /parcels`, `GET /parcels/my`, `PATCH /parcels/:id/cancel` | `customer@swiftparcel.com` / `Customer@123` |
| `agent` | `seed.js` | `/agent` | `/agent` | `GET /parcels`, `PATCH /parcels/:id/status`, `PATCH /hubs/:id` | `agent@swiftparcel.com` / `Agent@123` |
| `admin` | `seed.js` | `/agent` | `/agent` (incl. Admin tab) | All agent endpoints + `POST /hubs`, `GET /admin/overview` | `admin@swiftparcel.com` / `Admin@123` |

## API Contract (`/api/v1`)
| Method | Path | Access | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | `201` | `400`, `409` | Register customer (role forced to `customer`) |
| `POST` | `/auth/login` | Public | `200` | `401`, `403` (portal mismatch) | Login with optional `portal` check, returns `1h` JWT |
| `GET` | `/hubs` | Public | `200` (`X-Cache`) | `500` | List hubs (`node-cache` 60s TTL, `X-Cache: MISS/HIT`) |
| `POST` | `/hubs` | `admin` | `201` | `400`, `401`, `403` | Create hub and invalidate `hubs:all` cache |
| `PATCH` | `/hubs/:id` | `agent`, `admin` | `200` | `400`, `401`, `403`, `404` | Toggle `isOperational` and invalidate `hubs:all` |
| `POST` | `/parcels` | `customer` | `201` | `400`, `401`, `403` | Book parcel (server charge, emits `parcel-booked`) |
| `GET` | `/parcels/my` | `customer` | `200` | `401`, `403` | List own parcels newest-first with populated hub |
| `GET` | `/parcels` | `agent`, `admin` | `200` | `401`, `403` | List all parcels with customer and hub details |
| `PATCH` | `/parcels/:id/cancel` | Owner (`customer`) | `200` | `400`, `401`, `403`, `404` | Cancel `booked` parcel |
| `PATCH` | `/parcels/:id/status` | `agent`, `admin` | `200` | `400`, `401`, `403`, `404` | Advance status forward-only |
| `GET` | `/admin/overview` | `admin` | `200` | `401`, `403` | Aggregated user, parcel, and hub counts |

## Role-Permission Matrix
| Resource / Route | `customer` | `agent` | `admin` |
| :--- | :---: | :---: | :---: |
| `/my-parcels`, `/book` | Allow | Redirect `/agent` | Redirect `/agent` |
| `/agent` | Redirect `/my-parcels` | Allow | Allow |
| `POST /parcels`, `GET /parcels/my` | `201` / `200` | `403` | `403` |
| `GET /parcels`, `PATCH /hubs/:id`, `PATCH /parcels/:id/status` | `403` | `200` | `200` |
| `POST /hubs`, `GET /admin/overview` | `403` | `403` | `201` / `200` |

## Data Model
- **Customer**: `name`, `email` (unique, lowercase, regex), `password` (`select: false`, bcrypt), `phone`, `role` (`customer | agent | admin`), timestamps.
- **Hub**: `name`, `city`, `pincode` (`/^\d{6}$/`), `isOperational` (Boolean), timestamps.
- **Parcel**: `trackingId` (unique), `customerId` (ref `Customer`), `originHubId` (ref `Hub`), `destinationCity`, `weightKg` (`0.1`–`30`), `serviceType` (`standard | express`), `charge`, `status` (`booked | in-transit | out-for-delivery | delivered | cancelled`), index `{ customerId: 1, createdAt: -1 }`, timestamps.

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

## Requirements Traceability Matrix
| ID | Requirement | Implemented in | Verified by | Status |
| :--- | :--- | :--- | :--- | :--- |
| T1-01 | Mongoose schemas (`Customer`, `Hub`, `Parcel`) with validators & compound index | `backend/models/{Customer,Hub,Parcel}.js` | `seed.js` (`syncIndexes`), `V-07`, `V-11` | PASS |
| T1-02 | Non-destructive idempotent `seed.js` (3 roles, 4 hubs, 6 demo parcels) | `backend/seed.js` | `npm run seed`, `V-01`, `V-05` | PASS |
| T1-03 | Middleware order (`cors -> requestLogger -> json -> routers -> notFound -> errorHandler`) | `backend/server.js`, `backend/middleware/*.js` | `V-04`, `V-07`, `V-11`, `V-13` | PASS |
| T1-04 | Exact `requestLogger` format `[METHOD] [PATH] [STATUS] [Xms]` via `res.on('finish')` | `backend/middleware/requestLogger.js` | `V-13` | PASS |
| T2-01 | `POST /auth/register` forces `role: 'customer'`, bcrypt hash, 409 on duplicate | `backend/controllers/authController.js` | `V-03`, `V-04` | PASS |
| T2-02 | `POST /auth/login` JWT `{id, role}` (`1h`), optional `portal` check (`403` mismatch) | `backend/controllers/authController.js` | `V-01`, `V-02`, `PB-04` | PASS |
| T2-03 | `authGuard` (401) & `authorize(...roles)` (403) | `backend/middleware/{authGuard,authorize}.js` | `V-05`, `V-06`, `V-07`, `V-08` | PASS |
| T2-04 | Sync `AuthContext` hydration, JWT `exp` check, global `apiFetch` 401 logout | `frontend/src/context/AuthContext.jsx`, `frontend/src/api.js` | `PB-01`..`PB-03`, `PB-07` | PASS |
| T2-05 | Role-guarded `ProtectedRoute` & 3-tab `LoginPage` portal | `frontend/src/components/ProtectedRoute.jsx`, `frontend/src/pages/LoginPage.jsx` | `PB-01`..`PB-06` | PASS |
| T3-01 | `GET /hubs` with `node-cache` (`hubs:all`, 60s TTL) & `X-Cache: MISS/HIT` | `backend/controllers/hubController.js`, `backend/utils/cache.js` | `V-05` | PASS |
| T3-02 | `PATCH /hubs/:id` toggles `isOperational` & invalidates `hubs:all` | `backend/controllers/hubController.js`, `backend/routes/hubRoutes.js` | `V-05` | PASS |
| T4-01 | `POST /parcels` pre-DB `validateParcel`, server-side charge, operational hub check | `backend/middleware/validateParcel.js`, `backend/controllers/parcelController.js` | `V-07` | PASS |
| T4-02 | `POST /parcels` sends 201 BEFORE emitting `parcel-booked` (2000ms async listener) | `backend/events/parcelEvents.js`, `backend/listeners/notificationListener.js` | `V-07`, `V-13` | PASS |
| T4-03 | `GET /parcels/my` newest-first + populated hub; `PATCH /parcels/:id/cancel` owner-only & `booked` | `backend/controllers/parcelController.js` | `V-08`, `V-09` | PASS |
| T4-04 | `PATCH /parcels/:id/status` forward-only `FLOW` state machine | `backend/controllers/parcelController.js` | `V-10` | PASS |
| T4-05 | Presentational `ParcelCard`, render-time estimate & filter, lazy `AgentPanel` | `frontend/src/components/ParcelCard.jsx`, `frontend/src/pages/*.jsx`, `frontend/src/App.jsx` | `vite build`, CDP Slow 3G | PASS |
| T5-01 | Admin extensions (`POST /hubs`, `GET /admin/overview`, Admin tab) | `backend/controllers/adminController.js`, `frontend/src/pages/AgentPanel.jsx` | `V-06`, `V-12` | PASS |

## Deliberate Deviations and Extensions
- **Admin allowed on agent routes**: `authorize('agent', 'admin')` permits admins to operate hubs and advance parcel statuses alongside agents.
- **Optional `portal` check on login**: `POST /auth/login` validates `portal` when sent by the UI tabs (`403` on mismatch), while remaining backward-compatible when omitted.
- **Three extra endpoints**: `GET /api/v1/parcels` (for `AgentPanel`), `POST /api/v1/hubs`, and `GET /api/v1/admin/overview` (for the Admin tab).
- **Admin tab**: Added inside the lazy `AgentPanel` chunk, visible only when `role === 'admin'`.
