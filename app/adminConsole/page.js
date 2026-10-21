"use client"
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
	AlertCircle,
	CheckCircle2,
	Droplets,
	Home,
	Package,
	Send,
	TriangleAlert,
	Truck,
	Users,
} from 'lucide-react'
import { useEffect } from 'react'
import {
	clearAllIncidents,
	getIncidents,
} from '@/app/actions/incidentActions'

function AdminConsole() {
	const router = useRouter()
	const [requestedSupplies, setRequestedSupplies] = useState([])
	const [dispatchedSupplies, setDispatchedSupplies] = useState([])
	const [incidents, setIncidents] = useState([])
	const [isClearing, setIsClearing] = useState(false)
	const [clearMessage, setClearMessage] = useState('')
	const activeRequests = incidents.filter((request) => request.status !== 'COMPLETED')
	const availableBeds = 0
	const activeVolunteers = 0

	useEffect(() => {
		let isCurrent = true

		const loadIncidents = async () => {
			const nextIncidents = await getIncidents()
			if (isCurrent) setIncidents(nextIncidents)
		}

		loadIncidents()
		const intervalId = setInterval(loadIncidents, 5000)

		return () => {
			isCurrent = false
			clearInterval(intervalId)
		}
	}, [])
	const metrics = [
		{ label: 'Active SOS Requests', value: activeRequests.length, trend: 'Current open incidents', icon: AlertCircle, accent: 'text-red-400', glow: 'bg-red-500' },
		{ label: 'Critical Operations', value: activeRequests.filter((request) => request.urgency === 'CRITICAL').length, trend: 'Requires priority response', icon: Truck, accent: 'text-orange-400', glow: 'bg-orange-400' },
		{ label: 'Active Responders', value: activeVolunteers, trend: 'Across active shelters', icon: Users, accent: 'text-amber-400', glow: 'bg-amber-400' },
		{ label: 'Shelter Beds Available', value: availableBeds, trend: 'Across listed shelters', icon: Home, accent: 'text-emerald-400', glow: 'bg-emerald-400' },
	]

	const handleRequestSupplies = (campId) => {
		setRequestedSupplies((currentRequests) => (
			currentRequests.includes(campId)
				? currentRequests.filter((id) => id !== campId)
				: [...currentRequests, campId]
		))
	}

	const handleDispatch = (campId, supply) => {
		const dispatchId = `${campId}-${supply}`
		setDispatchedSupplies((currentDispatches) => (
			currentDispatches.includes(dispatchId)
				? currentDispatches.filter((id) => id !== dispatchId)
				: [...currentDispatches, dispatchId]
		))
	}

	const handleClearIncidents = async () => {
		if (!window.confirm("Are you sure you want to permanently clear all incidents from MongoDB and Neo4j? Responders will be reset to AVAILABLE.")) {
			return
		}

		setIsClearing(true)
		setClearMessage('')
		try {
			await clearAllIncidents()
			setIncidents([])
			setClearMessage('All incidents successfully wiped from database and graph.')
			router.refresh()
		} catch (error) {
			setClearMessage(
				error.message?.includes('Forbidden')
					? "You don't have permission to clear incidents. Root administrator access is required."
					: error.message || 'Unable to clear incidents. Please try again.',
			)
		} finally {
			setIsClearing(false)
		}
	}

	return (
		<main className="min-h-screen bg-slate-950 p-4 text-slate-100 sm:p-6 lg:p-8">
			<div className="mx-auto max-w-7xl space-y-8">
				<header>
					<p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-400">Operations overview / 04</p>
					<h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Command Center</h1>
				</header>

				<section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Emergency summary metrics">
					{metrics.map(({ label, value, trend, icon: Icon, accent, glow }) => (
						<article key={label} className="group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900/40 p-5 shadow-lg shadow-black/20 transition-colors hover:bg-slate-900/80">
							<span className={`absolute inset-x-5 top-0 h-px ${glow} opacity-70`} />
							<span className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-0 blur-3xl transition-opacity group-hover:opacity-20 ${glow}`} />
							<div className="flex items-start justify-between gap-4">
								<div>
									<p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
									<p className="mt-3 text-4xl font-bold tabular-nums text-slate-100">{value}</p>
									<p className="mt-2 text-xs font-medium text-slate-400">{trend}</p>
								</div>
								<span className={`rounded-md border border-slate-700 bg-slate-950 p-3 ${accent}`}>
									<Icon className={accent} size={22} aria-hidden="true" />
								</span>
							</div>
						</article>
					))}
				</section>

				<section
					className="rounded-xl border border-red-500/30 bg-red-950/20 p-5 shadow-lg shadow-red-950/10 sm:p-6"
					aria-labelledby="database-maintenance-title"
				>
					<div className="flex flex-wrap items-center justify-between gap-5">
						<div>
							<h2 id="database-maintenance-title" className="text-lg font-semibold text-red-200">
								Emergency Database Maintenance
							</h2>
							<p className="mt-1 max-w-2xl text-sm text-slate-400">
								Clear all emergency incidents from MongoDB and Neo4j and reset responders to AVAILABLE.
							</p>
							{clearMessage && (
								<p
									className={`mt-3 text-sm ${clearMessage.startsWith('All incidents successfully') ? 'text-emerald-300' : 'text-red-300'}`}
									role={clearMessage.startsWith('All incidents successfully') ? 'status' : 'alert'}
								>
									{clearMessage}
								</p>
							)}
						</div>
						<button
							type="button"
							onClick={handleClearIncidents}
							disabled={isClearing}
							className="inline-flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-wait disabled:opacity-60"
						>
							<TriangleAlert size={16} aria-hidden="true" />
							{isClearing ? 'Clearing incidents...' : 'Clear All Incidents'}
						</button>
					</div>
				</section>

				<section className="overflow-hidden rounded-xl border border-white/5 bg-slate-900/40 shadow-lg shadow-black/20 backdrop-blur-md">
					<div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800 px-5 py-4 sm:px-6">
						<div>
						<h2 className="text-lg font-semibold text-slate-100">Relief Camp Inventory</h2>
						<p className="mt-1 text-sm text-slate-400">Monitor capacity and essential supplies across active shelters.</p>
						</div>
						<span className="text-xs font-medium uppercase tracking-wider text-slate-500">Live data grid</span>
					</div>
					<div className="overflow-x-auto">
						<table className="w-full min-w-[760px] text-left text-sm">
							<thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wide text-slate-500">
								<tr>
									<th className="px-5 py-4 font-semibold sm:px-6">Camp Name</th>
									<th className="px-5 py-4 font-semibold">Capacity</th>
									<th className="px-5 py-4 font-semibold">Water Stock</th>
									<th className="px-5 py-4 font-semibold">Food Packs</th>
									<th className="px-5 py-4 text-right font-semibold sm:px-6">Action</th>
								</tr>
							</thead>
							<tbody>
								{[].map((camp) => {
									const occupancy = Math.round((camp.occupiedBeds / camp.totalBeds) * 100)
									const isHighCapacity = occupancy > 80
									const suppliesRequested = requestedSupplies.includes(camp.id)
									const waterDispatched = dispatchedSupplies.includes(`${camp.id}-water`)
									const foodDispatched = dispatchedSupplies.includes(`${camp.id}-food`)
									const StatusIcon = isHighCapacity ? TriangleAlert : CheckCircle2

									return (
										<tr key={camp.id} className="group align-middle border-b border-slate-800/50 transition-colors hover:bg-slate-900/80">
											<td className="px-5 py-5 sm:px-6">
												<div className="flex items-center gap-2">
													<StatusIcon className={isHighCapacity ? 'text-red-400' : 'text-emerald-400'} size={16} aria-label={isHighCapacity ? 'Capacity warning' : 'Capacity normal'} />
													<p className="font-semibold text-slate-100">{camp.name}</p>
												</div>
												<p className="mt-1 text-xs text-slate-500">{camp.id}</p>
											</td>
											<td className="px-5 py-5">
												<div className="flex items-center justify-between gap-4 text-xs">
													<span className={isHighCapacity ? 'text-red-300' : 'text-slate-300'}>
														{camp.occupiedBeds} / {camp.totalBeds}
													</span>
													<span className={isHighCapacity ? 'font-semibold text-red-300' : 'text-slate-400'}>
														{occupancy}%
													</span>
												</div>
												<div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-slate-800">
													<div
														className={`h-full rounded-full transition-all duration-300 ${
															isHighCapacity ? 'bg-red-500' : 'bg-emerald-500'
														}`}
														style={{ width: `${Math.min(occupancy, 100)}%` }}
													/>
												</div>
											</td>
											<td className="px-5 py-5 text-slate-300">{camp.waterLiters.toLocaleString()} L</td>
											<td className="px-5 py-5 text-slate-300">{camp.foodPacks.toLocaleString()}</td>
											<td className="px-5 py-5 text-right sm:px-6">
												<div className="flex flex-wrap justify-end gap-2">
													<button
														type="button"
														aria-label={`${waterDispatched ? 'Cancel' : 'Dispatch'} water to ${camp.name}`}
														className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition-all ${
															waterDispatched
																? 'border-sky-500/50 bg-sky-500/10 text-sky-300'
																: 'border-slate-700 text-slate-400 hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-300'
														}`}
														onClick={() => handleDispatch(camp.id, 'water')}
													>
														<Droplets size={14} aria-hidden="true" />
														{waterDispatched ? 'Water sent' : 'Water'}
													</button>
													<button
														type="button"
														aria-label={`${foodDispatched ? 'Cancel' : 'Dispatch'} food to ${camp.name}`}
														className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition-all ${
															foodDispatched
																? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
																: 'border-slate-700 text-slate-400 hover:border-amber-500/50 hover:bg-amber-500/10 hover:text-amber-300'
														}`}
														onClick={() => handleDispatch(camp.id, 'food')}
													>
														<Package size={14} aria-hidden="true" />
														{foodDispatched ? 'Food sent' : 'Food'}
													</button>
													<button
														type="button"
														aria-label={`${suppliesRequested ? 'Cancel' : 'Request'} supplies for ${camp.name}`}
														className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-all ${
														suppliesRequested
															? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
															: 'border-slate-600 text-slate-200 hover:border-red-500 hover:bg-red-500/10 hover:text-red-300'
													}`}
													onClick={() => handleRequestSupplies(camp.id)}
												>
													<Send size={14} aria-hidden="true" />
													{suppliesRequested ? 'Requested' : 'Request Supplies'}
												</button>
											</div>
											</td>
										</tr>
									)
								})}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</main>
	)
}

export default AdminConsole