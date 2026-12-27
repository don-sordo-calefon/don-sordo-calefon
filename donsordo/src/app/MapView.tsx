export function MapView({ lat, lng, status }: { lat: number; lng: number; status?: 'red' | 'green' }) {
  const query = `${lat},${lng}`
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <iframe
        title="Ubicación"
        src={`https://www.google.com/maps?q=${query}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        style={{ border: 0, width: '100%', height: 240, borderRadius: 16, display: 'block' }}
      />
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${query}`}
        target="_blank"
        rel="noopener noreferrer"
        className="a-btn a-btn--naranja a-btn--gigante"
        style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
      >
        {status === 'green' ? '🗺️ Ver en Google Maps' : '🗺️ IR A REPARAR'}
      </a>
    </div>
  )
}
