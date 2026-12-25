import mongoose, { Schema } from "mongoose";
const schema = new Schema({ matchId: { type: String, required: true }, userId: { type: String, required: true }, endpoint: { type: String, required: true, unique: true }, keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } } }, { timestamps: true });
schema.index({ matchId: 1, userId: 1 });
export const PushSubscription = mongoose.model("PushSubscription", schema);

