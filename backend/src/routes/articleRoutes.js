import express from "express";
import {
  createArticle,
  getAllArticles,
  getArticleById,
  updateArticle,
  deleteArticle,
  rewriteArticleController,
  streamRewriteController,
} from "../controllers/articleController.js";

const router = express.Router();

router.post("/", createArticle);
router.get("/", getAllArticles);
router.get("/:id", getArticleById);
router.put("/:id", updateArticle);
router.delete("/:id", deleteArticle);
router.post("/:id/rewrite", rewriteArticleController);
router.post("/:id/rewrite/stream", streamRewriteController);

export default router;
