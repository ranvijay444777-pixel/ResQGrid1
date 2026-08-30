export const mockRequests = [
  { id: "REQ-101", requesterName: "Ananya Sharma", phone: "+91 98765 43210", category: "Medical Supplies", urgency: "CRITICAL", status: "PENDING", location: { lat: 12.8406, lng: 80.1534 }, description: "Insulin needed for a diabetic patient; the connecting street is submerged.", createdAt: "2 mins ago" },
  { id: "REQ-102", requesterName: "Rajeswari V.", phone: "+91 91234 56789", category: "Flood Evacuation", urgency: "CRITICAL", status: "PENDING", location: { lat: 12.8480, lng: 80.1580 }, description: "Four family members are trapped on a roof as floodwater reaches the first floor.", createdAt: "6 mins ago" },
  { id: "REQ-103", requesterName: "Karthik Raja", phone: "+91 99887 76655", category: "Food & Water", urgency: "MEDIUM", status: "PENDING", location: { lat: 12.8350, lng: 80.1450 }, description: "Request for 10 water packets for students sheltering at the tuition center.", createdAt: "11 mins ago" },
  { id: "REQ-104", requesterName: "Meena Krishnan", phone: "+91 98421 67312", category: "Flood Evacuation", urgency: "HIGH", status: "PENDING", location: { lat: 12.8294, lng: 80.1622 }, description: "Elderly resident needs wade assistance from a flooded ground-floor home.", createdAt: "17 mins ago" },
  { id: "REQ-105", requesterName: "Arjun Prakash", phone: "+91 98105 44218", category: "Medical Supplies", urgency: "HIGH", status: "PENDING", location: { lat: 12.8561, lng: 80.1498 }, description: "First aid supplies needed for a deep leg injury at the bus depot.", createdAt: "23 mins ago" },
  { id: "REQ-106", requesterName: "Sowmya Natarajan", phone: "+91 99625 71804", category: "Shelter Request", urgency: "MEDIUM", status: "PENDING", location: { lat: 12.8218, lng: 80.1511 }, description: "Family requests tarp sheets and blankets after roof damage during heavy rain.", createdAt: "29 mins ago" },
  { id: "REQ-107", requesterName: "Vikram Singh", phone: "+91 98946 23017", category: "Food & Water", urgency: "CRITICAL", status: "PENDING", location: { lat: 12.8447, lng: 80.1715 }, description: "No food or drinking water for 24 hours for three residents near the lake.", createdAt: "34 mins ago" },
  { id: "REQ-108", requesterName: "Lakshmi Devi", phone: "+91 97312 58640", category: "Medical Supplies", urgency: "HIGH", status: "COMPLETED", location: { lat: 12.8612, lng: 80.1576 }, description: "Inhaler delivered to an asthma patient sheltering at the community hall.", createdAt: "41 mins ago" },
  { id: "REQ-109", requesterName: "Naveen Kumar", phone: "+91 98654 10982", category: "Power Outage", urgency: "HIGH", status: "PENDING", location: { lat: 12.8331, lng: 80.1744 }, description: "Power lines are down beside a flooded street; residents need the area isolated.", createdAt: "48 mins ago" },
  { id: "REQ-110", requesterName: "Priya Balaji", phone: "+91 98204 61573", category: "Shelter Request", urgency: "HIGH", status: "PENDING", location: { lat: 12.8534, lng: 80.1418 }, description: "Evacuated family of six needs a temporary shelter and dry clothing.", createdAt: "56 mins ago" },
  { id: "REQ-111", requesterName: "Rohit Menon", phone: "+91 99521 80436", category: "Food & Water", urgency: "MEDIUM", status: "PENDING", location: { lat: 12.8189, lng: 80.1637 }, description: "Baby formula and warm water requested for an infant at the temple shelter.", createdAt: "1 hour ago" },
  { id: "REQ-112", requesterName: "Dr. Suresh Iyer", phone: "+91 98847 23106", category: "Medical Supplies", urgency: "CRITICAL", status: "IN_PROGRESS", location: { lat: 12.8372, lng: 80.1781 }, description: "Dialysis patient needs urgent transport to the hospital before the next session.", createdAt: "1 hr 8 mins ago" },
  { id: "REQ-113", requesterName: "Harini Murugan", phone: "+91 97418 56290", category: "Shelter Request", urgency: "MEDIUM", status: "COMPLETED", location: { lat: 12.8496, lng: 80.1369 }, description: "Shelter registered at the primary school; capacity and family details verified.", createdAt: "1 hr 15 mins ago" },
  { id: "REQ-114", requesterName: "Gopalakrishnan P.", phone: "+91 98701 34982", category: "Flood Evacuation", urgency: "HIGH", status: "PENDING", location: { lat: 12.8661, lng: 80.1652 }, description: "Vehicle stuck in rising water with two passengers waiting for a rescue team.", createdAt: "1 hr 24 mins ago" },
  { id: "REQ-115", requesterName: "Divya Ramesh", phone: "+91 98310 72645", category: "Food & Water", urgency: "MEDIUM", status: "ACCEPTED", location: { lat: 12.8264, lng: 80.1472 }, description: "Community kitchen needs rice, lentils, and cooking water for evening meals.", createdAt: "1 hr 32 mins ago" }
];

export const mockReliefCamps = [
  {
    id: "CAMP-01",
    name: "Central High School Shelter",
    location: { lat: 12.8420, lng: 80.1500 },
    totalBeds: 200,
    occupiedBeds: 145,
    waterLiters: 450,
    foodPacks: 120,
    activeVolunteers: 8
  },
  {
    id: "CAMP-02",
    name: "Community Hall Relief Center",
    location: { lat: 12.8500, lng: 80.1600 },
    totalBeds: 100,
    occupiedBeds: 92,
    waterLiters: 80,
    foodPacks: 25,
    activeVolunteers: 4
  },
  {
    id: "CAMP-03",
    name: "Seaside Community Shelter",
    location: { lat: 12.8275, lng: 80.1668 },
    totalBeds: 150,
    occupiedBeds: 87,
    waterLiters: 620,
    foodPacks: 210,
    activeVolunteers: 11
  },
  {
    id: "CAMP-04",
    name: "Maraimalai Nagar Relief Hub",
    location: { lat: 12.8640, lng: 80.1435 },
    totalBeds: 120,
    occupiedBeds: 48,
    waterLiters: 980,
    foodPacks: 340,
    activeVolunteers: 6
  }
];