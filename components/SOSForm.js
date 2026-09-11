"use client"
import { useState } from 'react'
import PropTypes from 'prop-types'
import { MapPin } from 'lucide-react'
import { createIncident } from '@/app/actions/incidentActions'

const categories = [
	{ value: 'medical', label: 'Medical' },
	{ value: 'water_rescue', label: 'Boat & Water Rescue' },
	{ value: 'food_water', label: 'Food & Water' },
	{ value: 'shelter', label: 'Shelter' },
]
const urgencyLevels = ['CRITICAL', 'HIGH', 'MEDIUM']

function SOSForm({ onSubmitSuccess = () => {} }) {
	const [fullName, setFullName] = useState('')
	const [phone, setPhone] = useState('')
	const [category, setCategory] = useState('medical')
	const [urgency, setUrgency] = useState('HIGH')
	const [description, setDescription] = useState('')
	const [location, setLocation] = useState({ lat: null, lng: null })
	const [locationMessage, setLocationMessage] = useState('')
	const [errors, setErrors] = useState({})
	const [loading, setLoading] = useState(false)

	const handleUseCurrentLocation = () => {
		setLocationMessage('')

		if (!navigator.geolocation) {
			setLocationMessage('GPS is not available in this browser.')
			return
		}

		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				setLocation({ lat: coords.latitude, lng: coords.longitude })
				setErrors((currentErrors) => ({ ...currentErrors, location: '' }))
			},
			() => setLocationMessage('Unable to retrieve your location. Please allow GPS access and try again.'),
			{ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
		)
	}

	const handleSubmit = async (event) => {
		event.preventDefault()

		const nextErrors = {}
		if (!fullName.trim()) nextErrors.fullName = 'Enter your full name.'
		if (!phone.trim()) nextErrors.phone = 'Enter a phone number.'
		if (!category) nextErrors.category = 'Select a request category.'
		if (!urgency) nextErrors.urgency = 'Select an urgency level.'
		if (!description.trim()) nextErrors.description = 'Describe the emergency.'
		if (location.lat === null || location.lng === null) {
			nextErrors.location = 'Use GPS location before submitting.'
		}

		setErrors(nextErrors)
		if (Object.keys(nextErrors).length > 0) return

		setLoading(true)

		const data = {
			id: `REQ-${Date.now()}`,
			requesterName: fullName.trim(),
			phone: phone.trim(),
			category,
			urgency,
			description: description.trim(),
			location: {
				lat: Number(location.lat),
				lng: Number(location.lng),
			},
			status: 'UNASSIGNED',
			timestamp: new Date().toISOString(),
		}

		try {
			const formData = new FormData()
			formData.set('fullName', data.requesterName)
			formData.set('phone', data.phone)
			formData.set('category', data.category)
			formData.set('urgency', data.urgency)
			formData.set('description', data.description)
			formData.set('lat', String(Number(data.location.lat)))
			formData.set('lng', String(Number(data.location.lng)))

			console.log('[SOSForm] Submitting payload:', formData)
			const result = await createIncident(formData)
			console.log('[SOSForm] Server Action Result:', result)
			if (result?.error) {
				setLocationMessage(result.error)
				return
			}

			setFullName('')
			setPhone('')
			setCategory('medical')
			setUrgency('HIGH')
			setDescription('')
			setLocation({ lat: null, lng: null })
			setLocationMessage('')
			setErrors({})

			await onSubmitSuccess?.({ ...data, id: result.id })
		} catch (error) {
			setLocationMessage(error.message || 'Unable to submit emergency request.')
		} finally {
			setLoading(false)
		}
	}

	const inputClass = 'w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-slate-100 outline-none transition-colors placeholder:text-slate-500 focus:border-red-500'

	return (
		<form
			className="mx-auto max-w-xl space-y-6 rounded-xl border border-slate-800 bg-slate-900/90 p-8 text-slate-100 shadow-2xl shadow-black/20 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-slate-950 to-slate-950"
			onSubmit={handleSubmit}
			noValidate
		>
			<div>
				<p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Emergency intake</p>
				<h2 className="mt-2 text-xl font-semibold text-slate-100">Submit SOS Request</h2>
				<p className="mt-1 text-sm text-slate-400">Share your emergency details with nearby responders.</p>
			</div>

			<div className="grid gap-5 sm:grid-cols-2">
				<label className="space-y-2 text-sm font-medium">
					Full Name
					<input
						className={inputClass}
						value={fullName}
						onChange={(event) => setFullName(event.target.value)}
						placeholder="Enter your name"
						autoComplete="name"
					/>
					{errors.fullName && <span className="block text-xs text-red-400">{errors.fullName}</span>}
				</label>

				<label className="space-y-2 text-sm font-medium">
					Phone Number
					<input
						className={inputClass}
						value={phone}
						onChange={(event) => setPhone(event.target.value)}
						placeholder="Enter your phone number"
						type="tel"
						autoComplete="tel"
					/>
					{errors.phone && <span className="block text-xs text-red-400">{errors.phone}</span>}
				</label>

				<label className="space-y-2 text-sm font-medium">
					Emergency Category
					<select className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
						{categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
					</select>
				</label>

				<label className="space-y-2 text-sm font-medium">
					Urgency
					<select className={inputClass} value={urgency} onChange={(event) => setUrgency(event.target.value)}>
						{urgencyLevels.map((option) => <option key={option}>{option}</option>)}
					</select>
				</label>
			</div>

			<label className="block space-y-2 text-sm font-medium">
				Description
				<textarea
					className={`${inputClass} min-h-28 resize-y`}
					value={description}
					onChange={(event) => setDescription(event.target.value)}
					placeholder="Describe what help you need"
					rows="4"
				/>
				{errors.description && <span className="block text-xs text-red-400">{errors.description}</span>}
			</label>

			<div className="space-y-2">
				<button
					type="button"
					className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/20"
					onClick={handleUseCurrentLocation}
				>
					<MapPin size={18} aria-hidden="true" />
					Use Current GPS Location
				</button>
				{location.lat !== null && location.lng !== null && (
					<p className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-center text-xs text-emerald-400">
						Location captured: {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
					</p>
				)}
				{locationMessage && <p className="text-xs text-red-400">{locationMessage}</p>}
				{errors.location && <p className="text-xs text-red-400">{errors.location}</p>}
			</div>

			<button type="submit" disabled={loading} className="w-full rounded-lg bg-red-600 px-4 py-3 font-semibold text-white shadow-lg shadow-red-600/20 transition-colors hover:bg-red-700 disabled:cursor-wait disabled:opacity-60">
				{loading ? 'Submitting Emergency Request...' : 'Submit Emergency Request'}
			</button>
		</form>
	)
}

SOSForm.propTypes = {
	onSubmitSuccess: PropTypes.func,
}

export default SOSForm