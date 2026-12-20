// Exercise the real mic and XR event handlers offline, without a headset or a microphone.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const scripts = ['camera.js', 'ambience.js', 'rhythm.js', 'jump.js', 'walk.js'].map(filename =>
  new Script(readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8'), {filename}))
const target = fields => Object.assign(new EventTarget(), fields)
const emit = (to, type, fields) => to.dispatchEvent(Object.assign(new Event(type), fields))

async function enterVR({arm = true, muted, monitor, denyXR, micError, desktop} = {}) {
  let now = 0, nextFrame, requests = 0, monitoring = false
  const rhythm = [], hops = []
  const stats = {vrEntered: 0, micEnabled: 0, vrWithMic: 0}
  const contexts = new Set()
  let lamp = 0, lastView
  const timers = new Map()
  function advance(ms) {
    now += ms
    for (const [fn, at] of timers) if (at <= now) {
      timers.delete(fn)
      fn()
    }
  }
  const track = target({enabled: true, readyState: 'live', stop() { this.readyState = 'ended' }})
  const stream = {getTracks: () => [track], getAudioTracks: () => [track]}
  const graph = {
    track(pickup) { this.pickup = pickup }, set() {}, level: () => 0,
    audible(on) { monitoring = on }, cut() { monitoring = false }
  }
  const session = target({
    visibilityState: 'visible', inputSources: [],
    requestReferenceSpace: async () => target(),
    updateRenderState(state) { this.renderState = state },
    requestAnimationFrame(fn) { nextFrame = fn }
  })
  const gl = {
    getContextAttributes: () => ({xrCompatible: true}),
    bindFramebuffer() {}, enable() {}, disable() {}, viewport() {}, scissor() {}
  }
  const ui = {}
  const page = target({
    console, innerWidth: 900, innerHeight: 600, devicePixelRatio: 1,
    performance: {now: () => now}, matchMedia: () => ({matches: false}),
    requestAnimationFrame() {}, cancelAnimationFrame() {},
    setTimeout(fn, ms) { timers.set(fn, now + ms); return fn },
    clearTimeout: fn => timers.delete(fn),
    document: target({
      getElementById(id) {
        return ui[id] ||= target({children: [], style: {}, firstElementChild: {style: {}},
          getContext: () => gl, setAttribute() {}})
      }
    }),
    navigator: {
      xr: {
        isSessionSupported: async () => true,
        async requestSession() {
          if (denyXR) throw Object.assign(new Error(), {name: 'NotAllowedError'})
          return session
        }
      },
      mediaDevices: {async getUserMedia() {
        requests++
        if (micError) throw Object.assign(new Error(), {name: micError})
        return stream
      }}
    },
    Image: class { set src(url) { this.onload() } },
    AudioContext: class {
      constructor() { contexts.add(this); this.state = 'suspended' }
      async resume() { this.state = 'running' }
      async close() { contexts.delete(this); this.state = 'closed' }
    },
    XRWebGLLayer: class { getViewport() { return {x: 0, y: 0, width: 100, height: 100} } },
    createBloom: () => ({
      moods: [Array(3).fill([0, 0, 0])],
      render(vp, eye) { lastView = {vp, eye} },
      setMic(value) { lamp = value },
      jumpCrowd: {reset() {}, cue(time, x, z) { hops.push({time, x, z}) }},
      setRhythm(beat, strength) { rhythm.push({beat, strength}) }
    }),
    BloomStats: {
      micEnabled() { stats.micEnabled++ },
      vrEntered() { stats.vrEntered++ },
      vrWithMic() { stats.vrWithMic++ }
    },
    BloomDesk: {makeDesk: () => ({atMic() {}, paint() {}})}
  })
  if (monitor) page.BloomMonitor = monitor
  page.window = page
  const context = createContext(page)
  for (const script of scripts) await script.runInContext(context)
  // Keep the real spatial pickup, substituting only the Web Audio graph.
  page.BloomPA.mixGraph = () => { monitoring = true; return graph }
  assert.equal(requests, 0, 'page load never opens the mic')
  if (arm) await ui.micToggle.onclick()
  if (muted) ui.micMute.onclick()
  desktop?.(page)
  await ui.vr.onclick()

  const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,1.63,0,1]
  const transform = {matrix, position: {x: 0, y: 1.63, z: 0}, inverse: {matrix}}
  const pose = {transform, views: [{transform, projectionMatrix: matrix}]}
  function draw(tracked = true, pitch = 0, height = 1.63, emulated = false) {
    pose.emulatedPosition = emulated
    matrix[13] = transform.position.y = height
    matrix[9] = -Math.sin(pitch)
    matrix[6] = -matrix[9]
    matrix[5] = matrix[10] = Math.cos(pitch)
    advance(16)
    nextFrame(now, {session, getViewerPose: () => tracked ? pose : null})
  }
  function visible(state) {
    session.visibilityState = state
    emit(session, 'visibilitychange')
  }
  function check(on) {
    assert.equal(track.readyState, 'live')
    assert.equal(track.enabled, on, 'microphone track')
    assert.equal(monitoring, on, 'PA monitor')
    assert.equal(lamp, on ? 1 : -1, 'on-stand mic status')
  }
  function stopped() {
    assert.equal(track.readyState, 'ended')
    assert.equal(monitoring, false)
    assert.equal(lamp, 0, 'unpowered mic has no indicator')
    assert.equal(requests, 1, 'no automatic mic reacquisition')
  }
  if (!denyXR) {
    draw()
    if (arm && !micError) check(!muted)
  }
  function off() {
    assert.equal(monitoring, false)
    assert.equal(lamp, 0)
    assert.equal(stats.micEnabled, 0)
    assert.equal(stats.vrWithMic, 0)
  }
  return {draw, visible, rhythm, hops, check, stopped, off, session, track, page, ui, stats, contexts, graph,
    view: () => lastView, requests: () => requests}
}

// A muted performer can lead the same crowd with both pitch and height.
// Keep nodding through each hop, including while the switcher has input focus.
{
  const {draw, visible, session, rhythm, hops, check, ui} = await enterVR({muted: true})
  let frame = 0
  function nod(rise = 0, emulated = false) {
    const pitch = -.06 * Math.cos(frame++ * .016 * Math.PI * 4) // 120 BPM
    draw(true, pitch, 1.63 + rise, emulated)
  }
  for (let i = 0; i < 250; i++) nod()
  assert.equal(rhythm.at(-1).strength, 1)
  assert.equal(hops.length, 0, 'nodding alone never triggers a hop')
  function hop(emulated = false) {
    const beat = rhythm.at(-1).beat
    for (let i = 0; i < 90; i++) {
      const t = i * .016 - .8
      nod(Math.max(0, 4.905 * t * (.32-t)), emulated)
      assert.equal(rhythm.at(-1).strength, 1, 'a hop never interrupts steady nods')
    }
    assert(Math.abs(rhythm.at(-1).beat - beat - 90 * .016 * 2) < .1, 'the beat keeps advancing at 120 BPM')
    check(false)
  }
  hop(true)
  assert.equal(hops.length, 0, 'ignore emulated headset height')
  hop()
  assert.equal(hops.length, 1)
  visible('visible-blurred')
  hop()
  assert.equal(hops.length, 2)
  for (let i = 0; i < 180; i++) draw(false)
  assert.equal(rhythm.at(-1).strength, 0, 'the crowd settles after tracking loss')
  emit(session, 'end')
  assert.match(ui.xrReport.textContent, /Last nod tempo (119|120|121) BPM/)
  assert.match(ui.xrReport.textContent, /Jumps detected 2/)
}

const right = {handedness: 'right'}
const left = {handedness: 'left'}
const start = (session, inputSource = right) => emit(session, 'squeezestart', {inputSource})
const end = (session, inputSource = right) => emit(session, 'squeezeend', {inputSource})
function height(page, feetBelowTop) {
  const {mic} = page.BloomCam
  const drop = feetBelowTop * .3048
  assert.equal(mic.drop, drop, 'one foot per height step')
  assert(Math.abs(mic.center[1] - (1.5 + mic.ball * Math.sin(mic.slope) - drop)) < 1e-6,
    'the pickup follows the capsule')
}
{
  const {page, session, draw, check, visible, requests, graph} = await enterVR()
  height(page, 0)
  const top = graph.pickup
  start(session, left)
  start(session, left)
  draw()
  height(page, 1)
  assert(graph.pickup.gain < top.gain, 'lowering the mic moves it away from a tall singer')
  draw(true, 0, 1.63 - .3048)
  assert(Math.abs(graph.pickup.gain - top.gain) < 1e-6, 'a shorter singer gets the same pickup')
  check(true)
  start(session)
  end(session)
  end(session, left)
  height(page, 1)
  check(false)
  start(session, left)
  end(session, left)
  height(page, 2)
  check(false)
  visible('visible-blurred')
  start(session, left)
  end(session, left)
  visible('visible')
  draw()
  height(page, 2)
  start(session, left)
  end(session, left)
  height(page, 0)
  check(false)
  assert.equal(requests(), 1, 'changing height reuses the current mic')
  emit(session, 'end')
}
{
  const {draw, visible, check, stopped, session} = await enterVR()
  visible('visible-blurred')
  draw(false)
  check(false)
  start(session)
  visible('visible')
  draw()
  check(true)
  draw(false)
  draw(false)
  check(false)
  draw()
  check(true)
  start(session)
  start(session)
  end(session)
  check(false)
  visible('visible-blurred')
  draw(false)
  visible('visible')
  draw()
  check(false) // Manual mute survives restoring focus and tracking.
  start(session)
  end(session)
  check(true)
  visible('hidden')
  stopped()
  visible('visible')
  draw()
  start(session)
  stopped()
  emit(session, 'end')
}
{
  const {draw, session, check, visible} = await enterVR()
  const button = {pressed: false, value: 0}
  const pad = {handedness: 'right', gamepad: {mapping: 'xr-standard', buttons: [{pressed: true}, button]}}
  session.inputSources = [pad]
  function analog(value) {
    button.value = value
    button.pressed = value >= .9
    draw()
  }
  analog(1) // Already held on controller connection.
  check(true)
  analog(0)
  check(true) // The index trigger never mutes.
  analog(.82)
  check(false)
  analog(.55)
  analog(.95)
  start(session, pad) // Delayed squeeze event after the physical press.
  check(false)
  end(session, pad)
  analog(1)
  check(false)
  analog(0)
  start(session, pad) // Event before button data.
  check(true)
  draw()
  analog(1)
  draw()
  check(true)
  analog(0)
  end(session, pad)
  analog(1) // Button only.
  check(false)
  visible('visible-blurred')
  visible('visible')
  draw()
  check(false)
  analog(0)
  analog(1)
  check(true)
  analog(0)
  start(session, pad)
  check(false)
  analog(0)
  analog(0) // No squeezeend delivered. Neutral readings re-arm the button.
  start(session, pad)
  check(true)
  end(session, pad)
  emit(session, 'end')
}
{
  // Production always requires an explicit mic opt-in, even with a paired phone.
  const monitor = {active: true, live: true, fit: {mount: 'mic'}}
  const {page, session, draw, requests, stats, off, view} = await enterVR({arm: false, monitor})
  const current = view()
  assert.deepEqual(Array.from(current.eye), Array.from(page.BloomCam.startCamera(1).eye),
    'phone mode begins at the mic even with no audio input')
  monitor.active = monitor.live = false
  monitor.invalidate()
  draw()
  assert.deepEqual(view(), current, 'disconnecting does not move the singer')
  start(session)
  end(session)
  start(session, left)
  end(session, left)
  draw()
  height(page, 1)
  assert.equal(requests(), 0, 'VR entry and controller actions never arm the mic')
  assert.deepEqual(stats, {vrEntered: 1, micEnabled: 0, vrWithMic: 0})
  off()
  emit(session, 'end')
}
{
  let stops = 0
  const monitor = {active: false, live: false, stop() { stops++ }}
  const {session} = await enterVR({arm: false, monitor})
  emit(session, 'end')
  assert.equal(stops, 1, 'exit also clears a pending pairing')
}
{
  const desktop = page => {
    emit(page, 'keydown', {code: 'KeyG'})
    emit(page, 'keydown', {code: 'KeyG', repeat: true})
    emit(page, 'keyup', {code: 'KeyG'})
    height(page, 1)
  }
  const {page, session} = await enterVR({arm: false, desktop})
  height(page, 1)
  emit(session, 'end')
}
{
  const {session, check, draw, requests, stats} = await enterVR({muted: true})
  check(false)
  assert.equal(stats.vrWithMic, 0, 'a pre-muted mic stays muted on entry')
  start(session)
  end(session)
  draw()
  check(true)
  assert.equal(requests(), 1, 'reuse the manually enabled microphone')
  assert.deepEqual(stats, {vrEntered: 1, micEnabled: 1, vrWithMic: 1})
  emit(session, 'end')
}
{
  const {requests, off, stats, contexts} = await enterVR({arm: false, denyXR: true})
  assert.equal(requests(), 0, 'no capture when VR entry fails')
  assert.equal(contexts.size, 0, 'failed VR entry releases any prepared audio context')
  assert.equal(stats.vrEntered, 0)
  off()
}
for (const micError of ['NotAllowedError', 'NotFoundError']) {
  const {draw, visible, requests, session, stats, off, contexts, page} = await enterVR({micError})
  assert.equal(stats.vrEntered, 1, 'VR still works without a microphone')
  visible('visible-blurred')
  visible('visible')
  draw()
  start(session)
  end(session)
  start(session, left)
  end(session, left)
  draw()
  height(page, 1)
  assert.equal(requests(), 1, 'refocusing and squeezing do not retry a failed request')
  off()
  assert.equal(contexts.size, 0, 'a failed microphone request releases the audio context')
  emit(session, 'end')
}
{
  // Sharing a phone leaves the grip dedicated to height.
  const monitor = {active: true, live: true, fit: {mount: 'mic'}}
  const {page, session, draw, check, visible} = await enterVR({monitor})
  const grip = {pressed: true, value: 1}, stick = {pressed: false, value: 0}
  const pad = {handedness: 'left', gamepad: {
    mapping: 'xr-standard', buttons: [{}, grip, {}, stick], axes: [0, 0, 0, 0]
  }}
  session.inputSources = [pad]
  function press(button, down) {
    button.pressed = down
    button.value = Number(down)
    draw()
  }
  draw()
  height(page, 0) // Grip held at connection.
  press(grip, false)
  press(grip, true)
  start(session, pad) // Duplicate event after the gamepad reading.
  draw()
  height(page, 1)
  visible('visible-blurred')
  visible('visible')
  draw()
  height(page, 1)
  press(grip, false)
  end(session, pad)
  start(session, pad) // The event can also arrive before the gamepad reading.
  draw()
  press(grip, true)
  height(page, 2)
  press(grip, false)
  end(session, pad)
  press(grip, true) // Button-only fallback.
  press(grip, false)
  press(stick, true)
  press(stick, false)
  height(page, 0)
  assert(monitor.live)
  check(true)
  emit(session, 'end')
}
{
  // Quest can change XR visibility without delivering a frame in between.
  const events = []
  const monitor = {
    active: true, live: true,
    xrState(state) { events.push(state) },
    tick() { events.push('tick') },
    stop() { events.push('stop') }
  }
  const {draw, session, visible, check, stopped} = await enterVR({monitor})
  assert.deepEqual(events.splice(0), ['visible', 'tick'])
  check(true)
  visible('visible-blurred')
  check(false)
  draw()
  draw(false) // The mirror can receive frames even while head tracking is lost.
  visible('visible')
  draw()
  check(true)
  assert.deepEqual(events.splice(0), ['visible-blurred', 'tick', 'tick', 'visible', 'tick'])
  visible('visible-blurred')
  visible('hidden')
  stopped() // Hidden XR ends the mic but leaves sharing under the mirror's control.
  draw()
  visible('visible')
  assert.deepEqual(events.splice(0), ['visible-blurred', 'hidden', 'visible'])
  draw()
  stopped()
  emit(session, 'end')
  assert.deepEqual(events, ['tick', 'stop'])
}
for (const [source, event] of [['session', 'end'], ['page', 'pagehide'], ['track', 'ended']]) {
  const test = await enterVR()
  test.visible('visible-blurred')
  emit(test[source], event)
  test.stopped()
}
console.log('Passed manual mic opt-in, height cycling, right-grip mute, PA pickup and XR phone lifecycle')
