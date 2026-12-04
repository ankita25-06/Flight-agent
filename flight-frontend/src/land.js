import { feature } from 'topojson-client'
import landTopo from 'world-atlas/land-110m.json'

// Real land outlines as polygons with bounding boxes (for fast "is this point land?" checks).
export function landPolygons() {
  const geo = feature(landTopo, landTopo.objects.land)
  const feats = geo.type === 'FeatureCollection' ? geo.features : [geo]
  const polys = []
  for (const f of feats) {
    const g = f.geometry
    const list = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]
    for (const rings of list) {
      const xs = rings[0].map((p) => p[0])
      const ys = rings[0].map((p) => p[1])
      polys.push({ rings, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) })
    }
  }
  return polys
}

export function isLand(polys, lon, lat) {
  for (const p of polys) {
    if (lon < p.minX || lon > p.maxX || lat < p.minY || lat > p.maxY) continue
    let inside = false
    for (const ring of p.rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]
        const [xj, yj] = ring[j]
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    if (inside) return true
  }
  return false
}