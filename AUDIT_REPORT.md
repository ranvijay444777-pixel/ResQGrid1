# ResQGrid Codebase Comprehensive Audit Report
**Generated**: 2026-09-05

---

## 1. FEATURE STATUS

### ✅ FULLY IMPLEMENTED FEATURES

| Feature | Status | Files | Notes |
|---------|--------|-------|-------|
| **User Authentication** | ✅ Complete | `auth.js`, `auth.config.js` | NextAuth with JWT + Credentials provider |
| **Responder Registration** | ✅ Complete | `app/api/responders/route.js` | Admin-only, creates MongoDB + Neo4j records |
| **Incident Creation (SOS)** | ✅ Complete | `app/actions/incidentActions.js` | Dual-write to MongoDB + Neo4j |
| **Geospatial Matching** | ✅ Complete | `app/actions/matchActions.js` | Neo4j spatial queries find nearest responders within 10km |
| **Responder Dispatch** | ✅ Complete | `app/actions/dispatchActions.js` | Assigns responder to incident, creates ASSIGNED_TO relationship |
| **Map Visualization** | ✅ Complete | `components/MapView.js` | Leaflet map with incident markers (colored by urgency) + responder pins (black/cyan) |
| **Password Change** | ✅ Complete | `app/api/change-password/route.js` | Authenticated users can reset passwords |
| **Responder Syncing** | ✅ Complete | `app/actions/userActions.js` | Dual-write responders to Neo4j with spatial data |

### ⚠️ PARTIALLY IMPLEMENTED FEATURES

| Feature | Status | Gap | Impact |
|---------|--------|-----|--------|
| **User Registration** | ⚠️ Partial | Only creates MongoDB record, does NOT sync to Neo4j | Low — responder users created via admin API (which DOES sync) |
| **Incident-Responder Linking** | ⚠️ Partial | ASSIGNED_TO relationship created, but no reverse-sync to MongoDB | Low — Neo4j is source of truth for dispatch state |

### ❌ MISSING/NOT IMPLEMENTED FEATURES

| Feature | Expected By | Notes |
|---------|-------------|-------|
| **Responder Status Updates** | Real-time updates | No WebSocket/polling mechanism to update responder status (AVAILABLE → DISPATCHED → COMPLETED) |
| **Incident Status Lifecycle** | PENDING → ASSIGNED → IN_PROGRESS → COMPLETED | Only PENDING→ASSIGNED exists; no intermediate states |
| **Responder Availability Calendar** | Scheduling system | No way to block off responder availability time ranges |
| **Incident History/Analytics** | Dashboard query | No historical incident data persistence or trend analysis |
| **Responder Performance Metrics** | Analytics | No tracking of response times, completion rates, etc. |

---

## 2. RESPONDER MODEL & ATTRIBUTES

### MongoDB Schema (User.js)

```
User Document Structure:
{
  _id: ObjectId,
  name: String (required) — Responder team name
  email: String (required, unique) — Login email
  password: String (required) — Bcrypt hashed
  image: String — Profile image URL
  role: String ("responder" | "root", default: "responder")
  type: String — Team type (medical, fire, boat, etc.)
  location: GeoJSON Point — {type: "Point", coordinates: [lng, lat]}
  createdAt: Date (auto)
  updatedAt: Date (auto)
}
```

### Neo4j Node (Responder)

```
(:Responder {
  id: String — MongoDB _id.toString()
  username: String — User's email
  role: String — "responder"
  fullName: String — User's name
  lat: Float — Latitude
  lng: Float — Longitude
  location: Point — Neo4j spatial point {latitude, longitude}
  status: String — "AVAILABLE" | "DISPATCHED" (default: "AVAILABLE")
})
```

### Sync Status: ✅ FULLY INTEGRATED

✅ **Responders created via `/api/responders` endpoint**:
- Dual-write to MongoDB AND Neo4j automatically
- Function: `syncResponderToNeo4j()` in `app/actions/userActions.js`

✅ **Spatial data properly stored**:
- MongoDB: GeoJSON Point format `{type: "Point", coordinates: [lng, lat]}`
- Neo4j: Spatial Point + scalar lat/lng fields

✅ **Property mapping correct**:
- `id` ← MongoDB `_id.toString()`
- `username` ← `email`
- `fullName` ← `name`
- `lat/lng` ← extracted from `location.coordinates` or direct fields

⚠️ **Minor gap**: Basic user registration via `register.js` does NOT sync to Neo4j (only responder API creation does)

---

## 3. INCIDENT & ROUTING STATUS

### Incident Model (MongoDB)

```
Incident Document:
{
  _id: ObjectId,
  fullName: String — Requester's name
  phone: String — Contact phone
  category: String — Emergency type
  urgency: String — CRITICAL | HIGH | MEDIUM | LOW
  description: String — Emergency details
  location: {
    lat: Number,
    lng: Number
  },
  createdAt: Date,
  updatedAt: Date
}
```

### Neo4j Relationships

#### **Relationship Type 1: `[:LOCATED_AT]`**
```cypher
(incident:Incident)-[:LOCATED_AT]->(location:Location)
(responder:Responder)-[:LOCATED_AT]->(location:Location)
```
- **Purpose**: Spatial anchoring for both incidents and responders
- **Created By**: `incidentActions.js` (incident), `userActions.js` (responder)
- **Data on Location node**: `{lat: Float, lng: Float}`

#### **Relationship Type 2: `[:ASSIGNED_TO]`**
```cypher
(responder:Responder)-[:ASSIGNED_TO {assignedAt: datetime()}]->(incident:Incident)
```
- **Purpose**: Records dispatch assignment
- **Created By**: `dispatchActions.js` function `assignResponder()`
- **Properties**: `assignedAt` (auto timestamp)
- **Side Effect**: Sets `responder.status = "DISPATCHED"`

### Connection Queries

#### **1. Get all incidents with locations** (Neo4j)
```cypher
MATCH (incident:Incident)-[:LOCATED_AT]->(location:Location)
RETURN incident.id AS id,
       incident.category AS category,
       incident.urgency AS urgency,
       incident.description AS description,
       location.lat AS lat,
       location.lng AS lng
ORDER BY incident.urgency DESC
```
**Used By**: `incidentActions.js` → `getIncidents()`

#### **2. Find nearest responders** (Neo4j)
```cypher
MATCH (responder:Responder)
WHERE responder.status = 'AVAILABLE'
WITH responder,
  point.distance(
    point({ latitude: $incidentLat, longitude: $incidentLng }),
    point({ latitude: responder.lat, longitude: responder.lng })
  ) / 1000.0 AS distanceKm
WHERE distanceKm <= $maxDistanceKm
RETURN responder.id AS id,
       responder.name AS name,
       responder.type AS type,
       responder.lat AS lat,
       responder.lng AS lng,
       responder.status AS status,
       distanceKm
ORDER BY distanceKm ASC
```
**Used By**: `matchActions.js` → `findNearestResponders(incidentLat, incidentLng, maxDistanceKm=10)`

#### **3. Assign responder to incident** (Neo4j + Side Effects)
```cypher
MATCH (r:Responder { id: $responderId }), (i:Incident { id: $incidentId })
SET r.status = 'DISPATCHED'
CREATE (r)-[:ASSIGNED_TO { assignedAt: datetime() }]->(i)
```
**Used By**: `dispatchActions.js` → `assignResponder(responderId, incidentId)`

### Integration Status: ✅ COMPLETE

✅ Incidents created with dual MongoDB + Neo4j writes  
✅ Spatial relationships properly configured  
✅ Responder matching uses Neo4j spatial queries  
✅ Assignment creates proper ASSIGNED_TO relationship  
✅ All relationship types (LOCATED_AT, ASSIGNED_TO) fully integrated  

---

## 4. LOCATION UPDATE TASK

### Current Hardcoded Coordinates

All coordinates are **currently in Chennai/TamilNadu region**. Need to standardize around **Chennai center: 13.0827°N, 80.2707°E**.

### Files with Hardcoded Coordinates

#### File 1: `scripts/seedResponders.js`
**Lines 6-27** - 3 responders
```
Alpha Medic: 12.835°N, 80.145°E  →  13.0827°N, 80.2707°E
Bravo Fire: 12.84°N, 80.138°E   →  13.0927°N, 80.2607°E
Charlie Rescue: 12.828°N, 80.15°E → 13.0727°N, 80.2807°E
```

#### File 2: `app/api/seed/route.js`
**Lines 6-32** - 3 responders (DUPLICATE of seedResponders.js)
Same coordinates need updating

#### File 3: `app/api/test-sos/route.js`
**Line 14** - Test incident location
```
Current: 12.832°N, 80.141°E  →  13.0827°N, 80.2707°E
```

#### File 4: `app/api/test-match/route.js`
**Line 9** - Test matching coordinates
```
Current: 12.832°N, 80.141°E  →  13.0827°N, 80.2707°E
```

#### File 5: `app/api/test-all/route.js`
**Line 10** - Integration test coordinates
```
Current: 12.832°N, 80.141°E  →  13.0827°N, 80.2707°E
```

#### File 6: `components/MapView.js`
**Line 251** - Map center initialization
```
Current: 12.8406°N, 80.1534°E  →  13.0827°N, 80.2707°E
```

### Summary of Changes

| File | Line(s) | Type | Count |
|------|---------|------|-------|
| `scripts/seedResponders.js` | 6-27 | Responder coordinates | 3 |
| `app/api/seed/route.js` | 6-32 | Responder coordinates | 3 |
| `app/api/test-sos/route.js` | 14 | Test incident | 1 |
| `app/api/test-match/route.js` | 9 | Test location | 1 |
| `app/api/test-all/route.js` | 10 | Test location | 1 |
| `components/MapView.js` | 251 | Map center | 1 |
| **TOTAL** | | | **10 coordinate pairs** |

### New Coordinate Schema (Chennai-Centered Grid)

```
Center: 13.0827°N, 80.2707°E

Responder Distribution (±0.02 degrees = ~2km radius):
- Alpha Medic (North): 13.0927°N, 80.2707°E
- Charlie Rescue (South): 13.0727°N, 80.2707°E
- Bravo Fire (East): 13.0827°N, 80.2807°E

Incident Test Location:
- Test Incident (Center): 13.0827°N, 80.2707°E

Map Center:
- Map View: 13.0827°N, 80.2707°E
```

---

## APPENDIX: TECHNOLOGY STACK

### Backend
- **Runtime**: Node.js (Next.js 16)
- **Databases**: MongoDB (persistent) + Neo4j (graph/spatial)
- **Authentication**: NextAuth v5 (JWT + Credentials)
- **API**: Next.js App Router (REST endpoints)

### Frontend
- **Framework**: React 19 (Server Components + Client Components)
- **Mapping**: Leaflet v1.9.4 + react-leaflet v5
- **Styling**: Tailwind CSS
- **Icons**: Lucide React

### Environment Configuration

```env
MONGODB_URI=mongodb://...
NEO4J_URI=neo4j+s://...
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=...
NEXTAUTH_SECRET=...
```

### Protected Routes
- `/map/*` - Responder map interface
- `/adminConsole/*` - Admin dashboard (root only)

---

**End of Audit Report**
