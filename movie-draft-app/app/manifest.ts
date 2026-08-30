import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Top 5 Movie Draft',
    short_name: 'Movie Draft',
    description: 'Draft your all-time top 5 movies with friends',
    start_url: '/',
    display: 'standalone',
    background_color: '#1e1b4b',
    theme_color: '#f59e0b',
    icons: [
      { src: '/icon', sizes: '64x64', type: 'image/png' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  }
}
