import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { DEFAULT_MODELS, rewriteWithLLM } from "../llm/llmClient.js";
import { scrapeArticleContent } from "../scripts/scrapeArticleContent.js";

const reply = (content, finish_reason = "stop") => ({
  data: { choices: [{ message: { content }, finish_reason }] },
});
const refuse = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

let calls;
// answers: model -> list of results used in order, the last one repeating
function answerWith(answers) {
  calls = [];
  mock.method(axios, "post", async (_url, body) => {
    calls.push(body.model);
    const list = answers[body.model] ?? answers.default;
    const next = list.length > 1 ? list.shift() : list[0];
    if (next instanceof Error) throw next;
    return next;
  });
}
const run = (onAttempt) => rewriteWithLLM("prompt", onAttempt, { retryDelayMs: 0 });

beforeEach(() => {
  process.env.OPENROUTER_API_KEY = "test";
  delete process.env.OPENROUTER_MODELS;
});
afterEach(() => mock.restoreAll());

test("moves straight on when a model no longer exists", async () => {
  answerWith({ [DEFAULT_MODELS[0]]: [refuse(404)], default: [reply("# Text")] });
  assert.equal(await run(), "# Text");
  assert.deepEqual(calls, DEFAULT_MODELS.slice(0, 2));
});

test("retries a busy model once, then moves on", async () => {
  const attempts = [];
  answerWith({ [DEFAULT_MODELS[0]]: [refuse(429)], default: [reply("# Text")] });
  await run((a) => attempts.push(a.model));
  assert.deepEqual(attempts, [DEFAULT_MODELS[0], DEFAULT_MODELS[0], DEFAULT_MODELS[1]]);
});

test("a timeout, an empty answer and a cut-off answer all move on", async () => {
  answerWith({
    [DEFAULT_MODELS[0]]: [new Error("timeout")],
    [DEFAULT_MODELS[1]]: [reply("")],
    [DEFAULT_MODELS[2]]: [reply("# Half an art", "length")],
    default: [reply("# Text")],
  });
  assert.equal(await run(), "# Text");
  assert.deepEqual(calls, DEFAULT_MODELS.slice(0, 4));
});

test("a rejected key stops at once and says so", async () => {
  answerWith({ default: [refuse(401)] });
  await assert.rejects(run(), /OPENROUTER_API_KEY/);
  assert.equal(calls.length, 1);
});

test("says when the free limit is the problem", async () => {
  answerWith({ default: [refuse(429)] });
  await assert.rejects(run(), /limit/);
  assert.deepEqual([...new Set(calls)], DEFAULT_MODELS);
});

test("OPENROUTER_MODELS replaces the list", async () => {
  process.env.OPENROUTER_MODELS = "a/one:free, b/two:free";
  answerWith({ "a/one:free": [refuse(404)], default: [reply("# Text")] });
  await run();
  assert.deepEqual(calls, ["a/one:free", "b/two:free"]);
});

test("the page reader does not pose as a browser", async () => {
  let headers;
  mock.method(axios, "get", async (_url, options) => {
    headers = options.headers;
    return { data: "x".repeat(400) };
  });
  await scrapeArticleContent("https://a.example");
  assert.doesNotMatch(headers["User-Agent"], /Mozilla|Chrome/);
});
