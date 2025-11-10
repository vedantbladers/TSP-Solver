import React from 'react'

export default function Map({ points = [], route = null, overlays = [], routeColor = '#ef4444', width = 900, height = 600 }) {
  const routePts = route && route.length === points.length ? route.map(i => points[i]) : null

  return (
    <div className="bg-white shadow rounded p-2">
      <svg width={width} height={height} style={{ background: '#eef2ff' }}>
        {/* overlays: array of { route, color, width, opacity } */}
        {overlays && overlays.map((ov, idx) => {
          if (!ov || !ov.route || ov.route.length !== points.length) return null
          const pts = ov.route.map(i => points[i])
          const segs = pts.map((p, i) => {
            const a = p
            const b = pts[(i + 1) % pts.length]
            const mx = (a.x + b.x) / 2
            const my = (a.y + b.y) / 2
            const d = Math.hypot(a.x - b.x, a.y - b.y)
            return { x: mx, y: my, d }
          })
          return (
            <g key={'ov-'+idx} opacity={ov.opacity ?? 0.6}>
              <polyline points={pts.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={ov.color || '#888'} strokeWidth={ov.width || 1} />
              <line x1={pts[pts.length - 1].x} y1={pts[pts.length - 1].y} x2={pts[0].x} y2={pts[0].y} stroke={ov.color || '#888'} strokeWidth={ov.width || 1} />
              {segs.map((s, si) => (
                <text key={si} x={s.x} y={s.y} fontSize={11} textAnchor="middle" dominantBaseline="middle" fill="#111827" stroke="#ffffff" strokeWidth={0.9} paintOrder="stroke" style={{ fontWeight: 600 }}>{s.d.toFixed(1)}</text>
              ))}
            </g>
          )
        })}

        {routePts && routePts.length > 0 && (
          <g>
            <polyline
              points={routePts.map(p => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={routeColor}
              strokeWidth={2}
            />
            <line x1={routePts[routePts.length - 1].x} y1={routePts[routePts.length - 1].y} x2={routePts[0].x} y2={routePts[0].y} stroke={routeColor} strokeWidth={2} />
            {routePts.map((p, i) => {
              const a = p
              const b = routePts[(i + 1) % routePts.length]
              const mx = (a.x + b.x) / 2
              const my = (a.y + b.y) / 2
              const d = Math.hypot(a.x - b.x, a.y - b.y)
              return (
                <text key={'t-'+i} x={mx} y={my} fontSize={12} textAnchor="middle" dominantBaseline="middle" fill="#111827" stroke="#ffffff" strokeWidth={0.9} paintOrder="stroke" style={{ fontWeight: 600 }}>{d.toFixed(1)}</text>
              )
            })}
          </g>
        )}

        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={5} fill="#111827" />
            <text x={p.x + 10} y={p.y - 6} fontSize={12} fill="#0f172a" stroke="#ffffff" strokeWidth={0.8} paintOrder="stroke" style={{ fontWeight: 700 }}>{i}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}
