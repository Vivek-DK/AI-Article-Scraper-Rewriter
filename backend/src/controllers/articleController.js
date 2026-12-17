import Article from "../models/Article.js";
import mongoose from "mongoose";
import { runRewrite, RewriteError } from "../services/rewritePipeline.js";

// CREATE
export const createArticle = async (req, res) => {
  try {
    const article = await Article.create(req.body);
    res.status(201).json(article);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        error: "An article with this source URL already exists."
      });
    }
    res.status(400).json({ error: err.message });
  }
};

// READ ALL
export const getAllArticles = async (req, res) => {
  try {
    const articles = await Article.find().sort({ createdAt: -1 });
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// READ ONE
export const getArticleById = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: "Invalid article ID" });
  }

  const article = await Article.findById(req.params.id);
  if (!article) {
    return res.status(404).json({ error: "Article not found" });
  }

  res.json(article);
};


// UPDATE
export const updateArticle = async (req, res) => {
  try {
    const article = await Article.findByIdAndUpdate(
      req.params.id,
      req.body,
      { returnDocument: "after", runValidators: true }
    );
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }
    res.json(article);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// DELETE
export const deleteArticle = async (req, res) => {
  try {
    const article = await Article.findByIdAndDelete(req.params.id);
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }
    res.json({ message: "Article deleted successfully" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Plain rewrite: one response when everything is finished
export async function rewriteArticleController(req, res) {
  try {
    const article = await findForRewrite(req.params.id);
    await runRewrite(article, req.app.locals.services);

    res.json({
      message: "Article rewritten successfully",
      rewrittenContent: article.rewrittenContent
    });
  } catch (err) {
    console.error("Rewrite failed:", err.message);
    res.status(err.status || 500).json({
      message: err.message,
      error: err.message
    });
  }
}

// Streaming rewrite: one JSON object per line as each step happens
export async function streamRewriteController(req, res) {
  let article;
  try {
    article = await findForRewrite(req.params.id);
  } catch (err) {
    return res.status(err.status || 500).json({ message: err.message });
  }

  res.set({
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no"
  });

  // If the browser leaves, the rewrite still finishes and is saved.
  const send = (event) => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(JSON.stringify(event) + "\n");
    }
  };
  const heartbeat = setInterval(() => send({ type: "ping" }), 10000);

  try {
    await runRewrite(article, { ...req.app.locals.services, onEvent: send });
    send({ type: "done", article });
  } catch (err) {
    console.error("Rewrite failed:", err.message);
    send({ type: "error", step: err.step, message: err.message });
  } finally {
    clearInterval(heartbeat);
    res.end();
  }
}

async function findForRewrite(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new RewriteError("Invalid article ID", { status: 400 });
  }
  const article = await Article.findById(id);
  if (!article) {
    throw new RewriteError("Article not found", { status: 404 });
  }
  return article;
}
