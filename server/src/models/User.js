import mongoose, { Schema } from "mongoose";
const userSchema = new Schema({
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["fan", "admin"], default: "fan", required: true }
}, { timestamps: true, toJSON: { transform: (_doc, result) => { const clean = { ...result }; delete clean.passwordHash; delete clean.__v; return clean; } } });
export const User = mongoose.model("User", userSchema);
