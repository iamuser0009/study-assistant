import { useRef, useState } from "react";
import InputPanel from "./components/InputPanel.jsx";
import FlashcardDeck from "./components/FlashcardDeck.jsx";
import Quiz from "./components/Quiz.jsx";
import { LoadingBanner, ErrorBanner, EmptyState } from "./components/StatusBanner.jsx";
import { generateStudySet, ApiError } from "./api.js";

// idle -> loading -> success | error
export default function App() {
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("idle");
  const [studySet, setStudySet] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("flashcards");

  // Guards against a slow, older request overwriting the result of a
  // newer one: every generate() call gets an id, and we only apply a
  // response if it's still the latest request in flight. We also abort
  // the previous fetch outright so it doesn't keep the network busy.
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  async function generate() {
    const myRequestId = ++requestIdRef.current;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setError(null);

    try {
      const data = await generateStudySet(notes, { signal: controller.signal });
      if (requestIdRef.current !== myRequestId) return; // a newer request superseded this one
      setStudySet(data);
      setTab("flashcards");
      setStatus("success");
    } catch (err) {
      if (err.name === "AbortError") return; // cancelled on purpose, not a real error
      if (requestIdRef.current !== myRequestId) return;
      const message = err instanceof ApiError ? err.message : "Unexpected error. Please try again.";
      setError({ message, details: err.details });
      setStatus("error");
    }
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>Study Assistant</h1>
        <p>Paste your notes, get flashcards and a quiz you can actually interact with.</p>
      </header>

      <InputPanel notes={notes} setNotes={setNotes} onGenerate={generate} isLoading={status === "loading"} />

      <main className="app__main">
        {status === "idle" && <EmptyState />}
        {status === "loading" && <LoadingBanner />}
        {status === "error" && (
          <ErrorBanner message={error.message} details={error.details} onRetry={generate} />
        )}
        {status === "success" && studySet && (
          <div className="results">
            <h2 className="results__topic">{studySet.topic}</h2>
            <div className="tabs" role="tablist">
              <button
                role="tab"
                aria-selected={tab === "flashcards"}
                className={`tabs__btn ${tab === "flashcards" ? "tabs__btn--active" : ""}`}
                onClick={() => setTab("flashcards")}
              >
                Flashcards ({studySet.flashcards.length})
              </button>
              <button
                role="tab"
                aria-selected={tab === "quiz"}
                className={`tabs__btn ${tab === "quiz" ? "tabs__btn--active" : ""}`}
                onClick={() => setTab("quiz")}
              >
                Quiz ({studySet.quiz.length})
              </button>
            </div>

            {tab === "flashcards" && <FlashcardDeck cards={studySet.flashcards} />}
            {tab === "quiz" && <Quiz key={studySet.topic} questions={studySet.quiz} />}
          </div>
        )}
      </main>
    </div>
  );
}
