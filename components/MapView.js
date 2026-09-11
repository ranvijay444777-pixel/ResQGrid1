"use client"
import { memo, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import L from 'leaflet'
import { ChevronDown, ChevronUp } from 'lucide-react'
import {
    MapContainer,
    Marker,
    Popup,
    TileLayer,
    useMap,
    useMapEvents,
} from 'react-leaflet'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
    iconRetinaUrl: markerIcon2x,
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
})

const urgencyStyles = {
    CRITICAL: 'bg-red-500/20 text-red-300 ring-red-500/30',
    HIGH: 'bg-orange-500/20 text-orange-300 ring-orange-500/30',
    MEDIUM: 'bg-yellow-500/20 text-yellow-300 ring-yellow-500/30',
}

const markerColors = {
    CRITICAL: '#EF4444',
    HIGH: '#F97316',
    MEDIUM: '#EAB308',
    IN_PROGRESS: '#10B981',
    COMPLETED: '#3B82F6',
    SHELTER: '#3B82F6',
}

const statusMarkerColors = {
    UNASSIGNED: '#EF4444',
    ASSIGNED: '#10B981',
    RESOLVED: '#3B82F6',
}

function createCustomIcon(urgency, status) {
    const normalizedStatus = String(status ?? '').toUpperCase()
    const normalizedUrgency = String(urgency ?? '').toUpperCase()
    const color = statusMarkerColors[normalizedStatus]
        ?? (normalizedStatus === 'ACCEPTED' || normalizedStatus === 'IN_PROGRESS'
            ? statusMarkerColors.ASSIGNED
            : normalizedStatus === 'COMPLETED' || normalizedStatus === 'SHELTER'
                ? statusMarkerColors.RESOLVED
                : markerColors[normalizedUrgency] ?? statusMarkerColors.UNASSIGNED)
    const haloClass = normalizedStatus === 'ASSIGNED' || normalizedStatus === 'ACCEPTED' || normalizedStatus === 'IN_PROGRESS'
        ? 'map-pin-halo-accepted'
        : normalizedStatus === 'RESOLVED' || normalizedStatus === 'COMPLETED' || normalizedStatus === 'SHELTER'
            ? 'map-pin-halo-shelter'
            : 'map-pin-halo-priority'

    return L.divIcon({
        className: 'custom-map-pin',
        html: `<div class="map-pin-wrapper"><span class="map-pin-halo ${haloClass}"></span><svg xmlns="http://www.w3.org/2000/svg" width="38" height="48" viewBox="0 0 38 48" aria-hidden="true">
            <path d="M19 1C9.06 1 1 9.06 1 19c0 13.5 18 27 18 27s18-13.5 18-27C37 9.06 28.94 1 19 1Z" fill="${color}" stroke="#fff" stroke-width="2"/>
            <circle cx="19" cy="19" r="6" fill="#0f172a" stroke="#fff" stroke-width="2"/>
        </svg></div>`,
        iconSize: [38, 48],
        iconAnchor: [19, 46],
        popupAnchor: [0, -46],
    })
}

function getUrgencyColor(urgency) {
    return {
        CRITICAL: '#ef4444',
        HIGH: '#f97316',
        MEDIUM: '#eab308',
        LOW: '#3b82f6',
    }[String(urgency ?? '').toUpperCase()] ?? '#3b82f6'
}

function createRequestIcon(urgency, status) {
    const normalizedStatus = String(status ?? '').toUpperCase()
    const shouldPulse = normalizedStatus === 'PENDING' || normalizedStatus === 'UNASSIGNED' || normalizedStatus === ''
    const waveColor = getUrgencyColor(urgency)
    const waves = shouldPulse
        ? `<span class="pulse-wave" style="width:32px;height:32px;left:3px;top:7px;background-color:${waveColor};opacity:0.35"></span><span class="pulse-wave" style="width:32px;height:32px;left:3px;top:7px;background-color:${waveColor};opacity:0.35;animation-delay:1s"></span>`
        : ''

    return L.divIcon({
        className: 'custom-map-pin',
        html: `<div class="map-pin-wrapper" style="position:relative;width:38px;height:48px">${waves}<span style="position:relative;z-index:1">${createCustomIcon(urgency, status).options.html.match(/<svg[\s\S]*<\/svg>/)?.[0] ?? ''}</span></div>`,
        iconSize: [38, 48],
        iconAnchor: [19, 46],
        popupAnchor: [0, -46],
    })
}

function getCoordinates(item) {
    const geoJsonCoordinates = item.location?.coordinates
    if (Array.isArray(geoJsonCoordinates) && geoJsonCoordinates.length >= 2) {
        return { lat: Number(geoJsonCoordinates[1]), lng: Number(geoJsonCoordinates[0]) }
    }

    return {
        lat: Number(item.location?.lat ?? item.lat),
        lng: Number(item.location?.lng ?? item.lng),
    }
}

// Fixed: Added 'bg-transparent border-0' to clear default Leaflet box styles and fixed popup anchor
const responderIcon = L.divIcon({
    className: 'responder-black-pin bg-transparent border-0',
    html: `<div style="background-color: #020617; border: 2px solid #38bdf8; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 10px rgba(0,0,0,0.8);"><div style="width: 8px; height: 8px; background-color: #38bdf8; border-radius: 50%;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
})

const legendItems = [
    { key: 'critical', symbol: '🔴', label: 'Critical Priority', color: markerColors.CRITICAL },
    { key: 'high', symbol: '🟠', label: 'High Priority', color: markerColors.HIGH },
    { key: 'medium', symbol: '🟡', label: 'Medium Priority', color: markerColors.MEDIUM },
    { key: 'accepted', symbol: '🟢', label: 'Task Accepted (In Progress)', color: markerColors.IN_PROGRESS },
    { key: 'shelter', symbol: '🔵', label: 'Completed / Shelter Location', color: markerColors.COMPLETED },
]

function RequestPopup({ request, onAcceptTask }) {
    const urgencyClass = urgencyStyles[request.urgency] ?? 'bg-slate-700 text-slate-300 ring-slate-600'

    return (
        <div className="min-w-56 space-y-3 bg-slate-900 p-1 text-sm text-slate-300">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="font-semibold text-slate-100">{request.title || request.fullName || 'Emergency Request'}</p>
                    <p className="text-xs text-slate-400">{request.category || 'General'}</p>
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ring-1 ${urgencyClass}`}>
                    {request.urgency}
                </span>
            </div>
            <dl className="space-y-1 text-xs">
                <div className="flex justify-between gap-4">
                    <dt className="text-slate-400">Requester</dt>
                    <dd className="text-right font-medium text-slate-100">{request.fullName || request.name || 'Anonymous'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                    <dt className="text-slate-400">Phone</dt>
                    <dd className="text-right font-medium text-slate-100">{request.phone || request.contactPhone || 'No phone provided'}</dd>
                </div>
            </dl>
            <p className="border-t border-slate-700 pt-2 text-xs leading-relaxed text-slate-400">
                {request.description}
            </p>
            <p className="text-xs font-semibold" style={{ color: statusMarkerColors[String(request.status ?? 'UNASSIGNED').toUpperCase()] ?? '#94a3b8' }}>
                Status: {request.status || 'UNASSIGNED'}
            </p>
            {(request.status === 'ASSIGNED' || request.status === 'RESOLVED') && request.assignedResponderName && (
                <p className="text-xs text-slate-400">Responder: {request.assignedResponderName} ({request.assignedResponderId})</p>
            )}
            {(request.status === 'UNASSIGNED' || request.status === 'PENDING') && (
                <button
                    type="button"
                    className="w-full rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20"
                    onClick={() => onAcceptTask(request.id)}
                >
                    Accept Rescue Task
                </button>
            )}
        </div>
    )
}

function ResponderPopup({ responder }) {
    const displayName = responder.username || responder.fullName || 'Responder'
    const phone = responder.phone || responder.contactPhone

    return (
        <div className="min-w-48 space-y-2 bg-slate-900 p-1 text-sm text-slate-300">
            <div>
                <p className="font-semibold text-slate-100">{displayName}</p>
                <p className="text-xs text-slate-400">{responder.teamType || 'Responder'}</p>
            </div>
            {phone && (
                <dl className="space-y-1 text-xs">
                    <div className="flex justify-between gap-4">
                        <dt className="text-slate-400">Phone</dt>
                        <dd className="text-right font-medium text-slate-100">{phone}</dd>
                    </div>
                </dl>
            )}
        </div>
    )
}

function FlyToSelected({ selectedRequest, markerRefs }) {
    const map = useMap()

    useEffect(() => {
        if (!selectedRequest) return

        const { lat, lng } = getCoordinates(selectedRequest)

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
        map.flyTo([lat, lng], 16, { duration: 1.5 })
        markerRefs.current[selectedRequest.id]?.openPopup()
    }, [map, markerRefs, selectedRequest])

    return null
}

function MapScrollGuard() {
    useMapEvents({
        wheel: (event) => event.originalEvent.stopPropagation(),
    })

    return null
}

function MapBounds({ requests, responders }) {
    const map = useMap()
    const points = [
        ...requests.map((request) => {
            const { lat, lng } = getCoordinates(request)
            return [lat, lng]
        }),
        ...responders.map((responder) => {
            const { lat, lng } = getCoordinates(responder)
            return [lat, lng]
        }),
    ]
    const boundsKey = points.map(([lat, lng]) => `${lat}:${lng}`).join('|')

    useEffect(() => {
        const validPoints = points
            .map(([lat, lng]) => [Number(lat), Number(lng)])
            .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0)

        if (validPoints.length > 0) {
            map.fitBounds(L.latLngBounds(validPoints), { padding: [40, 40], maxZoom: 15 })
        }
        // Refit when a location is added or changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [boundsKey, map])

    return null
}

FlyToSelected.propTypes = {
    selectedRequest: PropTypes.shape({
        id: PropTypes.string.isRequired,
        lat: PropTypes.number,
        lng: PropTypes.number,
        location: PropTypes.shape({
            lat: PropTypes.number,
            lng: PropTypes.number,
        }),
    }),
    markerRefs: PropTypes.shape({ current: PropTypes.object }).isRequired,
}

RequestPopup.propTypes = {
    request: PropTypes.shape({
        id: PropTypes.string.isRequired,
        requesterName: PropTypes.string,
        fullName: PropTypes.string,
        name: PropTypes.string,
        title: PropTypes.string,
        phone: PropTypes.string,
        contactPhone: PropTypes.string,
        category: PropTypes.string,
        urgency: PropTypes.string,
        status: PropTypes.string,
        description: PropTypes.string,
            assignedResponderId: PropTypes.string,
            assignedResponderName: PropTypes.string,
    }).isRequired,
    onAcceptTask: PropTypes.func.isRequired,
        onSelectRequest: PropTypes.func.isRequired,
}

ResponderPopup.propTypes = {
    responder: PropTypes.shape({
        username: PropTypes.string,
        fullName: PropTypes.string,
        phone: PropTypes.string,
        contactPhone: PropTypes.string,
        teamType: PropTypes.string,
    }).isRequired,
}

function MapView({ requests = [], responders = [], selectedRequestId, onAcceptTask, onSelectRequest, camps = [] }) {
    const markerRefs = useRef({})
    const [activeLegendKeys, setActiveLegendKeys] = useState(() => new Set(legendItems.map((item) => item.key)))
    const [isLegendExpanded, setIsLegendExpanded] = useState(true)
    const isLegendActive = (key) => activeLegendKeys.has(key)
    const toggleLegendKey = (key) => {
        setActiveLegendKeys((currentKeys) => {
            const nextKeys = new Set(currentKeys)
            if (nextKeys.has(key)) nextKeys.delete(key)
            else nextKeys.add(key)
            return nextKeys
        })
    }
    const visibleRequests = requests.filter((request) => isLegendActive(getLegendKey(request.urgency, request.status)))
    const validVisibleRequests = visibleRequests.filter((request) => {
        const { lat, lng } = getCoordinates(request)

        return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0
    })

    // Fixed: Handles both flat lat/lng properties and nested location objects safely
    const validResponders = responders.filter((responder) => {
        const lat = Number(responder.location?.lat ?? responder.lat)
        const lng = Number(responder.location?.lng ?? responder.lng)

        return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0
    })

    const visibleCamps = isLegendActive('shelter') ? camps : []
    const selectedRequest = validVisibleRequests.find((request) => request.id === selectedRequestId) ?? null

    return (
        <div className="relative h-full w-full overflow-hidden">
            <MapContainer
                center={[12.7890, 80.2210]}
                zoom={13}
                className="h-full min-h-[28rem] w-full"
                scrollWheelZoom
            >
                <MapScrollGuard />
                <MapBounds requests={validVisibleRequests} responders={validResponders} />
                <FlyToSelected selectedRequest={selectedRequest} markerRefs={markerRefs} />
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {validVisibleRequests.map((request) => {
                    const { lat, lng } = getCoordinates(request)

                    return (
                        <Marker
                            key={request.id}
                            position={[lat, lng]}
                            icon={createRequestIcon(request.urgency, request.status)}
                            eventHandlers={{ click: () => onSelectRequest(request.id) }}
                            ref={(marker) => {
                                if (marker) markerRefs.current[request.id] = marker
                                else delete markerRefs.current[request.id]
                            }}
                        >
                            <Popup>
                                <RequestPopup request={request} onAcceptTask={onAcceptTask} />
                            </Popup>
                        </Marker>
                    )
                })}

                {validResponders.map((responder, index) => {
                    const lat = Number(responder.location?.lat ?? responder.lat)
                    const lng = Number(responder.location?.lng ?? responder.lng)

                    return (
                        <Marker
                            key={`responder-${responder.id ?? responder.username ?? index}`}
                            position={[lat, lng]}
                            icon={responderIcon}
                        >
                            <Popup>
                                <ResponderPopup responder={responder} />
                            </Popup>
                        </Marker>
                    )
                })}

                {visibleCamps.map((camp) => (
                    <Marker
                        key={camp.id}
                        position={[camp.location.lat, camp.location.lng]}
                        icon={createCustomIcon('SHELTER', 'SHELTER')}
                    >
                        <Popup>
                            <div className="min-w-48 bg-slate-900 p-1 text-sm text-slate-300">
                                <p className="font-semibold text-slate-100">{camp.name}</p>
                                <p className="mt-1 text-xs text-slate-400">
                                    {camp.occupiedBeds} of {camp.totalBeds} beds occupied
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>

            <div className="absolute bottom-5 left-5 z-[1000] rounded-xl border border-slate-700/60 bg-slate-900/90 p-3 shadow-2xl backdrop-blur-md">
                <button type="button" className="flex w-full items-center justify-between gap-8 text-left" onClick={() => setIsLegendExpanded((expanded) => !expanded)} aria-expanded={isLegendExpanded}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Incident priority</span>
                    {isLegendExpanded ? <ChevronDown size={15} className="text-slate-500" aria-label="Collapse legend" /> : <ChevronUp size={15} className="text-slate-500" aria-label="Expand legend" />}
                </button>
                {isLegendExpanded && <div className="mt-2 grid grid-cols-1 gap-y-1">
                    {legendItems.map((item) => (
                        <button key={item.label} type="button" className={`flex items-center gap-2.5 py-1 text-left text-xs transition-opacity ${isLegendActive(item.key) ? 'text-slate-300' : 'text-slate-600 opacity-60'}`} onClick={() => toggleLegendKey(item.key)} aria-pressed={isLegendActive(item.key)}>
                            <span aria-hidden="true">{item.symbol}</span>
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>}
            </div>
        </div>
    )
}

function getLegendKey(urgency, status) {
    const normalizedStatus = String(status ?? '').toUpperCase()
    if (normalizedStatus === 'ASSIGNED' || normalizedStatus === 'ACCEPTED' || normalizedStatus === 'IN_PROGRESS') return 'accepted'
    if (normalizedStatus === 'COMPLETED' || normalizedStatus === 'SHELTER') return 'shelter'
    const normalizedUrgency = String(urgency ?? '').toLowerCase()
    return ['critical', 'high', 'medium'].includes(normalizedUrgency) ? normalizedUrgency : 'high'
}

MapView.propTypes = {
    requests: PropTypes.arrayOf(PropTypes.object).isRequired,
    camps: PropTypes.arrayOf(PropTypes.object).isRequired,
    onAcceptTask: PropTypes.func.isRequired,
    selectedRequestId: PropTypes.string,
    responders: PropTypes.arrayOf(PropTypes.object),
}

export default memo(MapView)