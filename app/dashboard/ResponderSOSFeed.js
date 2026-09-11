"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  acceptSOSRequest,
  getNearbySOSRequests,
} from "@/app/actions/incidentActions"

export default function ResponderSOSFeed({ responderId }) {
  const router = useRouter()
  const [requests, setRequests] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [acceptingId, setAcceptingId] = useState("")

  useEffect(() => {
    let isCurrent = true

    async function loadRequests() {
      try {
        const nearbyRequests = await getNearbySOSRequests(responderId)
        if (isCurrent) setRequests(nearbyRequests)
      } catch (loadError) {
        if (isCurrent) setError(loadError.message || "Unable to load SOS requests.")
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }

    loadRequests()

    return () => {
      isCurrent = false
    }
  }, [responderId])

  const handleAccept = async (incidentId) => {
    setAcceptingId(incidentId)
    setError("")

    try {
      const result = await acceptSOSRequest(incidentId, responderId)
      if (!result.success) {
        setError(result.error || "Unable to accept this SOS request.")
        return
      }
      router.refresh()
    } catch (acceptError) {
      setError(acceptError.message || "Unable to accept this SOS request.")
    } finally {
      setAcceptingId("")
    }
  }

  const handleIgnore = (incidentId) => {
    setRequests((currentRequests) => currentRequests.filter((request) => request._id !== incidentId))
  }

  return (
    <section style={styles.section}>
      <div style={styles.sectionHeader}>
        <div>
          <p style={styles.eyebrow}>Nearby SOS requests</p>
          <h2 style={styles.title}>Available incidents</h2>
        </div>
        <span style={styles.count}>{requests.length}</span>
      </div>

      {isLoading && <p style={styles.muted}>Loading nearby requests...</p>}
      {error && <p style={styles.error}>{error}</p>}
      {!isLoading && !error && requests.length === 0 && (
        <p style={styles.muted}>No matching SOS requests are nearby.</p>
      )}

      <div style={styles.list}>
        {requests.map((request) => (
          <article key={request._id} style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <p style={styles.eyebrow}>SOS request</p>
                <h3 style={styles.cardTitle}>{request.fullName || "Anonymous"}</h3>
              </div>
              <span style={styles.urgency}>{request.urgency || "HIGH"}</span>
            </div>

            <dl style={styles.details}>
              <div><dt style={styles.label}>Category</dt><dd>{request.category}</dd></div>
              <div><dt style={styles.label}>Road distance</dt><dd>{request.roadDistanceKm}</dd></div>
              <div><dt style={styles.label}>Drive time</dt><dd>{request.driveTimeMins}</dd></div>
            </dl>

            <p style={styles.description}>{request.description || "No description provided."}</p>
            {request.phone && <p style={styles.phone}>Phone: {request.phone}</p>}

            <div style={styles.actions}>
              <button
                type="button"
                onClick={() => handleAccept(request._id)}
                disabled={acceptingId === request._id}
                style={styles.acceptButton}
              >
                {acceptingId === request._id ? "Accepting..." : "Accept"}
              </button>
              <button
                type="button"
                onClick={() => handleIgnore(request._id)}
                disabled={acceptingId === request._id}
                style={styles.ignoreButton}
              >
                Ignore
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

const styles = {
  section: { marginTop: "2rem" },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "start", gap: "1rem" },
  eyebrow: { margin: 0, color: "#1d4ed8", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase" },
  title: { margin: "0.35rem 0 0", color: "#172033", fontSize: "1.35rem" },
  count: { minWidth: "2rem", padding: "0.35rem 0.6rem", borderRadius: "999px", background: "#dbeafe", color: "#1e40af", textAlign: "center", fontWeight: 700 },
  list: { display: "grid", gap: "1rem", marginTop: "1rem" },
  card: { padding: "1.25rem", border: "1px solid #bfdbfe", borderRadius: "12px", background: "#f8fbff" },
  cardHeader: { display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "start" },
  cardTitle: { margin: "0.35rem 0 0", color: "#172033", fontSize: "1.15rem" },
  urgency: { padding: "0.35rem 0.6rem", borderRadius: "999px", background: "#fee2e2", color: "#b91c1c", fontSize: "0.7rem", fontWeight: 700 },
  details: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))", gap: "1rem", margin: "1.25rem 0" },
  label: { marginBottom: "0.25rem", color: "#64748b", fontSize: "0.75rem" },
  description: { margin: 0, color: "#334155", lineHeight: 1.5 },
  phone: { color: "#475569", fontWeight: 600 },
  actions: { display: "flex", gap: "0.75rem", marginTop: "1.25rem" },
  acceptButton: { padding: "0.65rem 1rem", border: 0, borderRadius: "8px", background: "#15803d", color: "white", fontWeight: 700, cursor: "pointer" },
  ignoreButton: { padding: "0.65rem 1rem", border: "1px solid #cbd5e1", borderRadius: "8px", background: "white", color: "#475569", fontWeight: 700, cursor: "pointer" },
  muted: { color: "#64748b" },
  error: { color: "#b91c1c" },
}
