# Study Assistant

Paste notes or describe a topic → get flashcards you can flip through and a
multiple-choice quiz you can take, score, and retest on just the questions
you got wrong. The AI never talks back as a chatbot — it returns structured
data (via a forced Anthropic tool call) that the React app parses and
renders as interactive components.

## Stack

- **Frontend:** React 18 (hooks, functional components), Vite
- **Backend:** Express (small server, keeps the API key off the client)
- **AI:** Anthropic Messages API, using a forced `tool_use` call so the
  model returns a schema-shaped object instead of freeform text

## Setup

```bash
npm install
cp .env.example .env
# edit .env and add your ANTHROPIC_API_KEY
npm run dev
```

This starts the Express API on `:3001` and the Vite dev server on `:5173`
(which proxies `/api/*` to the backend). Open `http://localhost:5173`.

**Production build:**

```bash
npm run build
NODE_ENV=production npm start
```

This serves the built frontend and the API from a single Express process
on `PORT` (default 3001).

## How structured output is handled

1. The server sends the user's notes to Anthropic with a `tools` array
   containing one tool, `generate_study_set`, whose `input_schema` defines
   exactly the shape the UI needs (topic, flashcards[], quiz[] with 4
   options and a correctIndex). `tool_choice` is forced to that tool, so
   the model can't reply with prose or wrap the JSON in markdown fences.
2. Even with a forced tool call, the server **re-validates** the result
   (`validateStudySet` in `server/index.js`) — checking array lengths,
   that every option string is non-empty, that `correctIndex` is 0-3, etc.
   A syntactically valid tool call can still be semantically wrong (e.g.
   3 options instead of 4), and the UI would break silently on that.
3. If validation fails, the server **retries once**, telling the model
   exactly which fields were wrong. If the retry also fails, it returns a
   502 with the validation errors rather than passing bad data to the
   client.
4. The server also enforces a 25s timeout on the Anthropic call and
   returns a 504 if it's exceeded, instead of hanging.
5. On the client, every "Generate" click gets an incrementing request id
   and aborts any in-flight request. Responses are only applied if they're
   still the latest request — so a slow first response can never overwrite
   a newer one, and an aborted request is treated as "cancelled," not as
   an error banner.

## AI-usage note

I used Claude (Anthropic) to scaffold this project — the overall
architecture (forced tool-use for structured output, the validate-then-
retry-once pattern on the server, the stale-request-guard on the client),
the component structure, and the CSS. I reviewed it end to end and can
walk through and modify any part of it. [Prashant: replace this paragraph
with your own honest account before submitting — e.g. which parts you
wrote yourself vs. asked Claude for, what you changed, and anything you
had to debug.]

## Known limitations

- No streaming yet (stretch goal) — the full study set arrives at once.
- No save/reload of past sessions — refreshing loses the current set.
- Only tested against the Anthropic API; swapping providers would mean
  rewriting `callAnthropic` in `server/index.js` (the tool-use / forced
  structured-output pattern is Anthropic/OpenAI-specific and would need
  adapting for providers without native tool calling).
- Quiz options are shown in the order the model returns them (not
  shuffled), so the correct answer's position isn't randomized.
- Very short or nonsensical notes can still produce a technically valid
  but low-quality study set — the schema is enforced, but content quality
  isn't.

## Time spent

[Prashant: fill in your actual time spent — the assignment specifically
asks for this and flags honesty about AI usage as counting in your favor.]
