# ResQGrid Codebase Context Summary

**Generated:** 2026-10-19  
**Scope:** Current source under `ResQGrid1/`. This document describes what the code implements now; historical notes elsewhere in the repository may describe earlier behavior. No `.env.local` values are included.

## 1. Architecture and Core Technology

### Application architecture

- **Next.js App Router** provides the pages in `app/`, route handlers in `app/api/`, and server actions in `app/actions/`.
- **React client components** handle forms, polling, filters, and map interactions. The root `app/layout.js` wraps the UI in Auth.js `SessionProvider` and renders the global navigation.
- **Auth.js v5 Credentials** authenticates users against MongoDB. Passwords are checked with `bcryptjs`; sessions use JWTs carrying the user role, type, and location.
- **MongoDB via Mongoose** stores users and a copy of SOS incidents. It is also used to look up the responder account during acceptance.
- **Neo4j** stores incident, victim, and responder graph nodes; point locations; SOS submission edges; and assignment edges. The current map's incident feed and its assignment status are read from Neo4j.
- **Leaflet / React Leaflet** displays requests and responder locations on the map. OpenStreetMap supplies map tiles.
- **Tailwind CSS 4** styles the application. Next's React Compiler option is enabled.

### Data flow at a glance

```text
Browser pages/components
  ├─ Auth.js credentials/session ──> MongoDB User
  ├─ Public SOS server action ─────> MongoDB Incident ──> Neo4j Victim/Incident/SUBMITTED_SOS
  ├─ Map polling ──> GET /api/incidents ──> Neo4j Incident graph
  │              └─> getResponders server action ──> MongoDB User
  └─ Accept server action ──> MongoDB responder identity lookup ──> Neo4j transaction
                                                        └─ ASSIGNED_TO, IN_PROGRESS, DISPATCHED
```

MongoDB and Neo4j writes are generally separate operations, not a distributed transaction. A failure during the second write can leave data in only one store.

## 2. Models and Database Details

### MongoDB / Mongoose

#### `User` — `models/User.js`

Mongoose's default collection is `users`; timestamps add `createdAt` and `updatedAt`.

| Field | Schema / constraints |
|---|---|
| `name` | Required `String` |
| `username`, `fullName`, `phone`, `organization`, `locationName` | `String`; default `""` |
| `email` | Required, unique `String` |
| `password` | Required `String`; application stores a bcrypt hash |
| `image` | Optional `String` |
| `lat`, `lng` | Optional `Number` |
| `role` | Enum `responder`, `root`; default `responder` |
| `type` | Enum `medical`, `food and water`, `flood and shelter`; default `medical` |
| `teamType` | `String`; default `General` |
| `capabilities` | `[String]`; default `[]` |
| `responderRole` | `String`; default `Responder` |
| `status` | Enum `AVAILABLE`, `DISPATCHED`, `OFFLINE`; default `AVAILABLE` |
| `lastPingTimestamp` | `Number`; default `null` |
| `location` | Nested object with `type` enum `Point` (default `Point`) and `coordinates: [Number]` (default undefined) |

The only schema-level `User` index declaration is `email: { unique: true }`, which creates a MongoDB unique index. The responder GeoJSON location uses `[longitude, latitude]`; the dashboard action prefers explicit `lng`/`lat` fields where available for compatibility with records created by the existing responder form.

#### `Incident` — `models/Incident.js`

Mongoose's default collection is `incidents`; timestamps add `createdAt` and `updatedAt`.

| Field | Schema / constraints |
|---|---|
| `fullName`, `phone`, `category`, `urgency`, `description` | Required `String` |
| `victimId` | `String`; default `null` |
| `medicalNotes`, `address` | `String`; default `""` |
| `status` | Enum `PENDING`, `UNASSIGNED`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `COMPLETED`; default `PENDING` |
| `location.lat`, `location.lng` | Required `Number` each |
| `geoLocation` | GeoJSON `Point` with `[longitude, latitude]` coordinates; indexed with `2dsphere` for nearby-incident lookup |
| `assignedResponder` | Optional `ObjectId` reference to `User`; default `null` |
| `completedAt` | Optional completion `Date`; default `null` |

The `geoLocation` field is separate from the legacy `location.lat/lng` object so existing map and Neo4j-sync code can continue using the old shape. New SOS writes populate both. Existing Mongo incidents need a one-time `geoLocation` backfill to appear in the `$geoNear` dashboard feed.

#### Connection — `lib/dbConnect.js`, `lib/db.js`

- `dbConnect.js` requires `MONGODB_URI`, uses a global cached Mongoose connection/promise, and connects with database name `ResQ`.
- A failed connection clears the cached promise so later attempts can retry.
- `db.js` is a compatibility re-export of `dbConnect()`.

### Neo4j graph

The current writers and readers use these graph entities:

| Graph entity | Important properties |
|---|---|
| `(:Victim)` | `id`, `fullName`, `phone`, `medicalNotes` |
| `(:Incident)` | Mongo-derived `id`, `address`, `emergencyType`, `description`, `status`, numeric `urgency`, `createdAt`, spatial `location` |
| `(:Responder)` | Mongo-derived `id`, `username`, `fullName`, `phone`, `status`, `type`, `role`, `lat`, `lng`, `capabilities`, `organization`, `lastPingTimestamp`, spatial `location` |
| `(:Victim)-[:SUBMITTED_SOS {timestamp}]->(:Incident)` | Links the submitting victim record to the incident |
| `(:Responder)-[:ASSIGNED_TO {status, delayReason, updatedAt}]->(:Incident)` | Links an assigned responder to an incident |

`lib/neo4j.js` reads `NEO4J_URI`, `NEO4J_USERNAME`, and `NEO4J_PASSWORD`, constructs a basic-auth driver, caches it globally outside production, and exports `runCypher()` (which closes each session in `finally`).

`scripts/initNeo4jSchema.js` declares Neo4j point indexes for incident/responder `location` and lookup indexes for IDs/statuses. **Caution:** the script first drops every index returned by `SHOW INDEXES`, not just project-owned indexes.

## 3. End-to-End SOS and Dispatch Flow

### SOS creation

The active public flow is `/SOS` → `components/SOSForm.js` → `createIncident()` in `app/actions/incidentActions.js`.

1. The form asks for name, phone, category, urgency, description, and location. Location can come from browser GPS or manually entered latitude/longitude.
2. The client validates required fields, finite numeric coordinates, and geographic coordinate bounds.
3. The form builds `FormData` and invokes the server action. The action validates coordinate presence, numeric values, and geographic bounds before writing.
4. `createIncident()` connects to MongoDB and creates an `Incident` with legacy `location.lat/lng` and a GeoJSON `geoLocation` (`[lng,lat]`). The active form does not send status, so the model default is `PENDING`.
5. The action calls `syncSOSSubmissionToNeo4j()` with the saved Mongo document.
6. The sync helper merges a `Victim`, merges an `Incident` keyed by Mongo `_id`, writes the incident location as a Neo4j point, and merges `SUBMITTED_SOS`.
7. The action returns `{ success: true, id }` after both writes. The Mongo create and graph sync are not atomic: a Neo4j error is rethrown even though the Mongo incident has already been saved.

Urgency on the form is sent as labels such as `HIGH` and `CRITICAL`; `utils/neo4jSync.js` maps labels to numeric graph urgency (`LOW=1`, `MEDIUM=3`, `HIGH=4`, `CRITICAL=5`). The Mongo `urgency` field is an unconstrained string.

### Incident feed and routing status

- `app/map/page.js` polls `GET /api/incidents` every five seconds, with `cache: 'no-store'`.
- `app/api/incidents/route.js` calls `getIncidents()` and returns both the full incidents and an `activeIncidents` location projection.
- `getIncidents()` authenticates the caller and reads Neo4j. It joins optional `Victim` and `ASSIGNED_TO` relationships, normalizes fields for the UI, and treats `PENDING`, `UNASSIGNED`, `CLUBBED`, `ASSIGNED`, and `IN_PROGRESS` as active.
- The `activeIncidents` projection excludes resolved states by relying on the `isActiveIncident` result.

### Distance and routing

The responder dashboard action implements MongoDB `$geoNear` followed by OSRM road routing. The older `findNearestResponders()` helper remains a separate Neo4j straight-line distance query.

The nearest-responder helper that does exist is `findNearestResponders()` in `utils/dispatch.js`:

- It queries Neo4j for an incident and `Responder` nodes whose status is `AVAILABLE` and whose point locations exist.
- It calculates straight-line point distance with Neo4j `point.distance()`, filters by a default 10,000-metre radius, orders nearest-first, and limits results.
- It remains separate from the responder dashboard's two-stage Mongo `$geoNear` → OSRM pipeline; no current map call site uses this Neo4j helper.

`getResponderDashboardData(responderId)` authenticates that the caller is the specified responder, loads the responder's type and current location from MongoDB, then:

1. Runs `$geoNear` against the indexed `Incident.geoLocation` point, filtering to matching categories and `PENDING`/`UNASSIGNED`, with a maximum of five candidates.
2. Calls OSRM's public driving-route endpoint for each candidate and adds `roadDistanceKm` and `driveTimeMins`.
3. Reads the responder's current Mongo assignment (`ASSIGNED`/`IN_PROGRESS`) and completed history (`RESOLVED`/`COMPLETED`, newest `updatedAt` first).

Older incidents without `geoLocation` require a one-time backfill to be included in the geospatial feed.

`scripts/seedResponders.js` writes responder latitude/longitude but does not set the Neo4j point `location` required by this nearest-responder query.

### Accept task workflow

The responder operational dashboard is implemented directly as a client page in `app/dashboard/page.js`. `/map` remains the shared incident map.

1. Both the map request popup and request sidebar call `handleAcceptTask()`.
2. `handleAcceptTask()` calls the `acceptIncident()` server action and shows a busy state / error message.
3. `acceptIncident()` checks for a signed-in user with role `responder`, validates a Mongo ObjectId-shaped incident ID, looks up the responder by the session email in MongoDB, then calls `acceptIncidentForResponder()`.
4. The helper runs a Neo4j write transaction. It briefly sets/removes an incident lock property to serialize competing accepts, checks the incident status is `PENDING` or `UNASSIGNED`, ensures a responder node exists, and creates/merges `(:Responder)-[:ASSIGNED_TO]->(:Incident)`.
5. The current accept transaction writes **Neo4j** `incident.status = 'IN_PROGRESS'`, `responder.status = 'DISPATCHED'`, and assignment `status = 'IN_PROGRESS'` plus `updatedAt`. After graph acceptance, `acceptIncident()` records Mongo `status = 'ASSIGNED'` and `assignedResponder`.
6. On success, the map locally updates the accepted request to `IN_PROGRESS`, includes responder identity, and the next poll reads the graph state.

**Important differences from the requested flow:** the model has no separate `availability` property (responder state is `status`); Neo4j accepted incident status remains `IN_PROGRESS` while Mongo stores `ASSIGNED`. An older, generic `assignResponderToIncident()` helper in the same utility also sets Neo4j incident status to `ASSIGNED`, responder status to `DISPATCHED`, and assignment properties, but it is not the transactional accept helper used by the map.

### Ignore workflow and completion

- There is no Ignore action/button, ignored-items state, ignore persistence, or filtering for ignored requests in the current dashboard.
- `completeSOSRequest(incidentId, responderId)` marks an assigned active Mongo incident `RESOLVED`, records `completedAt`, sets the Mongo responder `AVAILABLE`, detaches/deletes the Neo4j incident and all its edges, and returns the Neo4j responder to `AVAILABLE`.
- Completion currently has no UI control. Because MongoDB and Neo4j cannot share a transaction, a graph failure after Mongo updates is reported to the caller and may require reconciliation.
- The Mongo `User.status` enum supports `AVAILABLE`, `DISPATCHED`, and `OFFLINE`; it has no separate `availability` field.

## 4. MongoDB / Neo4j Synchronization

### Responder creation and sync paths

There are two distinct creation paths:

1. **Current `/api/responders` path:** `components/ResponderForm.js` posts to `app/api/responders/route.js`. The handler creates a Mongo `User` record but does not require authentication/role and does **not** sync a Neo4j `Responder`.
2. **Server action path:** `app/actions/createResp.js::createResponder()` checks for `root`, creates the Mongo user, then directly runs a Neo4j `MERGE` for a responder node. The `/createResp` page currently renders `ResponderForm.js`, which calls the API route, not this server action.

`utils/neo4jSync.js::syncResponderToNeo4j()` is a general-purpose Mongo-to-Neo4j responder sync helper, but no normal API/action caller was found. `scripts/reseedNeo4j.js` uses it when rebuilding the graph.

### Incident creation sync

`createIncident()` writes Mongo first, then `syncSOSSubmissionToNeo4j()` writes the victim node, incident node, point location, and `SUBMITTED_SOS` relationship. This is a one-way app dual-write with no rollback/outbox/retry mechanism.

### Assignment sync

The active acceptance transaction writes assignment/status to Neo4j, then records Mongo incident status `ASSIGNED`, the Mongo responder ID, and responder status `DISPATCHED`. The map's incident status read is still graph-backed, while responder listings come from Mongo. The source of truth and denormalized copies can diverge if the second-store write fails.

### Maintenance scripts

- `scripts/reseedNeo4j.js`: deletes **all graph nodes and relationships**, then rebuilds responders/incidents from Mongo. Destructive.
- `scripts/initNeo4jSchema.js`: rebuilds indexes but first drops all indexes. Potentially affects indexes unrelated to ResQGrid.
- `scripts/seedResponders.js`: adds fixed sample graph responders only.
- `scripts/syncIncidents.js`: compares Mongo and Neo4j incident descriptions; defaults to dry-run behavior. Its optional deletion mode is destructive and description matching is not a stable-ID sync.

## 5. UI, Map, and Dashboard State

### Map implementation

`app/map/page.js` imports `components/MapView.js` dynamically with SSR disabled. `MapView.js` uses React Leaflet and Leaflet custom `divIcon` markers.

- Incident pins use colored SVG/animated markers; matching coordinates are grouped to show multiple request popups at one point.
- The map also renders active-incident location markers, responder markers, and optional camp markers. It fits bounds to valid, non-zero coordinates and can fly to the selected request.
- The legend controls visibility by urgency/status groups. Category search/filtering is handled by the map page.
- Request popups show details and offer Accept for `PENDING`/`UNASSIGNED`; other statuses display assignment/completion information in the sidebar.
- The responder icon is dark with a cyan center/border; responder availability does not alter its icon color.

- Request marker color follows lifecycle status: `PENDING`/`UNASSIGNED` are red; `ASSIGNED`/`IN_PROGRESS` are green.
- The incidents API excludes `RESOLVED` and `COMPLETED` requests before producing the response and derives active locations only from the remaining incident IDs. The map additionally filters its request and active-location props to the supported live statuses/IDs, so completed or deleted graph incidents do not create request markers.
- On completion, the dashboard broadcasts an incident-update event. An open map refreshes its feed immediately (in addition to its periodic polling) and removes the completed incident layer.
- `IncidentMap.jsx` is another legacy map component; it uses a fixed red incident icon and blue responder icon. The active `/map` page does not import it.

### Dashboard state updates

The map page:

- Loads incidents from the API and responders from Mongo concurrently every five seconds, and immediately reloads after a completion event from another same-origin tab.
- Holds `requests`, `activeIncidentLocations`, `responders`, selected request/filter/search state, and a single `acceptingRequestId`.
- Guards overlapping polling responses around task acceptance; accepted state is patched locally only after server success.
- Does not have separate state for ignored requests, a feed of ignored tasks, or an active-assignment management/resolution panel.

`app/adminConsole/page.js` is a separate command-center UI. It polls `getIncidents()` every five seconds, but active responder count and bed count are constants (`0`), the camp source is an empty array, and supply toggles are client-only state.

## 6. App Routes and API

### Page routes

| URL | Source | Responsibility / current behavior |
|---|---|---|
| `/` | `app/page.js` | Empty placeholder page |
| `/SOS` | `app/SOS/page.js` | Public SOS form and submission confirmation |
| `/map` | `app/map/page.js` | Polling map / request feed and accept interaction |
| `/adminConsole` | `app/adminConsole/page.js` | Command-center UI; incident polling plus mostly placeholder inventory metrics |
| `/dashboard` | `app/dashboard/page.js` | Client responder dashboard: profile/status, live feed, active task completion, and task history; responder-only |
| `/login` | `app/login/page.js` | Auth.js Credentials sign-in |
| `/signup` | `app/signup/page.js` | Mongo-backed user signup, then automatic credentials sign-in |
| `/createResp` | `app/createResp/page.js` | Root-role gate; renders responder form which calls `/api/responders` |
| `/changePassword` | `app/changePassword/page.js` | Root/responder page gate; renders password form |

`/map` and `/adminConsole` are middleware-protected for authentication; middleware does not enforce roles. Other page gates are handled in the page code where present. Redirects to `/unauthorized` exist, but no such page is present in this hierarchy.

### API routes

| Method / route | Source | Responsibility |
|---|---|---|
| `GET /api/auth/[...nextauth]` | `app/api/auth/[...nextauth]/route.js` | Auth.js handler |
| `POST /api/auth/[...nextauth]` | `app/api/auth/[...nextauth]/route.js` | Auth.js handler, including sign-in |
| `GET /api/incidents` | `app/api/incidents/route.js` | Authenticated incident read wrapper; returns incidents and active location projection |
| `POST /api/responders` | `app/api/responders/route.js` | Creates Mongo responder; currently has no auth/role check and no Neo4j sync |
| `POST /api/change-password` | `app/api/change-password/route.js` | Authenticated responder/root password change with current-password verification |

## 7. Server Actions

| Action module | Export | Responsibility |
|---|---|---|
| `app/actions/incidentActions.js` | `createIncident(formData)` | Mongo incident create followed by Neo4j SOS sync |
|  | `getIncidents()` | Authenticated Neo4j incident/assignment read and UI normalization |
|  | `acceptIncident(incidentId)` | Authenticated responder acceptance via Neo4j transaction |
|  | `getResponderDashboardData(responderId)` | Authenticated Mongo nearby feed with OSRM routing, active assignment, and history |
|  | `completeSOSRequest(incidentId, responderId)` | Authenticated Mongo resolution and Neo4j incident cleanup/responder availability |
|  | `getResponders()` | Neo4j responder read; no explicit auth check |
| `app/actions/userActions.js` | `getResponders()` | Mongo responder lookup/normalization used by `/map`; no explicit auth check |
| `app/actions/createResp.js` | `createResponder(formData)` | Root-only Mongo responder creation followed by direct Neo4j node upsert; current page form does not call it |
| `app/actions/register.js` | `registerUser(prevState, formData)` | Validates basic signup fields, hashes password, creates Mongo user; no graph write |

The two `getResponders()` exports have different data sources and are not interchangeable.

## 8. Components

| Component | Responsibility / active use |
|---|---|
| `components/Navbar.js` | Client nav; hides links based on Auth.js session and role. UI filtering is not authorization enforcement. |
| `components/SOSForm.js` | Active public SOS form; GPS/manual coordinate entry and server action call |
| `components/SosForm.jsx` | Alternate/legacy SOS form; not imported by current `/SOS` route |
| `components/MapView.js` | Active `/map` Leaflet view, request/responder/camp markers, popups, legends, coordinate grouping |
| `components/IncidentMap.jsx` | Alternate simpler map implementation; not used by current `/map` |
| `components/MapWrapper.jsx` | Dynamically loads `IncidentMap.jsx`; no current active route usage found |
| `components/IncidentList.jsx` | Reusable incident list; no current active route usage found |
| `components/ResponderForm.js` | Client responder registration form posting JSON to `/api/responders` |
| `components/ChangePasswordForm.js` | Password update form; calls password API and signs out after success |

## 9. Library, Auth, and Build Configuration

| File | Configuration / purpose |
|---|---|
| `auth.js` | Auth.js Credentials provider; Mongo lookup, bcrypt verification, JWT session strategy and role/type/location callbacks |
| `auth.config.js` | Sign-in page and middleware authorization callback; protects authenticated access to `/map` and `/adminConsole` |
| `middleware.js` | Applies Auth.js middleware to `/map/:path*` and `/adminConsole/:path*` |
| `lib/dbConnect.js` | Cached Mongoose connection to `ResQ` |
| `lib/db.js` | Re-export of Mongoose connection helper |
| `lib/neo4j.js` | Neo4j driver construction/cache and session-safe `runCypher()` |
| `utils/neo4jSync.js` | Mongo document to Neo4j responder/SOS sync functions |
| `utils/dispatch.js` | Neo4j nearest-responder query, generic assignment helper, and transactional accept helper |
| `next.config.mjs` | `reactCompiler: true` |
| `jsconfig.json` | `@/*` alias to project root; JavaScript configuration (no TypeScript project config) |
| `eslint.config.mjs` | ESLint 9 flat config using Next core-web-vitals; ignores common build output |
| `postcss.config.mjs` | Tailwind CSS 4 PostCSS plugin |
| `app/globals.css` | Global styles and map-specific CSS |
| `package.json` | Next 16, React 19, Auth.js beta, Mongoose, Neo4j driver, Leaflet/React Leaflet, Tailwind and lint scripts |

Required runtime environment **variable names** used by code are `MONGODB_URI`, `NEO4J_URI`, `NEO4J_USERNAME`, and `NEO4J_PASSWORD`. Values belong in local secret configuration and are intentionally not documented here. `NODE_ENV` controls Neo4j driver caching behavior.

## 10. Remaining Repository Hierarchy

```text
models/
  Incident.js             Mongoose incident schema
  User.js                 Mongoose user/responder schema
app/actions/
  createResp.js           Root-only responder action (not current form path)
  incidentActions.js      SOS, incident reads, acceptance, graph responder read
  register.js             User registration
  userActions.js          Mongo responder list
app/api/
  auth/[...nextauth]/     Auth.js handlers
  change-password/        Password change handler
  incidents/              Incident feed handler
  responders/             Mongo responder create handler
app/dashboard/
  page.js                 Authenticated profile display, not task dashboard
components/
  ChangePasswordForm.js   Password form
  IncidentList.jsx        Incident list component (currently unused)
  IncidentMap.jsx         Legacy map
  MapView.js              Active map
  MapWrapper.jsx          Legacy map loader
  Navbar.js               Navigation/auth UI
  ResponderForm.js        Responder registration form
  SOSForm.js              Active SOS form
  SosForm.jsx             Alternate SOS form
lib/
  db.js                   Mongoose helper re-export
  dbConnect.js             Mongoose connection/cache
  neo4j.js                 Neo4j driver/query helper
utils/
  dispatch.js              Spatial query and graph assignment helpers
  neo4jSync.js             Mongo-to-Neo4j synchronization helpers
scripts/
  initNeo4jSchema.js       Neo4j indexes (drops all indexes before creation)
  reseedNeo4j.js           Destructive graph rebuild from Mongo
  seedResponders.js        Fixed Neo4j test responder seed
  syncIncidents.js         Description-based cross-store comparison/sync utility
```

Other root files:

- `README.md` is the default Next.js starter README, not a current architecture guide.
- `AUDIT_REPORT.md`, `IMPLEMENTATION_GUIDE.md`, `LOCATION_UPDATES.md`, and `tillnow.md` are project notes/handoff documents. Treat source as authoritative; earlier docs contain historical or stale statements.
- `test.js` is a standalone Mongoose connectivity check.
- `public/` contains starter SVG assets.
- `.gitignore` ignores `.env*`, dependencies, and build outputs.

## 11. Implementation Facts to Keep in Mind for Future Work

- The responder dashboard action now uses Mongo `$geoNear` followed by OSRM routing; `utils/dispatch.js` still separately provides an unused Neo4j straight-line nearest-responder query.
- The normal responder form/API path only writes MongoDB, while a separate unused server action writes both stores. Make the intended path explicit before building on responder graph availability.
- Assignment is reflected in Neo4j (`IN_PROGRESS`/`DISPATCHED`) and Mongo (`ASSIGNED`/`DISPATCHED` with `assignedResponder`); these stores can diverge if the second write fails.
- A responder completion action now sets Mongo `RESOLVED`, records `completedAt`, restores responder status to `AVAILABLE`, and removes the incident graph node/edges. There is still no Ignore workflow or client dashboard UI for these actions.
- Location coordinate order differs between code paths and must be resolved before relying on spatial filtering/routing.
- UI status/color handling, Mongo enum values, and Neo4j status values are not fully aligned. Add a single defined lifecycle and update model, graph writes, API mapping, and UI together.
- Check authorization at the API/server-action boundary; role-gated navigation does not protect a handler.
- Avoid running `scripts/reseedNeo4j.js` or `scripts/initNeo4jSchema.js` against shared/live infrastructure without reviewing their destructive behavior.
