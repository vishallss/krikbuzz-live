import mongoose, { Schema } from "mongoose";
const schema = new Schema({ matchId: { type: String, required: true }, cycle: { type: Number, required: true }, seq: { type: Number, required: true }, text: { type: String, required: true } }, { timestamps: true, versionKey: false });
schema.index({ matchId: 1, seq: 1 }, { unique: true });
export const Commentary = mongoose.model("Commentary", schema);

