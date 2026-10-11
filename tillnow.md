# ResQGrid Technical Handoff

**Generated:** 2026-10-11  
**Repository:** `my-app`, branch `main`  
**Purpose:** Implementation-level guide for developers and AI agents continuing work in this repository. Source code is authoritative; verify current files before relying on any statement here.

## Contents

1. [Project Snapshot](#project-snapshot)
2. [Repository Structure](#repository-structure)
3. [Technology and Configuration](#technology-and-configuration)
4. [Architecture and Data Flows](#architecture-and-data-flows)
5. [Authentication and Authorization](#authentication-and-authorization)
6. [MongoDB Data Model](#mongodb-data-model)
7. [Neo4j Graph Model and Queries](#neo4j-graph-model-and-queries)
8. [Route and API Reference](#route-and-api-reference)
9. [Frontend and Workflows](#frontend-and-workflows)
10. [Setup and Operations](#setup-and-operations)
11. [Implementation Status and Known Risks](#implementation-status-and-known-risks)
11. [Security and Data Integrity](#security-and-data-integrity)
12. [Recent Changes and Map/Accept Debugging](#recent-changes-and-mapaccept-debugging)
13. [Unresolved Questions and Verification](#unresolved-questions-and-verification)
14. [Glossary](#glossary)
15. [Instructions for Future AI Agents](#instructions-for-future-ai-agents)

## Project Snapshot

ResQGrid is a Next.js App Router application for emergency/SOS intake, responder account management, incident map viewing, and a limited command-center UI. It uses MongoDB through Mongoose primarily for users/authentication and a Mongo incident copy, and Neo4j for the incident/responder graph, location points, incident assignment state, and dispatch-oriented queries.

Current implementation facts:

- This is JavaScript/JSX, not TypeScript.
- Map incidents are fetched through `GET /api/incidents`, which delegates to `getIncidents()` and reads Neo4j.
- SOS creation writes Mongo first, then synchronizes to Neo4j. This is a non-transactional dual write.
- Assignment/status authority for the map is Neo4j: `getIncidents()` returns Neo4j `Incident.status`; dispatch queries mutate Neo4j `Incident.status` and `ASSIGNED_TO`.
- `tillnow.md` documents inspected code, not a guarantee that every feature works in a live deployment.

## Repository Structure

Generated output and dependencies such as `node_modules`, `.next`, `out`, and `build` are excluded from this view.

```text
.
├── app/
│   ├── actions/
│   │   ├── createResp.js
│   │   ├── incidentActions.js
│   │   ├── register.js
│   │   └── userActions.js
│   ├── adminConsole/page.js
│   ├── api/
│   │   ├── auth/[...nextauth]/route.js
│   │   ├── change-password/route.js
│   │   ├── incidents/route.js
│   │   └── responders/route.js
│   ├── changePassword/page.js
│   ├── createResp/page.js
│   ├── dashboard/page.js
│   ├── login/page.js
│   ├── map/page.js
│   ├── signup/page.js
│   ├── SOS/page.js
│   ├── globals.css
│   ├── layout.js
│   ├── page.js
│   └── Providers.js
├── components/
│   ├── ChangePasswordForm.js
│   ├── IncidentList.jsx
│   ├── IncidentMap.jsx
│   ├── MapView.js
│   ├── MapWrapper.jsx
│   ├── Navbar.js
│   ├── ResponderForm.js
│   ├── SOSForm.js
│   └── SosForm.jsx
├── lib/
│   ├── db.js
│   ├── dbConnect.js
│   └── neo4j.js
├── models/
│   ├── Incident.js
│   └── User.js
├── public/                 # Next starter SVG assets
├── scripts/
│   ├── initNeo4jSchema.js
│   ├── reseedNeo4j.js
│   ├── seedResponders.js
│   └── syncIncidents.js      # Current working-tree addition; dry-run cross-store comparison
├── utils/
│   ├── dispatch.js
│   └── neo4jSync.js
├── auth.config.js
├── auth.js
├── middleware.js
├── next.config.mjs
├── jsconfig.json
├── eslint.config.mjs
├── postcss.config.mjs
├── package.json
├── package-lock.json
├── README.md
├── AUDIT_REPORT.md
├── IMPLEMENTATION_GUIDE.md
├── LOCATION_UPDATES.md
├── test.js
└── tillnow.md
```

### Important File Map

| File | Responsibility and important relationships |
|---|---|
| `app/layout.js` | Root layout; imports global CSS, Geist fonts, `Providers`, and `Navbar`. |
| `app/page.js` | Current `/` route; renders an empty `<div>`. |
| `app/Providers.js` | Client wrapper for Auth.js `SessionProvider`. |
| `auth.js` | Full NextAuth Credentials provider, Mongo user lookup, bcrypt verification, JWT/session enrichment. |
| `auth.config.js` | Lightweight middleware auth callback; protects `/map` and `/adminConsole` for any logged-in user, not a role check. |
| `middleware.js` | Applies `auth.config.js` to `/map/:path*` and `/adminConsole/:path*`. |
| `lib/dbConnect.js` | Cached Mongoose connection to database `ResQ`. |
| `lib/neo4j.js` | Neo4j driver singleton/cache and `runCypher()` session lifecycle. |
| `models/User.js`, `models/Incident.js` | Mongoose schemas for `User` and `Incident`. |
| `utils/neo4jSync.js` | Mongo/document-to-Neo4j write helpers for responders and SOS incidents. |
| `utils/dispatch.js` | Parameterized nearest-responder query, assignment helper, and current task-accept transaction. |
| `app/actions/incidentActions.js` | SOS Mongo+Neo4j create; authenticated Neo4j incident reads; authenticated responder acceptance; a Neo4j responder-read action. |
| `app/actions/register.js` | Mongo user registration and bcrypt hashing. |
| `app/actions/userActions.js` | Mongo responder listing used by map. No explicit auth check in the action. |
| `app/actions/createResp.js` | Root-only server action creating a Mongo responder and a Neo4j node; current page form does not call it. |
| `app/api/incidents/route.js` | Authenticated `GET` wrapper returning incidents and active location projection. |
| `app/api/responders/route.js` | `POST` creates a Mongo responder; currently lacks authentication/role check and does not sync Neo4j. |
| `app/api/change-password/route.js` | Role-checked password update. |
| `app/map/page.js` | Client map shell, five-second API polling, search/category filtering, sidebar accept handler, responder list retrieval. |
| `components/MapView.js` | Main active map: Leaflet markers/popups, location grouping, active-incident highlights, legends, bounds. |
| `components/IncidentMap.jsx`, `MapWrapper.jsx` | Separate older map implementation; not the currently imported `/map` component. |
| `app/SOS/page.js`, `components/SOSForm.js` | Public SOS intake UI; calls `createIncident`. |
| `app/adminConsole/page.js` | Client-side command-center UI; polls incident server action; several values/workflows are static/local only. |
| `scripts/initNeo4jSchema.js` | Creates point/lookup indexes but first drops every index returned by `SHOW INDEXES`; use with caution. |
| `scripts/reseedNeo4j.js` | Destructive whole-graph delete then rebuild from Mongo. Do not run casually. |
| `scripts/seedResponders.js` | Fixed responder data written to Neo4j; seed shape differs from production responder sync. |
| `scripts/syncIncidents.js` | Current working-tree addition; compares Mongo/Neo4j descriptions and can delete unique-description orphans only when explicitly enabled. |
| `test.js` | Standalone Mongo connectivity script; requires `MONGODB_URI` in process environment and disconnects after check. |
| `AUDIT_REPORT.md`, `IMPLEMENTATION_GUIDE.md`, `LOCATION_UPDATES.md` | Historical/project notes; some described files and graph relationships are stale, see [Recent Changes](#recent-changes-and-mapaccept-debugging). |

## Technology and Configuration

### Declared and Locked Stack

Versions below are from `package.json` and `package-lock.json` (lockfile v3).

| Technology | Declared | Locked | Actual use |
|---|---:|---:|---|
| Node.js | No `engines` declaration | Runtime observed during audit: `v22.16.0` | Next.js runtime/tooling. |
| npm | Not specified in manifest | Runtime observed: `10.9.2` | `package-lock.json`; npm commands. |
| Next.js | `16.3.3` | `16.3.3` | App Router, route handlers, server actions. |
| React / React DOM | `19.2.8` | `19.2.8` | Server/client components. |
| Auth.js / `next-auth` | `^5.0.0-beta.32` | `5.0.0-beta.32` | Credentials auth, JWT sessions, client session provider. |
| Mongoose | `^9.9.4` | `9.9.4` | Mongo persistence and auth lookup. |
| `neo4j-driver` | `^6.2.0` | `6.2.0` | Neo4j Bolt driver and spatial Cypher. |
| Leaflet | `^1.9.4` | `1.9.4` | Map and `divIcon` markers. |
| React Leaflet | `^5.0.0` | `5.0.0` | React map components. |
| `bcryptjs` | `^3.0.3` | `3.0.3` | Password hashing/checks. |
| `lucide-react` | `^1.37.0` | `1.37.0` | UI icons. |
| `prop-types` | `^15.8.1` | `15.8.1` | Runtime component prop declarations. |
| ESLint | `^9` | `9.39.5` | `npm run lint`; Next core-web-vitals config. |
| Tailwind CSS | `^4` | `4.3.3` | Imported by global CSS and utility classes in JSX. This is not plain CSS-only styling. |
| `@tailwindcss/postcss` | `^4` | Lockfile | PostCSS plugin. |
| `babel-plugin-react-compiler` | `1.0.0` | Lockfile | Declared dev dependency; Next React Compiler enabled. |

Other packages include `next/font` from Next and `neo4j-driver` spatial support. No other external API integration is evident in current code; map tiles come from OpenStreetMap.

`scripts/syncIncidents.js` imports the `mongodb` package directly, while `package.json` declares Mongoose but does not list `mongodb` as a direct dependency. It may currently resolve transitively through Mongoose; if the standalone script is intended to be supported, declare/pin its driver dependency deliberately rather than relying on transitive installation.

### npm Scripts

| Command | Effect |
|---|---|
| `npm run dev` | `next dev` |
| `npm run build` | `next build` |
| `npm run start` | `next start` |
| `npm run lint` | `eslint` |

There is no test script or test framework configured.

### Configuration Files

- `next.config.mjs`: `reactCompiler: true`.
- `jsconfig.json`: maps `@/*` to project root `./*`; no TypeScript setup.
- `eslint.config.mjs`: Next core-web-vitals flat config; ignores `.next`, `out`, `build`, and `next-env.d.ts`.
- `postcss.config.mjs`: `@tailwindcss/postcss` plugin.
- `.gitignore`: ignores `.env*`, `node_modules`, `.next`, `out`, `build`, coverage, and common local output.

### Environment Variables

Only variable **names and uses** are documented. Never put actual values in this file.

| Variable | Required? | Read by | Purpose |
|---|---|---|---|
| `MONGODB_URI` | Required when Mongo-backed code is imported/connected | `lib/dbConnect.js`, standalone `test.js` | MongoDB URI. `dbConnect()` selects database `ResQ` with Mongoose `dbName`. |
| `NEO4J_URI` | Required for Neo4j module initialization | `lib/neo4j.js` | Neo4j Bolt URI. |
| `NEO4J_USERNAME` | Required for Neo4j module initialization | `lib/neo4j.js` | Neo4j basic-auth username. |
| `NEO4J_PASSWORD` | Required for Neo4j module initialization | `lib/neo4j.js` | Neo4j basic-auth password. |
| `NODE_ENV` | Framework-managed/conditional | `lib/neo4j.js` | Reuses `global._neo4jDriver` outside production. |
| `MONGODB_DB` | Optional script override | `scripts/syncIncidents.js` | Mongo database for that standalone script; defaults to `ResQ`. |
| `MONGO_DESCRIPTION_FIELD` | Optional script override | `scripts/syncIncidents.js` | Mongo property used for description matching; defaults to `description`. |
| `NEO4J_DESCRIPTION_FIELD` | Optional script override | `scripts/syncIncidents.js` | Neo4j property used for matching; defaults to `description` and is identifier-validated. |
| `APPLY_DELETIONS` | Optional and destructive | `scripts/syncIncidents.js` | Only exact string `true` enables orphan deletions; defaults to dry run. Never enable without reviewing candidates and a verified backup. |

Auth.js may use its standard secret/session defaults; no project code directly reads an auth secret variable. `.env.local` exists but is ignored and must not be copied into documentation.

## Architecture and Data Flows

### High-Level

```mermaid
flowchart LR
  Browser[React client pages/components] --> AppRouter[Next App Router]
  Browser -->|GET /api/incidents| IncidentRoute[app/api/incidents/route.js]
  Browser -->|Auth.js calls| AuthRoute[/api/auth/[...nextauth]]
  IncidentRoute --> IncidentAction[getIncidents server action]
  IncidentAction --> Auth[auth() session]
  IncidentAction --> NeoUtil[lib/neo4j.js runCypher]
  NeoUtil --> Neo[(Neo4j graph]
  Browser -->|getResponders server action| UserAction[userActions.js]
  UserAction --> MongoUtil[lib/dbConnect.js]
  MongoUtil --> Mongo[(MongoDB ResQ)]
  Browser -->|SOS server action| CreateAction[createIncident]
  CreateAction --> Mongo
  CreateAction -->|syncSOSSubmissionToNeo4j| Neo
  Browser -->|Accept server action| AcceptAction[acceptIncident]
  AcceptAction -->|resolve session email to Mongo User ID| Mongo
  AcceptAction -->|transaction + ASSIGNED_TO| Neo
```

### Authentication and Page Entry

1. `app/layout.js` wraps pages with `Providers` (`SessionProvider`) and `Navbar`.
2. Credentials sign-in handled by `auth.js` searches `User` in Mongo by email and checks bcrypt.
3. Auth.js returns JWT session (`session.strategy = "jwt"`); callbacks copy role, type, and location to token and session.
4. Middleware applies `auth.config.js` only to `/map/:path*` and `/adminConsole/:path*`. It checks login, not role.
5. Pages/actions/API handlers add independent checks inconsistently; see [Authorization](#authentication-and-authorization).

### Incident Creation

```mermaid
sequenceDiagram
  participant V as SOSForm.js
  participant A as createIncident server action
  participant M as MongoDB Incident
  participant S as syncSOSSubmissionToNeo4j
  participant N as Neo4j
  V->>V: Validate name/phone/category/urgency/description/GPS
  V->>A: FormData
  A->>M: Incident.create(...)
  A->>S: Mongoose document + Mongo _id
  S->>N: MERGE Victim, Incident, SUBMITTED_SOS
  A-->>V: success/id if both stages succeed
```

Mongo create and Neo4j sync are not atomic. If Neo4j fails after Mongo create, the action throws even though the Mongo document remains persisted.

### Incident Read, Map, and Assignment

```mermaid
sequenceDiagram
  participant Map as app/map/page.js
  participant API as GET /api/incidents
  participant Action as getIncidents()
  participant Neo as Neo4j
  participant Leaflet as components/MapView.js
  Map->>API: fetch every 5 seconds, cache no-store
  API->>Action: authenticated server call
  Action->>Neo: MATCH Incident, optional Victim/ASSIGNED_TO
  Neo-->>Action: status, urgency, location point, responder assignment
  Action-->>API: transformed incident array
  API-->>Map: incidents + activeIncidents projection
  Map->>Leaflet: requests, active coordinates
  Leaflet->>Leaflet: filter/group points and render pins/popups
  Map->>Action: acceptIncident(incident ID)
  Action->>Neo: locked transaction; set Incident ASSIGNED, Responder DISPATCHED, create ASSIGNED_TO
  Neo-->>Action: committed assignment
  Action-->>Map: confirmation and persisted assignment fields
```

A client request ID is accepted as the incident key, but responder identity is never taken from the client. `acceptIncident()` uses session email to load a Mongo responder account and sends its `_id` to the Neo4j write.

## Authentication and Authorization

### Actual Auth Code

- `auth.js` exports `handlers`, `auth`, `signIn`, and `signOut` from `NextAuth(...)`.
- Provider: `Credentials`; requires `email` and `password`; `authorize()` calls `dbConnect()`, `User.findOne({ email })`, and `bcrypt.compare()`.
- Session strategy: JWT. JWT/session callbacks expose `role`, `type`, and `location`; user ID/email/name are also provided by Auth.js user/session.
- `app/api/auth/[...nextauth]/route.js` exports `GET` and `POST` from Auth.js handlers.
- `auth.config.js` configures sign-in page `/login`; `authorized()` allows any signed-in account to `/map` and `/adminConsole`; middleware matcher covers those two route trees only.
- `Navbar.js` hides links by role in the client. Navigation filtering is not an authorization boundary.
- `app/dashboard/page.js` checks session and redirects unauthenticated access to `/login`.
- `app/createResp/page.js` checks session and role `root`; `app/changePassword/page.js` checks `root`/`responder`. Both redirect unauthorized roles to `/unauthorized`, which is not a present route.
- `getIncidents()` checks that a session user exists, but does not require a particular role.
- Current `acceptIncident(incidentId)` checks authenticated user and requires `session.user.role === "responder"`; it resolves the user by session email and Mongo role. It rejects malformed non-24-hex incident IDs and permits one responder to accept multiple distinct incidents; the graph transaction rejects an already-claimed incident.
- `getResponders()` in `app/actions/userActions.js` has no explicit auth check. Server actions are callable server endpoints; hiding links is insufficient protection.
- Current `createResponder()` action requires `root`; current `/api/responders` does not.

### Role and Model Mismatch

The Mongoose `User` enum defines only `responder` and `root`. It does not define `victim` or `root-org-head`. The old audit’s references to those roles are not supported by the current model. SOS submitters are represented as Neo4j `Victim` nodes, not necessarily authenticated Mongoose victim accounts.

## MongoDB Data Model

Mongo connection: `lib/dbConnect.js` uses a global cached `{ conn, promise }`, connects with `mongoose.connect(MONGODB_URI, { dbName: "ResQ" })`, resets cached promise on failure, and exports `dbConnect()`. `lib/db.js` re-exports it.

| Mongoose model | Default collection | Fields and constraints | Use |
|---|---|---|---|
| `User` (`models/User.js`) | `users` | `name` required String; `username`, `fullName` default `""`; `email` required, unique String; `phone` default `""`; optional `lat`, `lng` Number; `password` required String; optional image; `role` enum `responder/root`, default `responder`; `type` enum `medical`, `food and water`, `flood and shelter`, default `medical`; `teamType` default `General`; `capabilities` String array; `responderRole` default `Responder`; `organization` default empty; `status` enum `AVAILABLE`, `DISPATCHED`, `OFFLINE`, `DELAYED`, default `AVAILABLE`; optional/null last-ping; locationName; nested location type enum `Point`, coordinates Number array default undefined; timestamps. | Credentials, registration, responder listing/creation, password update, responder identity resolution during task acceptance. |
| `Incident` (`models/Incident.js`) | `incidents` | `fullName`, `phone`, `category`, `urgency`, `description` required Strings; `victimId` nullable String; `medicalNotes`, `address` default empty; `status` enum `PENDING`, `CLUBBED`, `ASSIGNED`, `RESOLVED`, default `PENDING`; `location.lat/lng` required Numbers; timestamps. | Mongo copy created by SOS; not the source queried by current map status GET. No explicit geospatial index or ref is declared. |

### Mongo Operations

- `registerUser()` checks duplicate email, bcrypt hashes, creates `User`. Current code stores normalized lowercase email and also initializes location `{type:"Point", coordinates:[0,0]}`.
- `createIncident()` creates `Incident` then graph-syncs it.
- `getResponders()` queries Mongo `role: "responder"`, selecting identity/contact/type/status/coordinates and transforms to `id`, `lat/lng`, nested `location`.
- `/api/responders` creates a Mongo user but returns the full created document; Mongoose response contains `password` field with bcrypt hash unless excluded by schema/projection. This endpoint currently has no auth check.
- `createResponder()` creates a Mongo user then a separate Neo4j responder node.
- `/api/change-password` finds session-email user, checks current bcrypt hash, hashes and saves new password.

### Coordinate Formats and Risks

- Incident Mongo: `{ lat, lng }` nested under `location`.
- Responder User schema location: GeoJSON-like `{ type: "Point", coordinates: [...] }`; comment says `[latitude, longitude]` although conventional GeoJSON order is `[longitude, latitude]`.
- `/api/responders` and `ResponderForm.js` treat coordinates as `[latitude, longitude]`.
- `utils/neo4jSync.js` treats a `coordinates` array as `longitude = coordinates[0]`, `latitude = coordinates[1]`. `userActions.getResponders()` treats coordinates as `locationLat = coordinates[0]`, `locationLng = coordinates[1]`. This is inconsistent.
- No Mongo 2dsphere index or `$near` usage exists in inspected current code. Neo4j spatial points power nearest responder matching.
- Validate latitude/longitude ranges and coordinate ordering before introducing Mongo geospatial operations; current API responder validation checks `isNaN` but not geographic bounds.

## Neo4j Graph Model and Queries

### Driver and Session Lifecycle

`lib/neo4j.js` reads `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, fails module initialization if missing, constructs a basic-auth driver, and caches it on `global._neo4jDriver` outside production. `runCypher(query, params={})` opens a driver session, runs parameterized Cypher, maps records with `record.toObject()`, and closes the session in `finally`. The driver itself is exported for transaction helpers/scripts. There is no general shutdown hook in the web process.

### Nodes, Relations, and Properties

| Graph item | Properties observed in current queries/writers |
|---|---|
| `(:Incident)` | `id` (Mongo `_id` string), `address`, `emergencyType`, `description`, `status`, numeric `urgency`, `createdAt`, `location` Neo4j spatial point. Reads access `location.latitude`/`location.longitude`. |
| `(:Victim)` | `id`, `fullName`, `phone`, `medicalNotes`; no dedicated Mongo model is shown. |
| `(:Responder)` | `id`, `username`, `fullName`, `phone`, `status`, `type`, `role`, `lat`, `lng`, `capabilities`, `organization`, `lastPingTimestamp`, `location` point; writers do not all populate the same subset. |
| `(:Victim)-[:SUBMITTED_SOS]->(:Incident)` | `timestamp` set from incident submission/create time. |
| `(:Responder)-[:ASSIGNED_TO {status, delayReason, updatedAt}]->(:Incident)` | Assignment relation. Current accept transaction writes `status='IN_PROGRESS'`, `updatedAt`; the incident becomes `IN_PROGRESS`, responder becomes `DISPATCHED`. One responder can have assignments to multiple distinct incidents. |

No current source writer/query creates `Location` nodes or `LOCATED_AT` edges. `AUDIT_REPORT.md` statements describing these are stale.

### Cypher Patterns

1. **SOS sync** — `utils/neo4jSync.js::syncSOSSubmissionToNeo4j()`:
   - extracts `latitude/longitude` from document location; makes finite-number checks;
   - `MERGE (victim:Victim {id:$victimId})`, sets name/phone/medical notes;
   - `MERGE (incident:Incident {id:$id})`, sets address, emergencyType, description, status, numeric urgency, createdAt, `point({latitude, longitude})`;
   - `MERGE (victim)-[submission:SUBMITTED_SOS]->(incident)`, sets `submission.timestamp`;
   - parameterizes all values.
2. **Responder sync** — `syncResponderToNeo4j()` merges by Mongo ID, sets responder metadata/scalar coordinates and spatial point.
3. **Incident read** — `app/actions/incidentActions.js::getIncidents()` authenticates, matches all Incident nodes, optionally collects a linked Victim and assigned Responder, returns status/location and related details, computes `isActiveIncident` for statuses `PENDING`, `UNASSIGNED`, `CLUBBED`, `ASSIGNED`, `IN_PROGRESS`; transforms numeric urgency using the established writer mapping: `1 LOW`, `3 MEDIUM`, `4 HIGH`, `5 CRITICAL`. Query errors are logged server-side and rethrown safely.
4. **Nearest responders** — `utils/dispatch.js::findNearestResponders(incidentId, radiusInMeters=10000, limit=10)` matches an Incident point and Responder with `status:"AVAILABLE"` and point; computes `point.distance`, filters radius, orders/limits. Parameters use `neo4j.int`.
5. **Existing generic assignment helper** — `assignResponderToIncident(responderId, incidentId, options)` merges `ASSIGNED_TO`, sets assignment fields, `responder.status='DISPATCHED'`, and `incident.status='ASSIGNED'`. It trusts its arguments and does not itself authorize or enforce an unassigned transition; callers must add those checks. Current use is from the guarded `acceptIncident()` path through a separate transactional accept helper; audit actual latest call sites before changing it.
6. **Task accept transaction** — `acceptIncidentForResponder()` in `utils/dispatch.js` creates a Neo4j write transaction and forces an incident write lock using a temporary `_acceptLock` property. It checks the incident exists and remains `PENDING/UNASSIGNED`; responder status and assignments to other incidents do not block acceptance. It writes one `ASSIGNED_TO` edge for that responder/incident, with relationship and incident status `IN_PROGRESS`, and responder status `DISPATCHED`. The incident lock serializes claims so only the first transition succeeds. The caller uses server-authenticated identity. Validate lock/race guarantees on the deployed Neo4j version.
7. **Responder create action** — `app/actions/createResp.js` uses a local `runNeo4j()` that opens/closes a session and merges a graph responder with point/scalars; it does not set every property the generic matcher expects (especially `status`/`type`/`fullName` may be incomplete depending on this writer).
8. **Seed responders** — `scripts/seedResponders.js` uses `UNWIND $responders`, merges nodes and sets `name/type/lat/lng/status`; it does not create point `location`, so those rows do not satisfy `findNearestResponders()`’s `responder.location IS NOT NULL` filter.
9. **Schema script** — `scripts/initNeo4jSchema.js` uses `CREATE POINT INDEX` for `Incident.location`/`Responder.location`, property indexes for IDs/statuses, but first enumerates `SHOW INDEXES` and drops all returned indexes, including indexes not necessarily owned by this application.
10. **Reseed** — `scripts/reseedNeo4j.js` runs `MATCH (n) DETACH DELETE n` before copying Mongo users/incidents; this is destructive to the entire graph. Never execute without explicit authorization and verified backup/target.

### Active Status Rules

- Map/API server action currently treats `PENDING`, `UNASSIGNED`, `CLUBBED`, `ASSIGNED`, and `IN_PROGRESS` as active/unresolved.
- Mongo enum accepts `PENDING`, `CLUBBED`, `ASSIGNED`, `RESOLVED`; the SOS UI/client additionally mentions `UNASSIGNED`, but `createIncident()` does not forward its `status`, so normal Mongo records default `PENDING`.
- Graph writes use `PENDING` by default, though the active SOS form submits no status; some graph data uses `UNASSIGNED`.
- The older generic `assignResponderToIncident()` helper sets `ASSIGNED`; the map's current task-accept path sets `IN_PROGRESS`. `RESOLVED` is not active.
- UI also mentions `ACCEPTED`, `IN_PROGRESS`, and `COMPLETED`, but those are not the authoritative incident status transitions implemented in current graph writes. Avoid conflating them with Neo4j lifecycle states.

## Route and API Reference

### Pages

| Route | Implementation | Auth behavior and caller |
|---|---|---|
| `/` | `app/page.js` | Empty placeholder. |
| `/login` | `app/login/page.js` | Public client credentials form; successful sign-in routes to `/dashboard`. |
| `/signup` | `app/signup/page.js` | Public form calls `registerUser`, then auto-signs in. |
| `/dashboard` | `app/dashboard/page.js` | Server `auth()` check; displays session JSON. |
| `/SOS` | `app/SOS/page.js` + `SOSForm.js` | Public SOS intake; browser GPS and action. |
| `/map` | `app/map/page.js` | Middleware login protection; client map polls incidents every 5 seconds. UI navbar allows `responder/root`; middleware itself permits any authenticated user. |
| `/adminConsole` | `app/adminConsole/page.js` | Middleware login protection; page has no own role gate. UI navbar allows `responder/root`. |
| `/createResp` | `app/createResp/page.js` | Server page checks `root`; renders `ResponderForm.js`, which POSTs API rather than calling `createResponder()` action. Unauthorized redirect target `/unauthorized` is absent. |
| `/changePassword` | `app/changePassword/page.js` | Server page checks `root/responder`; API repeats role check. Unauthorized redirect target `/unauthorized` is absent. |

### HTTP API Routes

| Method/path | Caller and auth | Request/operation | Responses and caveats |
|---|---|---|---|
| `GET, POST /api/auth/[...nextauth]` | Auth.js client/server | Credentials/session callbacks configured in `auth.js`. | Auth.js handler response. |
| `GET /api/incidents` | `app/map/page.js`; calls authenticated `getIncidents()` | No body/query parameters. Neo4j graph query; returns full `incidents` and `activeIncidents` projection (`id`, `lat`, `lng`, `location`). | `200 {incidents, activeIncidents}`; `401 {error:"Unauthorized"}`; generic `500`. Does not use Mongo status. |
| `POST /api/responders` | `components/ResponderForm.js`; **currently no auth check** | JSON: `name,email,password,type,location.coordinates`. Creates Mongo user. Expects coordinate array in `[latitude,longitude]` order. | `400` missing/NaN required values; `409` duplicate; `201 {success,responder}`; `500` includes `error.message`. Returns Mongoose object containing password hash field unless serialization/schema behavior changes. Does not write Neo4j. |
| `POST /api/change-password` | `ChangePasswordForm.js`; Auth.js `auth()`; roles `root/responder` | JSON `currentPassword`, `newPassword`; verifies bcrypt, minimum length 6, saves user. | `401` unauthenticated/current mismatch; `403` role denied; `400` fields/length; `404` no user; `200 {message}`; generic `500`. |

No current `/api/seed`, `/api/test-sos`, `/api/test-match`, `/api/test-all`, or `/api/test-neo4j` routes exist, despite references in old docs.

### Server Actions

| Export | Caller | DB/auth behavior |
|---|---|---|
| `registerUser(prevState, formData)` | `/signup` | Mongo user duplicate check/create; lowercases email and hashes password. Returns `{success:true}` or `{error}`. |
| `createIncident(formData)` | `SOSForm.js` and stale/alternate `SosForm.jsx` | Mongo create then Neo4j sync; no auth requirement. Returns `{success,id}` if both succeed. |
| `getIncidents()` | incidents API route and admin console | Requires any session; Neo4j read, server transformation. Errors throw after safe logging. |
| `acceptIncident(incidentId)` | map handler | Requires signed-in `responder`; resolves user by session email in Mongo; validates 24-hex incident ID; Neo4j transaction; returns success/assignment or meaningful error. |
| `getResponders()` in `incidentActions.js` | No confirmed current caller | Neo4j responder read; no explicit auth check. Distinct from below. |
| `getResponders()` in `userActions.js` | `app/map/page.js` | Mongo query for role responders; no explicit auth check; returns contact data and coordinates. |
| `createResponder(formData)` | No current page caller found | Requires `root`; Mongo user then Neo4j node, separate writes. |

## Frontend and User Workflows

### Map

- `/map` is a client component; Leaflet loads through `next/dynamic(..., {ssr:false})`.
- Fetches `/api/incidents` with `{cache:'no-store'}` and `getResponders()` from Mongo immediately, then every 5 seconds.
- It validates JSON arrays and keeps last good state on failures. Current accept handler tracks pending incident ID and error, calls `acceptIncident`, and only applies `IN_PROGRESS` plus returned responder identity after server confirmation.
- Poll generation/in-flight guards prevent responses started around an accept from overwriting the returned assignment state. The next poll should read Neo4j’s committed assignment.
- Search/category filtering is client-side. Its values now include the SOS options `Medical Supplies`, `Boat Rescue`, `Food & Water`, and `Shelter`, in addition to legacy/display categories. Keep filter values synchronized with the SOS form options.
- `components/MapView.js` renders Leaflet request, active incident, responder, and optional camp markers; request popup and sidebar both use one handler. The component groups active points by exact numeric coordinate string, avoids rounding, adds fallback markers for unrepresented active locations, and resolves fallback IDs against all incident requests so their popups retain the normal accept interaction.
- Current active point representation is Neo4j `Incident.location` point projected to JSON `{lat,lng,location:{lat,lng}}`; `MapView` accepts both nested and flat shape.
- Markers were modestly reduced: request pin 34×43; responder marker 25×25; anchors/popup anchors adjusted accordingly. Active indicator CSS is in `app/globals.css`.
- `components/IncidentMap.jsx`/`MapWrapper.jsx` are separate legacy components; current `/map` imports `MapView.js`.

### SOS

`SOSForm.js` currently validates name/phone/category/urgency/description and accepts either browser GPS or manually entered latitude/longitude with numeric geographic bounds; it creates `FormData`, calls `createIncident`, resets form on success, and shows confirmation via parent. The action trusts submitted fields and converts lat/lng with `Number()` without repeating finite/range validation server-side before Mongo creation.

`SosForm.jsx` is an alternate form with initial hardcoded coordinates and fewer requester fields; no current page import was found. Do not mistake it for the active `/SOS` implementation.

The SOS categories `Boat Rescue` and `Shelter` share the same Mongo `Incident` and Neo4j `Incident` representation as other categories: `category` is copied to `Incident.emergencyType`, IDs are Mongo ObjectId strings, status defaults to `PENDING`, and coordinates are stored as a Neo4j point. They do not have separate assignment rules. If either is absent from the map page's category filter, its request object is hidden and only its separately fetched active-location fallback marker can render; that fallback must map the graph incident `id` back to the full request to preserve the accept button.

### Responder and Admin UX

- `ResponderForm.js` collects name/type/email/password/lat/lng and sends `/api/responders`; backend currently writes only Mongo despite old docs claiming dual write.
- `/adminConsole` polls `getIncidents()` every 5 seconds. Camp table source is literally `[]`; active responder/beds metrics are constants set to zero. Supply toggles are client state only.
- `handleAcceptTask` before the persistent change only patched local React state to `IN_PROGRESS`; no request/database write existed. Poll replaced this optimistic state with persisted Neo4j status on the next five-second refresh.

## Setup and Operations

### Local Prerequisites

- Node.js; a recent Node 22 runtime was used during this audit. Package manifest does not pin `engines`.
- npm (lockfile v3; npm 10.9.2 observed).
- Reachable MongoDB instance and Neo4j instance with Bolt access.

### Install and Run

```powershell
npm install
npm run dev
```

Production check/run:

```powershell
npm run build
npm run start
```

Lint:

```powershell
npm run lint
```

### Environment Setup

Create local `.env.local` with placeholders appropriate to your infrastructure; keep secrets out of source control:

```dotenv
MONGODB_URI=<mongodb-uri>
NEO4J_URI=<neo4j-bolt-uri>
NEO4J_USERNAME=<neo4j-user>
NEO4J_PASSWORD=<neo4j-password>
```

Next.js loads `.env.local` in development/build; the app code itself does not print variable values. Do not paste real values into logs, documentation, issues, or agent prompts.

### Database/Index Notes

- Mongo target database is explicitly `ResQ`.
- `scripts/initNeo4jSchema.js` creates incident/responder point indexes and lookup indexes, but currently drops **all** indexes first. Inspect and edit this script before running; executing as-is can remove unrelated indexes.
- `scripts/reseedNeo4j.js` deletes every Neo4j node/relationship before reloading from Mongo. It is destructive and must not be used as a diagnostic.
- `scripts/seedResponders.js` is a write script and seeds fixed responder nodes; it does not set spatial `location` point.
- `scripts/syncIncidents.js` compares records using normalized descriptions rather than stable Mongo IDs. It skips duplicate/missing descriptions and defaults to dry run, but `APPLY_DELETIONS=true` can delete Mongo documents and Neo4j incident nodes (including attached relationships via `DETACH DELETE`). Treat it as destructive; never use it as a diagnostic.
- No automated test suite is configured.

### Safe Connection Checks

- Neo4j can be checked using a read-only query with a short-lived driver/session and `finally { await session.close(); await driver.close(); }`; project `runCypher()` already closes its session.
- `node test.js` only works if `MONGODB_URI` is present in its process environment; the script does not load `.env.local` itself. It prints database name/host, not credentials.
- A successful build does not prove database credentials or authorization work.

## Implementation Status and Known Risks

| Feature | Status | Evidence / limitation |
|---|---|---|
| Credentials auth | Implemented | Mongo lookup, bcrypt, JWT/session callbacks. Runtime auth still depends on environment and live Mongo. |
| Signup | Implemented, role semantics need product decision | Creates user with model default role `responder`; public registration therefore produces responder role. No email verification. |
| SOS intake | Partially implemented | Form validation and dual write exist; no atomic cross-database transaction; server-side validation incomplete. |
| Incident GET/map | Implemented in code; live authenticated visual verification needed | `/api/incidents` reads Neo4j; map polls five seconds; current auth/graph must work. |
| Active incident points | Implemented in current code | Status derived from Neo4j; active coordinate fallback markers/grouping; verify live graph and browser after changes. |
| Accept task persistence | Implemented in current working code; end-to-end needs manual verification | New authenticated action and Neo4j transaction; no test suite; current session identity must match a Mongo responder and graph connection must work. |
| Concurrent task acceptance | Guard implemented; race test needed | Transaction forces locks on Incident and Responder and validates state. Test against deployed Neo4j isolation/version. |
| Nearest responder matching | Partially implemented | Utility exists, but current app has no confirmed UI/API call path; seed responder rows lack point location. |
| Responder creation | Inconsistent/unsafe | `/api/responders` route lacks auth and only Mongo-writes; another unused root action dual-writes. |
| Change password | Implemented in code | API session/role/password checks present; manually test. |
| Admin metrics/inventory | Not implemented beyond UI shell | Static zeros and empty camp list; action toggles are local state. |
| Logout | Implemented in Navbar | Calls `signOut({callbackUrl:'/login'})`. |

### High-Priority Risks and Inconsistencies

1. **Unauthenticated responder creation:** `POST /api/responders` lacks auth/role checks despite `/createResp` page guard. An attacker may create responder credentials. It serializes the returned user object including password hash field; fix by server-side authorization and projecting safe output.
2. **Unauthenticated server actions:** `userActions.getResponders()` returns responder PII and coordinates without checking session. `incidentActions.getResponders()` reads Neo4j without explicit auth. Add role/auth checks before exposing.
3. **Admin route access:** middleware only requires login; `adminConsole` page has no server-side role authorization. Navbar visibility is not security.
4. **SOS dual write:** Mongo create precedes Neo4j write; failures leave Mongo-only incidents. No outbox/retry/idempotent reconciliation is implemented at application boundary beyond Neo4j `MERGE`.
5. **Status vocabulary mismatch:** Mongo allows `RESOLVED`; graph active detector includes `PENDING/UNASSIGNED/CLUBBED/ASSIGNED/IN_PROGRESS`; map UI also mentions `ACCEPTED/COMPLETED`. Dashboard counts every status other than `COMPLETED` as active, so Neo4j `RESOLVED` may be incorrectly counted there.
6. **Role/model drift:** database User enum only `responder/root`; no victim or `root-org-head` support despite old notes/request language.
7. **Responder coordinate order:** form/API/model comment and `neo4jSync.js`/`userActions.js` disagree about `[lat,lng]` vs GeoJSON `[lng,lat]`.
8. **Responder writers disagree:** API route only Mongo; root action graph write fields differ from `syncResponderToNeo4j`; script seed lacks graph point; dispatch query requires point/status.
9. **UI acceptance originally non-persistent:** local state set `IN_PROGRESS`, poll fetched older Neo4j value, reverted within five seconds. Current action persists `IN_PROGRESS` in Neo4j; validate end-to-end. Do not regress to client-only status changes.
10. **Graph status and assignment consistency:** graph transaction is authority for task assignment. Mongo incident status is not updated on accept; this is intentional for current map read flow but leaves Mongo copy stale. Decide explicitly before adding Mongo synchronization.
11. **Unsafe operational scripts:** Neo4j init drops all indexes; reseed deletes whole graph.
12. **Error disclosure:** responder API includes caught exception message; registration error concatenates caught error into user-visible string. Avoid returning internal/database details.
13. **NaN/geographic validation:** `Number(null)` can yield zero; request fields and coordinates need strict server validation/ranges. responder API uses `isNaN` rather than finite/range checks.
14. **Missing unauthorized route:** `/unauthorized` redirects from guarded pages but route is absent.
15. **No tests:** no Jest/Vitest/Playwright/test script. Manual and live DB integration checks remain necessary.

## Security and Data Integrity

- Secret values are only read from environment variables. `.env*` is ignored by Git. Never inspect/log those values in routine debugging or put them in this document.
- Auth credentials are bcrypt-checked; registration/password change use bcrypt hashes. The API responder creation route currently returns the created user object and may expose its password hash. Do not return raw Mongoose user documents.
- `/api/responders` currently has no auth/role gate even though the page that links to it checks `root`; protect the API itself. `adminConsole` and the responder-list server action also need explicit server-side role/access review.
- Neo4j reads/writes use parameters in the main helpers. `scripts/syncIncidents.js` interpolates only environment-selected property identifiers after regex validation; data values use driver parameters. Do not remove the identifier validation or interpolate user-provided expressions.
- Mongo queries shown use structured Mongoose filters; no raw user-provided filter object is accepted in inspected handlers. Ensure new request bodies are allow-listed and validated.
- Current app-level incident ID validation on accept restricts to 24 hexadecimal characters because Neo4j IDs are derived from Mongo ObjectIds. Cypher query values are parameterized.
- Incident creation can partially commit across databases: Mongo document first, Neo4j second. Duplicate unique constraint is defined only for Mongo User email; no cross-database transaction exists.
- Responder coordinate ordering and role/status discrepancies can cause data integrity errors despite syntactically valid writes. Use one documented convention and validate finite geographic bounds at the server boundary.
- `scripts/initNeo4jSchema.js`, `scripts/reseedNeo4j.js`, and `scripts/syncIncidents.js` can affect indexes or delete persistent records. The sync script defaults to dry-run but `APPLY_DELETIONS=true` enables deletion. Require backup, reviewed output, and explicit operator approval before running any destructive mode.
- Neo4j driver sessions are closed in `finally` in `runCypher`, sync helpers, and acceptance transaction. Standalone scripts close Mongo/Neo4j clients in `finally` where shown.
- PII exists in both systems: victim names/phones/medical notes and responder contact details. Avoid unnecessary query return fields and avoid logging record contents.

## Recent Changes and Map/Accept Debugging

### Repository History

Recent observed history on `main` includes:

- `c8ad4c9` — “Stability after long time” (HEAD observed during audit)
- `f86206b` — “Responder on map”
- `2febff3` — “Neo4j basic implement”
- `b5fae5e` — “Removed all of neo4j files”
- `c18244f` — “Authorization Implemented: Root,Responder and Victim”
- Older history includes partial authentication and map/admin login gating.

These commit titles are history evidence only; do not infer exact behavior without inspecting code. At start of handoff work, `git status` showed pre-existing modifications to `app/actions/incidentActions.js`, `app/globals.css`, `app/map/page.js`, `components/MapView.js`, and untracked `app/api/incidents/`. Later `components/SOSForm.js` was also modified and `scripts/syncIncidents.js` appeared untracked; ownership was not established. Do not revert unrelated working changes.

### Active Incident Map Chain

1. `utils/neo4jSync.js` creates `Incident` point via `point({latitude:$latitude, longitude:$longitude})`, and `Victim-[:SUBMITTED_SOS]->Incident`.
2. `getIncidents()` reads `Incident.location.latitude/longitude`, Neo4j status and optional victim/assigned responder; identifies active statuses in the server query.
3. `GET /api/incidents` returns `{ incidents, activeIncidents }`; active projection maps `id,lat,lng,location`.
4. `app/map/page.js` polls route every 5 seconds and passes those locations to `MapView`.
5. `MapView.js` reads nested or flat lat/lng, builds exact numeric coordinate keys, marks co-located existing icons, groups equal coordinate points, and adds a fallback point marker if no visible existing marker represents a location.
6. A historical confirmed map bug: live Neo4j urgency is numeric (`1,3,4,5`) because sync maps LOW/MEDIUM/HIGH/CRITICAL to those numeric priorities, while map legend filtering expects labels. The current action normalizes known numeric values back to labels. When this mapping was missing, `getLegendKey()` returned string keys like `"4"` not configured legend `"high"`, filtering markers before rendering.
7. Previous speculative classifier also trusted statuses in client code; current `isActiveIncident` is server-side and graph-derived.

### Accept Task Root Cause and Current Fix

**Root cause:** before persistent acceptance, `handleAcceptTask` only changed React state to `IN_PROGRESS`; it never wrote to any database. The five-second poll replaced that optimistic state with Neo4j’s still-persisted old status. Mongo is not map status authority; map fetches from Neo4j.

**Current code path:** sidebar and map popup both call `ResponderMap.handleAcceptTask`. It invokes `acceptIncident(incidentId)`. The action obtains the session with `auth()`, requires role `responder`, resolves the responder’s Mongo account from session email (client does not submit responder ID), validates Mongo-style 24-hex incident ID, and calls a Neo4j transaction. The transaction locks and validates the target incident is `PENDING` or `UNASSIGNED`; it does not reject the responder for already having assignments or status `DISPATCHED`. It merges one `(Responder)-[:ASSIGNED_TO {status:'IN_PROGRESS',updatedAt}]->(Incident)` edge for that incident and sets that incident's `status='IN_PROGRESS'`; responder status remains `DISPATCHED`. Thus one responder may have distinct `ASSIGNED_TO` edges to multiple incidents, while competing responders still serialize on the same incident. The map applies status/assignment only after server success. The incident GET returns assigned responder fields and treats `IN_PROGRESS` as active, so polling reflects persisted state. Poll sequence/in-flight guards prevent stale responses around the write from replacing the confirmed state.

**Authority:** Neo4j is authoritative for the map’s incident status and task assignment. Mongo is used to authenticate/resolve a responder account ID and is not updated by accept; Mongo incident copy can remain stale. Do not quietly make Mongo the competing status source.

**Testing boundary:** Lint, editor diagnostics, and a production build completed successfully for the multi-assignment change; the build emitted only the existing middleware deprecation warning. Live database mutation/concurrency and signed-in UI testing were not run in that change. Therefore 15-second persistence, refresh, two-responder race, and backend-failure UI behavior still require verification. Do not report them as passing. Use two Mongo `responder` accounts against an unassigned incident, accept multiple different incidents as one responder, and race two responders against one incident; expected is multiple assignments per responder but exactly one winner per incident.

## Unresolved Questions and Verification

1. Should task acceptance also update the Mongo `Incident` copy, or is Neo4j intentionally the only authority for assignment/status? Current map reads graph; Mongo copy is not synchronized by accept.
2. Is a responder identity expected to exist in Neo4j before accepting? Current accept helper creates the graph `Responder` node from authenticated Mongo identity if absent. Confirm product preference and required graph profile fields.
3. Which terminal incident states should admin metrics use: `RESOLVED`, `COMPLETED`, or both? Current DB/model and UI disagree.
4. Should public account registration create role `responder`, or should ordinary public signup have a different role? Current User default is responder.
5. Define the intended coordinate convention once. Current form/API comments, GeoJSON norms, Mongoose readers, and Neo4j sync disagree.
6. Restrict `/api/responders`, map responder server action, admin console, and incident action APIs to intended roles.
7. Validate concurrency transaction/lock behavior on the deployed Neo4j edition/version. The requested production end-to-end test requires two authenticated responder accounts and an unassigned task.
8. Run signed-in acceptance: accept a task, wait 15+ seconds, refresh `/map`, confirm status `IN_PROGRESS` and same responder ID/name in API and UI. Then accept another incident as the same responder and verify both edges remain.
9. Test concurrent accept using two distinct responder sessions for one incident; expected: one success, one conflict, one `ASSIGNED_TO` relationship for that incident. Also verify that either responder may accept a different incident independently.
10. Test Neo4j outage/timeout and malformed incident ID; expected safe action error and no optimistic UI confirmation.
11. Latest build completion and full map behavior should be verified in developer runtime. Prior attempts had a middleware deprecation warning; it does not itself establish a runtime failure.
12. Existing historical docs contain stale feature/path claims and should be reconciled when convenient.

## Glossary

| Term | Meaning in current code |
|---|---|
| Incident | Emergency report. Mongo document is created at intake; Neo4j `Incident` node supplies map state/assignment. |
| Victim | Neo4j node representing SOS submitter details; connected by `SUBMITTED_SOS`. Not a current Mongoose model/role. |
| Responder | Mongoose `User` with role `responder`, and/or Neo4j `Responder` node keyed by Mongo `_id` string. |
| `SUBMITTED_SOS` | Directed relationship `(Victim)-[:SUBMITTED_SOS]->(Incident)`. |
| `ASSIGNED_TO` | Directed relationship `(Responder)-[:ASSIGNED_TO]->(Incident)` representing dispatch/acceptance. |
| Incident point | Neo4j spatial value stored in `Incident.location`; queried through `.latitude/.longitude`. |
| Active incident | Current graph-read rule: status in `PENDING`, `UNASSIGNED`, `CLUBBED`, `ASSIGNED`, `IN_PROGRESS`. |
| Priority/urgency | Mongo stores labels; Neo4j sync encodes `LOW=1`, `MEDIUM=3`, `HIGH=4`, `CRITICAL=5`; read action maps values back. |
| Map polling | Five-second client refresh of `/api/incidents` and Mongo responder server action. |
| Server Action | Next.js server-exported function imported/called by client code; still must validate auth/authorization internally. |

## Instructions for Future AI Agents

1. Read `tillnow.md` before making changes.
2. Inspect the relevant source files before trusting this document, because code may have changed since it was generated.
3. Treat the repository as the source of truth when the documentation and code disagree.
4. Preserve the existing stack and architecture unless explicitly asked to change them.
5. Use JavaScript/JSX, not TypeScript, for new application code unless the project owner explicitly changes this requirement.
6. Avoid unnecessary dependencies, large refactors, and unrelated modifications.
7. Never expose, overwrite, or commit secrets.
8. Verify MongoDB and Neo4j assumptions against their actual schemas and queries.
9. Trace bugs end-to-end across frontend, API, and databases before proposing fixes.
10. Update `tillnow.md` whenever meaningful architecture, schema, API, configuration, or workflow changes are made.
11. Record unresolved questions and clearly distinguish facts from assumptions.
12. Prefer small, targeted changes consistent with existing project conventions.
