'use client'

const urgencyStyles = {
  CRITICAL: 'border-red-500/30 bg-red-500/10 text-red-300',
  HIGH: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  MEDIUM: 'border-yellow-500/30 bg-yellow-500/10 text-yellow-300',
}

export default function IncidentList({ incidents = [] }) {
  if (incidents.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-5 py-10 text-center text-sm text-gray-500">
        No active emergency requests
      </div>
    )
  }

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      {incidents.map((incident) => (
        <article key={incident.id} className="rounded-xl border border-gray-800 bg-gray-950/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-gray-100">{incident.title || incident.fullName || 'Emergency Request'}</h3>
              <p className="mt-1 text-xs text-gray-500">{incident.id}</p>
            </div>
            {incident.urgency && (
              <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${urgencyStyles[incident.urgency] || 'border-gray-700 bg-gray-800 text-gray-300'}`}>
                {incident.urgency}
              </span>
            )}
          </div>
          <div className="mt-3 space-y-1 text-sm text-gray-400">
            <p>Requester: {incident.fullName || incident.name || 'Anonymous'}</p>
            <p>Phone: {incident.phone || incident.contactPhone || 'No phone provided'}</p>
            {incident.description && <p className="pt-1 leading-relaxed">{incident.description}</p>}
          </div>
          <p className="mt-3 text-xs text-gray-600">
            {Number(incident.lat).toFixed(5)}, {Number(incident.lng).toFixed(5)}
          </p>
        </article>
      ))}
    </div>
  )
}
