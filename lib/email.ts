import { Resend } from "resend";

let resendClient: Resend | null = null;

function getResendClient(): Resend {
  if (!resendClient) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("RESEND_API_KEY environment variable is not set");
    }
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

function escapeHtml(str: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return str.replace(/[&<>"']/g, (c) => map[c]);
}

function formatDate(dateLike: string): string {
  return new Date(dateLike).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function renderHtml(message: string, createdAt: string, readOnlineUrl: string): string {
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>");
  const sentDate = formatDate(createdAt);

  return `
  <div style="background:#12141a;padding:40px 20px;font-family:Georgia,'Times New Roman',serif;color:#eae6df;">
    <div style="max-width:520px;margin:0 auto;background:#1b1e27;border-radius:12px;padding:36px 32px;border:1px solid #2b2f3a;">
      <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#c99b6b;margin:0 0 20px;">
        Your time capsule has arrived
      </p>
      <p style="font-size:16px;line-height:1.7;margin:0 0 28px;">${safeMessage}</p>
      <p style="font-size:13px;color:#8b8f9a;margin:0 0 26px;">Written on ${sentDate}, sealed until today.</p>
      <a href="${readOnlineUrl}" style="display:inline-block;background:#c99b6b;color:#12141a;text-decoration:none;padding:10px 20px;border-radius:6px;font-size:14px;">
        Read it online
      </a>
    </div>
  </div>`;
}

function renderText(message: string, createdAt: string, readOnlineUrl: string): string {
  const sentDate = formatDate(createdAt);
  return `Your time capsule has arrived.\n\n${message}\n\nWritten on ${sentDate}, sealed until today.\n\nRead it online: ${readOnlineUrl}`;
}

export async function sendCapsuleEmail(params: {
  to: string;
  message: string;
  createdAt: string;
  deliveryToken: string;
}): Promise<void> {
  const { to, message, createdAt, deliveryToken } = params;
  const from = process.env.EMAIL_FROM ?? "Time Capsule <capsule@resend.dev>";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const readOnlineUrl = `${siteUrl}/capsule/${deliveryToken}`;

  const client = getResendClient();
  await client.emails.send({
    from,
    to,
    subject: "Your time capsule has arrived",
    html: renderHtml(message, createdAt, readOnlineUrl),
    text: renderText(message, createdAt, readOnlineUrl),
  });
}
