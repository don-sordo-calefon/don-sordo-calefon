export function MapView({ lat, lng, status }: { lat: number; lng: number; status?: 'red' | 'green' }) {
  const query = `${lat},${lng}`
  const color = status === 'green' ? '#18a150' : '#e74c3c'
  const etiqueta = status === 'green' ? '🟢 Ya aceptada / pagada' : '🔴 Pendiente de reparación'
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 14px',
        borderRadius: 999,
        background: color,
        color: '#fff',
        fontWeight: 800,
        fontSize: 14,
        boxShadow: `0 0 12px ${color}, 0 0 24px ${color}`,
        width: 'fit-content',
      }}>
        {etiqueta}
      </div>
      <iframe
        title="Ubicación"
        src={`https://www.google.com/maps?q=${query}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        style={{
          border: `4px solid ${color}`,
          width: '100%',
          height: 280,
          borderRadius: 16,
          display: 'block',
          boxShadow: `0 0 16px ${color}`,
        }}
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
          fontSize: 18,
          fontWeight: 800,
          boxShadow: '0 0 16px #ff6b1a, 0 0 32px #ff6b1a',
        }}
      >
        🗺️ IR A REPARAR
      </a>
    </div>
  )
}
