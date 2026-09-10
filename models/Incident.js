import mongoose from "mongoose"

const IncidentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    victimId: { type: String, default: null },
    medicalNotes: { type: String, default: "" },
    address: { type: String, default: "" },
    category: { type: String, required: true },
    urgency: { type: String, required: true },
    description: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "CLUBBED", "ASSIGNED", "RESOLVED"],
      default: "PENDING",
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
  },
  { timestamps: true },
)

export default mongoose.models.Incident || mongoose.model("Incident", IncidentSchema)
