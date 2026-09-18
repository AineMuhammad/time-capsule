import { notFound } from "next/navigation";
import { getCapsuleByToken } from "@/lib/db";
import { decryptMessage } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export default async function CapsulePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const capsule = await getCapsuleByToken(token);

  if (!capsule || !capsule.delivered_at) {
    notFound();
  }

  const message = decryptMessage(capsule.message);
  const sentDate = new Date(capsule.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <main className="capsule-page fade-in">
      <p className="tagline" style={{ marginBottom: 20 }}>
        Written on {sentDate}, sealed until today.
      </p>
      <div className="capsule-message">{message}</div>
    </main>
  );
}
