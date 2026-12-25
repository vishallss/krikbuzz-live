import mongoose, { Schema } from "mongoose";
const schema = new Schema({ matchId: { type: String, required: true, index: true }, userId: { type: String, required: true }, name: { type: String, required: true }, text: { type: String, required: true, maxlength: 300 }, createdAt: { type: Date, default: Date.now } }, { versionKey: false });
schema.index({ matchId: 1, createdAt: -1 });
export const Chat = mongoose.model("Chat", schema);

