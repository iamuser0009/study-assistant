import { useEffect, useState, useCallback } from "react";

export default function FlashcardDeck({ cards }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const goNext = useCallback(() => {
    setFlipped(false);
    setIndex((i) => Math.min(i + 1, cards.length - 1));
  }, [cards.length]);

  const goPrev = useCallback(() => {
    setFlipped(false);
    setIndex((i) => Math.max(i - 1, 0));
  }, []);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goNext, goPrev]);

  if (!cards || cards.length === 0) return null;
  const card = cards[index];

  return (
    <div className="deck">
      <div className="deck__progress">
        Card {index + 1} of {cards.length}
      </div>
      <button
        type="button"
        className={`flashcard ${flipped ? "flashcard--flipped" : ""}`}
        onClick={() => setFlipped((f) => !f)}
        aria-label="Flip flashcard"
      >
        <div className="flashcard__inner">
          <div className="flashcard__face flashcard__face--front">
            <span className="flashcard__label">Question</span>
            <p>{card.question}</p>
          </div>
          <div className="flashcard__face flashcard__face--back">
            <span className="flashcard__label">Answer</span>
            <p>{card.answer}</p>
          </div>
        </div>
      </button>
      <div className="deck__controls">
        <button className="btn btn--secondary" onClick={goPrev} disabled={index === 0}>
          ← Prev
        </button>
        <span className="deck__hint">Tap card or press Space to flip</span>
        <button
          className="btn btn--secondary"
          onClick={goNext}
          disabled={index === cards.length - 1}
        >
          Next →
        </button>
      </div>
    </div>
  );
}
