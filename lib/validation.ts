export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_YEARS_OUT = 5;

export class ValidationError extends Error {}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return typeof email === "string" && email.length <= 320 && EMAIL_RE.test(email);
}

function stripControlCharacters(input: string): string {
  let result = "";
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    const isTabOrNewline = code === 9 || code === 10 || code === 13;
    const isControl = code < 32 || code === 127;
    if (isControl && !isTabOrNewline) {
      continue;
    }
    result += ch;
  }
  return result;
}

/**
 * Strips HTML tags and non-printable control characters so stored/emailed
 * messages can never carry markup or terminal-control sequences.
 */
export function sanitizeMessage(raw: string): string {
  const withoutTags = raw.replace(/<[^>]*>/g, "");
  const withoutControlChars = stripControlCharacters(withoutTags);
  return withoutControlChars.trim();
}

export function validateMessage(raw: string): string {
  const sanitized = sanitizeMessage(raw);
  if (sanitized.length === 0) {
    throw new ValidationError("Message cannot be empty");
  }
  if (sanitized.length > MAX_MESSAGE_LENGTH) {
    throw new ValidationError(`Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`);
  }
  return sanitized;
}

/**
 * Reveal date must be strictly after today (in the server's UTC day) and no
 * further than MAX_YEARS_OUT years from now.
 */
export function validateRevealDate(revealDate: Date, now: Date = new Date()): void {
  if (Number.isNaN(revealDate.getTime())) {
    throw new ValidationError("Invalid reveal date");
  }

  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (revealDate.getTime() <= startOfToday) {
    throw new ValidationError("Reveal date must be in the future");
  }

  const maxDate = new Date(now);
  maxDate.setUTCFullYear(maxDate.getUTCFullYear() + MAX_YEARS_OUT);
  if (revealDate.getTime() > maxDate.getTime()) {
    throw new ValidationError(`Reveal date must be within ${MAX_YEARS_OUT} years from today`);
  }
}
