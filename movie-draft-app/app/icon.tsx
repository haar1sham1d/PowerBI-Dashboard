import { ImageResponse } from 'next/og'

export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '12px',
          background: '#f59e0b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'relative',
            color: '#1e1b4b',
            fontSize: 34,
            fontWeight: 800,
            fontFamily: 'sans-serif',
          }}
        >
          🎬
        </div>
      </div>
    ),
    { ...size }
  )
}
