
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  TriangleAlert,
  Truck,
  Users,
} from "lucide-react";

import { clearAllIncidents } from "@/app/actions/incidentActions";
import { getAdminIncidents } from "@/app/actions/adminIncidentActions";
import { getRegisteredResponderCount } from "@/app/actions/responderActions";

function normalizeStatus(status) {
  return String(status || "PENDING").trim().toUpperCase();
}

function isResolved(task) {
  return ["COMPLETED", "RESOLVED"].includes(normalizeStatus(task.status));
}

function getTaskId(task) {
  return task.id || String(task._id || "");
}

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function AdminConsole() {
  const router = useRouter();

  const [incidents, setIncidents] = useState([]);
  const [responderCount, setResponderCount] = useState(0);
  const [taskFilter, setTaskFilter] = useState("pending");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isClearing, setIsClearing] = useState(false);
  const [clearMessage, setClearMessage] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  // Both the initial load and manual refresh use the new MongoDB action.
  const loadData = useCallback(async (showLoading = false) => {
    if (showLoading) setIsLoading(true);

    try {
      const [nextIncidents, nextResponderCount] = await Promise.all([
        getAdminIncidents(),
        getRegisteredResponderCount(),
      ]);

      setIncidents(Array.isArray(nextIncidents) ? nextIncidents : []);
      setResponderCount(Number(nextResponderCount) || 0);
      setLastUpdated(new Date());
      setLoadError("");
    } catch (error) {
      console.error("Admin Console data loading failed:", error);

      setLoadError(
        error.message?.includes("Forbidden")
          ? "Root administrator access is required to view this data."
          : "Could not load the latest data. Please try refreshing."
      );
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    async function refreshData(showLoading = false) {
      if (showLoading) setIsLoading(true);

      try {
        // IMPORTANT: Read from MongoDB through the dedicated admin action.
        const [nextIncidents, nextResponderCount] = await Promise.all([
          getAdminIncidents(),
          getRegisteredResponderCount(),
        ]);

        if (!isCurrent) return;

        setIncidents(Array.isArray(nextIncidents) ? nextIncidents : []);
        setResponderCount(Number(nextResponderCount) || 0);
        setLastUpdated(new Date());
        setLoadError("");
      } catch (error) {
        if (!isCurrent) return;

        console.error("Admin Console data loading failed:", error);

        setLoadError(
          error.message?.includes("Forbidden")
            ? "Root administrator access is required to view this data."
            : "Could not load the latest data. Please try refreshing."
        );
      } finally {
        if (isCurrent && showLoading) setIsLoading(false);
      }
    }

    refreshData(true);

    const intervalId = setInterval(() => {
      refreshData(false);
    }, 5000);

    return () => {
      isCurrent = false;
      clearInterval(intervalId);
    };
  }, []);

  const pendingTasks = incidents.filter((task) => !isResolved(task));
  const resolvedTasks = incidents.filter(isResolved);

  const displayedTasks =
    taskFilter === "pending" ? pendingTasks : resolvedTasks;

  const criticalTasks = pendingTasks.filter(
    (task) =>
      String(task.urgency || task.severity || "").toUpperCase() ===
      "CRITICAL"
  );

  const metrics = [
    {
      label: "Pending Tasks",
      value: pendingTasks.length,
      description: "Awaiting resolution",
      icon: AlertCircle,
      color: "text-red-400",
      glow: "bg-red-500",
    },
    {
      label: "Critical Operations",
      value: criticalTasks.length,
      description: "Require priority response",
      icon: Truck,
      color: "text-orange-400",
      glow: "bg-orange-500",
    },
    {
      label: "Registered Responders",
      value: responderCount,
      description: "Responder accounts registered",
      icon: Users,
      color: "text-amber-400",
      glow: "bg-amber-500",
    },
  ];

  async function handleClearIncidents() {
    const confirmed = window.confirm(
      "Are you sure you want to permanently clear all incidents from MongoDB and Neo4j? Responders will be reset to AVAILABLE."
    );

    if (!confirmed) return;

    setIsClearing(true);
    setClearMessage("");

    try {
      await clearAllIncidents();

      setIncidents([]);
      setClearMessage("All incidents successfully cleared.");
      router.refresh();

      await loadData(false);
    } catch (error) {
      setClearMessage(
        error.message?.includes("Forbidden")
          ? "You do not have permission to clear incidents. Root administrator access is required."
          : error.message || "Unable to clear incidents. Please try again."
      );
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 p-4 text-slate-100 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-400">
              ResQGrid / Administration
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Command Center
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Monitor emergency tasks and registered responders.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              className={isLoading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </header>

        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {loadError}
          </div>
        )}

        <section
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Admin summary metrics"
        >
          {metrics.map(
            ({ label, value, description, icon: Icon, color, glow }) => (
              <article
                key={label}
                className="group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50 p-5 transition hover:bg-slate-900"
              >
                <span
                  className={`absolute inset-x-5 top-0 h-px ${glow} opacity-70`}
                />
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {label}
                    </p>
                    <p className="mt-3 text-4xl font-bold tabular-nums">
                      {value}
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      {description}
                    </p>
                  </div>
                  <span className="rounded-lg border border-slate-700 bg-slate-950 p-3">
                    <Icon size={22} className={color} aria-hidden="true" />
                  </span>
                </div>
              </article>
            )
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/40 shadow-lg">
          <div className="border-b border-slate-800 px-5 py-5 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Emergency Tasks</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Tasks loaded directly from MongoDB.
                </p>
              </div>
              <span className="text-xs text-slate-500">
                Auto-refreshes every 5 seconds
              </span>
            </div>

            <fieldset className="mt-5">
              <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Filter tasks
              </legend>
              <div className="flex flex-wrap gap-3">
                {[
                  {
                    value: "pending",
                    label: "Pending",
                    count: pendingTasks.length,
                    Icon: Clock3,
                    active:
                      "border-red-500/50 bg-red-500/10 text-red-200",
                    accent: "accent-red-500",
                  },
                  {
                    value: "resolved",
                    label: "Resolved",
                    count: resolvedTasks.length,
                    Icon: CheckCircle2,
                    active:
                      "border-emerald-500/50 bg-emerald-500/10 text-emerald-200",
                    accent: "accent-emerald-500",
                  },
                ].map((option) => {
                  const selected = taskFilter === option.value;
                  const Icon = option.Icon;

                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition ${
                        selected
                          ? option.active
                          : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-600"
                      }`}
                    >
                      <input
                        type="radio"
                        name="taskFilter"
                        value={option.value}
                        checked={selected}
                        onChange={() => setTaskFilter(option.value)}
                        className={`h-4 w-4 ${option.accent}`}
                      />
                      <Icon size={17} aria-hidden="true" />
                      <span className="text-sm font-semibold">
                        {option.label}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs tabular-nums">
                        {option.count}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="p-4 sm:p-6">
            {isLoading ? (
              <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-400">
                <RefreshCw size={18} className="animate-spin" />
                Loading tasks...
              </div>
            ) : displayedTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 px-4 py-14 text-center">
                {taskFilter === "pending" ? (
                  <CheckCircle2
                    size={30}
                    className="mx-auto text-emerald-400"
                  />
                ) : (
                  <Clock3 size={30} className="mx-auto text-slate-500" />
                )}
                <h3 className="mt-3 font-semibold text-slate-200">
                  {taskFilter === "pending"
                    ? "No pending tasks"
                    : "No resolved tasks yet"}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {taskFilter === "pending"
                    ? "There are no unresolved tasks in the current data."
                    : "Completed or resolved tasks will appear here."}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {displayedTasks.map((task, index) => {
                  const taskId = getTaskId(task) || `task-${index}`;
                  const resolved = isResolved(task);
                  const status = normalizeStatus(task.status);
                  const urgency = String(
                    task.urgency || task.severity || "UNSPECIFIED"
                  ).toUpperCase();

                  const lat =
                    task.location?.lat ??
                    task.location?.coordinates?.[1] ??
                    task.latitude ??
                    task.lat;

                  const lng =
                    task.location?.lng ??
                    task.location?.coordinates?.[0] ??
                    task.longitude ??
                    task.lng;

                  return (
                    <article
                      key={taskId}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 transition hover:border-slate-700"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                            {task.type || task.category || "Emergency task"}
                          </p>
                          <h3 className="mt-1 break-words text-base font-semibold text-slate-100">
                            {task.title ||
                              task.type ||
                              task.category ||
                              "Emergency request"}
                          </h3>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                            resolved
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : urgency === "CRITICAL"
                                ? "border-red-500/30 bg-red-500/10 text-red-300"
                                : urgency === "HIGH"
                                  ? "border-orange-500/30 bg-orange-500/10 text-orange-300"
                                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                          }`}
                        >
                          {resolved ? status : urgency}
                        </span>
                      </div>

                      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-400">
                        {task.description || "No description provided."}
                      </p>

                      <div className="mt-5 space-y-2 border-t border-slate-800 pt-4 text-xs">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-500">Task ID</span>
                          <span className="max-w-[70%] break-all text-right text-slate-300">
                            {taskId}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-500">Requester</span>
                          <span className="text-right text-slate-300">
                            {task.fullName ||
                              task.requesterName ||
                              task.victimName ||
                              "Unknown requester"}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-500">Status</span>
                          <span
                            className={
                              resolved
                                ? "font-semibold text-emerald-300"
                                : "font-semibold text-amber-300"
                            }
                          >
                            {status.replaceAll("_", " ")}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-500">Urgency</span>
                          <span className="text-right text-slate-300">
                            {urgency}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-500">Created</span>
                          <span className="text-right text-slate-300">
                            {formatDate(
                              task.createdAt ||
                                task.created_at ||
                                task.timestamp
                            )}
                          </span>
                        </div>
                        {task.completedAt && (
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="text-slate-500">Resolved</span>
                            <span className="text-right text-emerald-300">
                              {formatDate(task.completedAt)}
                            </span>
                          </div>
                        )}
                        {(lat != null || lng != null) && (
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="text-slate-500">Coordinates</span>
                            <span className="text-right text-slate-300">
                              {lat ?? "—"}, {lng ?? "—"}
                            </span>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {lastUpdated && (
              <p className="mt-5 text-right text-xs text-slate-500">
                Last updated: {lastUpdated.toLocaleTimeString()}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-red-500/30 bg-red-950/20 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 className="font-semibold text-red-200">
                Emergency Database Maintenance
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400">
                Permanently clear all emergency incidents from MongoDB and
                Neo4j and reset responders to AVAILABLE.
              </p>
              {clearMessage && (
                <p
                  role="status"
                  className={`mt-3 text-sm ${
                    clearMessage.startsWith("All incidents successfully")
                      ? "text-emerald-300"
                      : "text-red-300"
                  }`}
                >
                  {clearMessage}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleClearIncidents}
              disabled={isClearing}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60"
            >
              <TriangleAlert size={16} aria-hidden="true" />
              {isClearing ? "Clearing incidents..." : "Clear All Incidents"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

export default AdminConsole;