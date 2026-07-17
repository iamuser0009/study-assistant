const EXAMPLE_NOTES = `Photosynthesis is the process plants use to convert light energy into chemical energy.
It happens mainly in the chloroplasts, using a pigment called chlorophyll.
The process has two main stages: the light-dependent reactions (in the thylakoid membrane)
and the Calvin cycle (in the stroma). Light-dependent reactions produce ATP and NADPH,
and release oxygen as a byproduct by splitting water molecules.
The Calvin cycle uses ATP and NADPH to fix CO2 into glucose. The overall equation is:
6CO2 + 6H2O + light energy -> C6H12O6 + 6O2.`;

export default function InputPanel({ notes, setNotes, onGenerate, isLoading }) {
  const charCount = notes.length;
  const tooLong = charCount > 8000;

  function handleSubmit(e) {
    e.preventDefault();
    if (!notes.trim() || isLoading || tooLong) return;
    onGenerate();
  }

  return (
    <form className="input-panel" onSubmit={handleSubmit}>
      <label htmlFor="notes" className="input-panel__label">
        Your notes or a topic
      </label>
      <textarea
        id="notes"
        className="input-panel__textarea"
        placeholder="Paste notes, or just describe a topic you want to study…"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={7}
      />
      <div className="input-panel__row">
        <span className={`input-panel__count ${tooLong ? "input-panel__count--over" : ""}`}>
          {charCount}/8000
        </span>
        <div className="input-panel__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setNotes(EXAMPLE_NOTES)}
            disabled={isLoading}
          >
            Use example
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={isLoading || !notes.trim() || tooLong}
          >
            {isLoading ? "Generating…" : "Generate"}
          </button>
        </div>
      </div>
    </form>
  );
}
