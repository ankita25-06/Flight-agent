import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import './globe.css'
// "Earth cartoon" by onirix, CC BY 4.0. Importing it makes the build fail loudly if the file is missing.
import MODEL_URL from './assets/earth_cartoon.glb?url'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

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
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
    camera.position.set(0, 0, 5.2)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8fd8, 1.7))
    const sun = new THREE.DirectionalLight(0xffffff, 2.6)
    sun.position.set(-3, 3, 4)
    scene.add(sun)

    const tilt = new THREE.Group() // axial tilt + hover movement
    tilt.rotation.x = 0.3
    const spin = new THREE.Group() // turns around by itself, or when dragged
    tilt.add(spin)
    scene.add(tilt)

    let mixer
    let disposed = false
    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        if (disposed) return
        const model = gltf.scene
        model.traverse((o) => {
          if (/^ox-logo/.test(o.name)) o.visible = false // hide the author's logo plates
          if (o.isMesh) o.frustumCulled = false
        })
        spin.add(model)
        mixer = new THREE.AnimationMixer(model) // whales swim, ships sail, clouds drift
        gltf.animations.forEach((clip) => mixer.clipAction(clip).play())
        el.classList.add('ready')
      },
      undefined,
      (err) => {
        console.error('Could not load the globe model', err)
        if (disposed) return
        // plain blue ball so the page never looks empty
        spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: '#2c4fc2', flatShading: true })))
        el.classList.add('ready')
      }
    )

    const resize = () => renderer.setSize(el.clientWidth || 1, el.clientWidth || 1, false)
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    // Drag the globe to turn it; it also leans gently toward the mouse.
    let dragging = false, lastX = 0, lastY = 0, vel = 0, px = 0, py = 0
    const down = (e) => {
      dragging = true; lastX = e.clientX; lastY = e.clientY; vel = 0
      el.setPointerCapture?.(e.pointerId); el.classList.add('grabbing')
    }
    const move = (e) => {
      px = e.clientX / window.innerWidth - 0.5
      py = e.clientY / window.innerHeight - 0.5
      if (!dragging) return
      const dx = e.clientX - lastX, dy = e.clientY - lastY
      lastX = e.clientX; lastY = e.clientY
      vel = dx * 0.008
      spin.rotation.y += vel
      tilt.rotation.x = clamp(tilt.rotation.x + dy * 0.005, -0.8, 1.1)
    }
    const up = () => { dragging = false; el.classList.remove('grabbing') }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const clock = new THREE.Clock()
    let raf
    const loop = () => {
      raf = requestAnimationFrame(loop)
      mixer?.update(Math.min(clock.getDelta(), 0.05))
      if (!dragging) {
        if (!reduce) spin.rotation.y += (fast.current ? 0.02 : 0.0035) + vel
        vel *= 0.94
        tilt.rotation.x += (0.3 + py * 0.3 - tilt.rotation.x) * 0.04
        tilt.rotation.z += (-px * 0.25 - tilt.rotation.z) * 0.04
      }
      renderer.render(scene, camera)
    }
    loop()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <>
      <div className="globe" ref={mount} />
      <p className="model-credit">
        3D model “Earth cartoon” by <a href="https://sketchfab.com/onirix" target="_blank" rel="noreferrer">onirix</a>
        {' · '}<a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      </p>
    </>
  )
}