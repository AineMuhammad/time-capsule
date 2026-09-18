"use client";

import { useEffect, useState, type FormEvent } from "react";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_YEARS_OUT = 5;

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Mirrors the server's UTC-based "today" so the picker's bounds always match
// what the API will actually accept, regardless of the visitor's timezone.
function todayUTC(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function getMinDate(): string {
  const d = todayUTC();
  d.setUTCDate(d.getUTCDate() + 1);
  return toISODate(d);
}

function getMaxDate(): string {
  const d = todayUTC();
  d.setUTCFullYear(d.getUTCFullYear() + MAX_YEARS_OUT);
  return toISODate(d);
}

type Status = "idle" | "submitting" | "sealed" | "error";

export default function HomePage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [revealDate, setRevealDate] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [sealedDate, setSealedDate] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/capsules/count")
      .then((res) => res.json())
      .then((data) => setWaiting(typeof data.waiting === "number" ? data.waiting : null))
      .catch(() => setWaiting(null));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      const res = await fetch("/api/capsules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message, revealDate }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setStatus("error");
        return;
      }

      setSealedDate(data.revealDate);
      setStatus("sealed");
      setWaiting((prev) => (typeof prev === "number" ? prev + 1 : prev));
    } catch {
      setError("Network error. Please try again.");
      setStatus("error");
    }
  }

  function reset() {
    setEmail("");
    setMessage("");
    setRevealDate("");
    setSealedDate(null);
    setStatus("idle");
  }

  if (status === "sealed" && sealedDate) {
    return (
      <main className="wrap">
        <div className="sealed fade-in">
          <p className="sealed-mark">Sealed.</p>
          <p className="sealed-sub">
            See you on{" "}
            {new Date(`${sealedDate}T00:00:00Z`).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
            .
          </p>
          <button className="ghost-btn" onClick={reset}>
            Write another
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap">
      <div className="hero fade-in">
        <h1>Time Capsule</h1>
        <p className="tagline">
          Write to your future self. It stays sealed until the day you choose, then arrives in your inbox.
        </p>
      </div>

      <form className="form fade-in" onSubmit={handleSubmit}>
        <label>
          Your email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>

        <label>
          Your message
          <textarea
            required
            rows={8}
            maxLength={MAX_MESSAGE_LENGTH}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Dear future me..."
          />
          <span className="char-count">
            {message.length} / {MAX_MESSAGE_LENGTH}
          </span>
        </label>

        <label>
          Reveal date
          <input
            type="date"
            required
            min={getMinDate()}
            max={getMaxDate()}
            value={revealDate}
            onChange={(e) => setRevealDate(e.target.value)}
          />
        </label>

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={status === "submitting"}>
          {status === "submitting" ? "Sealing..." : "Seal it"}
        </button>
      </form>

      {typeof waiting === "number" && (
        <p className="counter">
          {waiting} capsule{waiting === 1 ? "" : "s"} currently waiting to be opened
        </p>
      )}
    </main>
  );
}
