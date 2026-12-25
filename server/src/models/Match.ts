import mongoose, { Schema } from "mongoose";
const playerSchema = new Schema({ name: { type: String, required: true }, role: { type: String, required: true, enum: ["batter", "bowler", "allrounder", "keeper"] } }, { _id: false });
const teamSchema = new Schema({ name: { type: String, required: true }, shortName: { type: String, required: true, maxlength: 5 }, players: { type: [playerSchema], default: [] } }, { _id: false });
const matchSchema = new Schema({
  matchId: { type: String, required: true, unique: true, index: true }, status: { type: String, enum: ["upcoming", "live", "complete"], default: "upcoming", required: true }, format: { type: String, enum: ["T20", "ODI", "Test"], default: "T20", required: true },
  cycle: { type: Number, default: 0, min: 0 }, predictionVersion: { type: Number, default: 0 }, seq: { type: Number, default: 0, min: 0 }, innings: { type: Number, default: 1, min: 1 }, score: { runs: { type: Number, default: 0 }, wickets: { type: Number, default: 0 }, legalBalls: { type: Number, default: 0 } }, inningsScores: { type: [new Schema({ innings: Number, cycle: Number, runs: Number, wickets: Number, legalBalls: Number, summary: { type: [String], default: undefined } }, { _id: false })], default: [] }, result: { type: new Schema({ cycle: Number, winnerTeam: String, summary: String, marginRuns: Number, marginWickets: Number }, { _id: false }), default: undefined }, results: { type: [new Schema({ cycle: Number, winnerTeam: String, summary: String, marginRuns: Number, marginWickets: Number }, { _id: false })], default: [] }, teams: { type: [teamSchema], required: true, validate: (teams: unknown[]) => teams.length === 2 }
}, { timestamps: true });
export const Match = mongoose.model("Match", matchSchema);

