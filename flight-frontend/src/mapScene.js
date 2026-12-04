import * as THREE from 'three'
import { landPolygons, isLand } from './land'

// World map is 40 x 20 units: x = lon/180*20, z = -lat/90*10 (north is "away").
const ll = (lon, lat, y = 0) => new THREE.Vector3((lon / 180) * 20, y, -(lat / 90) * 10)
const mat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7 })
const smooth = (x) => x * x * (3 - 2 * x)
const clamp01 = (x) => Math.min(1, Math.max(0, x))

function mapTexture(polys) {
  const W = 2048, H = 1024
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  const sea = g.createLinearGradient(0, 0, 0, H)
  sea.addColorStop(0, '#5aaef0'); sea.addColorStop(1, '#2f86d6')
  g.fillStyle = sea; g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo((i * W) / 12, 0); g.lineTo((i * W) / 12, H); g.stroke() }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, (i * H) / 6); g.lineTo(W, (i * H) / 6); g.stroke() }
  const X = (lon) => ((lon + 180) / 360) * W
  const Y = (lat) => ((90 - lat) / 180) * H
  const fills = ['#e6efb0', '#cfe39a', '#f0e2a8', '#d9eaa6']
  polys.forEach((p, i) => {
    g.beginPath()
    for (const ring of p.rings) {
      ring.forEach(([lo, la], k) => (k ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la))))
      g.closePath()
    }
    g.fillStyle = fills[i % 4]; g.fill('evenodd')
    g.strokeStyle = 'rgba(40,90,60,.45)'; g.lineWidth = 2; g.stroke()
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function stack(parts, color) {
  const g = new THREE.Group(), m = mat(color)
  for (const [geo, y] of parts) { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o) }
  return g
}
const eiffel = () => stack([
  [new THREE.CylinderGeometry(0.1, 0.24, 0.42, 4), 0.21], [new THREE.CylinderGeometry(0.05, 0.1, 0.34, 4), 0.59],
  [new THREE.CylinderGeometry(0.012, 0.05, 0.3, 4), 0.91], [new THREE.ConeGeometry(0.012, 0.12, 4), 1.12]], '#8b6f55')
const burj = () => stack([
  [new THREE.CylinderGeometry(0.1, 0.15, 0.5, 6), 0.25], [new THREE.CylinderGeometry(0.07, 0.1, 0.4, 6), 0.7],
  [new THREE.CylinderGeometry(0.04, 0.07, 0.35, 6), 1.075], [new THREE.CylinderGeometry(0.008, 0.04, 0.35, 6), 1.425]], '#d7e2f2')
function liberty() {
  const g = stack([[new THREE.BoxGeometry(0.2, 0.22, 0.2), 0.11]], '#c9c4b8')
  const green = mat('#7fc4a8'), gold = mat('#f2c14e')
  const add = (geo, m, x, y, r = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.rotation.z = r; g.add(o) }
  add(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 8), green, 0, 0.43)
  add(new THREE.SphereGeometry(0.05, 8, 6), green, 0, 0.68)
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), green, 0.05, 0.76, -0.3)
  add(new THREE.SphereGeometry(0.028, 8, 6), gold, 0.09, 0.88)
  return g
}
function taj() {
  const g = stack([[new THREE.BoxGeometry(0.6, 0.1, 0.6), 0.05], [new THREE.BoxGeometry(0.36, 0.26, 0.36), 0.23],
    [new THREE.SphereGeometry(0.17, 12, 8), 0.46], [new THREE.ConeGeometry(0.02, 0.12, 6), 0.7]], '#f5f4f0')
  const m = mat('#f5f4f0')
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 8), m)
    o.position.set(x * 0.3, 0.35, z * 0.3); g.add(o)
  }
  return g
}

function buildTrees(polys) {
  const g = new THREE.Group(), leaf = mat('#3d9a4b'), wood = mat('#7a5a3a')
  let seed = 3
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let n = 0, tries = 0
  while (n < 80 && tries < 5000) {
    tries++
    const lon = -105 + rand() * 215, lat = 8 + rand() * 52
    if (!isLand(polys, lon, lat)) continue
    n++
    const t = new THREE.Group()
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), leaf); cone.position.y = 0.18
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 5), wood); trunk.position.y = 0.04
    t.add(cone, trunk)
    t.position.copy(ll(lon, lat)); t.scale.setScalar(0.7 + rand() * 0.6)
    g.add(t)
  }
  return g
}

function buildClouds() {
  const g = new THREE.Group()
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1 })
  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let n = 0; n < 20; n++) {
    const cx = -16 + rand() * 34, cy = 1.9 + rand() * 1.1, cz = -9 + rand() * 11
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + rand() * 0.14, 0), m)
      p.position.set(cx + (rand() - 0.5) * 0.7, cy + (rand() - 0.5) * 0.15, cz + (rand() - 0.5) * 0.5)
      p.scale.y = 0.65; p.rotation.set(rand() * 3, rand() * 3, rand() * 3)
      g.add(p)
    }
  }
  return g
}

// Airliner built from simple shapes. Nose points along +x.
function buildPlane() {
  const g = new THREE.Group()
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 })
  const grey = mat('#d9ddea'), blue = mat('#1f3d99')
  const glass = new THREE.MeshStandardMaterial({ color: '#8ee0ff', roughness: 0.2 })
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o)
  }
  add(new THREE.CapsuleGeometry(0.09, 0.8, 6, 16), white, 0, 0, 0, 0, 0, Math.PI / 2)
  add(new THREE.BoxGeometry(0.86, 0.014, 0.188), blue, 0, -0.012, 0)
  for (const s of [1, -1]) {
    add(new THREE.BoxGeometry(0.3, 0.016, 0.72), white, -0.06, -0.02, s * 0.42, 0, -s * 0.5, 0)
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 12), grey, 0.02, -0.1, s * 0.3, 0, 0, Math.PI / 2)
    add(new THREE.BoxGeometry(0.14, 0.012, 0.3), white, -0.47, 0.01, s * 0.16, 0, -s * 0.4, 0)
  }
  add(new THREE.BoxGeometry(0.22, 0.26, 0.018), white, -0.44, 0.15, 0, 0, 0, 0.35)
  add(new THREE.BoxGeometry(0.05, 0.025, 0.15), glass, 0.36, 0.05, 0)
  for (let i = 0; i < 14; i++) {
    const x = 0.28 - i * 0.045
    add(new THREE.CircleGeometry(0.014, 10), glass, x, 0.018, 0.0895)
    add(new THREE.CircleGeometry(0.014, 10), glass, x, 0.018, -0.0895, 0, Math.PI, 0)
  }
  return g
}

export function startJourney(el, duration) {
  let renderer
  try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { return () => {} }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  el.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#bfe0ff')
  const camera = new THREE.PerspectiveCamera(50, 1, 0.03, 200)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9bbcff, 1.4))
  const sun = new THREE.DirectionalLight(0xffffff, 2.4)
  sun.position.set(6, 10, 5)
  scene.add(sun)

  const polys = landPolygons()
  const map = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ map: mapTexture(polys) }))
  map.rotation.x = -Math.PI / 2
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: '#2f86d6' }))
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.02
  scene.add(sea, map, buildTrees(polys))

  for (const [make, lon, lat, s] of [[liberty, -74, 40.7, 0.9], [eiffel, 2.35, 48.86, 0.8], [burj, 55.27, 25.2, 0.6], [taj, 78.04, 27.17, 0.9]]) {
    const o = make(); o.position.copy(ll(lon, lat)); o.scale.setScalar(s); scene.add(o)
  }
  const clouds = buildClouds()
  scene.add(clouds)

  const path = new THREE.CatmullRomCurve3([
    ll(-100, 40, 1.9), ll(-74, 44, 1.5), ll(-40, 50, 1.8), ll(2.3, 52, 1.6),
    ll(30, 42, 1.7), ll(55.3, 28, 1.5), ll(78, 30, 1.35), ll(100, 28, 1.6)])
  const route = path.getPoints(240).map((p) => new THREE.Vector3(p.x, 0.03, p.z))
  const dashes = new THREE.Line(new THREE.BufferGeometry().setFromPoints(route), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.16, gapSize: 0.12 }))
  dashes.computeLineDistances()
  scene.add(dashes)

  const plane = buildPlane()
  scene.add(plane)

  const resize = () => {
    const w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(el)

  const t0 = performance.now()
  let raf
  const loop = (now) => {
    raf = requestAnimationFrame(loop)
    const u = clamp01((now - t0) / (duration * 1000))
    const pt = 0.03 + 0.9 * u
    const P = path.getPointAt(pt)
    const T = path.getTangentAt(pt).normalize()
    plane.position.copy(P)
    plane.rotation.set(Math.sin(now * 0.0012) * 0.06, Math.atan2(-T.z, T.x), Math.asin(THREE.MathUtils.clamp(T.y, -1, 1)), 'YZX')
    plane.updateMatrixWorld(true)

    // Follow camera: behind and beside the plane, starting high and swooping down.
    const side = new THREE.Vector3(-T.z, 0, T.x).normalize()
    const d = smooth(clamp01(u / 0.25))
    const follow = path.getPointAt(Math.max(0, pt - 0.05))
      .addScaledVector(side, 0.8).add(new THREE.Vector3(0, 0.45 + 5 * (1 - d), 1.5 * (1 - d)))
    // Finale: slide in beside the fuselage until it fills the screen.
    const k = smooth(clamp01((u - 0.78) / 0.19))
    const close = plane.localToWorld(new THREE.Vector3(0.05, 0.03, 0.3 - 0.06 * k))
    camera.position.lerpVectors(follow, close, k)
    camera.lookAt(new THREE.Vector3().lerpVectors(P.clone().addScaledVector(T, 0.6), P, k))

    clouds.position.x = Math.sin(now * 0.0001) * 0.6
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(loop)

  return () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove() }
}