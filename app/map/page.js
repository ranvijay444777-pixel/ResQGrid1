"use client"
import { useState } from 'react'
import { Check, Filter, Search } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import { getIncidents } from '@/app/actions/incidentActions'
import { getResponders as getMongoResponders } from '@/app/actions/userActions'
const MapView = dynamic(() => import('@/components/MapView.js'), { ssr: false })

const categories = [
	{ value: 'medical', label: 'Medical' },
	{ value: 'water_rescue', label: 'Boat & Water Rescue' },
	{ value: 'food_water', label: 'Food & Water' },
	{ value: 'shelter', label: 'Shelter' },
]
const urgencyStyles = {
	CRITICAL: 'border-red-500/30 bg-red-500/10 text-red-400',
	HIGH: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
	MEDIUM: 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400',
}
const statusStyles = {
	UNASSIGNED: 'border-red-500/30 bg-red-500/10 text-red-400',
	ASSIGNED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
	RESOLVED: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
	PENDING: 'border-red-500/30 bg-red-500/10 text-red-400',
	ACCEPTED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
	IN_PROGRESS: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
	COMPLETED: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
}

function ResponderMap() {
	const [requests, setRequests] = useState([])
	const [responders, setResponders] = useState([])
	const [camps] = useState([])
	const [selectedRequestId, setSelectedRequestId] = useState(null)
	const [searchQuery, setSearchQuery] = useState('')
	const [selectedCategories, setSelectedCategories] = useState(categories.map((category) => category.value))

	useEffect(() => {
		let isCurrent = true

		const loadRequests = async () => {
			const [incidents, nextResponders] = await Promise.all([getIncidents(), getMongoResponders()])
			if (isCurrent) {
				setRequests(incidents)
				setResponders(nextResponders)
			}
		}

		loadRequests()
		const intervalId = setInterval(loadRequests, 5000)

		return () => {
			isCurrent = false
			clearInterval(intervalId)
		}
	}, [])

	const handleAcceptTask = (id) => {
		setRequests((currentRequests) => currentRequests.map((request) => (
			request.id === id ? { ...request, status: 'ASSIGNED' } : request
		)))
	}

	const toggleCategory = (category) => {
		setSelectedCategories((currentCategories) => (
			currentCategories.includes(category)
				? currentCategories.filter((item) => item !== category)
				: [...currentCategories, category]
		))
	}

	const visibleRequests = requests.filter((request) => {
		const category = request.category || 'medical'
		const searchText = `${request.id || ''} ${category} ${request.requesterName || request.fullName || ''} ${request.phone || ''} ${request.description || ''}`.toLowerCase()
		const selectedCategory = selectedCategories.includes(category.toLowerCase())
		return searchText.includes(searchQuery.toLowerCase().trim()) && selectedCategory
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
					{categories.map((category) => {
						const checked = selectedCategories.includes(category.value)
							const count = requests.filter((request) => (request.category || 'medical').toLowerCase() === category.value).length
						return (
							<label key={category.value} className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-xs text-slate-300 hover:bg-slate-800">
								<span className="flex items-center gap-2">
									<input type="checkbox" className="h-3.5 w-3.5 accent-red-500" checked={checked} onChange={() => toggleCategory(category.value)} />
									{category.label}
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
								<MapView camps={camps} onAcceptTask={handleAcceptTask} onSelectRequest={setSelectedRequestId} requests={visibleRequests} responders={responders} selectedRequestId={selectedRequestId} />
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
									<div><p className="font-semibold text-slate-100">{request.id || 'Unknown request'}</p><p className="mt-1 text-xs text-slate-500">{request.category || 'medical'}</p></div>
											<span className={`rounded-full border px-2 py-1 text-[10px] font-semibold ${statusStyles[request.status || 'UNASSIGNED']}`}>
												{(request.status || 'UNASSIGNED').replace('_', ' ')}
									</span>
								</div>
										<div className="space-y-1 text-xs"><p className="text-slate-300">{request.requesterName || request.fullName || 'Anonymous requester'}</p><p className="text-slate-500">{request.phone || 'No phone number provided'}</p></div>
										{(request.status === 'ASSIGNED' || request.status === 'RESOLVED') && (
											<p className="text-xs font-medium text-slate-400">Responder: {request.assignedResponderName || request.assignedResponderId || 'Unknown'}</p>
										)}
								<p className="text-xs leading-relaxed text-slate-400">{request.description || ''}</p>
								{(request.status || 'UNASSIGNED') === 'UNASSIGNED' ? <button type="button" className="w-full rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20" onClick={(event) => { event.stopPropagation(); setSelectedRequestId(request.id); handleAcceptTask(request.id) }}>Accept Task</button> : <p className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold ${(request.status || 'UNASSIGNED') === 'RESOLVED' ? 'border-sky-500/20 bg-sky-500/10 text-sky-400' : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'}`}><Check size={14} />{(request.status || 'UNASSIGNED') === 'RESOLVED' ? 'Resolved' : 'Task assigned'}</p>}
							</article>
						)
					})}
				</div>
			</aside>
		</main>
	)
}

export default ResponderMap