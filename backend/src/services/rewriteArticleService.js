import { buildRewritePrompt } from "../../llm/rewritePrompt.js";
import { rewriteWithLLM } from "../../llm/llmClient.js";

export function cleanLLMOutput(text) {
  return text
    .trim()
    .replace(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i, "$1") // unwrap a fenced reply
    .replace(/^[\s\S]*?(?=^#{1,6}\s)/m, "") // drop chatter before the first heading
    .trim();
}

export async function rewriteArticle(originalArticle, competitorContents, onAttempt) {
  const prompt = buildRewritePrompt(
    originalArticle,
    competitorContents
  );

  const rawOutput = await rewriteWithLLM(prompt, onAttempt);
  const cleanedOutput = cleanLLMOutput(rawOutput);

  return {
    originalArticleId: originalArticle._id,
    rewrittenContent: cleanedOutput,   
    rewrittenAt: new Date(),
  };
}
