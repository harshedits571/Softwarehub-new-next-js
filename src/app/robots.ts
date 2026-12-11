import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/api/',
          '/auth/',
          '/checkout/',
          '/cloud/',
          '/creator/',
          '/dashboard/',
          '/reset-password/',
          '/success/',
        ],
      },
    ],
    sitemap: 'https://softwarehubs.in/sitemap.xml',
  }
}
