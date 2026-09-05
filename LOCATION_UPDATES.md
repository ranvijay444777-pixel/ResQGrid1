# ResQGrid Location Update - Exact Code Changes
## Target: Chennai Center Coordinates (13.0827°N, 80.2707°E)

---

## FILE 1: scripts/seedResponders.js

### Current Code (Lines 1-49)
```javascript
import { runCypher } from "@/lib/neo4j"

const responders = [
  {
    id: "RESP-ALPHA-MEDIC",
    name: "Alpha Medic Team",
    type: "Ambulance",
    lat: 12.835,
    lng: 80.145,
  },
  {
    id: "RESP-BRAVO-FIRE",
    name: "Bravo Fire Squad",
    type: "Fire Truck",
    lat: 12.84,
    lng: 80.138,
  },
  {
    id: "RESP-CHARLIE-BOAT",
    name: "Charlie Rescue Boat",
    type: "Boat",
    lat: 12.828,
    lng: 80.15,
  },
]
```

### New Code
```javascript
import { runCypher } from "@/lib/neo4j"

const responders = [
  {
    id: "RESP-ALPHA-MEDIC",
    name: "Alpha Medic Team",
    type: "Ambulance",
    lat: 13.0927,
    lng: 80.2707,
  },
  {
    id: "RESP-BRAVO-FIRE",
    name: "Bravo Fire Squad",
    type: "Fire Truck",
    lat: 13.0827,
    lng: 80.2807,
  },
  {
    id: "RESP-CHARLIE-BOAT",
    name: "Charlie Rescue Boat",
    type: "Boat",
    lat: 13.0727,
    lng: 80.2707,
  },
]
```

**Changes**:
- Alpha Medic: 12.835, 80.145 → 13.0927, 80.2707
- Bravo Fire: 12.84, 80.138 → 13.0827, 80.2807
- Charlie Rescue: 12.828, 80.15 → 13.0727, 80.2707

---

## FILE 2: app/api/seed/route.js

### Current Code (Lines 1-45)
```javascript
import { NextResponse } from "next/server"
import { runCypher } from "@/lib/neo4j"

export async function GET() {
  try {
    const responders = [
      {
        id: "resp_1",
        name: "Alpha Medic Team",
        type: "Ambulance",
        lat: 12.835,
        lng: 80.145,
        status: "AVAILABLE",
      },
      {
        id: "resp_2",
        name: "Bravo Fire Squad",
        type: "Fire Truck",
        lat: 12.84,
        lng: 80.138,
        status: "AVAILABLE",
      },
      {
        id: "resp_3",
        name: "Charlie Rescue Boat",
        type: "Boat",
        lat: 12.828,
        lng: 80.15,
        status: "AVAILABLE",
      },
    ]
```

### New Code
```javascript
import { NextResponse } from "next/server"
import { runCypher } from "@/lib/neo4j"

export async function GET() {
  try {
    const responders = [
      {
        id: "resp_1",
        name: "Alpha Medic Team",
        type: "Ambulance",
        lat: 13.0927,
        lng: 80.2707,
        status: "AVAILABLE",
      },
      {
        id: "resp_2",
        name: "Bravo Fire Squad",
        type: "Fire Truck",
        lat: 13.0827,
        lng: 80.2807,
        status: "AVAILABLE",
      },
      {
        id: "resp_3",
        name: "Charlie Rescue Boat",
        type: "Boat",
        lat: 13.0727,
        lng: 80.2707,
        status: "AVAILABLE",
      },
    ]
```

**Changes**: Same as FILE 1 - update all 3 responder coordinates

---

## FILE 3: app/api/test-sos/route.js

### Current Code (Lines 1-25)
```javascript
import { createIncident } from "@/app/actions/incidentActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const formData = new FormData()
    formData.set("category", "Flood Evacuation")
    formData.set("urgency", "CRITICAL")
    formData.set("description", "Test dual-write trigger")
    formData.set("lat", "12.832")
    formData.set("lng", "80.141")

    const result = await createIncident(formData)
    return NextResponse.json({ success: true, result })
```

### New Code
```javascript
import { createIncident } from "@/app/actions/incidentActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const formData = new FormData()
    formData.set("category", "Flood Evacuation")
    formData.set("urgency", "CRITICAL")
    formData.set("description", "Test dual-write trigger")
    formData.set("lat", "13.0827")
    formData.set("lng", "80.2707")

    const result = await createIncident(formData)
    return NextResponse.json({ success: true, result })
```

**Changes**:
- lat: "12.832" → "13.0827"
- lng: "80.141" → "80.2707"

---

## FILE 4: app/api/test-match/route.js

### Current Code (Lines 1-15)
```javascript
import { findNearestResponders } from "@/app/actions/matchActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const responders = await findNearestResponders(12.832, 80.141, 10)
    return NextResponse.json({ success: true, responders })
```

### New Code
```javascript
import { findNearestResponders } from "@/app/actions/matchActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const responders = await findNearestResponders(13.0827, 80.2707, 10)
    return NextResponse.json({ success: true, responders })
```

**Changes**:
- findNearestResponders(12.832, 80.141, 10) → findNearestResponders(13.0827, 80.2707, 10)

---

## FILE 5: app/api/test-all/route.js

### Current Code (Lines 1-50)
```javascript
import { assignResponder } from "@/app/actions/dispatchActions"
import { createIncident } from "@/app/actions/incidentActions"
import { findNearestResponders } from "@/app/actions/matchActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const formData = new FormData()
    formData.set("category", "Flood Evacuation")
    formData.set("urgency", "CRITICAL")
    formData.set("description", "Master integration test incident")
    formData.set("lat", "12.832")
    formData.set("lng", "80.141")

    // 1. Create incident
    const incidentResult = await createIncident(formData)

    // 2. Find nearest responders
    const responders = await findNearestResponders(12.832, 80.141)
```

### New Code
```javascript
import { assignResponder } from "@/app/actions/dispatchActions"
import { createIncident } from "@/app/actions/incidentActions"
import { findNearestResponders } from "@/app/actions/matchActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const formData = new FormData()
    formData.set("category", "Flood Evacuation")
    formData.set("urgency", "CRITICAL")
    formData.set("description", "Master integration test incident")
    formData.set("lat", "13.0827")
    formData.set("lng", "80.2707")

    // 1. Create incident
    const incidentResult = await createIncident(formData)

    // 2. Find nearest responders
    const responders = await findNearestResponders(13.0827, 80.2707)
```

**Changes**:
- lat: "12.832" → "13.0827"
- lng: "80.141" → "80.2707"
- findNearestResponders(12.832, 80.141) → findNearestResponders(13.0827, 80.2707)

---

## FILE 6: components/MapView.js

### Current Code (Lines 248-255)
```javascript
	return (
		<div className="relative h-full w-full overflow-hidden">
			<MapContainer
				center={[12.8406, 80.1534]}
				zoom={13}
				className="h-full min-h-[28rem] w-full"
				scrollWheelZoom
			>
```

### New Code
```javascript
	return (
		<div className="relative h-full w-full overflow-hidden">
			<MapContainer
				center={[13.0827, 80.2707]}
				zoom={13}
				className="h-full min-h-[28rem] w-full"
				scrollWheelZoom
			>
```

**Changes**:
- center={[12.8406, 80.1534]} → center={[13.0827, 80.2707]}

---

## SUMMARY TABLE

| File | Line(s) | Field | Old Value | New Value |
|------|---------|-------|-----------|-----------|
| `scripts/seedResponders.js` | 9 | Alpha Medic lat | 12.835 | 13.0927 |
| `scripts/seedResponders.js` | 10 | Alpha Medic lng | 80.145 | 80.2707 |
| `scripts/seedResponders.js` | 15 | Bravo Fire lat | 12.84 | 13.0827 |
| `scripts/seedResponders.js` | 16 | Bravo Fire lng | 80.138 | 80.2807 |
| `scripts/seedResponders.js` | 21 | Charlie Rescue lat | 12.828 | 13.0727 |
| `scripts/seedResponders.js` | 22 | Charlie Rescue lng | 80.15 | 80.2707 |
| `app/api/seed/route.js` | 9 | Alpha Medic lat | 12.835 | 13.0927 |
| `app/api/seed/route.js` | 10 | Alpha Medic lng | 80.145 | 80.2707 |
| `app/api/seed/route.js` | 15 | Bravo Fire lat | 12.84 | 13.0827 |
| `app/api/seed/route.js` | 16 | Bravo Fire lng | 80.138 | 80.2807 |
| `app/api/seed/route.js` | 21 | Charlie Rescue lat | 12.828 | 13.0727 |
| `app/api/seed/route.js` | 22 | Charlie Rescue lng | 80.15 | 80.2707 |
| `app/api/test-sos/route.js` | 9 | Incident lat | 12.832 | 13.0827 |
| `app/api/test-sos/route.js` | 10 | Incident lng | 80.141 | 80.2707 |
| `app/api/test-match/route.js` | 6 | Match lat | 12.832 | 13.0827 |
| `app/api/test-match/route.js` | 6 | Match lng | 80.141 | 80.2707 |
| `app/api/test-all/route.js` | 10 | Test incident lat | 12.832 | 13.0827 |
| `app/api/test-all/route.js` | 11 | Test incident lng | 80.141 | 80.2707 |
| `app/api/test-all/route.js` | 16 | Match lat | 12.832 | 13.0827 |
| `app/api/test-all/route.js` | 16 | Match lng | 80.141 | 80.2707 |
| `components/MapView.js` | 251 | Map center lat | 12.8406 | 13.0827 |
| `components/MapView.js` | 251 | Map center lng | 80.1534 | 80.2707 |

**Total Changes**: 22 coordinate values across 6 files

---

## Geographic Reference

**New Center**: 13.0827°N, 80.2707°E (Chennai, Tamil Nadu, India)

**Responder Distribution**:
- **Alpha Medic (North)**: 13.0927°N, 80.2707°E (~1km north of center)
- **Bravo Fire (East)**: 13.0827°N, 80.2807°E (~1km east of center)
- **Charlie Rescue (South)**: 13.0727°N, 80.2707°E (~1km south of center)

All responders are ~1km from the incident test location, making them available within the 10km matching radius.
