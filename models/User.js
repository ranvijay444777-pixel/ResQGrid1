import mongoose from "mongoose"

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, default: "" },
    password: { type: String, required: true },
    image: { type: String },
    role: {
      type: String,
      enum: ["responder", "root"],
      default: "responder"
    },
    type: {
        type: String,
      enum: ["medical", "food and water", "flood and shelter"],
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
            type: [Number],
            default: undefined,
        },
    },
  },
  { timestamps: true }
)

export default mongoose.models.User || mongoose.model("User", UserSchema)