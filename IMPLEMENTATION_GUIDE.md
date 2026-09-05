# ResQGrid Location Update - Implementation Guide
## Ready-to-Apply Code Replacements

This guide provides exact string replacements for all 6 files that need coordinate updates.

---

## QUICK REFERENCE

| File | Type | Changes | Estimated Time |
|------|------|---------|-----------------|
| `scripts/seedResponders.js` | Responder seed | 6 values (3 coordinates) | 1 min |
| `app/api/seed/route.js` | Responder seed | 6 values (3 coordinates) | 1 min |
| `app/api/test-sos/route.js` | Test endpoint | 2 values | 30 sec |
| `app/api/test-match/route.js` | Test endpoint | 2 values | 30 sec |
| `app/api/test-all/route.js` | Test endpoint | 4 values | 1 min |
| `components/MapView.js` | Map component | 2 values | 30 sec |
| **TOTAL** | | **22 values** | **~5 minutes** |

---

## IMPLEMENTATION METHOD 1: Manual Updates

### Update 1: scripts/seedResponders.js
**Lines to change**: 9-10, 15-16, 21-22

```diff
  {
    id: "RESP-ALPHA-MEDIC",
    name: "Alpha Medic Team",
    type: "Ambulance",
-   lat: 12.835,
-   lng: 80.145,
+   lat: 13.0927,
+   lng: 80.2707,
  },
  {
    id: "RESP-BRAVO-FIRE",
    name: "Bravo Fire Squad",
    type: "Fire Truck",
-   lat: 12.84,
-   lng: 80.138,
+   lat: 13.0827,
+   lng: 80.2807,
  },
  {
    id: "RESP-CHARLIE-BOAT",
    name: "Charlie Rescue Boat",
    type: "Boat",
-   lat: 12.828,
-   lng: 80.15,
+   lat: 13.0727,
+   lng: 80.2707,
  },
```

---

### Update 2: app/api/seed/route.js
**Lines to change**: 9-10, 15-16, 21-22

Same structure as Update 1 - replace inside the responders array in the GET function.

---

### Update 3: app/api/test-sos/route.js
**Lines to change**: 9-10

```diff
  export async function GET() {
    try {
      const formData = new FormData()
      formData.set("category", "Flood Evacuation")
      formData.set("urgency", "CRITICAL")
      formData.set("description", "Test dual-write trigger")
-     formData.set("lat", "12.832")
-     formData.set("lng", "80.141")
+     formData.set("lat", "13.0827")
+     formData.set("lng", "80.2707")
```

---

### Update 4: app/api/test-match/route.js
**Line to change**: 6

```diff
  export async function GET() {
    try {
-     const responders = await findNearestResponders(12.832, 80.141, 10)
+     const responders = await findNearestResponders(13.0827, 80.2707, 10)
      return NextResponse.json({ success: true, responders })
```

---

### Update 5: app/api/test-all/route.js
**Lines to change**: 10-11, 16

```diff
  export async function GET() {
    try {
      const formData = new FormData()
      formData.set("category", "Flood Evacuation")
      formData.set("urgency", "CRITICAL")
      formData.set("description", "Master integration test incident")
-     formData.set("lat", "12.832")
-     formData.set("lng", "80.141")
+     formData.set("lat", "13.0827")
+     formData.set("lng", "80.2707")
  
      // 1. Create incident
      const incidentResult = await createIncident(formData)
  
      // 2. Find nearest responders
-     const responders = await findNearestResponders(12.832, 80.141)
+     const responders = await findNearestResponders(13.0827, 80.2707)
```

---

### Update 6: components/MapView.js
**Line to change**: 251

```diff
  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapContainer
-       center={[12.8406, 80.1534]}
+       center={[13.0827, 80.2707]}
        zoom={13}
        className="h-full min-h-[28rem] w-full"
        scrollWheelZoom
      >
```

---

## IMPLEMENTATION METHOD 2: Using Find & Replace in VS Code

### Global Search & Replace Instructions

1. **Open Find & Replace**: `Ctrl+H` (or `Cmd+H` on Mac)

2. **Replace All**: "12.835" → "13.0927"
   - Files affected: 2
   - Occurrences: 2

3. **Replace All**: "80.145" → "80.2707"
   - Files affected: 2
   - Occurrences: 2

4. **Replace All**: "12.84" → "13.0827"
   - Files affected: 2
   - Occurrences: 2

5. **Replace All**: "80.138" → "80.2807"
   - Files affected: 2
   - Occurrences: 2

6. **Replace All**: "12.828" → "13.0727"
   - Files affected: 2
   - Occurrences: 2

7. **Replace All**: "80.15" → "80.2707"
   - Files affected: 2
   - Occurrences: 2

8. **Replace All**: "12.832" → "13.0827"
   - Files affected: 3
   - Occurrences: 4

9. **Replace All**: "80.141" → "80.2707"
   - Files affected: 3
   - Occurrences: 4

10. **Replace All**: "12.8406" → "13.0827"
    - Files affected: 1
    - Occurrences: 1

11. **Replace All**: "80.1534" → "80.2707"
    - Files affected: 1
    - Occurrences: 1

**⚠️ WARNING**: This method may have unintended replacements if coordinates appear elsewhere. Use **"Match Whole Word"** and **"Match Case"** options carefully.

---

## IMPLEMENTATION METHOD 3: Terminal Script

Create a script to batch update all files:

```bash
#!/bin/bash

# Navigate to project root
cd /Users/ranvijaysingh/Desktop/Projects/Disaster/ResQGrid1

# Update responder coordinates globally
sed -i '' 's/lat: 12.835/lat: 13.0927/g' scripts/seedResponders.js app/api/seed/route.js
sed -i '' 's/lng: 80.145/lng: 80.2707/g' scripts/seedResponders.js app/api/seed/route.js
sed -i '' 's/lat: 12.84/lat: 13.0827/g' scripts/seedResponders.js app/api/seed/route.js
sed -i '' 's/lng: 80.138/lng: 80.2807/g' scripts/seedResponders.js app/api/seed/route.js
sed -i '' 's/lat: 12.828/lat: 13.0727/g' scripts/seedResponders.js app/api/seed/route.js
sed -i '' 's/lng: 80.15/lng: 80.2707/g' scripts/seedResponders.js app/api/seed/route.js

# Update test endpoints
sed -i '' 's/"12.832"/"13.0827"/g' app/api/test-sos/route.js app/api/test-match/route.js app/api/test-all/route.js
sed -i '' 's/"80.141"/"80.2707"/g' app/api/test-sos/route.js app/api/test-match/route.js app/api/test-all/route.js
sed -i '' 's/12.832/13.0827/g' app/api/test-match/route.js app/api/test-all/route.js
sed -i '' 's/80.141/80.2707/g' app/api/test-match/route.js app/api/test-all/route.js

# Update map center
sed -i '' 's/center={\[12.8406, 80.1534\]}/center={[13.0827, 80.2707]}/g' components/MapView.js

echo "All coordinates updated to Chennai center (13.0827°N, 80.2707°E)"
```

**Save as**: `update_coordinates.sh`
**Run with**: `bash update_coordinates.sh`

---

## VERIFICATION CHECKLIST

After updating, verify all changes:

- [ ] `scripts/seedResponders.js` - 3 responders with new coordinates
- [ ] `app/api/seed/route.js` - 3 responders with new coordinates
- [ ] `app/api/test-sos/route.js` - Test incident at new center
- [ ] `app/api/test-match/route.js` - Matching uses new center
- [ ] `app/api/test-all/route.js` - Integration test uses new coordinates
- [ ] `components/MapView.js` - Map centers on new location

### Quick Verification Command

```bash
# Search for old coordinates - should return 0 results
grep -r "12.835\|80.145\|12.84\|80.138\|12.828\|80.15\|12.832\|80.141\|12.8406\|80.1534" \
  scripts/seedResponders.js \
  app/api/seed/route.js \
  app/api/test-sos/route.js \
  app/api/test-match/route.js \
  app/api/test-all/route.js \
  components/MapView.js

# If no output, all updates are complete ✅
```

---

## POST-UPDATE TESTING

After applying all changes, run the test endpoints:

```bash
# 1. Test Neo4j connection
curl http://localhost:3000/api/test-neo4j

# 2. Seed responders with new coordinates
curl http://localhost:3000/api/seed

# 3. Test incident creation at new location
curl http://localhost:3000/api/test-sos

# 4. Test responder matching at new location
curl http://localhost:3000/api/test-match

# 5. Full integration test
curl http://localhost:3000/api/test-all

# 6. Visual verification: Navigate to /map page and verify map is centered at Chennai
```

---

## ROLLBACK

If you need to revert to original coordinates:

### Original Coordinates
- Alpha Medic: 12.835, 80.145
- Bravo Fire: 12.84, 80.138
- Charlie Rescue: 12.828, 80.15
- Test Incident: 12.832, 80.141
- Map Center: 12.8406, 80.1534

Use the **Find & Replace in VS Code** (Method 2) in reverse, or re-run the script with old values.

---

## NOTES

- **No database migration needed**: Changes are only in code/seed data
- **Existing MongoDB/Neo4j data**: Not affected unless you re-seed responders
- **User responders**: Manually created responders via UI keep their coordinates
- **To update existing Neo4j responders**: Run `/api/seed` endpoint after code changes

