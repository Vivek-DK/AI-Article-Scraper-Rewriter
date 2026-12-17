export const MIN_REWRITE_LENGTH = 300;

export const canRewrite = (article) =>
  (article.content?.length ?? 0) >= MIN_REWRITE_LENGTH;

export const wordCount = (text) => text?.trim().split(/\s+/).filter(Boolean).length ?? 0;

// The backend appends the references to the text. They are shown separately.
export const withoutReferences = (text = "") =>
  text.replace(/\n+---\s*\n+#{2,3} References\s*\n[\s\S]*$/, "").trim();

// The AI sometimes writes "## Heading  Paragraph" on one line.
export const splitHeadings = (text) =>
  text.replace(/^(#{1,6} \S.*?)[ \t]{2,}(?=\S)/gm, "$1\n\n");

// Keeps short prefixes such as "E-commerce" on one line.
export const headline = (title = "") => title.replace(/\b(\w)-(?=\w)/g, "$1-\u2060");

// Applies the same rule to every heading line in a rewrite.
export const keepHeadingsTogether = (text) =>
  text.replace(/^#{1,6} .*$/gm, (line) => headline(line));

export const siteName = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(value))
    : "";

export function filterArticles(articles, query, filter) {
  const q = query.trim().toLowerCase();
  return articles.filter((a) => {
    if (filter === "rewritten" && !a.rewrittenContent) return false;
    if (filter === "original" && a.rewrittenContent) return false;
    return !q || `${a.title} ${a.author ?? ""}`.toLowerCase().includes(q);
  });
}

export function validateArticle({ title, author, content, sourceUrl }, isNew) {
  const errors = {};
  if (!title.trim()) errors.title = "Enter a title.";
  if (!content.trim()) errors.content = "Paste the article text.";
  if (isNew) {
    if (!author.trim()) errors.author = "Enter the author's name.";
    if (!/^https?:\/\//i.test(sourceUrl.trim()) || !URL.canParse(sourceUrl.trim())) {
      errors.sourceUrl = "Enter a full web address, starting with https://";
    }
  }
  return errors;
}
