'use client'

import { useState } from 'react'
import { createIncident } from '@/app/actions/incidentActions'

const categories = [
  { value: 'medical', label: 'Medical' },
  { value: 'water_rescue', label: 'Boat & Water Rescue' },
  { value: 'food_water', label: 'Food & Water' },
  { value: 'shelter', label: 'Shelter' },
]
const urgencyLevels = ['CRITICAL', 'HIGH', 'MEDIUM']

export default function SosForm() {
  const [category, setCategory] = useState('medical')
  const [urgency, setUrgency] = useState('CRITICAL')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState({ lat: 12.832, lng: 80.141 })
  const [isLocating, setIsLocating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  const handleUseCurrentLocation = () => {
    setMessage({ type: '', text: '' })

    if (!navigator.geolocation) {
      setMessage({ type: 'error', text: 'GPS is not available in this browser.' })
      return
    }

    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ lat: coords.latitude, lng: coords.longitude })
        setIsLocating(false)
        setMessage({ type: 'success', text: 'Current location captured.' })
      },
      () => {
        setIsLocating(false)
        setMessage({ type: 'error', text: 'Unable to retrieve your location.' })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setMessage({ type: '', text: '' })

    const formData = new FormData()
    formData.set('category', category)
    formData.set('urgency', urgency)
    formData.set('description', description.trim())
    formData.set('lat', String(Number(location.lat)))
    formData.set('lng', String(Number(location.lng)))

    try {
      const result = await createIncident(formData)
      if (result?.error) {
        setMessage({ type: 'error', text: result.error })
        return
      }
      setMessage({ type: 'success', text: `SOS report submitted. Reference: ${result.id}` })
      setDescription('')
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Unable to submit SOS report.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClass = 'w-full rounded-lg border border-red-950/70 bg-slate-950/80 px-3 py-2.5 text-slate-100 outline-none transition-colors placeholder:text-slate-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/50'

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-xl space-y-6 rounded-2xl border border-red-500/30 bg-red-950/30 p-6 text-slate-100 shadow-2xl shadow-red-950/30 sm:p-8"
    >
      <div className="border-b border-red-500/20 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Emergency channel</p>
        <h2 className="mt-2 text-2xl font-bold text-white">Send an SOS report</h2>
        <p className="mt-2 text-sm text-red-100/70">Share the situation so responders can act quickly.</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-semibold">
          Emergency category
          <select className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        <label className="space-y-2 text-sm font-semibold">
          Urgency
          <select className={inputClass} value={urgency} onChange={(event) => setUrgency(event.target.value)}>
            {urgencyLevels.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>

      <label className="block space-y-2 text-sm font-semibold">
        What happened?
        <textarea
          className={`${inputClass} min-h-32 resize-y`}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe the emergency and the help needed"
          required
          rows="5"
        />
      </label>

      <div className="space-y-3 rounded-xl border border-red-500/20 bg-slate-950/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Report location</p>
            <p className="mt-1 text-xs text-slate-400">{location.lat.toFixed(5)}, {location.lng.toFixed(5)}</p>
          </div>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="rounded-lg border border-red-400/40 px-3 py-2 text-xs font-bold text-red-300 transition-colors hover:bg-red-500/10 disabled:cursor-wait disabled:opacity-60"
          >
            {isLocating ? 'Locating...' : 'Use current GPS'}
          </button>
        </div>
      </div>

      {message.text && (
        <p role="status" className={`rounded-lg border px-3 py-2 text-sm ${message.type === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-red-400/30 bg-red-500/10 text-red-200'}`}>
          {message.text}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-red-600 px-4 py-3.5 font-bold text-white shadow-lg shadow-red-950/40 transition-colors hover:bg-red-500 disabled:cursor-wait disabled:opacity-60"
      >
        {isSubmitting ? 'Submitting SOS...' : 'Submit SOS report'}
      </button>
    </form>
  )
}
