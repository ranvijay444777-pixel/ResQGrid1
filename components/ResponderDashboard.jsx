"use client"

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

function formatDate(value) {
  if (!value) return "Not available"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "Not available"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date)
}

function coordinatesFor(task) {
  const lat = task?.location?.lat ?? task?.geoLocation?.coordinates?.[1]
  const lng = task?.location?.lng ?? task?.geoLocation?.coordinates?.[0]
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return "Location unavailable"
  return `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`
}

function SectionHeading({ eyebrow, title, description, count }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-400">{eyebrow}</p>}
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

function TaskCard({ task, onAccept, onIgnore, busy }) {
  const urgency = String(task.urgency || "MEDIUM").toUpperCase()

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">{task.fullName || "Anonymous"}</h3>
          <p className="mt-1 text-xs text-slate-500">{task.id}</p>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${urgencyStyles[urgency] || urgencyStyles.MEDIUM}`}>
          {urgency}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Phone</dt>
          <dd className="mt-1 text-slate-200">{task.phone || "Not provided"}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Category</dt>
          <dd className="mt-1 text-slate-200">{task.category || "Emergency"}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Road distance</dt>
          <dd className="mt-1 text-slate-200">
            {Number.isFinite(task.roadDistanceKm) ? `${task.roadDistanceKm} km` : "Not available"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Drive time</dt>
          <dd className="mt-1 text-slate-200">
            {Number.isFinite(task.driveTimeMins) ? `${task.driveTimeMins} mins` : "Not available"}
          </dd>
        </div>
      </dl>
      <p className="mt-4 flex-1 border-t border-slate-800 pt-4 text-sm leading-relaxed text-slate-400">
        {task.description || "No description provided."}
      </p>
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => onAccept(task.id)}
          className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? "Accepting..." : "Accept Task"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onIgnore(task.id)}
          className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:bg-slate-800 disabled:opacity-60"
        >
          Ignore
        </button>
      </div>
    </article>
  )
}

function HistoryCard({ task }) {
  return (
    <article className="grid gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
      <div>
        <h3 className="font-semibold text-slate-100">{task.fullName || "Anonymous"}</h3>
        <p className="mt-1 text-xs text-slate-500">{task.category || "Emergency"}</p>
      </div>
      <div>
        <p className="text-xs text-slate-500">Completed</p>
        <p className="mt-1 text-sm text-slate-300">{formatDate(task.completedAt || task.updatedAt)}</p>
      </div>
      <div className="sm:text-right">
        <p className="text-xs text-slate-500">Final coordinates</p>
        <p className="mt-1 font-mono text-xs text-slate-300">{coordinatesFor(task)}</p>
      </div>
    </article>
  )
}

export default function ResponderDashboard({ responder, initialData }) {
  const [status, setStatus] = useState(responder.status)
  const [liveRequests, setLiveRequests] = useState(initialData.liveRequests)
  const [activeTask, setActiveTask] = useState(initialData.activeTask)
  const [historyTasks, setHistoryTasks] = useState(initialData.historyTasks)
  const [historyTab, setHistoryTab] = useState("inProgress")
  const [busyTaskId, setBusyTaskId] = useState(null)
  const [isCompleting, setIsCompleting] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const ignoredTaskIds = useRef(new Set())

  const refreshDashboard = useCallback(async () => {
    const nextData = await getResponderDashboardData(responder.id)
    setLiveRequests(nextData.liveRequests.filter((task) => !ignoredTaskIds.current.has(task.id)))
    setActiveTask(nextData.activeTask)
    setHistoryTasks(nextData.historyTasks)
    setStatus((currentStatus) => (
      nextData.activeTask ? "DISPATCHED" : currentStatus === "DISPATCHED" ? "AVAILABLE" : currentStatus
    ))
    return nextData
  }, [responder.id])

  useEffect(() => {
    const intervalId = setInterval(() => {
      refreshDashboard().catch((refreshError) => {
        console.error("[ResponderDashboard] Live refresh failed:", refreshError)
        setError("Unable to refresh live task data. Showing the last loaded information.")
      })
    }, 30000)

    return () => clearInterval(intervalId)
  }, [refreshDashboard])

  const handleAccept = async (incidentId) => {
    setBusyTaskId(incidentId)
    setError("")
    setNotice("")

    try {
      const result = await acceptIncident(incidentId)
      if (result?.error) throw new Error(result.error)
      setStatus("DISPATCHED")
      await refreshDashboard()
      setNotice("Task accepted and added to your active assignments.")
    } catch (acceptError) {
      setError(acceptError.message || "Unable to accept this task.")
    } finally {
      setBusyTaskId(null)
    }
  }

  const handleIgnore = (incidentId) => {
    ignoredTaskIds.current.add(incidentId)
    setLiveRequests((current) => current.filter((task) => task.id !== incidentId))
  }

  const handleComplete = async () => {
    if (!activeTask) return
    setIsCompleting(true)
    setError("")
    setNotice("")

    try {
      const result = await completeSOSRequest(activeTask.id, responder.id)
      if (result?.error) throw new Error(result.error)
      setActiveTask(null)
      setStatus("AVAILABLE")
      setHistoryTab("completed")
      window.dispatchEvent(new Event("resqgrid:incidents-updated"))
      const incidentChannel = new BroadcastChannel("resqgrid-incidents")
      incidentChannel.postMessage({ type: "incidents-updated" })
      incidentChannel.close()
      await refreshDashboard()
      setNotice("Task marked as completed.")
    } catch (completionError) {
      setError(completionError.message || "Unable to complete this task.")
    } finally {
      setIsCompleting(false)
    }
  }

  const isAvailable = status === "AVAILABLE"

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-950 px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-6 shadow-xl sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Responder operations</p>
              <h1 className="mt-2 text-3xl font-bold text-white">{responder.name}</h1>
              <p className="mt-2 text-sm text-slate-400">Your response feed, current assignment, and completed work.</p>
            </div>
            <span className={`rounded-full border px-4 py-2 text-xs font-bold tracking-wide ${
              isAvailable
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-orange-500/40 bg-orange-500/10 text-orange-300"
            }`}>
              <span className={`mr-2 inline-block h-2 w-2 rounded-full ${isAvailable ? "bg-emerald-400" : "bg-orange-400"}`} />
              {status}
            </span>
          </div>
          <dl className="mt-7 grid gap-4 border-t border-slate-800 pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Category / specialization</dt>
              <dd className="mt-1 text-sm font-medium text-slate-200">{responder.category}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Email</dt>
              <dd className="mt-1 text-sm font-medium text-slate-200">{responder.email}</dd>
            </div>
          </dl>
        </header>

        {(error || notice) && (
          <p
            role={error ? "alert" : "status"}
            className={`rounded-lg border px-4 py-3 text-sm ${
              error
                ? "border-red-500/30 bg-red-500/10 text-red-200"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
            }`}
          >
            {error || notice}
          </p>
        )}

        {isAvailable && (
          <section className="space-y-4">
            <SectionHeading
              eyebrow="Section A"
              title="Live Available Emergencies"
              description="Nearby unassigned tasks matched to your specialization."
              count={liveRequests.length}
            />
            {liveRequests.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {liveRequests.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onAccept={handleAccept}
                    onIgnore={handleIgnore}
                    busy={busyTaskId === task.id || Boolean(busyTaskId)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 px-5 py-10 text-center text-sm text-slate-400">
                No nearby emergencies are currently available for your specialization.
              </div>
            )}
          </section>
        )}

        {!isAvailable && (
          <section className="space-y-4">
            <SectionHeading
              eyebrow="Section B"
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
                <div className="mt-6 grid gap-5 border-t border-orange-500/20 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Victim phone</p>
                    <p className="mt-1 text-sm text-slate-100">{activeTask.phone || "Not provided"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Address</p>
                    <p className="mt-1 text-sm text-slate-100">{activeTask.address || "Address not provided"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Coordinates</p>
                    <p className="mt-1 font-mono text-sm text-slate-100">{coordinatesFor(activeTask)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Dispatched</p>
                    <p className="mt-1 text-sm text-slate-100">{formatDate(activeTask.assignedAt || activeTask.updatedAt)}</p>
                  </div>
                  {activeTask.medicalNotes && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">Medical notes</p>
                      <p className="mt-1 text-sm text-slate-100">{activeTask.medicalNotes}</p>
                    </div>
                  )}
                </div>
                <p className="mt-5 border-t border-orange-500/20 pt-5 text-sm leading-relaxed text-slate-300">
                  {activeTask.description || "No description provided."}
                </p>
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={handleComplete}
                  className="mt-7 w-full rounded-lg bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
                >
                  {isCompleting ? "Completing..." : "Mark as Completed"}
                </button>
              </article>
            ) : (
              <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 px-5 py-8 text-center text-sm text-orange-200">
                Your profile is marked as dispatched, but no active task was found. Refresh the page or contact an administrator.
              </div>
            )}
          </section>
        )}

        <section className="space-y-4">
          <SectionHeading
            eyebrow="Section C"
            title="Task History & Audit Log"
            description="Review your in-progress work and completed responses."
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
                      {activeTask.status} · Dispatched {formatDate(activeTask.assignedAt || activeTask.updatedAt)}
                    </p>
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">No incidents are currently in progress.</p>
                )
              ) : historyTasks.length ? (
                historyTasks.map((task) => <HistoryCard key={task.id} task={task} />)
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
