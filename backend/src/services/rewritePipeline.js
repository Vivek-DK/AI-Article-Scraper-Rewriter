import { extractTopArticles } from "../../scripts/googleSearch.js";

export const MIN_CONTENT_LENGTH = 300;

// An expected failure whose message is safe to show to the user.
export class RewriteError extends Error {
  constructor(message, { step, status = 500 } = {}) {
    super(message);
    this.step = step;
    this.status = status;
  }
}

const running = new Set();

export async function runRewrite(article, { search, readPage, write, onEvent = () => {} }) {
  const id = String(article._id);

  if (!article.content || article.content.length < MIN_CONTENT_LENGTH) {
    throw new RewriteError(
      `This article is too short to rewrite. It needs at least ${MIN_CONTENT_LENGTH} characters.`,
      { status: 400 }
    );
  }
  if (running.has(id)) {
    throw new RewriteError("This article is already being rewritten.", { status: 409 });
  }

  running.add(id);
  let step = "search";
  const begin = (name) => {
    step = name;
    onEvent({ type: "step", step, status: "active" });
  };
  const finish = () => onEvent({ type: "step", step, status: "done" });

  try {
    begin("search");
    const results = await search(article.title);
    if (!results.length) {
      throw new RewriteError("Google returned no results for this title.", { step, status: 400 });
    }
    let urls;
    try {
      urls = extractTopArticles(results);
    } catch {
      throw new RewriteError("No usable competitor articles were found for this title.", { step, status: 400 });
    }
    onEvent({ type: "sources", urls });
    finish();

    begin("read");
    const sources = [];
    for (const url of urls) {
      onEvent({ type: "source", url, status: "reading" });
      try {
        const content = await readPage(url);
        sources.push({ url, content: content.slice(0, 1500) });
        onEvent({ type: "source", url, status: "read" });
      } catch (err) {
        console.warn("Skipping competitor:", url, err.message);
        onEvent({ type: "source", url, status: "skipped" });
      }
    }
    finish();

    begin("write");
    const references = sources.map((s) => s.url);
    const { rewrittenContent } = await write(
      article,
      sources.length
        ? sources
        : [{ url: "fallback", content: article.content.slice(0, 1500) }],
      (attempt) => onEvent({ type: "attempt", ...attempt })
    );
    if (!rewrittenContent) {
      throw new RewriteError("The AI model returned an empty rewrite.", { step });
    }
    finish();

    begin("save");
    article.rewrittenContent = references.length
      ? `${rewrittenContent}\n\n---\n### References\n${references
          .map((u, i) => `${i + 1}. ${u}`)
          .join("\n")}`
      : rewrittenContent;
    article.rewrittenAt = new Date();
    article.competitorLinks = references;
    await article.save();
    finish();

    return article;
  } catch (err) {
    if (!err.step) err.step = step;
    throw err;
  } finally {
    running.delete(id);
  }
}
