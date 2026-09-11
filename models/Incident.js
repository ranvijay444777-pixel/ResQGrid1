import mongoose from "mongoose"

const IncidentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    victimId: { type: String, default: null },
    medicalNotes: { type: String, default: "" },
    address: { type: String, default: "" },
    category: {
      type: String,
      enum: ["medical", "water_rescue", "food_water", "shelter"],
      required: true,
    },
    assignedResponder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    urgency: { type: String, required: true },
    description: { type: String, required: true },
    status: {
      type: String,
      enum: ["UNASSIGNED", "PENDING", "ASSIGNED", "EN_ROUTE", "ON_SCENE", "RESOLVED", "CANCELLED"],
      default: "UNASSIGNED",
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

IncidentSchema.index({ location: "2dsphere" })

export default mongoose.models.Incident || mongoose.model("Incident", IncidentSchema)
