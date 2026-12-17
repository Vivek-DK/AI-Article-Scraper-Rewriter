import dotenv from "dotenv";
import mongoose from "mongoose";
import { createApp } from "./createApp.js";

dotenv.config({ quiet: true });

const PORT = process.env.PORT || 8080;

async function start() {
  if (!process.env.MONGO_URL) {
    throw new Error("MONGO_URL is not set. Add it to the environment.");
  }

  for (const key of ["SERPER_API_KEY", "OPENROUTER_API_KEY"]) {
    if (!process.env[key]) console.warn(`${key} is not set. Rewriting will fail.`);
  }

  await mongoose.connect(process.env.MONGO_URL);
  console.log("MongoDB connected");

  const server = createApp().listen(PORT, (err) => {
    if (err) return fail(err);
    console.log(`Server running on port ${PORT}`);
  });
  server.on("error", fail);
}

// A non-zero exit makes the host report the failure and its reason.
function fail(err) {
  console.error("Server failed to start:", err.message);
  process.exit(1);
}

start().catch(fail);
