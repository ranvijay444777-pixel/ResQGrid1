import mongoose from "mongoose"
import { RESPONDER_CATEGORIES } from "@/utils/responderCategories"

const IncidentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    victimId: { type: String, default: null },
    medicalNotes: { type: String, default: "" },
    address: { type: String, default: "" },
    category: { type: String, enum: RESPONDER_CATEGORIES, required: true },
    urgency: { type: String, required: true },
    description: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "UNASSIGNED", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "COMPLETED"],
      default: "PENDING",
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
      lat: { type: Number },
      lng: { type: Number },
    },
    geoLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },
    assignedResponder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

IncidentSchema.index({ geoLocation: "2dsphere" })

export default mongoose.models.Incident || mongoose.model("Incident", IncidentSchema)
