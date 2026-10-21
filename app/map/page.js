"use client"
import { useRef, useState } from 'react'
import { Check, Filter, Search } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import { acceptIncident } from '@/app/actions/incidentActions'
import { getResponders as getMongoResponders } from '@/app/actions/userActions'
const MapView = dynamic(() => import('@/components/MapView.js'), { ssr: false })

const categories = [
	{ value: 'medical', label: 'Medical' },
	{ value: 'water_rescue', label: 'Water Rescue' },
	{ value: 'food_water', label: 'Food & Water' },
	{ value: 'shelter', label: 'Shelter' },
]
const categoryKeys = categories.map(({ value }) => value)
const urgencyStyles = {
	CRITICAL: 'border-red-500/30 bg-red-500/10 text-red-400',
	HIGH: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
	MEDIUM: 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400',
}
const statusStyles = {
	PENDING: 'border-slate-700 bg-slate-800 text-slate-400',
	UNASSIGNED: 'border-slate-700 bg-slate-800 text-slate-400',
	ACCEPTED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
	IN_PROGRESS: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
	COMPLETED: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
}

function ResponderMap() {
	const [requests, setRequests] = useState([])
	const [activeIncidentLocations, setActiveIncidentLocations] = useState([])
	const [responders, setResponders] = useState([])
	const [acceptingRequestId, setAcceptingRequestId] = useState(null)
	const [acceptError, setAcceptError] = useState('')
	const refreshSequence = useRef(0)
	const acceptanceInFlight = useRef(false)
	const [camps] = useState([])
	const [selectedRequestId, setSelectedRequestId] = useState(null)
	const [searchQuery, setSearchQuery] = useState('')
	const [selectedCategories, setSelectedCategories] = useState(categoryKeys)

	useEffect(() => {
		let isCurrent = true

		const loadRequests = async () => {
			const sequence = ++refreshSequence.current
			try {
				const [incidentResponse, nextResponders] = await Promise.all([
					fetch('/api/incidents', { cache: 'no-store' }),
					getMongoResponders(),
				])
				const incidentPayload = await incidentResponse.json()
				if (!incidentResponse.ok) {
					throw new Error(incidentPayload.error || `Incident API failed (${incidentResponse.status})`)
				}
				if (!Array.isArray(incidentPayload.incidents) || !Array.isArray(incidentPayload.activeIncidents)) {
					throw new Error('Incident API returned an invalid response.')
				}

				if (isCurrent && sequence === refreshSequence.current && !acceptanceInFlight.current) {
					setRequests(incidentPayload.incidents)
					setActiveIncidentLocations(incidentPayload.activeIncidents)
					setResponders(nextResponders)
				}
			} catch (error) {
				console.error('[ResponderMap] Unable to refresh map data:', error)
			}
		}

		loadRequests()
		const handleIncidentUpdates = () => {
			void loadRequests()
		}
		window.addEventListener('resqgrid:incidents-updated', handleIncidentUpdates)

		const incidentChannel = typeof BroadcastChannel === 'undefined'
			? null
			: new BroadcastChannel('resqgrid-incidents')
		if (incidentChannel) {
			incidentChannel.addEventListener('message', handleIncidentUpdates)
		}

		const intervalId = setInterval(loadRequests, 5000)

		return () => {
			isCurrent = false
			clearInterval(intervalId)
			window.removeEventListener('resqgrid:incidents-updated', handleIncidentUpdates)
			incidentChannel?.removeEventListener('message', handleIncidentUpdates)
			incidentChannel?.close()
		}
	}, [])

	const handleAcceptTask = async (id) => {
		if (!id || acceptingRequestId) return
		setAcceptError('')
		setAcceptingRequestId(id)
		acceptanceInFlight.current = true
		refreshSequence.current += 1

		try {
			const result = await acceptIncident(id)
			if (result?.error) {
				setAcceptError(result.error)
				return false
			}

			setRequests((currentRequests) => currentRequests.map((request) => (
				request.id === id
					? {
						...request,
						status: result.assignment.incidentStatus,
						assignedResponderId: result.assignment.responderId,
						assignedResponderName: result.assignment.responderName,
					}
					: request
			)))
			return true
		} catch (error) {
			console.error('[ResponderMap] Task acceptance failed:', error)
			setAcceptError('Unable to accept this task right now. Please try again.')
			return false
		} finally {
			acceptanceInFlight.current = false
			refreshSequence.current += 1
			setAcceptingRequestId(null)
		}
	}

	const toggleCategory = (category) => {
		setSelectedCategories((currentCategories) => (
			currentCategories.includes(category)
				? currentCategories.filter((item) => item !== category)
				: [...currentCategories, category]
		))
	}

	const visibleRequests = requests.filter((request) => {
		const category = request.category || 'General Emergency'
		const searchText = `${request.id || ''} ${category} ${request.requesterName || ''} ${request.phone || ''} ${request.description || ''}`.toLowerCase()
		return searchText.includes(searchQuery.toLowerCase().trim()) && selectedCategories.includes(category)
	})
	return (
		<main className="grid min-h-[calc(100vh-4rem)] grid-cols-1 bg-slate-950 lg:grid-cols-[16rem_minmax(0,1fr)_24rem]">
			<aside className="border-b border-slate-800 bg-slate-900/90 p-4 lg:border-b-0 lg:border-r">
				<div className="flex items-center gap-2 text-slate-100">
					<Filter size={16} aria-hidden="true" />
					<h1 className="text-sm font-semibold">Filter requests</h1>
				</div>
				<p className="mt-1 text-xs text-slate-500">{visibleRequests.length} of {requests.length} requests shown</p>
				<div className="mt-5 space-y-1">
					{categories.map(({ value: category, label }) => {
						const checked = selectedCategories.includes(category)
							const count = requests.filter((request) => (request.category || 'General Emergency') === category).length
						return (
							<label key={category} className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-xs text-slate-300 hover:bg-slate-800">
								<span className="flex items-center gap-2">
									<input type="checkbox" className="h-3.5 w-3.5 accent-red-500" checked={checked} onChange={() => toggleCategory(category)} />
									{label}
								</span>
								<span className="text-slate-500">{count}</span>
							</label>
						)
					})}
				</div>
				<div className="mt-8 border-t border-slate-800 pt-4">
					<p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Map status</p>
					<p className="mt-2 flex items-center gap-2 text-xs text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Live connection</p>
				</div>
			</aside>

			<section className="min-h-[32rem] min-w-0 bg-slate-950 p-3">
				<div className="h-full min-h-[32rem] overflow-hidden border border-slate-800 bg-slate-900">
					{acceptError && <p role="alert" className="mb-3 border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{acceptError}</p>}
					<MapView activeIncidentLocations={activeIncidentLocations} allRequests={requests} acceptingRequestId={acceptingRequestId} camps={camps} onAcceptTask={handleAcceptTask} requests={visibleRequests} responders={responders} selectedRequestId={selectedRequestId} />
				</div>
			</section>

			<aside className="flex min-h-0 flex-col border-t border-slate-800 bg-slate-900/90 p-4 lg:border-l lg:border-t-0">
				<div className="border-b border-slate-800 pb-4">
					<h2 className="text-base font-semibold text-slate-100">Request details</h2>
					<p className="mt-1 text-xs text-slate-500">Select an incident to locate it on the map.</p>
					<label className="relative mt-3 block">
						<Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} aria-hidden="true" />
						<span className="sr-only">Search requests</span>
						<input className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 pl-9 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-slate-500" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search requests" />
					</label>
				</div>
				<div className="sidebar-scroll min-h-0 flex-1 space-y-3 overflow-y-auto py-4">
					{visibleRequests.map((request) => {
						const isSelected = selectedRequestId === request.id
						return (
							<article key={request.id} className={`cursor-pointer space-y-3 rounded-md border p-4 transition-colors ${isSelected ? 'border-red-500 bg-slate-800' : 'border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-900'}`} onClick={() => setSelectedRequestId(request.id)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedRequestId(request.id) }}>
								<div className="flex items-start justify-between gap-2">
									<div><p className="font-semibold text-slate-100">{request.id || 'Unknown request'}</p><p className="mt-1 text-xs text-slate-500">{request.category || 'General Emergency'}</p></div>
									<span className={`rounded-full border px-2 py-1 text-[10px] font-semibold ${statusStyles[request.status || 'PENDING'] ?? urgencyStyles[request.urgency || 'HIGH']}`}>
										{(request.status || 'PENDING') === 'PENDING' ? (request.urgency || 'HIGH') : (request.status || 'PENDING').replace('_', ' ')}
									</span>
								</div>
								<div className="space-y-1 text-xs"><p className="text-slate-300">{request.requesterName || request.fullName || 'Anonymous requester'}</p><p className="text-slate-500">{request.phone || 'No phone number provided'}</p>{request.assignedResponderName && <p className="text-emerald-400">Assigned to {request.assignedResponderName}</p>}</div>
								<p className="text-xs leading-relaxed text-slate-400">{request.description || ''}</p>
								{(request.status || 'PENDING') === 'PENDING' || (request.status || 'PENDING') === 'UNASSIGNED' ? <button type="button" disabled={Boolean(acceptingRequestId)} className="w-full rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20 disabled:cursor-wait disabled:opacity-60" onClick={(event) => { event.stopPropagation(); setSelectedRequestId(request.id); void handleAcceptTask(request.id) }}>{acceptingRequestId === request.id ? 'Accepting...' : 'Accept Task'}</button> : <p className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold ${(request.status || 'PENDING') === 'COMPLETED' || (request.status || 'PENDING') === 'RESOLVED' ? 'border-sky-500/20 bg-sky-500/10 text-sky-400' : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'}`}><Check size={14} />{(request.status || 'PENDING') === 'COMPLETED' || (request.status || 'PENDING') === 'RESOLVED' ? 'Completed' : `Assigned${request.assignedResponderName ? ` to ${request.assignedResponderName}` : ''}`}</p>}
							</article>
						)
					})}
				</div>
			</aside>
		</main>
	)
}

export default ResponderMap