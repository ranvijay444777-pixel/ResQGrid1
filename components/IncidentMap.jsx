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

const incidentStatusColors = {
  UNASSIGNED: '#dc2626',
  ASSIGNED: '#16a34a',
  RESOLVED: '#2563eb',
}

function createIncidentIcon(status) {
  const color = incidentStatusColors[String(status ?? 'UNASSIGNED').toUpperCase()] ?? incidentStatusColors.UNASSIGNED

  return L.divIcon({
    className: 'incident-map-marker',
    html: `<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:${color};box-shadow:0 2px 8px rgba(0,0,0,.45)"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -9],
  })
}

const responderIcon = L.divIcon({
  className: 'responder-map-marker',
  html: '<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:#2563eb;box-shadow:0 2px 8px rgba(0,0,0,.45)"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -9],
})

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
          <Marker key={incident.id} position={[Number(incident.lat), Number(incident.lng)]} icon={createIncidentIcon(incident.status)}>
            <Popup>
              <div className="space-y-1 text-sm">
                  <p><strong>Request:</strong> {incident.title || incident.fullName || 'Emergency Request'}</p>
                  <p><strong>Requester:</strong> {incident.fullName || incident.name || 'Anonymous'}</p>
                  <p><strong>Phone:</strong> {incident.phone || incident.contactPhone || 'No phone provided'}</p>
                  <p><strong>Category:</strong> {incident.category || 'General'}</p>
                <p><strong>Urgency:</strong> {incident.urgency}</p>
                <p><strong>Status:</strong> {incident.status || 'UNASSIGNED'}</p>
                {(incident.status === 'ASSIGNED' || incident.status === 'RESOLVED') && (
                  <p><strong>Responder:</strong> {incident.assignedResponderName || incident.assignedResponderId || 'Unknown'}</p>
                )}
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
            <Marker key={responder.id} position={[lat, lng]} icon={responderIcon}>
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
