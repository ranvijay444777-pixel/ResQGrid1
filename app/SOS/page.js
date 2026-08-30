import PropTypes from 'prop-types'
import SOSForm from '@/components/SOSForm.js'

function CitizenSOS({ onSubmitSuccess }) {
	return (
		<section className="min-h-[calc(100vh-4rem)] bg-slate-950 px-4 py-8 sm:px-6">
			<SOSForm onSubmitSuccess={onSubmitSuccess} />
		</section>
	)
}

CitizenSOS.propTypes = {
	onSubmitSuccess: PropTypes.func.isRequired,
}

export default CitizenSOS