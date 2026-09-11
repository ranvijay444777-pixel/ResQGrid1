"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { resolveSOSRequest } from "@/app/actions/incidentActions"

export default function ResponderTaskCard({ task, responderId }) {
  const [activeTask, setActiveTask] = useState(task)
  const [isResolving, setIsResolving] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  const handleResolve = async () => {
    setIsResolving(true)
    setError("")

    try {
      const result = await resolveSOSRequest(activeTask.id, responderId)
      if (!result.success) {
        setError(result.error || "Unable to resolve this task.")
        return
      }
      setActiveTask(null)
      router.refresh()
    } catch (resolveError) {
      setError(resolveError.message || "Unable to resolve this task.")
    } finally {
      setIsResolving(false)
    }
  }

  if (!activeTask) {
    return (
      <div style={styles.emptyCard}>
        <h2 style={styles.cardTitle}>No active task</h2>
        <p style={styles.muted}>You are available for the next assignment.</p>
      </div>
    )
  }

  return (
    <article style={styles.card}>
      <div style={styles.cardHeader}>
        <div>
          <p style={styles.eyebrow}>Active rescue task</p>
          <h2 style={styles.cardTitle}>{activeTask.title}</h2>
        </div>
        <span style={styles.status}>ASSIGNED</span>
      </div>
      <dl style={styles.details}>
        <div><dt style={styles.label}>Victim</dt><dd>{activeTask.fullName || "Anonymous"}</dd></div>
        <div><dt style={styles.label}>Phone</dt><dd>{activeTask.phone || "No phone provided"}</dd></div>
        <div><dt style={styles.label}>Urgency</dt><dd>{activeTask.urgency || "Not specified"}</dd></div>
        <div><dt style={styles.label}>Category</dt><dd>{activeTask.category}</dd></div>
        <div><dt style={styles.label}>Location</dt><dd>{activeTask.location.lat}, {activeTask.location.lng}</dd></div>
      </dl>
      {activeTask.address && <p style={styles.description}>{activeTask.address}</p>}
      {activeTask.description && <p style={styles.description}>{activeTask.description}</p>}
      {error && <p style={styles.error}>{error}</p>}
      <button type="button" onClick={handleResolve} disabled={isResolving} style={styles.button}>
        {isResolving ? "Updating..." : "Mark as Resolved"}
      </button>
    </article>
  )
}

const styles = {
  card: { marginTop: "2rem", padding: "1.5rem", border: "1px solid #fed7aa", borderRadius: "12px", background: "#fff7ed" },
  emptyCard: { marginTop: "2rem", padding: "1.5rem", border: "1px solid #bbf7d0", borderRadius: "12px", background: "#f0fdf4" },
  cardHeader: { display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "start" },
  eyebrow: { margin: 0, color: "#c2410c", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase" },
  cardTitle: { margin: "0.35rem 0 0", color: "#172033", fontSize: "1.25rem" },
  status: { padding: "0.35rem 0.6rem", borderRadius: "999px", background: "#fed7aa", color: "#9a3412", fontSize: "0.7rem", fontWeight: 700 },
  details: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(10rem, 1fr))", gap: "1rem", margin: "1.5rem 0" },
  label: { marginBottom: "0.25rem", color: "#78716c", fontSize: "0.75rem" },
  description: { color: "#57534e", lineHeight: 1.5 },
  muted: { color: "#166534" },
  error: { color: "#b91c1c" },
  button: { marginTop: "1rem", padding: "0.7rem 1rem", border: 0, borderRadius: "8px", background: "#ea580c", color: "white", fontWeight: 700, cursor: "pointer" },
}