import mongoose from "mongoose";

const accountSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    username: {
      type: String,
      trim: true,
    },
    displayName: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const tokenSchema = new mongoose.Schema(
  {
    accessToken: {
      type: String,
      select: false,
    },
    refreshToken: {
      type: String,
      select: false,
    },
    expiresAt: {
      type: Date,
      select: false,
    },
  },
  { _id: false },
);

const integrationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    provider: {
      type: String,
      enum: ["google", "instagram"],
      required: true,
    },
    services: [
      {
        type: String,
        enum: ["gmail", "instagram", "google_calendar"],
      },
    ],
    providerAccountId: {
      type: String,
      required: true,
    },
    account: accountSchema,
    tokens: tokenSchema,

    scopes: [{
      type: String,
    }],
    status: {
      type: String,
      enum: ["connected", "expired", "revoked", "error"],
      default: "connected",
    },
    connectedAt: {
      type: Date,
      default: Date.now,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

  },
  { timestamps: true },
);


const Integration = mongoose.model("Integration", integrationSchema);
export default Integration
