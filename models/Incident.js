import mongoose from "mongoose"

const IncidentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    category: { type: String, required: true },
    urgency: { type: String, required: true },
    description: { type: String, required: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
  },
  { timestamps: true },
)

export default mongoose.models.Incident || mongoose.model("Incident", IncidentSchema)
