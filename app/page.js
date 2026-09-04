'use client'

import { useEffect, useState } from 'react'
import { getIncidents, getResponders } from '@/app/actions/incidentActions'
import SOSForm from '@/components/SOSForm.js'
import MapWrapper from '@/components/MapWrapper'
import IncidentList from '@/components/IncidentList'

export default function HomePage() {
  const [incidents, setIncidents] = useState([])
  const [responders, setResponders] = useState([])
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    let isCurrent = true

    const loadLiveData = async () => {
      try {
        const [nextIncidents, nextResponders] = await Promise.all([getIncidents(), getResponders()])
        if (isCurrent) {
          setIncidents((currentIncidents) => (
            JSON.stringify(currentIncidents) === JSON.stringify(nextIncidents)
              ? currentIncidents
              : nextIncidents
          ))
          setResponders(nextResponders)
          setDataError('')
        }
      } catch (error) {
        console.error('Unable to load command center data:', error)
        if (isCurrent) setDataError('Live command center data is temporarily unavailable.')
      }
    }

    loadLiveData()
    const intervalId = setInterval(loadLiveData, 5000)

    return () => {
      isCurrent = false
      clearInterval(intervalId)
    }
  }, [])

  return (
    <main className="min-h-screen bg-gray-950 px-4 py-5 text-gray-100 sm:px-6 lg:px-8">
      <section className="mx-auto grid max-w-[1600px] gap-5 lg:min-h-[calc(100vh-2.5rem)] lg:grid-cols-12" aria-label="Emergency command dashboard">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-4">
          <header className="flex items-start justify-between gap-4 border-b border-gray-800 pb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">ResQGrid / Operations</p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Emergency Command Center</h1>
            </div>
            <div className="mt-1 inline-flex shrink-0 items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" /> Online
            </div>
          </header>

          {dataError && <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{dataError}</p>}

          <div className="rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl shadow-black/20">
            <SOSForm />
          </div>

          <div className="flex min-h-[16rem] flex-1 flex-col rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl shadow-black/20">
            <div className="border-b border-gray-800 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-gray-300">All Requests</h2>
                <span className="text-xs text-gray-500">{incidents.length} active</span>
              </div>
            </div>
            <IncidentList incidents={incidents} />
          </div>
        </div>

        <div className="min-h-[32rem] min-w-0 overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 p-1 shadow-2xl shadow-black/30 lg:col-span-8 lg:min-h-0">
          <MapWrapper incidents={incidents} responders={responders} />
        </div>
      </section>
    </main>
  )
}
