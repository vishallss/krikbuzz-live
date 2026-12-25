import mongoose, { Schema } from "mongoose";
import type { UserRole } from "@krikbuzz/shared";
export interface UserDocument extends mongoose.Document {
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
}
const userSchema = new Schema<UserDocument>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["fan", "admin"], default: "fan", required: true }
}, { timestamps: true, toJSON: { transform: (_doc, result) => { const clean = { ...result } as Record<string, unknown>; delete clean.passwordHash; delete clean.__v; return clean; } } });
export const User = mongoose.model<UserDocument>("User", userSchema);

