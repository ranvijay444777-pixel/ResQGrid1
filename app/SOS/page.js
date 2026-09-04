'use client'

import { useState } from 'react'
import SOSForm from '@/components/SOSForm.js'

function CitizenSOS() {
	const [confirmation, setConfirmation] = useState('')

	const handleSuccess = (data) => {
		setConfirmation(`Your emergency request was submitted successfully. Request ID: ${data.id}`)
	}

	return (
		<section className="min-h-[calc(100vh-4rem)] bg-slate-950 px-4 py-8 sm:px-6">
			<div className="mx-auto max-w-xl">
				{confirmation && (
					<p role="status" className="mb-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
						{confirmation}
					</p>
				)}
				<SOSForm onSubmitSuccess={handleSuccess} />
			</div>
		</section>
	)
}

export default CitizenSOS