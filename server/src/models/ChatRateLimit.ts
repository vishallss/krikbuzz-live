import mongoose, { Schema } from "mongoose";
const schema = new Schema({ _id: { type: String, required: true }, timestamps: { type: [Date], default: [] } }, { versionKey: false });
export const ChatRateLimit = mongoose.model("ChatRateLimit", schema);

