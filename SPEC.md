# SwiftParcel — Technical Specification & Verification Matrix

## 1. Overview & Role Matrix
SwiftParcel is a full-stack courier and parcel booking system built on **MongoDB/Mongoose + Express (Node.js)** and **React (Vite)**.

| Role | Seeded Account | Home Route | Capabilities |
| :--- | :--- | :--- | :--- |
| `customer` | `customer@swiftparcel.com` / `Customer@123` | `/my-parcels` | Book parcels, view own parcels, cancel `booked` parcels |
| `agent` | `agent@swiftparcel.com` / `Agent@123` | `/agent` | View all parcels, advance parcel status forward-only, toggle hub operational status |
| `admin` | `admin@swiftparcel.com` / `Admin@123` | `/agent` | All agent capabilities + create hubs + view system aggregation overview |

## 2. Requirements Traceability Table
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

## 3. API Contract (`/api/v1`)
| Method | Path | Access | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | `201` | `400`, `409` |
| `POST` | `/auth/login` | Public | `200` | `401`, `403` (portal mismatch) |
| `GET` | `/hubs` | Public | `200` (`X-Cache`) | `500` |
| `POST` | `/hubs` | `admin` | `201` | `400`, `401`, `403` |
| `PATCH` | `/hubs/:id` | `agent`, `admin` | `200` | `400`, `401`, `403`, `404` |
| `POST` | `/parcels` | `customer` | `201` | `400`, `401`, `403` |
| `GET` | `/parcels/my` | `customer` | `200` | `401`, `403` |
| `GET` | `/parcels` | `agent`, `admin` | `200` | `401`, `403` |
| `PATCH` | `/parcels/:id/cancel` | Owner (`customer`) | `200` | `400`, `401`, `403`, `404` |
| `PATCH` | `/parcels/:id/status` | `agent`, `admin` | `200` | `400`, `401`, `403`, `404` |
| `GET` | `/admin/overview` | `admin` | `200` | `401`, `403` |

## 4. Data Model
- **Customer**: `name`, `email` (unique, lowercase, regex), `password` (`select: false`, bcrypt), `phone`, `role` (`customer | agent | admin`), timestamps.
- **Hub**: `name`, `city`, `pincode` (`/^\d{6}$/`), `isOperational` (Boolean), timestamps.
- **Parcel**: `trackingId` (unique), `customerId` (ref `Customer`), `originHubId` (ref `Hub`), `destinationCity`, `weightKg` (`0.1`–`30`), `serviceType` (`standard | express`), `charge`, `status` (`booked | in-transit | out-for-delivery | delivered | cancelled`), index `{ customerId: 1, createdAt: -1 }`, timestamps.

## 5. Role-Permission Matrix
| Resource / Route | `customer` | `agent` | `admin` |
| :--- | :---: | :---: | :---: |
| `/my-parcels`, `/book` | Allow | Redirect `/agent` | Redirect `/agent` |
| `/agent` | Redirect `/my-parcels` | Allow | Allow |
| `POST /parcels`, `GET /parcels/my` | `201` / `200` | `403` | `403` |
| `GET /parcels`, `PATCH /hubs/:id`, `PATCH /parcels/:id/status` | `403` | `200` | `200` |
| `POST /hubs`, `GET /admin/overview` | `403` | `403` | `201` / `200` |

## 6. Deliberate Deviations and Extensions
- **Admin allowed on agent routes**: `authorize('agent', 'admin')` permits admins to operate hubs and advance parcel statuses alongside agents.
- **Optional `portal` check on login**: `POST /auth/login` validates `portal` when sent by the UI tabs (`403` on mismatch), while remaining backward-compatible when omitted.
- **Three extra endpoints**: `GET /api/v1/parcels` (for `AgentPanel`), `POST /api/v1/hubs`, and `GET /api/v1/admin/overview` (for the Admin tab).
- **Admin tab**: Added inside the lazy `AgentPanel` chunk, visible only when `role === 'admin'`.

## 7. How to Verify
```bash
cd backend
npm run seed
npm start
# In another terminal:
npm run verify
```
