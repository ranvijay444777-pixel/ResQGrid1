import mongoose from "mongoose"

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
      enum: ["medical", "water_rescue", "food_water", "shelter"],
      default: "medical",
    },
    teamType: {
      type: String,
      enum: ["medical", "water_rescue", "food_water", "shelter"],
      default: "medical",
    },
    capabilities: { type: [String], default: [] },
    responderRole: { type: String, default: "Responder" },
    organization: { type: String, default: "" },
    status: {
      type: String,
      enum: ["AVAILABLE", "DISPATCHED", "OFFLINE", "DELAYED"],
      default: "AVAILABLE",
    },
    availability: {
      type: String,
      enum: ["AVAILABLE", "DISPATCHED", "OFFLINE"],
      default: "AVAILABLE",
    },
    lastPingTimestamp: { type: Number, default: null },
    locationName: { type: String, default: "" },

    // Exact responder location
    location: {
        type: {
            type: String,
            enum: ["Point"],
            default: "Point",
        },
        coordinates: {
            type: [Number],// [latitude, longitude]
            default: undefined,
        },
    },
  },
  { timestamps: true }
)

UserSchema.index({ location: "2dsphere" })

export default mongoose.models.User || mongoose.model("User", UserSchema)