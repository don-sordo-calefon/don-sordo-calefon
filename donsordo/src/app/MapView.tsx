export function MapView({ lat, lng, status }: { lat: number; lng: number; status?: 'red' | 'green' }) {
  const query = `${lat},${lng}`
  const color = status === 'green' ? '#18a150' : '#e74c3c'
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <iframe
        title="Ubicación"
        src={`https://www.google.com/maps?q=${query}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        style={{ border: `3px solid ${color}`, width: '100%', height: 260, borderRadius: 16, display: 'block' }}
      />
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${query}`}
        target="_blank"
        rel="noopener noreferrer"
        className="a-btn a-btn--naranja a-btn--gigante"
        style={{
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          boxShadow: '0 0 16px #ff6b1a, 0 0 32px #ff6b1a',
        }}
      >
        🗺️ IR A REPARAR
      </a>
    </div>
  )
}
