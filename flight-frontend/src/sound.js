// A synthesized jet takeoff: rising engine whine + a filtered "whoosh". No audio file needed.
export function playPlaneSound(seconds = 2.4) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    const ctx = new AC()
    ctx.resume?.()
    const t = ctx.currentTime

    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, t)
    master.gain.exponentialRampToValueAtTime(0.5, t + 0.6)
    master.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    master.connect(ctx.destination)

    // whoosh: noise through a band-pass filter that sweeps upward
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.8
    filter.frequency.setValueAtTime(300, t)
    filter.frequency.exponentialRampToValueAtTime(2200, t + seconds * 0.8)
    noise.connect(filter).connect(master)
    noise.start(t)

    // engine whine: pitch rises as the plane speeds up
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(90, t)
    osc.frequency.exponentialRampToValueAtTime(420, t + seconds * 0.9)
    const oscGain = ctx.createGain()
    oscGain.gain.value = 0.08
    osc.connect(oscGain).connect(master)
    osc.start(t)
    osc.stop(t + seconds)

    setTimeout(() => ctx.close(), seconds * 1000 + 300)
  } catch {
    /* sound is optional, never block login */
  }
}