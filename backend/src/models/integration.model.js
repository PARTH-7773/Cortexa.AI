import mongoose from "mongoose";

const accountSchema = new mongoose.Schema(
  {
    email: {
      type: String,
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
    avatarUrl: {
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
      index: true,
    },
    provider: {
      type: String,
      enum: ["google", "instagram"],
      required: true,
      lowercase: true,
      trim: true,
    },
    services: [
      {
        type: String,
        enum: ["gmail", "instagram", "google_calender"],
      },
    ],
    providerAccountId: {
      type: String,
      required: true,
      trim: true,
    },
    account: accountSchema,
    tokens: tokenSchema,

    scopes: [
      {
        type: String,
      },
    ],
    status: {
      type: String,
      enum: ["connected", "expired", "revoked", "error"],
      default: "connected",
      index: true,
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
integrationSchema.index(
  { userId: 1, provider: 1, providerAccountId: 1 },
  { unique: true },
);
integrationSchema.index({ userId: 1, services: 1, status: 1 });

integrationSchema.methods.markAsUsed = async function () {
  this.lastUsedAt = new Date();
};

const Integration = mongoose.model("Integration", integrationSchema);
export default Integration;

// import mongoose from "mongoose";

// const accountSchema = new mongoose.Schema(
//   {
//     email: {
//       type: String,
//       trim: true,
//       lowercase: true,
//     },
//     username: {
//       type: String,
//       trim: true,
//     },
//     displayName: {
//       type: String,
//       trim: true,
//     },
//     avatarUrl: {
//       type: String,
//       trim: true,
//     },
//   },
//   { _id: false },
// );

// const tokenSchema = new mongoose.Schema(
//   {
//     tokenType: {
//       type: String,
//       enum: ["Bearer", "OAuth", "APIKey"],
//       default: "Bearer",
//       select: false,
//     },
//     // Store encrypted values (e.g. AES-256-GCM) in production, not raw plaintext secrets
//     accessToken: {
//       type: String,
//       select: false,
//     },
//     refreshToken: {
//       type: String,
//       select: false,
//     },
//     expiresAt: {
//       type: Date,
//       select: false,
//     },
//   },
//   { _id: false },
// );

// const integrationSchema = new mongoose.Schema(
//   {
//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//       index: true,
//     },
//     provider: {
//       type: String,
//       enum: ["google", "instagram", "x"],
//       required: true,
//       lowercase: true,
//       trim: true,
//     },
//     services: [
//       {
//         type: String,
//         enum: ["gmail", "google_calendar", "instagram", "x_post"],
//       },
//     ],
//     providerAccountId: {
//       type: String,
//       required: true,
//       trim: true,
//     },
//     account: {
//       type: accountSchema,
//       required: true,
//       validate: {
//         validator: (acc) => Boolean(acc?.email || acc?.username),
//         message: "Account must include at least an email or username.",
//       },
//     },
//     tokens: {
//       type: tokenSchema,
//       default: () => ({}),
//     },
//     scopes: [
//       {
//         type: String,
//         trim: true,
//       },
//     ],
//     status: {
//       type: String,
//       enum: ["connected", "expired", "revoked", "error"],
//       default: "connected",
//       index: true,
//     },
//     lastError: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//     connectedAt: {
//       type: Date,
//       default: Date.now,
//     },
//     lastUsedAt: {
//       type: Date,
//       default: null,
//     },
//     metadata: {
//       type: mongoose.Schema.Types.Mixed,
//       default: {},
//     },
//   },
//   {
//     timestamps: true,
//     toJSON: {
//       transform(_doc, ret) {
//         if (ret.tokens) {
//           delete ret.tokens.accessToken;
//           delete ret.tokens.refreshToken;
//           delete ret.tokens.expiresAt;
//           delete ret.tokens.tokenType;
//         }
//         return ret;
//       },
//     },
//   },
// );

// // Prevent duplicate records for the same user + provider + external account
// integrationSchema.index(
//   { userId: 1, provider: 1, providerAccountId: 1 },
//   { unique: true },
// );

// // Fast lookup for agent tools: find a user's connected service
// integrationSchema.index({ userId: 1, services: 1, status: 1 });

// integrationSchema.methods.markUsed = function markUsed() {
//   this.lastUsedAt = new Date();
//   this.lastError = null;
//   return this.save();
// };

// integrationSchema.methods.markError = function markError(
//   message,
//   nextStatus = "error",
// ) {
//   this.status = nextStatus;
//   this.lastError = String(message || "Integration error").slice(0, 500);
//   return this.save();
// };

// const Integration = mongoose.model("Integration", integrationSchema);

// export default Integration;
