import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About HarshEdits",
  description:
    "Learn about HarshEdits (SoftwareHubs.in) and our commitment to tested, reliable tools for video editors and motion designers.",
  alternates: { canonical: "/about" },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
