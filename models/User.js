import mongoose from "mongoose"
import { RESPONDER_CATEGORIES } from "@/utils/responderCategories"

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    username: { type: String, default: "" },
    fullName: { type: String, default: "" },
    email: { type: String, required: true, unique: true },
    phone: { type: String, default: "" },
    lat: { type: Number },
    lng: { type: Number },
    password: { type: String, required: true },
    image: { type: String },
    role: {
      type: String,
      enum: ["responder", "root"],
      default: "responder"
    },
    type: {
      type: String,
      enum: RESPONDER_CATEGORIES,
      default: "medical",
    },
    teamType: {
      type: String,
      enum: RESPONDER_CATEGORIES,
      default: "medical",
    },
    capabilities: { type: [String], default: [] },
    responderRole: { type: String, default: "Responder" },
    organization: { type: String, default: "" },
    status: {
      type: String,
      enum: ["AVAILABLE", "DISPATCHED", "OFFLINE"],
      default: "AVAILABLE",
    },
    lastPingTimestamp: { type: Number, default: null },
    locationName: { type: String, default: "" },

    // GeoJSON coordinates use [longitude, latitude].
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
    },
  },
  { timestamps: true }
)

export default mongoose.models.User || mongoose.model("User", UserSchema)