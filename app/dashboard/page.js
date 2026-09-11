import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { dbConnect } from "@/lib/dbConnect"
import { getResponderTask } from "@/app/actions/incidentActions"
import User from "@/models/User"
import ResponderTaskCard from "./ResponderTaskCard"
import ResponderSOSFeed from "./ResponderSOSFeed"

export default async function DashboardPage() {
  const session = await auth()

  // Protect the route on the server
  if (!session?.user) {
    redirect("/login")
  }

  let responder = null
  let task = null

  if (session.user.role === "responder") {
    await dbConnect()
    responder = session.user.email
      ? await User.findOne({ email: session.user.email }).lean()
      : null
    responder ??= await User.findById(session.user.id).lean()
    task = responder?.availability === "DISPATCHED"
      ? await getResponderTask(responder._id)
      : null
  }

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1>Dashboard</h1>
      </header>

      <section style={styles.content}>
        <h2>Welcome, {session.user.name || "User"}!</h2>
        <p>You have successfully logged in using Auth.js with Mongoose.</p>

        {responder && (
          <section style={styles.profileCard}>
            <p style={styles.eyebrow}>Responder Profile</p>
            <h2 style={styles.profileTitle}>{responder.name || responder.fullName || "Responder"}</h2>
            <dl style={styles.profileGrid}>
              <div><dt style={styles.label}>Team Name</dt><dd>{responder.name || responder.fullName || "Not provided"}</dd></div>
              <div><dt style={styles.label}>Category / Specialization</dt><dd>{responder.category || responder.teamType || responder.type || "Not provided"}</dd></div>
              <div><dt style={styles.label}>Current Availability</dt><dd>{responder.availability || "AVAILABLE"}</dd></div>
              <div><dt style={styles.label}>Contact Email</dt><dd>{responder.email}</dd></div>
              <div><dt style={styles.label}>Registered GPS Location</dt><dd>{responder.lat}, {responder.lng}</dd></div>
            </dl>
          </section>
        )}

        {responder?.availability === "DISPATCHED" && (
          <ResponderTaskCard task={task} responderId={responder._id.toString()} />
        )}
        {responder?.availability === "AVAILABLE" && (
          <ResponderSOSFeed responderId={responder._id.toString()} />
        )}
      </section>
    </main>
  )
}

const styles = {
  container: { padding: "2rem", maxWidth: "800px", margin: "0 auto", fontFamily: "sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #eee", pb: "1rem" },
  logoutBtn: { padding: "0.5rem 1rem", backgroundColor: "#e53e3e", color: "white", border: "none", borderRadius: "4px", cursor: "pointer" },
  content: { marginTop: "2rem" },
  profileCard: { padding: "1.5rem", border: "1px solid #dbeafe", borderRadius: "12px", background: "#eff6ff" },
  eyebrow: { margin: 0, color: "#1d4ed8", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase" },
  profileTitle: { margin: "0.35rem 0 1.25rem", color: "#172033", fontSize: "1.35rem" },
  profileGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))", gap: "1rem" },
  label: { marginBottom: "0.25rem", color: "#64748b", fontSize: "0.75rem" },
}