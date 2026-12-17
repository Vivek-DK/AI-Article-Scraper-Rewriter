// Runs the API with a temporary database and stand-in search, page-reading and
// AI services. No keys needed, and nothing reaches the live database.
//   DEMO_WAKE_SECONDS=15  pretend the server was asleep
//   DEMO_FAIL=write       make a step fail (search, write)
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { createApp } from "../src/createApp.js";
import Article from "../src/models/Article.js";

const PORT = process.env.PORT || 8080;
const wait = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000));
const fail = process.env.DEMO_FAIL;

const db = await MongoMemoryServer.create();
await mongoose.connect(db.getUri());
await Article.create(JSON.parse(await readFile(new URL("./seed.json", import.meta.url))));

const services = {
  async search() {
    await wait(2);
    if (fail === "search") throw new Error("Google search failed: 429");
    return [
      { link: "https://www.liveperson.com/blog/conversational-ai/" },
      { link: "https://www.wavetec.com/blog/customer-experience/" },
      { link: "https://hatchworks.com/blog/customer-service/" },
    ];
  },
  async readPage(url) {
    await wait(2);
    if (url.includes("wavetec")) throw new Error("Blocked");
    return "Stand-in page text";
  },
  async write(article, _sources, onAttempt) {
    onAttempt({ model: "demo", attempt: 1 });
    await wait(4);
    if (fail === "write") {
      throw new Error("The AI models did not respond. Try again in a few minutes.");
    }
    onAttempt({ model: "demo", attempt: 2 });
    await wait(3);
    return {
      rewrittenContent: `# ${article.title}\n\n## Introduction\n\nThis is **stand-in text** from the demo server, not a real AI rewrite. It shows how headings, lists and tables will look.\n\n## Why it matters\n\n- Short points are easy to scan\n- Each one carries a single idea\n\n## How it works\n\n| Step | Result |\n|---|---|\n| Search | Competitor articles |\n| Read | Reference material |\n| Write | A new draft |\n\n## Conclusion\n\nThe live server puts the real rewrite here.`,
    };
  },
};

const wakeAt = Date.now() + Number(process.env.DEMO_WAKE_SECONDS || 0) * 1000;
const app = createApp(services);
const server = (await import("node:http")).createServer(async (req, res) => {
  const left = wakeAt - Date.now();
  if (left > 0) await wait(left / 1000);
  app(req, res);
});
server.listen(PORT, () => console.log(`Demo server on http://localhost:${PORT}`));

process.on("SIGINT", async () => {
  await mongoose.disconnect();
  await db.stop();
  process.exit(0);
});
