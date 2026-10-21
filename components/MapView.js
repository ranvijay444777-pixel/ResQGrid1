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
import 'leaflet/dist/leaflet.css'

const urgencyStyles = {
    LOW: 'bg-yellow-500/20 text-yellow-300 ring-yellow-500/30',
    CRITICAL: 'bg-red-100/20 text-red-100 ring-red-200/10',
    HIGH: 'bg-orange-500/20 text-orange-300 ring-orange-500/30',
    MEDIUM: 'bg-yellow-500/20 text-yellow-300 ring-yellow-500/30',
}

const markerColors = {
    LOW: '#EAB308',
    CRITICAL: '#EF4444',
    HIGH: '#F97316',
    MEDIUM: '#EAB308',
    COMPLETED: '#3B82F6',
    SHELTER: '#3B82F6',
    ASSIGNED: '#22C55E',
    IN_PROGRESS: '#22C55E',
}

function getCoordinateKey(lat, lng) {
    if (lat === null || lat === undefined || lat === '' || lng === null || lng === undefined || lng === '') {
        return null
    }
    const latitude = Number(lat)
    const longitude = Number(lng)
    return Number.isFinite(latitude) && Number.isFinite(longitude)
        ? `${latitude},${longitude}`
        : null
}

function getMarkerTheme(incident) {
    const status = String(incident?.status || '').toUpperCase()
    const urgency = String(incident?.urgency || '').toUpperCase()
    console.log('Map Marker Data:', {
        id: incident?._id ?? incident?.id,
        status: incident?.status,
        urgency: incident?.urgency,
        isAssigned: incident?.isAssigned,
    })

    if (status === 'IN_PROGRESS' || (incident?.isAssigned === true && status !== 'UNASSIGNED')) {
        return {
            fill: '#22C55E',
            glow: 'rgba(34, 197, 94, 0.7)',
            speed: '2s',
        }
    }

    if (urgency === 'CRITICAL') {
        return {
            fill: '#EF4444',
            glow: 'rgba(239, 68, 68, 0.75)',
            isCritical: true,
            speed: '1s',
        }
    }

    if (urgency === 'HIGH') {
        return {
            fill: '#F97316',
            glow: 'rgba(249, 115, 22, 0.7)',
            speed: '1.6s',
        }
    }

    return {
        fill: '#EAB308',
        glow: 'rgba(234, 179, 8, 0.65)',
        speed: '2.2s',
    }
}

function createIncidentIcon(incident) {
    const style = getMarkerTheme(incident)
    return L.divIcon({
        className: 'bg-transparent border-0',
        html: `<style>
            @keyframes sonarWave {
                0% { transform: scale(0.8); opacity: 0.9; }
                50% { opacity: 0.5; }
                100% { transform: scale(2.2); opacity: 0; }
            }
            .sonar-wave {
                position: absolute;
                top: 7px;
                left: 10px;
                width: 40px;
                height: 40px;
                background-color: ${style.glow};
                border-radius: 50%;
                animation: sonarWave ${style.speed} infinite ease-out;
                pointer-events: none;
            }
            @media (prefers-reduced-motion: reduce) {
                .sonar-wave { animation: none; }
            }
        </style><div style="position:relative;width:60px;height:60px;z-index:1000;overflow:visible"><span class="sonar-wave"></span><svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 38 48" aria-hidden="true" style="position:absolute;top:4px;left:12px;z-index:1;display:block;filter:drop-shadow(0px 0px 14px ${style.glow})">
            <path d="M19 1C9.06 1 1 9.06 1 19c0 13.5 18 27 18 27s18-13.5 18-27C37 9.06 28.94 1 19 1Z" fill="${style.fill}" stroke="#FFFFFF" stroke-width="2.5"/><circle cx="19" cy="19" r="6" fill="none" stroke="#FFFFFF" stroke-width="2"/><circle cx="19" cy="19" r="2.5" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1"/>
        </svg></div>`,
        iconSize: [60, 60],
        iconAnchor: [30, 50],
        popupAnchor: [0, -50],
    })
}

function isVisibleIncidentStatus(status) {
    return ['PENDING', 'UNASSIGNED', 'ASSIGNED', 'IN_PROGRESS'].includes(String(status ?? '').toUpperCase())
}

function createResponderIcon() {
    return L.divIcon({
        className: 'leaflet-data-marker custom-responder-node bg-transparent border-0',
        html: '<div class="responder-node-shell"><span class="responder-node-core"></span></div>',
        iconSize: [25, 25],
        iconAnchor: [12.5, 12.5],
        popupAnchor: [0, -12.5],
    })
}

const legendItems = [
    { key: 'low', symbol: '🟡', label: 'Low Priority', color: markerColors.LOW },
    { key: 'critical', symbol: '🔴', label: 'Critical Priority', color: markerColors.CRITICAL },
    { key: 'high', symbol: '🟠', label: 'High Priority', color: markerColors.HIGH },
    { key: 'medium', symbol: '🟡', label: 'Medium Priority', color: markerColors.MEDIUM },
    { key: 'accepted', symbol: '🟢', label: 'Assigned / In Progress', color: markerColors.ASSIGNED },
    { key: 'shelter', symbol: '🔵', label: 'Completed / Shelter Location', color: markerColors.COMPLETED },
]

function RequestPopup({ request, onAcceptTask, acceptingRequestId }) {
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
            {request.assignedResponderName && (
                <p className="text-xs font-medium text-emerald-400">Assigned to {request.assignedResponderName}</p>
            )}
            {(request.status === 'UNASSIGNED' || request.status === 'PENDING') && (
                <button
                    type="button"
                    disabled={Boolean(acceptingRequestId)}
                    className="w-full rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20 disabled:cursor-wait disabled:opacity-60"
                    onClick={() => { void onAcceptTask(request.id) }}
                >
                    {acceptingRequestId === request.id ? 'Accepting...' : 'Accept Rescue Task'}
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

        const lat = Number(selectedRequest.location?.lat ?? selectedRequest.lat)
        const lng = Number(selectedRequest.location?.lng ?? selectedRequest.lng)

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

function MapBounds({ requests, responders, activeIncidentLocations }) {
    const map = useMap()
    const points = [
        ...requests.map((request) => [request.location?.lat ?? request.lat, request.location?.lng ?? request.lng]),
        ...responders.map((responder) => [responder.location?.lat ?? responder.lat, responder.location?.lng ?? responder.lng]),
        ...activeIncidentLocations.map((incident) => [incident.location?.lat ?? incident.lat, incident.location?.lng ?? incident.lng]),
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
    }).isRequired,
    onAcceptTask: PropTypes.func.isRequired,
    acceptingRequestId: PropTypes.string,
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

function MapView({ requests = [], allRequests = requests, responders = [], activeIncidentLocations = [], selectedRequestId, onAcceptTask, acceptingRequestId, camps = [] }) {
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
    const visibleRequests = requests.filter((request) => (
        isVisibleIncidentStatus(request.status) &&
        isLegendActive(getLegendKey(request.urgency, request.status))
    ))
    const validVisibleRequests = visibleRequests.filter((request) => {
        const lat = request.location?.lat ?? request.lat
        const lng = request.location?.lng ?? request.lng

        return getCoordinateKey(lat, lng) !== null
    })
    const liveRequestIds = new Set(visibleRequests.map((request) => request.id))
    const visibleActiveIncidentLocations = activeIncidentLocations
        .filter((incident) => incident.id && liveRequestIds.has(incident.id))
    const activeIncidentCoordinates = new Set(
        visibleActiveIncidentLocations
            .map((request) => getCoordinateKey(request.location?.lat ?? request.lat, request.location?.lng ?? request.lng))
            .filter(Boolean),
    )

    // Fixed: Handles both flat lat/lng properties and nested location objects safely
    const validResponders = responders.filter((responder) => {
        const lat = Number(responder.location?.lat ?? responder.lat)
        const lng = Number(responder.location?.lng ?? responder.lng)

        return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0
    })

    const visibleCamps = isLegendActive('shelter') ? camps : []
    const selectedRequest = validVisibleRequests.find((request) => request.id === selectedRequestId) ?? null

    const activeIncidentGroups = new Map()
    visibleActiveIncidentLocations.forEach((incident) => {
        const latitude = incident.location?.lat ?? incident.lat
        const longitude = incident.location?.lng ?? incident.lng
        const coordinateKey = getCoordinateKey(latitude, longitude)
        if (!coordinateKey) return

        if (!activeIncidentGroups.has(coordinateKey)) {
            activeIncidentGroups.set(coordinateKey, {
                coordinateKey,
                lat: Number(latitude),
                lng: Number(longitude),
                incidents: [],
            })
        }
        activeIncidentGroups.get(coordinateKey).incidents.push(incident)
    })

    const requestMarkerGroups = []
    const activeRequestGroups = new Map()
    validVisibleRequests.forEach((request, index) => {
        const lat = Number(request.location?.lat ?? request.lat)
        const lng = Number(request.location?.lng ?? request.lng)
        const coordinateKey = getCoordinateKey(lat, lng)

        if (activeIncidentCoordinates.has(coordinateKey)) {
            if (!activeRequestGroups.has(coordinateKey)) {
                activeRequestGroups.set(coordinateKey, {
                    key: `active-${coordinateKey}`,
                    coordinateKey,
                    lat,
                    lng,
                    requests: [],
                })
            }
            activeRequestGroups.get(coordinateKey).requests.push(request)
            return
        }

        requestMarkerGroups.push({
            key: request.id ?? `request-${index}`,
            coordinateKey,
            lat,
            lng,
            requests: [request],
        })
    })
    requestMarkerGroups.push(...activeRequestGroups.values())

    const representedCoordinates = new Set([
        ...requestMarkerGroups.map((group) => group.coordinateKey),
        ...validResponders.map((responder) => getCoordinateKey(responder.location?.lat ?? responder.lat, responder.location?.lng ?? responder.lng)),
        ...visibleCamps.map((camp) => getCoordinateKey(camp.location?.lat, camp.location?.lng)),
    ].filter(Boolean))
    const unrepresentedActiveIncidents = [...activeIncidentGroups.values()]
        .filter((group) => !representedCoordinates.has(group.coordinateKey))
    const incidentMarkerGroups = [
        ...requestMarkerGroups,
        ...unrepresentedActiveIncidents.map((group) => ({
            ...group,
            key: `active-incident-${group.coordinateKey}`,
            requests: [],
        })),
    ]

    return (
        <div className="relative h-full w-full overflow-hidden">
            <MapContainer
                center={[12.7890, 80.2210]}
                zoom={13}
                className="h-full min-h-[28rem] w-full"
                scrollWheelZoom
            >
                <MapScrollGuard />
                <MapBounds activeIncidentLocations={visibleActiveIncidentLocations} requests={validVisibleRequests} responders={validResponders} />
                <FlyToSelected selectedRequest={selectedRequest} markerRefs={markerRefs} />
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {incidentMarkerGroups.map((group) => {
                    const markerSources = [...group.requests, ...(group.incidents ?? [])]
                    const isActiveAssignment = markerSources.some((incident) => {
                        const status = String(incident.status ?? '').toUpperCase()
                        return status === 'IN_PROGRESS' ||
                            (incident.isAssigned === true && status !== 'UNASSIGNED')
                    })
                    const representative = group.requests[0] ?? group.incidents[0]
                    const urgency = group.requests[0]?.urgency ?? representative?.urgency ?? 'MEDIUM'
                    const status = isActiveAssignment
                        ? (markerSources.some((incident) => String(incident.status ?? '').toUpperCase() === 'IN_PROGRESS')
                            ? 'IN_PROGRESS'
                            : representative?.status ?? group.requests[0]?.status ?? 'ASSIGNED')
                        : group.requests[0]?.status ?? representative?.status ?? 'PENDING'
                    const markerIncident = {
                        ...representative,
                        urgency,
                        status,
                        isAssigned: isActiveAssignment,
                    }
                    const markerIdentity = markerSources
                        .map((incident) => `${incident._id ?? incident.id ?? group.key}-${incident.status ?? ''}-${incident.urgency ?? ''}`)
                        .join('|') || `${group.key}-${status}-${urgency}`

                    return (
                    <Marker
                        key={markerIdentity}
                        position={[group.lat, group.lng]}
                        icon={createIncidentIcon(markerIncident)}
                        ref={(marker) => {
                            group.requests.forEach((request) => {
                                if (marker) markerRefs.current[request.id] = marker
                                else delete markerRefs.current[request.id]
                            })
                        }}
                    >
                        <Popup>
                            <div className="space-y-3">
                                {group.requests.length
                                    ? group.requests.map((request) => (
                                        <RequestPopup key={request.id} request={request} onAcceptTask={onAcceptTask} acceptingRequestId={acceptingRequestId} />
                                    ))
                                    : group.incidents.map((incident, index) => {
                                        const request = allRequests.find((item) => item.id === incident.id && isVisibleIncidentStatus(item.status))
                                        return request
                                            ? (
                                                <RequestPopup
                                                    key={incident.id}
                                                    request={request}
                                                    onAcceptTask={onAcceptTask}
                                                    acceptingRequestId={acceptingRequestId}
                                                />
                                            )
                                            : (
                                                <p key={incident.id ?? index} className="text-xs">
                                                    Active incident: {incident.id || `${group.lat.toFixed(5)}, ${group.lng.toFixed(5)}`}
                                                </p>
                                            )
                                    })}
                            </div>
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
                            icon={createResponderIcon()}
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
                        icon={createIncidentIcon({ urgency: 'MEDIUM', status: 'SHELTER' })}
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
                    <div className="flex items-center gap-2.5 py-1 text-xs text-slate-300">
                        <span className="active-incident-legend-dot" aria-hidden="true" />
                        <span>Active Incident</span>
                    </div>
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
    return String(urgency ?? '').toLowerCase()
}

MapView.propTypes = {
    requests: PropTypes.arrayOf(PropTypes.object).isRequired,
    allRequests: PropTypes.arrayOf(PropTypes.object),
    activeIncidentLocations: PropTypes.arrayOf(PropTypes.object),
    camps: PropTypes.arrayOf(PropTypes.object).isRequired,
    onAcceptTask: PropTypes.func.isRequired,
    acceptingRequestId: PropTypes.string,
    selectedRequestId: PropTypes.string,
    responders: PropTypes.arrayOf(PropTypes.object),
}

export default memo(MapView)