import mongoose, { Schema } from "mongoose";
const ballSchema = new Schema({ matchId: { type: String, required: true }, cycle: { type: Number, required: true }, seq: { type: Number, required: true }, innings: { type: Number, required: true }, over: { type: Number, required: true }, ballInOver: { type: Number, required: true }, striker: { type: String, required: true }, nonStriker: { type: String, required: true }, bowler: { type: String, required: true }, runsBat: { type: Number, required: true, min: 0, max: 6 }, extras: { type: { type: String, enum: ["wide", "no-ball", "bye", "leg-bye", null], default: null }, runs: { type: Number, default: 0, min: 0 } }, wicket: { type: { type: String }, playerOut: { type: String }, fielder: { type: String, default: null } }, commentary: { type: String, required: true }, timestamp: { type: Date, required: true } }, { versionKey: false });
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, seq: 1 });
export const Ball = mongoose.model("Ball", ballSchema);

