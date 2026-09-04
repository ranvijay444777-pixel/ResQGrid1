'use client';

import dynamic from 'next/dynamic'

const IncidentMap = dynamic(() => import('@/components/IncidentMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[32rem] items-center justify-center bg-gray-950 text-sm text-gray-400">
      <div className="flex items-center gap-3" role="status">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-gray-700 border-t-red-500" aria-hidden="true" />
        Loading live incident map...
      </div>
    </div>
  ),
})

export default function MapWrapper({ incidents = [], responders = [] }) {
  return <IncidentMap incidents={incidents} responders={responders} />
}
