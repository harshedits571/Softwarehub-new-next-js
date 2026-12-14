import { Metadata, ResolvingMetadata } from "next";
import ProductDetailsClient from "./ProductClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

function readStringArray(field: any): string[] {
  const values = field?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values.map((v: any) => v?.stringValue).filter(Boolean);
}

function readNum(field: any): number {
  return Number(field?.integerValue ?? field?.doubleValue ?? 0);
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
    const f = data.fields;
    if (!f) return null;

    const status = f.status?.stringValue;
    if (status && status !== "approved") return null;

    const versionsRaw = f.Versions?.arrayValue?.values;
    const versions = Array.isArray(versionsRaw)
      ? versionsRaw
          .map((item: any) => {
            const vf = item?.mapValue?.fields;
            if (!vf) return null;
            return {
              Name: String(vf.Name?.stringValue || "Release"),
              Link: "",
              Description: String(vf.Description?.stringValue || ""),
              price: readNum(vf.price),
              priceUSD: readNum(vf.priceUSD),
            };
          })
          .filter((v): v is NonNullable<typeof v> => v !== null)
      : [];

    const featuresRaw = f.features?.arrayValue?.values;
    const features = Array.isArray(featuresRaw)
      ? featuresRaw
          .map((item: any) => {
            const ff = item?.mapValue?.fields;
            if (!ff) return null;
            return {
              title: String(ff.title?.stringValue || ""),
              description: String(ff.description?.stringValue || ""),
              imageUrl: String(ff.imageUrl?.stringValue || ""),
            };
          })
          .filter((feat): feat is NonNullable<typeof feat> => feat !== null)
      : [];

    return {
      id,
      Title: f.Title?.stringValue || "Creator Resource",
      Description:
        f.Description?.stringValue ||
        "Tested creative tool and workflow asset on HarshEdits.",
      DownloadDescription: f.DownloadDescription?.stringValue || "",
      ImageURL: f.ImageURL?.stringValue || "",
      Category: f.Category?.stringValue || "Creative Software",
      isPro: Boolean(f.isPro?.booleanValue),
      price: readNum(f.price),
      priceUSD: readNum(f.priceUSD),
      compatibleWith: readStringArray(f.compatibleWith),
      presetList: readStringArray(f.presetList),
      extraImages: readStringArray(f.extraImages),
      Versions: versions,
      features,
      ownerUid: f.ownerUid?.stringValue || "",
      vendorId: f.vendorId?.stringValue || "",
      isFlatCreatorProduct: Boolean(f.isFlatCreatorProduct?.booleanValue),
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
    title: product.Title,
    description: product.Description.slice(0, 160),
    alternates: {
      canonical: `/products/${id}`,
    },
    openGraph: {
      title: `${product.Title} | HarshEdits`,
      description: product.Description.slice(0, 160),
      url: `https://softwarehubs.in/products/${id}`,
      images: product.ImageURL ? [product.ImageURL] : [],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.Title} | HarshEdits`,
      description: product.Description.slice(0, 160),
      images: product.ImageURL ? [product.ImageURL] : [],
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
        name: product.Title,
        description: product.Description,
        applicationCategory: product.Category,
        operatingSystem: "Windows, macOS",
        url: `https://softwarehubs.in/products/${id}`,
        ...(product.ImageURL ? { image: product.ImageURL } : {}),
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
      <ProductDetailsClient params={params} initialProduct={product} />
    </>
  );
}
