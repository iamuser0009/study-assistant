import { useMemo, useState } from "react";

/**
 * `questions` is always the full, original quiz array (stable identity
 * from the parent). `roundIndices` is the subset of indices into that
 * array being asked in the current round, so "retest wrong answers"
 * can narrow the round without ever losing track of the original
 * question/answer/options data.
 */
export default function Quiz({ questions }) {
  const allIndices = useMemo(() => questions.map((_, i) => i), [questions]);
  const [roundIndices, setRoundIndices] = useState(allIndices);
  const [answers, setAnswers] = useState({}); // { [questionIndex]: selectedOption }
  const [submitted, setSubmitted] = useState(false);
  const [roundNumber, setRoundNumber] = useState(1);

  function selectAnswer(qIndex, optionIndex) {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qIndex]: optionIndex }));
  }

  function handleSubmit() {
    setSubmitted(true);
  }

  const wrongIndices = roundIndices.filter((i) => answers[i] !== questions[i].correctIndex);
  const answeredCount = roundIndices.filter((i) => answers[i] !== undefined).length;
  const score = roundIndices.length - wrongIndices.length;

  function retestWrong() {
    setRoundIndices(wrongIndices);
    setAnswers({});
    setSubmitted(false);
    setRoundNumber((n) => n + 1);
  }

  function restartFull() {
    setRoundIndices(allIndices);
    setAnswers({});
    setSubmitted(false);
    setRoundNumber(1);
  }

  return (
    <div className="quiz">
      {roundNumber > 1 && (
        <div className="quiz__round-label">Round {roundNumber} · retesting missed questions</div>
      )}
      {roundIndices.map((qIndex) => {
        const q = questions[qIndex];
        const selected = answers[qIndex];
        const isCorrect = selected === q.correctIndex;
        return (
          <fieldset
            key={qIndex}
            className={`quiz__question ${
              submitted ? (isCorrect ? "quiz__question--correct" : "quiz__question--incorrect") : ""
            }`}
          >
            <legend>{q.question}</legend>
            <div className="quiz__options">
              {q.options.map((opt, optIndex) => {
                const isSelected = selected === optIndex;
                const isAnswerKey = submitted && optIndex === q.correctIndex;
                return (
                  <label
                    key={optIndex}
                    className={`quiz__option ${isSelected ? "quiz__option--selected" : ""} ${
                      isAnswerKey ? "quiz__option--key" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q-${qIndex}`}
                      checked={isSelected}
                      onChange={() => selectAnswer(qIndex, optIndex)}
                      disabled={submitted}
                    />
                    {opt}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <div className="quiz__footer">
        {!submitted ? (
          <button
            className="btn btn--primary"
            onClick={handleSubmit}
            disabled={answeredCount < roundIndices.length}
          >
            Submit ({answeredCount}/{roundIndices.length} answered)
          </button>
        ) : (
          <>
            <div className="quiz__score">
              Score: {score}/{roundIndices.length}
            </div>
            <div className="quiz__actions">
              {wrongIndices.length > 0 && (
                <button className="btn btn--primary" onClick={retestWrong}>
                  Retest {wrongIndices.length} wrong answer{wrongIndices.length > 1 ? "s" : ""}
                </button>
              )}
              <button className="btn btn--secondary" onClick={restartFull}>
                Restart full quiz
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
