export class ApiError extends Error {
  constructor(message, { status, details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

/**
 * Calls the backend to generate a study set. Accepts an AbortSignal so
 * the caller can cancel an in-flight request (e.g. the user edits their
 * notes and hits "Generate" again before the first response arrives).
 */
export async function generateStudySet(notes, { signal } = {}) {
  let response;
  try {
    response = await fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ notes }),
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err; // let caller distinguish cancellation
    throw new ApiError("Could not reach the server. Check your connection and try again.");
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new ApiError("Server returned an unreadable response.", { status: response.status });
  }

  if (!response.ok) {
    throw new ApiError(body?.error || `Request failed (${response.status})`, {
      status: response.status,
      details: body?.details,
    });
  }

  return body.data;
}
