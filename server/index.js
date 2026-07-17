import express from "express";
import cors from "cors";
import "dotenv/config";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || 3001;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
const REQUEST_TIMEOUT_MS = 25000;

// ---------------------------------------------------------------------
// The model is FORCED to call this tool. Instead of asking for "JSON"
// in a prompt and hoping the model doesn't wrap it in prose or markdown
// fences, we give Anthropic a strict input_schema and set
// tool_choice to force that exact tool. This removes most of the
// "malformed JSON" failure class up front -- but we still validate the
// shape ourselves below, because a forced tool call can still return
// too few items, empty strings, or an out-of-range index.
// ---------------------------------------------------------------------
const STUDY_SET_TOOL = {
  name: "generate_study_set",
  description:
    "Return a structured study set (flashcards + a multiple choice quiz) generated from the user's notes.",
  input_schema: {
    type: "object",
    properties: {
      topic: { type: "string", description: "Short title summarizing the notes." },
      flashcards: {
        type: "array",
        minItems: 5,
        maxItems: 12,
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            answer: { type: "string" },
          },
          required: ["question", "answer"],
        },
      },
      quiz: {
        type: "array",
        minItems: 5,
        maxItems: 10,
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            options: {
              type: "array",
              minItems: 4,
              maxItems: 4,
              items: { type: "string" },
            },
            correctIndex: { type: "integer", minimum: 0, maximum: 3 },
          },
          required: ["question", "options", "correctIndex"],
        },
      },
    },
    required: ["topic", "flashcards", "quiz"],
  },
};

function buildSystemPrompt() {
  return [
    "You turn a student's raw notes into a study set.",
    "Always call the generate_study_set tool exactly once with your result.",
    "Flashcards should test recall of distinct facts, not near-duplicates of each other.",
    "Quiz questions must have exactly 4 plausible options with exactly one correct answer.",
    "Keep questions and answers concise (1-2 sentences).",
    "If the notes are too short or off-topic to build a full set from, do your best" +
      " with what's given rather than inventing unrelated content.",
  ].join(" ");
}

/**
 * Validates the shape the client actually needs. This is deliberately
 * stricter than "did JSON.parse succeed" -- a response can be valid
 * JSON and still be useless to the UI (e.g. 3 options instead of 4,
 * a correctIndex of 7, empty strings).
 */
function validateStudySet(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["Response was not an object."];

  if (typeof data.topic !== "string" || !data.topic.trim()) {
    errors.push("topic is missing or empty");
  }

  if (!Array.isArray(data.flashcards) || data.flashcards.length < 3) {
    errors.push("flashcards must be an array with at least 3 items");
  } else {
    data.flashcards.forEach((card, i) => {
      if (!card || typeof card.question !== "string" || !card.question.trim()) {
        errors.push(`flashcards[${i}].question is missing`);
      }
      if (!card || typeof card.answer !== "string" || !card.answer.trim()) {
        errors.push(`flashcards[${i}].answer is missing`);
      }
    });
  }

  if (!Array.isArray(data.quiz) || data.quiz.length < 3) {
    errors.push("quiz must be an array with at least 3 items");
  } else {
    data.quiz.forEach((q, i) => {
      if (!q || typeof q.question !== "string" || !q.question.trim()) {
        errors.push(`quiz[${i}].question is missing`);
      }
      if (!q || !Array.isArray(q.options) || q.options.length !== 4) {
        errors.push(`quiz[${i}].options must have exactly 4 entries`);
      } else if (q.options.some((opt) => typeof opt !== "string" || !opt.trim())) {
        errors.push(`quiz[${i}].options contains an empty entry`);
      }
      if (
        !q ||
        typeof q.correctIndex !== "number" ||
        !Number.isInteger(q.correctIndex) ||
        q.correctIndex < 0 ||
        q.correctIndex > 3
      ) {
        errors.push(`quiz[${i}].correctIndex must be an integer 0-3`);
      }
    });
  }

  return errors;
}

async function callAnthropic(notes, previousErrors) {
  if (!ANTHROPIC_API_KEY) {
    const err = new Error("Server is missing ANTHROPIC_API_KEY");
    err.code = "NO_API_KEY";
    throw err;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const userContent = previousErrors
    ? `Notes:\n${notes}\n\nYour previous attempt was rejected for these reasons: ${previousErrors.join(
        "; "
      )}. Fix these and call the tool again with a corrected result.`
    : `Notes:\n${notes}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2048,
        system: buildSystemPrompt(),
        messages: [{ role: "user", content: userContent }],
        tools: [STUDY_SET_TOOL],
        tool_choice: { type: "tool", name: "generate_study_set" },
      }),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      const err = new Error(`Anthropic API error ${response.status}: ${bodyText.slice(0, 300)}`);
      err.code = "UPSTREAM_ERROR";
      err.status = response.status;
      throw err;
    }

    const payload = await response.json();
    const toolUse = (payload.content || []).find((block) => block.type === "tool_use");

    if (!toolUse || !toolUse.input) {
      const err = new Error("Model response did not include a tool_use block");
      err.code = "NO_TOOL_USE";
      throw err;
    }

    return toolUse.input;
  } catch (err) {
    if (err.name === "AbortError") {
      const timeoutErr = new Error("Request to the AI model timed out");
      timeoutErr.code = "TIMEOUT";
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

app.post("/api/generate", async (req, res) => {
  const notes = (req.body?.notes || "").toString().trim();

  if (!notes) {
    return res.status(400).json({ error: "notes is required" });
  }
  if (notes.length > 8000) {
    return res.status(400).json({ error: "notes is too long (max 8000 characters)" });
  }

  try {
    let data = await callAnthropic(notes, null);
    let errors = validateStudySet(data);

    // One retry: tell the model exactly what was wrong and ask it to
    // fix it, rather than silently failing or showing broken UI.
    if (errors.length > 0) {
      data = await callAnthropic(notes, errors);
      errors = validateStudySet(data);
    }

    if (errors.length > 0) {
      return res.status(502).json({
        error: "The AI returned data in an unexpected shape after a retry.",
        details: errors,
      });
    }

    return res.json({ data });
  } catch (err) {
    if (err.code === "NO_API_KEY") {
      return res.status(500).json({ error: "Server is missing ANTHROPIC_API_KEY. See README." });
    }
    if (err.code === "TIMEOUT") {
      return res.status(504).json({ error: "The AI model took too long to respond. Please try again." });
    }
    if (err.code === "UPSTREAM_ERROR") {
      return res.status(502).json({ error: "The AI provider returned an error. Please try again." });
    }
    console.error(err);
    return res.status(500).json({ error: "Unexpected server error." });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

// Serve the built frontend in production (npm run build && npm start)
if (process.env.NODE_ENV === "production") {
  const path = await import("path");
  const { fileURLToPath } = await import("url");
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.join(__dirname, "..", "dist");
  app.use(express.static(distDir));
  app.get("*", (_req, res) => res.sendFile(path.join(distDir, "index.html")));
}

app.listen(PORT, () => {
  console.log(`Study Assistant server listening on http://localhost:${PORT}`);
  if (!ANTHROPIC_API_KEY) {
    console.warn("WARNING: ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add your key.");
  }
});
