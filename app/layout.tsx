import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PromptMe Professional — Track 3 | 3F Strategies LLC",
  description:
    "True Brain-to-Brain matching pairing Nquizzy Self-Discovery profiles with verified Therapists, Doctors, ADHD Coaches, and Certified L.E.E.s. Built by ADHD · Made for Everyone · Discovery Before Diagnosis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-cream font-sans text-ink selection:bg-cranberry/15 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
