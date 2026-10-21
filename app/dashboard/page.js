"use client"

import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  acceptIncident,
  completeSOSRequest,
  getResponderDashboardData,
} from "@/app/actions/incidentActions"

const urgencyStyles = {
  CRITICAL: "border-red-500/40 bg-red-500/15 text-red-300",
  HIGH: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  MEDIUM: "border-yellow-500/40 bg-yellow-500/15 text-yellow-300",
  LOW: "border-sky-500/40 bg-sky-500/15 text-sky-300",
}

function formatTimestamp(value) {
  if (!value) return "Not available"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Not available"
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

function SectionHeading({ label, title, description, count }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-400">{label}</p>
        <h2 className="mt-1 text-xl font-bold text-white">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-400">{description}</p>}
      </div>
      {count !== undefined && (
        <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
          {count}
        </span>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const { data: session, status: sessionStatus } = useSession()
  const router = useRouter()
  const [responderStatus, setResponderStatus] = useState("AVAILABLE")
  const [liveRequests, setLiveRequests] = useState([])
  const [activeTask, setActiveTask] = useState(null)
  const [historyTasks, setHistoryTasks] = useState([])
  const [historyTab, setHistoryTab] = useState("inProgress")
  const [isLoading, setIsLoading] = useState(true)
  const [busyIncidentId, setBusyIncidentId] = useState(null)
  const [isCompleting, setIsCompleting] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const ignoredIncidentIds = useRef(new Set())

  console.log("Dashboard UI Received Live Requests:", liveRequests)

  const responderId = session?.user?.id
  const refreshDashboard = useCallback(async () => {
    if (!responderId) return
    const data = await getResponderDashboardData(responderId)
    setLiveRequests(
      (data.liveRequests || []).filter(
        (incident) => !ignoredIncidentIds.current.has(incident.id),
      ),
    )
    setActiveTask(data.activeTask || null)
    setHistoryTasks(data.historyTasks || [])
    setResponderStatus(data.activeTask ? "DISPATCHED" : "AVAILABLE")
  }, [responderId])

  useEffect(() => {
    if (sessionStatus === "unauthenticated") {
      router.replace("/login")
      return
    }
    if (sessionStatus === "authenticated" && session?.user?.role !== "responder") {
      router.replace("/map")
    }
  }, [router, session?.user?.role, sessionStatus])

  useEffect(() => {
    if (sessionStatus !== "authenticated" || session?.user?.role !== "responder" || !responderId) {
      return
    }

    let isCurrent = true
    const load = async () => {
      try {
        await refreshDashboard()
        if (isCurrent) setError("")
      } catch (loadError) {
        console.error("[Dashboard] Unable to load responder tasks:", loadError)
        if (isCurrent) setError(loadError.message || "Unable to load your dashboard.")
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }

    void load()
    const intervalId = setInterval(() => {
      void load()
    }, 30000)

    return () => {
      isCurrent = false
      clearInterval(intervalId)
    }
  }, [refreshDashboard, responderId, session?.user?.role, sessionStatus])

  const handleAccept = async (incidentId) => {
    setBusyIncidentId(incidentId)
    setError("")
    setNotice("")
    try {
      const result = await acceptIncident(incidentId)
      if (result?.error) throw new Error(result.error)
      const acceptedIncident = liveRequests.find((incident) => incident.id === incidentId)
      setActiveTask(
        acceptedIncident
          ? { ...acceptedIncident, status: "ASSIGNED" }
          : result.assignment || null,
      )
      setLiveRequests((current) =>
        current.filter((incident) => incident.id !== incidentId),
      )
      setResponderStatus("DISPATCHED")
      await refreshDashboard()
      setNotice("Task accepted and added to your active assignment.")
    } catch (acceptError) {
      setError(
        acceptError.message?.includes("matching your team specialization")
          ? "You cannot accept tasks outside your registered category."
          : acceptError.message || "Unable to accept this task.",
      )
    } finally {
      setBusyIncidentId(null)
    }
  }

  const handleIgnore = (incidentId) => {
    ignoredIncidentIds.current.add(incidentId)
    setLiveRequests((current) => current.filter((incident) => incident.id !== incidentId))
  }

  const handleComplete = async (incidentId) => {
    if (!incidentId || !responderId) return
    setIsCompleting(true)
    setError("")
    setNotice("")
    try {
      const result = await completeSOSRequest(incidentId, responderId)
      if (result?.error) throw new Error(result.error)
      setActiveTask(null)
      setResponderStatus("AVAILABLE")
      setHistoryTab("completed")
      window.dispatchEvent(new Event("resqgrid:incidents-updated"))
      if (typeof BroadcastChannel !== "undefined") {
        const incidentChannel = new BroadcastChannel("resqgrid-incidents")
        incidentChannel.postMessage({ type: "incidents-updated" })
        incidentChannel.close()
      }
      await refreshDashboard()
      setNotice("Task marked as completed.")
    } catch (completionError) {
      setError(completionError.message || "Unable to complete this task.")
    } finally {
      setIsCompleting(false)
    }
  }

  if (
    sessionStatus === "loading" ||
    (sessionStatus === "authenticated" && session?.user?.role === "responder" && isLoading)
  ) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-950 px-4 text-sm text-slate-400">
        Loading responder dashboard...
      </main>
    )
  }

  if (sessionStatus !== "authenticated" || session?.user?.role !== "responder") return null

  const responderName = session.user.name || "Responder"
  const category = session.user.type || "General"
  const isAvailable = responderStatus === "AVAILABLE"

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-950 px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-6 shadow-xl sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Responder operations</p>
              <h1 className="mt-2 text-3xl font-bold text-white">{responderName}</h1>
            </div>
            <span className={`rounded-full border px-4 py-2 text-xs font-bold tracking-wide ${
              isAvailable
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-orange-500/40 bg-orange-500/10 text-orange-300"
            }`}>
              <span className={`mr-2 inline-block h-2 w-2 rounded-full ${isAvailable ? "bg-emerald-400" : "bg-orange-400"}`} />
              {responderStatus}
            </span>
          </div>
          <dl className="mt-7 grid gap-4 border-t border-slate-800 pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Category / type</dt>
              <dd className="mt-1 text-sm font-medium text-slate-200">{category}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Email</dt>
              <dd className="mt-1 text-sm font-medium text-slate-200">{session.user.email}</dd>
            </div>
          </dl>
        </header>

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {notice}
          </p>
        )}

        {!activeTask && (
          <section className="space-y-4">
            <SectionHeading
              label="Live tasks"
              title="Live Available Emergencies"
              description="Nearby unassigned requests that match your specialization."
              count={liveRequests.length}
            />
            {liveRequests.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {liveRequests.map((incident) => {
                  const urgency = String(incident.urgency || "MEDIUM").toUpperCase()
                  const busy = busyIncidentId === incident.id
                  const distance = incident.roadDistanceKm ?? incident.distance
                  const driveTime = incident.driveTimeMins ?? incident.duration
                  const distanceValue = Number(distance)
                  const driveTimeValue = Number(driveTime)
                  const distanceLabel =
                    distance != null &&
                    Number.isFinite(distanceValue) &&
                    distanceValue >= 0
                      ? `${distanceValue.toFixed(1)} km`
                      : "N/A"
                  let driveTimeLabel = "N/A"
                  if (
                    driveTime != null &&
                    Number.isFinite(driveTimeValue) &&
                    driveTimeValue >= 0
                  ) {
                    const roundedMinutes = Math.round(driveTimeValue)
                    driveTimeLabel =
                      driveTimeValue < 60
                        ? `${roundedMinutes} mins`
                        : `${Math.floor(roundedMinutes / 60)}h ${roundedMinutes % 60}m`
                  }
                  const rank = incident.rankIndex
                  const rankBadgeStyle =
                    rank === 1
                      ? "border-red-500 bg-red-900/60 text-red-300"
                      : rank === 2
                        ? "border-amber-500 bg-amber-900/60 text-amber-300"
                        : "border-slate-600 bg-slate-800 text-slate-300"
                  return (
                    <article key={incident.id} className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/80 p-5">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <span className={`rounded-lg border px-3 py-2 text-xs font-extrabold uppercase tracking-wide ${rankBadgeStyle}`}>
                          {incident.urgencyRankLabel || "PRIORITY 3 · STANDARD DISPATCH"}
                        </span>
                        <div className="flex gap-3 text-right text-xs">
                          <span className="text-slate-300">
                            <span className="block text-[10px] uppercase tracking-wide text-slate-500">Driving</span>
                            {distanceLabel}
                          </span>
                          <span className="text-slate-300">
                            <span className="block text-[10px] uppercase tracking-wide text-slate-500">ETA</span>
                            {driveTimeLabel}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-white">{incident.fullName || "Anonymous"}</h3>
                          <p className="mt-1 text-xs text-slate-500">{incident.id}</p>
                        </div>
                        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${urgencyStyles[urgency] || urgencyStyles.MEDIUM}`}>
                          {urgency}
                        </span>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="text-xs text-slate-500">Phone</dt>
                          <dd className="mt-1 text-slate-200">{incident.phone || "Not provided"}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">Category</dt>
                          <dd className="mt-1 text-slate-200">{incident.category || "Emergency"}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">OSRM road distance</dt>
                          <dd className="mt-1 text-slate-200">
                            {distanceLabel}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">Drive time</dt>
                          <dd className="mt-1 text-slate-200">
                            {driveTimeLabel}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-4 flex-1 border-t border-slate-800 pt-4 text-sm leading-relaxed text-slate-400">
                        {incident.description || "No description provided."}
                      </p>
                      <div className="mt-5 flex gap-3">
                        <button
                          type="button"
                          disabled={Boolean(busyIncidentId)}
                          onClick={() => handleAccept(incident.id)}
                          className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:cursor-wait disabled:opacity-60"
                        >
                          {busy ? "Accepting..." : "Accept"}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyIncidentId)}
                          onClick={() => handleIgnore(incident.id)}
                          className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:border-slate-500 hover:bg-slate-800 disabled:opacity-60"
                        >
                          Ignore
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 px-5 py-10 text-center text-sm text-slate-400">
                No nearby emergencies are currently available.
              </div>
            )}
          </section>
        )}

        {activeTask && (
          <section className="space-y-4">
            <SectionHeading
              label="Active assignment"
              title="Active Emergency Assignment"
              description="Your currently dispatched task."
            />
            {activeTask ? (
              <article className="rounded-2xl border-2 border-orange-500/50 bg-gradient-to-br from-red-950/50 via-slate-900 to-slate-950 p-6 shadow-xl shadow-red-950/20 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">Active response</p>
                    <h3 className="mt-2 text-2xl font-bold text-white">{activeTask.fullName || "Anonymous"}</h3>
                    <p className="mt-1 text-sm text-slate-400">{activeTask.category} · {activeTask.id}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-bold ${urgencyStyles[String(activeTask.urgency || "").toUpperCase()] || urgencyStyles.HIGH}`}>
                    {String(activeTask.urgency || "HIGH").toUpperCase()}
                  </span>
                </div>
                <dl className="mt-6 grid gap-5 border-t border-orange-500/20 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-xs text-slate-500">Victim phone</dt>
                    <dd className="mt-1 text-sm text-slate-100">{activeTask.phone || "Not provided"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Address</dt>
                    <dd className="mt-1 text-sm text-slate-100">{activeTask.address || "Address not provided"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Coordinates</dt>
                    <dd className="mt-1 font-mono text-sm text-slate-100">
                      {activeTask.location
                        ? `${Number(activeTask.location.lat).toFixed(5)}, ${Number(activeTask.location.lng).toFixed(5)}`
                        : "Location unavailable"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Dispatched</dt>
                    <dd className="mt-1 text-sm text-slate-100">
                      {formatTimestamp(activeTask.assignedAt || activeTask.updatedAt)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-5 border-t border-orange-500/20 pt-5 text-sm leading-relaxed text-slate-300">
                  {activeTask.description || "No description provided."}
                </p>
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={() => handleComplete(activeTask.id)}
                  className="mt-7 w-full rounded-lg bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
                >
                  {isCompleting ? "Completing..." : "Mark as Completed"}
                </button>
              </article>
            ) : (
              <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 px-5 py-8 text-center text-sm text-orange-200">
                Your profile is dispatched, but no active task was found.
              </div>
            )}
          </section>
        )}

        <section className="space-y-4">
          <SectionHeading
            label="Task history"
            title="History & Audit Log"
            description="Review ongoing assignments and completed responses."
          />
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
            <div className="flex border-b border-slate-800" role="tablist" aria-label="Task history">
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === "inProgress"}
                onClick={() => setHistoryTab("inProgress")}
                className={`px-5 py-3 text-sm font-semibold ${historyTab === "inProgress" ? "border-b-2 border-red-500 text-white" : "text-slate-400 hover:text-white"}`}
              >
                In Progress
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === "completed"}
                onClick={() => setHistoryTab("completed")}
                className={`px-5 py-3 text-sm font-semibold ${historyTab === "completed" ? "border-b-2 border-emerald-500 text-white" : "text-slate-400 hover:text-white"}`}
              >
                Completed History
              </button>
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              {historyTab === "inProgress" ? (
                activeTask ? (
                  <div className="rounded-lg border border-orange-500/20 bg-orange-500/5 p-4">
                    <p className="font-semibold text-slate-100">{activeTask.fullName || "Anonymous"} · {activeTask.category}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {activeTask.status} · Dispatched {formatTimestamp(activeTask.assignedAt || activeTask.updatedAt)}
                    </p>
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">No incidents are currently in progress.</p>
                )
              ) : historyTasks.length ? (
                historyTasks.map((task) => (
                  <article key={task.id} className="grid gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div>
                      <h3 className="font-semibold text-slate-100">{task.fullName || "Anonymous"}</h3>
                      <p className="mt-1 text-xs text-slate-500">{task.category || "Emergency"}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-xs text-slate-500">Completed</p>
                      <p className="mt-1 text-sm text-slate-300">
                        {formatTimestamp(task.completedAt || task.updatedAt)}
                      </p>
                    </div>
                  </article>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">Completed tasks will appear here.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
