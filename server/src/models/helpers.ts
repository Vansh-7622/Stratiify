export const OWNERSHIP_STATUS_VALUES = [
  "unverified_preauth",
  "verified",
] as const;

export type OwnershipStatus = (typeof OWNERSHIP_STATUS_VALUES)[number];

export const ownershipStatusField = {
  type: String,
  required: true,
  enum: OWNERSHIP_STATUS_VALUES,
  default: "unverified_preauth",
  index: true,
};

export const baseSchemaOptions = {
  timestamps: true,
  id: false,
  toJSON: {
    virtuals: false,
    transform(_doc: unknown, ret: Record<string, unknown>) {
      if (typeof ret.externalId === "string") {
        ret.id = ret.externalId;
      }
      delete ret._id;
      delete ret.__v;
      delete ret.externalId;
      return ret;
    },
  },
};

export function makeExternalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
