import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Personal Cloud Pro — Private PC Cloud & 4K Streaming",
  description:
    "Turn your Windows PC into a private personal cloud with 4K hardware transcoding, 60 FPS screen mirror, CoreAudio mixer, and zero monthly fees.",
  alternates: { canonical: "/personal-cloud" },
  openGraph: {
    title: "Personal Cloud Pro | HarshEdits",
    description:
      "Stream 4K media, access PC drives anywhere, and remote-control your Windows desktop with zero monthly fees.",
    url: "https://softwarehubs.in/personal-cloud",
  },
};

export default function PersonalCloudLayout({ children }: { children: React.ReactNode }) {
  return children;
}
