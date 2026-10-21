'use client'

import dynamic from 'next/dynamic'
import L from 'leaflet'
import { memo, useEffect } from 'react'
import { useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const MapContainer = dynamic(() => import('react-leaflet').then((module) => module.MapContainer), { ssr: false })
const TileLayer = dynamic(() => import('react-leaflet').then((module) => module.TileLayer), { ssr: false })
const Marker = dynamic(() => import('react-leaflet').then((module) => module.Marker), { ssr: false })
const Popup = dynamic(() => import('react-leaflet').then((module) => module.Popup), { ssr: false })

function getMarkerTheme(incident) {
  const status = String(incident.status ?? '').toUpperCase()
  if (status === 'IN_PROGRESS' || incident.isAssigned === true) {
    return {
      primary: '#22C55E',
      glow: 'rgba(34, 197, 94, 0.45)',
      pulseDuration: '2.5s',
      isAssigned: true,
    }
  }

  const urgency = String(incident.urgency ?? '').toUpperCase()
  if (urgency === 'CRITICAL') {
    return {
      primary: '#EF4444',
      glow: 'rgba(239, 68, 68, 0.8)',
      pulseDuration: '1.2s',
      isCritical: true,
    }
  }
  if (urgency === 'HIGH') {
    return { primary: '#F97316', glow: 'rgba(249, 115, 22, 0.7)', pulseDuration: '1.8s' }
  }
  return {
    primary: '#EAB308',
    glow: 'rgba(234, 179, 8, 0.6)',
    pulseDuration: '2.5s',
  }
}

function createIncidentIcon(incident) {
  const style = getMarkerTheme(incident)
  return L.divIcon({
    className: 'leaflet-data-marker bg-transparent border-0',
    html: `<style>
      @keyframes sonarWave {
        0% { opacity: 0.75; transform: translate(-50%, -50%) scale(0.65); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(3.2); }
      }
      .leaflet-data-marker .sonar-wave {
        position: absolute;
        top: 41%;
        left: 50%;
        width: 14px;
        height: 14px;
        border: 2px solid ${style.primary};
        border-radius: 50%;
        animation: sonarWave ${style.pulseDuration} ease-out infinite;
        pointer-events: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .leaflet-data-marker .sonar-wave { animation: none; }
      }
    </style><div style="position:relative;width:36px;height:46px;filter:drop-shadow(0px 0px 14px ${style.glow})"><span class="sonar-wave"></span><svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 38 48" aria-hidden="true" style="position:relative;display:block">
      <path d="M19 1C9.06 1 1 9.06 1 19c0 13.5 18 27 18 27s18-13.5 18-27C37 9.06 28.94 1 19 1Z" fill="${style.primary}" stroke="#FFFFFF" stroke-width="2.5"/><circle cx="19" cy="19" r="6" fill="none" stroke="#FFFFFF" stroke-width="2"/><circle cx="19" cy="19" r="2.5" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1"/>
    </svg></div>`,
    iconSize: [36, 46],
    iconAnchor: [18, 46],
    popupAnchor: [0, -46],
  })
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

function IncidentBounds({ incidents }) {
  const map = useMap()
  const incidentKey = `${incidents.length}:${incidents.map((incident) => incident.id).join('|')}`

  useEffect(() => {
    const bounds = new L.LatLngBounds()
    const validIncidents = incidents.filter((incident) => {
      const lat = Number(incident.lat)
      const lng = Number(incident.lng)
      return !Number.isNaN(lat) && !Number.isNaN(lng)
    })

    validIncidents.forEach((incident) => {
      bounds.extend([Number(incident.lat), Number(incident.lng)])
    })

    if (bounds.isValid()) map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 })
    // Bounds intentionally update only when the incident count or IDs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidentKey, map])

  return null
}

function IncidentMap({ incidents = [], responders = [] }) {
  const validIncidents = incidents.filter((incident) => (
    !Number.isNaN(Number(incident.lat)) && !Number.isNaN(Number(incident.lng))
  ))

  return (
    <div className="h-[32rem] w-full overflow-hidden rounded-xl border border-slate-800 lg:h-full">
      <MapContainer center={[12.832, 80.141]} zoom={13} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <IncidentBounds incidents={incidents} />
        {validIncidents.map((incident) => (
          <Marker key={incident.id} position={[Number(incident.lat), Number(incident.lng)]} icon={createIncidentIcon(incident)}>
            <Popup>
              <div className="space-y-1 text-sm">
                  <p><strong>Request:</strong> {incident.title || incident.fullName || 'Emergency Request'}</p>
                  <p><strong>Requester:</strong> {incident.fullName || incident.name || 'Anonymous'}</p>
                  <p><strong>Phone:</strong> {incident.phone || incident.contactPhone || 'No phone provided'}</p>
                  <p><strong>Category:</strong> {incident.category || 'General'}</p>
                <p><strong>Urgency:</strong> {incident.urgency}</p>
                <p><strong>Description:</strong> {incident.description}</p>
              </div>
            </Popup>
          </Marker>
        ))}
        {responders.map((responder) => {
          const lat = Number(responder.lat)
          const lng = Number(responder.lng)
          if (Number.isNaN(lat) || Number.isNaN(lng)) return null

          return (
            <Marker key={responder.id} position={[lat, lng]} icon={createResponderIcon()}>
              <Popup>
                <div className="space-y-1 text-sm">
                  <p><strong>Name:</strong> {responder.name}</p>
                  <p><strong>Vehicle type:</strong> {responder.type}</p>
                  <p><strong>Status:</strong> {responder.status}</p>
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}

export default memo(IncidentMap)
