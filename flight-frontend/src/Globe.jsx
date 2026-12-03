import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { feature } from 'topojson-client'
import landTopo from 'world-atlas/land-110m.json'

// Real land outlines -> simple polygons with bounding boxes (for fast lookups).
function landPolygons() {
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

function isLand(polys, lon, lat) {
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

// Low-poly sphere: every triangle is coloured as land or ocean; land is pushed out a little.
function buildGlobe(polys) {
  const base = new THREE.IcosahedronGeometry(1, 16)
  const geo = base.index ? base.toNonIndexed() : base
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const v = new THREE.Vector3()
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i += 3) {
    v.set(0, 0, 0)
    for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, i + k))
    v.divideScalar(3).normalize()
    const lat = (Math.asin(v.y) * 180) / Math.PI
    const lon = (Math.atan2(v.x, v.z) * 180) / Math.PI
    const land = isLand(polys, lon, lat)
    const rnd = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1)
    if (land) c.set(Math.abs(lat) > 64 ? '#e8eee6' : '#9ab544').offsetHSL(0, 0, (rnd - 0.5) * 0.08)
    else c.set('#2c4fc2').offsetHSL(0, 0, (rnd - 0.5) * 0.05)
    for (let k = 0; k < 3; k++) {
      colors.set([c.r, c.g, c.b], (i + k) * 3)
      if (land) pos.setXYZ(i + k, pos.getX(i + k) * 1.03, pos.getY(i + k) * 1.03, pos.getZ(i + k) * 1.03)
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const group = new THREE.Group()
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })))
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 32, 32), new THREE.MeshBasicMaterial({ color: '#1d3a9c' }))) // fills gaps
  return group
}

export default function Globe({ spinFast }) {
  const mount = useRef(null)
  const fast = useRef(false)
  fast.current = spinFast

  useEffect(() => {
    const el = mount.current
    let renderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) } catch { return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20)
    camera.position.set(0, 0, 4.2)
    scene.add(new THREE.AmbientLight(0xffffff, 0.75))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6)
    sun.position.set(-3, 2.5, 4)
    scene.add(sun)

    const tilt = new THREE.Group()
    tilt.rotation.x = 0.35
    const spin = new THREE.Group()
    spin.rotation.y = (-80 * Math.PI) / 180 // starts facing India
    tilt.add(spin)
    scene.add(tilt)

    const resize = () => renderer.setSize(el.clientWidth || 1, el.clientWidth || 1, false)
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    let disposed = false
    // build after first paint so the page appears instantly
    const build = setTimeout(() => { if (!disposed) spin.add(buildGlobe(landPolygons())) }, 60)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame
    const loop = () => {
      frame = requestAnimationFrame(loop)
      if (!reduce) spin.rotation.y += fast.current ? 0.02 : 0.0032
      renderer.render(scene, camera)
    }
    loop()

    return () => {
      disposed = true
      clearTimeout(build)
      cancelAnimationFrame(frame)
      ro.disconnect()
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
  }, [])

  return <div className="globe" ref={mount} />
}