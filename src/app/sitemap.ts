import { MetadataRoute } from 'next'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://softwarehubs.in';
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'softwarehub-d8309';

  // Public static routes only (never expose private, auth, or admin routes)
  const routes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/personal-cloud`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/creators`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  try {
    // Fetch approved/public products from Firestore REST API
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/products?pageSize=300`,
      { next: { revalidate: 3600 } }
    );

    if (res.ok) {
      const data = await res.json();
      const documents = data.documents || [];

      const productRoutes = documents
        .filter((doc: any) => {
          const status = doc.fields?.status?.stringValue;
          // Exclude unapproved creator drafts/rejected items
          return !status || status === 'approved';
        })
        .map((doc: any) => {
          const id = doc.name.split('/').pop();
          const lastModified = doc.updateTime ? new Date(doc.updateTime) : new Date();

          return {
            url: `${baseUrl}/products/${id}`,
            lastModified,
            changeFrequency: 'weekly' as const,
            priority: 0.8,
          };
        });

      routes.push(...productRoutes);
    }
  } catch (error) {
    console.error("Error generating sitemap for products:", error);
  }

  return routes;
}
