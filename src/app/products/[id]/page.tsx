import { Metadata, ResolvingMetadata } from "next";
import ProductDetailsClient from "./ProductClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function fetchPublicProduct(id: string) {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "softwarehub-d8309";
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/products/${id}`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const status = data.fields?.status?.stringValue;
    if (status && status !== "approved") return null;

    return {
      title: data.fields?.Title?.stringValue || "Creator Resource",
      description:
        data.fields?.Description?.stringValue ||
        "Tested creative tool and workflow asset on HarshEdits.",
      imageUrl: data.fields?.ImageURL?.stringValue || "",
      category: data.fields?.Category?.stringValue || "Creative Software",
      price: Number(
        data.fields?.price?.integerValue ?? data.fields?.price?.doubleValue ?? 0
      ),
    };
  } catch {
    return null;
  }
}

export async function generateMetadata(
  { params }: PageProps,
  _parent: ResolvingMetadata
): Promise<Metadata> {
  const { id } = await params;
  const product = await fetchPublicProduct(id);

  if (!product) {
    return {
      title: "Product Not Found",
      description: "This product is unavailable or does not exist.",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: product.title,
    description: product.description.slice(0, 160),
    alternates: {
      canonical: `/products/${id}`,
    },
    openGraph: {
      title: `${product.title} | HarshEdits`,
      description: product.description.slice(0, 160),
      url: `https://softwarehubs.in/products/${id}`,
      images: product.imageUrl ? [product.imageUrl] : [],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.title} | HarshEdits`,
      description: product.description.slice(0, 160),
      images: product.imageUrl ? [product.imageUrl] : [],
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { id } = await params;
  const product = await fetchPublicProduct(id);

  const productJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: product.title,
        description: product.description,
        applicationCategory: product.category,
        operatingSystem: "Windows, macOS",
        url: `https://softwarehubs.in/products/${id}`,
        ...(product.imageUrl ? { image: product.imageUrl } : {}),
        offers: {
          "@type": "Offer",
          price: product.price || 0,
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
        },
      }
    : null;

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />
      )}
      <ProductDetailsClient params={params} />
    </>
  );
}
