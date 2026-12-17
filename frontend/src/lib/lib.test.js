import { describe, expect, test } from "vitest";
import { readNdjson } from "./ndjson";
import { loadWithWake } from "./loadWithWake";
import { filterArticles, keepHeadingsTogether, splitHeadings, validateArticle, withoutReferences } from "./article";
import { applyEvent, startProgress } from "./rewriteProgress";

const streamOf = (bytes, size) =>
  new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  });

test("reads objects split anywhere, even inside a character", async () => {
  const bytes = new TextEncoder().encode('{"a":"é–"}\n\n{"b":2}');
  const out = [];
  for await (const o of readNdjson(streamOf(bytes, 1))) out.push(o);
  expect(out).toEqual([{ a: "é–" }, { b: 2 }]);
});

describe("loadWithWake", () => {
  const clock = () => {
    let t = 0;
    return { now: () => t, wait: async (ms) => void (t += ms) };
  };
  const failure = (status) => Object.assign(new Error("x"), status && { response: { status } });

  test("retries while the server is asleep", async () => {
    let n = 0;
    const result = await loadWithWake(async () => {
      if (++n < 3) throw failure(n === 1 ? 503 : undefined);
      return "ok";
    }, clock());
    expect([result, n]).toEqual(["ok", 3]);
  });
  test("gives up at the deadline", async () => {
    const c = clock();
    await expect(loadWithWake(async () => { throw failure(); }, c)).rejects.toThrow();
    expect(c.now()).toBeLessThanOrEqual(120000);
  });
  test("does not retry a real error or a local server", async () => {
    for (const [status, canWake] of [[500, true], [undefined, false]]) {
      let n = 0;
      await expect(
        loadWithWake(async () => { n++; throw failure(status); }, { ...clock(), canWake })
      ).rejects.toThrow();
      expect(n).toBe(1);
    }
  });
});

test("removes only the references block", () => {
  expect(withoutReferences("A\n\n---\n\nB\n\n---\n### References\n1. x")).toBe("A\n\n---\n\nB");
});

test("filters by text and state", () => {
  const list = [{ title: "Bots", rewrittenContent: "x" }, { title: "Sales", author: "Bo" }];
  expect(filterArticles(list, "bo", "all")).toHaveLength(2);
  expect(filterArticles(list, "bo", "original")).toEqual([list[1]]);
  expect(filterArticles(list, "", "rewritten")).toEqual([list[0]]);
});

test("validates new articles, and only editable fields when editing", () => {
  const blank = { title: " ", author: "", content: "", sourceUrl: "ftp://x" };
  expect(Object.keys(validateArticle(blank, true)).sort()).toEqual(["author", "content", "sourceUrl", "title"]);
  expect(Object.keys(validateArticle(blank, false)).sort()).toEqual(["content", "title"]);
});

test("progress follows server events", () => {
  let p = startProgress(0);
  for (const e of [
    { type: "step", step: "read", status: "active" },
    { type: "sources", urls: ["a", "b"] },
    { type: "source", url: "a", status: "skipped" },
    { type: "ping" },
    { type: "error", step: "write", message: "down" },
  ]) p = applyEvent(p, e, 9);
  expect(p.sources).toEqual([{ url: "a", status: "skipped" }, { url: "b", status: "waiting" }]);
  expect(p).toMatchObject({ status: "error", error: "down", endedAt: 9, steps: { read: "active", write: "failed" } });
});

test("a dropped connection marks the running step as failed", () => {
  let p = applyEvent(startProgress(0), { type: "step", step: "write", status: "active" });
  p = applyEvent(p, { type: "error", message: "dropped" });
  expect(p.steps.write).toBe("failed");
});

test("splits a heading from text on the same line", () => {
  expect(splitHeadings("## Intro  In today\n\n## What is it  \nA  b")).toBe("## Intro\n\nIn today\n\n## What is it  \nA  b");
});

test("keeps E-commerce on one line in headings and leaves body text alone", () => {
  expect(keepHeadingsTogether("# Increase E-commerce\n\nAn e-commerce site")).toBe(
    "# Increase E-\u2060commerce\n\nAn e-commerce site"
  );
});
