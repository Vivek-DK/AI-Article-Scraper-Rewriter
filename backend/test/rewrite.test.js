import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { createApp } from "../src/createApp.js";
import Article from "../src/models/Article.js";
import { cleanLLMOutput } from "../src/services/rewriteArticleService.js";

const LINKS = ["https://a.example/one", "https://b.example/two"];
let db, server, base, services;

before(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await Article.init();
  const app = createApp();
  services = app.locals.services;
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://localhost:${server.address().port}/api/articles`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await db.stop();
});

beforeEach(async () => {
  await Article.deleteMany();
  services.search = async () => LINKS.map((link) => ({ link }));
  services.readPage = async () => "page text";
  services.write = async (_a, _s, onAttempt) => {
    onAttempt({ model: "m", attempt: 1 });
    return { rewrittenContent: "# New title\n\nBody" };
  };
});

const make = (extra = {}) =>
  Article.create({ title: "T", content: "x".repeat(400), sourceUrl: "https://s.example", ...extra });

async function stream(id) {
  const res = await fetch(`${base}/${id}/rewrite/stream`, { method: "POST" });
  const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
  return { res, lines };
}

test("stream reports each step in order and saves", async () => {
  const a = await make();
  const { lines } = await stream(a._id);
  assert.deepEqual(
    lines.filter((l) => l.type === "step").map((l) => `${l.step}:${l.status}`),
    ["search:active", "search:done", "read:active", "read:done", "write:active", "write:done", "save:active", "save:done"]
  );
  assert.equal(lines.at(-1).type, "done");
  const saved = await Article.findById(a._id);
  assert.match(saved.rewrittenContent, /^# New title/);
  assert.deepEqual([...saved.competitorLinks], LINKS);
});

test("pages that cannot be read are skipped and not listed as references", async () => {
  services.readPage = async (url) => {
    if (url === LINKS[0]) throw new Error("blocked");
    return "ok";
  };
  const a = await make();
  const { lines } = await stream(a._id);
  assert.ok(lines.some((l) => l.url === LINKS[0] && l.status === "skipped"));
  assert.deepEqual([...(await Article.findById(a._id)).competitorLinks], [LINKS[1]]);
});

test("when every page fails it rewrites from the original without references", async () => {
  services.readPage = async () => { throw new Error("blocked"); };
  const a = await make();
  const { lines } = await stream(a._id);
  assert.equal(lines.at(-1).type, "done");
  assert.doesNotMatch(lines.at(-1).article.rewrittenContent, /References/);
});

test("a failure names its step and keeps the old rewrite", async () => {
  services.write = async () => { throw new Error("models down"); };
  const a = await make({ rewrittenContent: "old" });
  const { lines } = await stream(a._id);
  assert.deepEqual(lines.at(-1), { type: "error", step: "write", message: "models down" });
  assert.equal((await Article.findById(a._id)).rewrittenContent, "old");
});

test("a second rewrite of the same article is refused while one runs", async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  let started;
  const writing = new Promise((r) => (started = r));
  services.write = async () => { started(); await gate; return { rewrittenContent: "# x" }; };
  const a = await make();
  const first = fetch(`${base}/${a._id}/rewrite`, { method: "POST" });
  await writing;
  const second = await fetch(`${base}/${a._id}/rewrite`, { method: "POST" });
  assert.equal(second.status, 409);
  release();
  assert.equal((await first).status, 200);
});

test("plain endpoint explains why a short article is refused", async () => {
  const a = await make({ content: "short" });
  const res = await fetch(`${base}/${a._id}/rewrite`, { method: "POST" });
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /at least 300 characters/);
});

test("unknown article returns JSON 404 from the stream", async () => {
  const res = await fetch(`${base}/${new mongoose.Types.ObjectId()}/rewrite/stream`, { method: "POST" });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).message, "Article not found");
});

test("duplicate source URL gets a readable message", async () => {
  await make();
  const res = await fetch(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "a", content: "b", sourceUrl: "https://s.example" }),
  });
  assert.equal(res.status, 409);
  assert.match((await res.json()).error, /already exists/);
});

test("cleanup keeps the title and text after a divider", () => {
  assert.equal(
    cleanLLMOutput("Sure, here it is:\n\n# Title\n\n## Intro\nA\n\n---\n\n## More\nB"),
    "# Title\n\n## Intro\nA\n\n---\n\n## More\nB"
  );
  assert.equal(cleanLLMOutput("```markdown\n# Title\nA\n```"), "# Title\nA");
  assert.equal(cleanLLMOutput("No headings here"), "No headings here");
});
