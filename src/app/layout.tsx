import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../context/AuthContext";
import Script from "next/script";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://softwarehubs.in"),
  title: "SoftwareHubs.in - Premium Creative Assets & Software",
  description: "Download premium pre-configured Adobe tools, plugins, VFX packs, and creative assets to build your next big project on SoftwareHubs.in.",
  keywords: ["SoftwareHubs", "SoftwareHubs.in", "Creative Assets", "Adobe Plugins", "VFX Packs", "Premium Software", "Video Editing Assets", "Creators Resources", "Harsh Edits"],
  openGraph: {
    title: "SoftwareHubs.in - Premium Creative Assets & Software",
    description: "Download premium pre-configured Adobe tools, plugins, VFX packs, and creative assets on SoftwareHubs.in.",
    url: "https://softwarehubs.in",
    type: "website",
    siteName: "SoftwareHubs.in Store",
  },
  twitter: {
    card: "summary_large_image",
    title: "SoftwareHubs.in - Premium Creative Assets",
    description: "Download premium creative assets to build your next big project on SoftwareHubs.in.",
  },
};

import GlobalScrollReveal from "../components/GlobalScrollReveal";
import VisitorTracker from "../components/VisitorTracker";
import { FreeGiftClaimModal } from "../components/FreeGiftClaimModal";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Silence browser extension hydration error overlays in local dev
              if (typeof window !== 'undefined') {
                const _err = console.error;
                console.error = (...args) => {
                  if (
                    typeof args[0] === 'string' &&
                    (args[0].includes('bis_skin_checked') ||
                      args[0].includes('ff-content.js') ||
                      args[0].includes('cldmemdnllnccfahbcnjijheaolemfk'))
                  ) {
                    return;
                  }
                  _err(...args);
                };
              }
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning className="font-sans min-h-full flex flex-col bg-[#141415] text-[#ededed] antialiased selection:bg-[#4f8df5]/25 selection:text-[#ededed]">
        <AuthProvider>
          {children}
          <FreeGiftClaimModal />
        </AuthProvider>
        <GlobalScrollReveal />
        <VisitorTracker />
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
