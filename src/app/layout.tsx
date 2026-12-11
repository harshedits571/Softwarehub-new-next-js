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
  title: {
    default: "HarshEdits (SoftwareHubs.in) — Creative Assets, Plugins & Software",
    template: "%s | HarshEdits",
  },
  description:
    "Download tested creative assets, Adobe Premiere Pro & After Effects plugins, scripts, LUTs, courses, and Personal Cloud Pro on SoftwareHubs.in.",
  keywords: [
    "SoftwareHubs",
    "SoftwareHubs.in",
    "HarshEdits",
    "Creative Assets",
    "Adobe Plugins",
    "After Effects Plugins",
    "Premiere Pro Scripts",
    "Video Editing Assets",
    "Personal Cloud Pro",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "HarshEdits (SoftwareHubs.in) — Creative Assets & Software",
    description:
      "Tested creative assets, Adobe plugins, scripts, and Personal Cloud Pro for video editors and motion designers.",
    url: "https://softwarehubs.in",
    type: "website",
    siteName: "HarshEdits — SoftwareHubs.in",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "HarshEdits (SoftwareHubs.in) — Creative Assets & Software",
    description:
      "Tested creative assets, Adobe plugins, scripts, and Personal Cloud Pro on SoftwareHubs.in.",
  },
};

import GlobalScrollReveal from "../components/GlobalScrollReveal";
import VisitorTracker from "../components/VisitorTracker";
import { FreeGiftClaimModal } from "../components/FreeGiftClaimModal";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-MBRHPTW8SH";

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://softwarehubs.in/#organization",
      name: "HarshEdits",
      url: "https://softwarehubs.in",
      email: "harshedits57@gmail.com",
      sameAs: ["https://discord.gg/harshedits"],
    },
    {
      "@type": "WebSite",
      "@id": "https://softwarehubs.in/#website",
      url: "https://softwarehubs.in",
      name: "HarshEdits — SoftwareHubs.in",
      publisher: { "@id": "https://softwarehubs.in/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: "https://softwarehubs.in/?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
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
        {GA_MEASUREMENT_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${GA_MEASUREMENT_ID}', { anonymize_ip: true });
              `}
            </Script>
          </>
        )}
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
