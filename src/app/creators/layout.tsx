import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Creators Marketplace",
  description:
    "Explore independent creators sharing verified video editing presets, plugins, scripts, and motion design packs on HarshEdits.",
  alternates: { canonical: "/creators" },
};

export default function CreatorsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
