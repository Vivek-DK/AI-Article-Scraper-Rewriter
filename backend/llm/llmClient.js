import axios from "axios";

// Tried in order. These must be models that write text: OpenRouter's
// "decision" and "embed" models can't produce an article.
// The last entry lets OpenRouter pick any free model that is available,
// so rewriting keeps working when the named ones are retired.
export const DEFAULT_MODELS = [
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free",
];

const TRIES_PER_MODEL = 2;
const TIMEOUT_MS = 90000;

// OPENROUTER_MODELS (comma separated) changes the list without a code change.
function getModels() {
  const custom = (process.env.OPENROUTER_MODELS || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return custom.length ? custom : DEFAULT_MODELS;
}

async function askModel(model, prompt) {
  const { data } = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:8080",
        "X-Title": "beyondchats-ai",
      },
      timeout: TIMEOUT_MS,
    }
  );

  // OpenRouter can report a provider failure inside a 200 response.
  const choice = data?.choices?.[0];
  const problem = data?.error || choice?.error;
  if (problem) {
    throw Object.assign(new Error(problem.message || "Provider error"), {
      response: { status: Number(problem.code) || 500 },
    });
  }
  if (choice?.finish_reason === "length") throw new Error("Answer was cut off");
  if (!choice?.message?.content?.trim()) throw new Error("Empty answer");

  return choice.message.content;
}

export async function rewriteWithLLM(prompt, onAttempt = () => {}, { retryDelayMs = 3000 } = {}) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not set on the server.");
  }

  const statuses = [];

  for (const model of getModels()) {
    for (let attempt = 1; attempt <= TRIES_PER_MODEL; attempt++) {
      onAttempt({ model, attempt });
      console.log(`Asking ${model}, try ${attempt}`);

      try {
        return await askModel(model, prompt);
      } catch (err) {
        const status = err.response?.status;
        statuses.push(status);
        console.warn(`${model} failed: ${status ?? ""} ${err.response?.data?.error?.message || err.message}`);

        if (status === 401) {
          throw new Error("OpenRouter rejected the server's OPENROUTER_API_KEY. Create a new key and update it on the server.");
        }

        // Waiting only helps when the model is busy. Otherwise use the next one.
        const busy = status === 429 || status >= 500;
        if (!busy || attempt === TRIES_PER_MODEL) break;
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
    }
  }

  throw new Error(
    statuses.every((s) => s === 429)
      ? "The free AI limit has been reached. Try again later."
      : "None of the AI models could write this article. Try again in a few minutes."
  );
}
