import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Time Capsule",
  description: "Write a message to your future self. It stays sealed until the day you choose.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
