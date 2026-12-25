import mongoose, { Schema } from "mongoose";
const schema = new Schema({ matchId: { type: String, required: true }, cycle: { type: Number, required: true }, innings: { type: Number, required: true }, over: { type: Number, required: true }, userId: { type: String, required: true }, userName: { type: String, required: true }, bucket: { type: String, enum: ["0-5", "6-10", "11+"], required: true }, points: { type: Number, default: null }, scored: { type: Boolean, default: false } }, { timestamps: true });
schema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }, { unique: true });
export const Prediction = mongoose.model("Prediction", schema);

