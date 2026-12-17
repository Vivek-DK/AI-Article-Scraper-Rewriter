import express from "express";
import cors from "cors";
import articleRoutes from "./routes/articleRoutes.js";
import { searchGoogle } from "../scripts/googleSearch.js";
import { scrapeArticleContent } from "../scripts/scrapeArticleContent.js";
import { rewriteArticle } from "./services/rewriteArticleService.js";

// The outside services are passed in so tests and the demo can replace them.
export function createApp(services = {}) {
  const app = express();

  app.locals.services = {
    search: searchGoogle,
    readPage: scrapeArticleContent,
    write: rewriteArticle,
    ...services,
  };

  app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE"] }));
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/articles", articleRoutes);

  return app;
}
