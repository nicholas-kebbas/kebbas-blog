import * as THREE from 'three';
import { createAlexandriaScene } from '../lib/alexandria-scene';
import { createAlexandriaRendering } from '../lib/alexandria-rendering';
import { movementVector, moveWithinWalkable } from '../lib/first-person-navigation';

export async function createAlexandriaExperience(dialog: HTMLDialogElement, view: HTMLElement, signal: AbortSignal) {
  // Download and decode before allocating a GPU context. Abort owns all loads.
  const world = await createAlexandriaScene(signal);
  if (signal.aborted) { world.dispose(); signal.throwIfAborted(); }
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
  catch (error) { world.dispose(); throw error; }
  const abortRenderer = () => { renderer.dispose(); renderer.forceContextLoss(); };
  signal.addEventListener('abort', abortRenderer, { once: true });
  const cleanupOnError: Array<() => void> = [abortRenderer, () => world.dispose(), () => signal.removeEventListener('abort', abortRenderer)];
  try {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.info.autoReset = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .92;
  // The sky sphere must remain beyond the camera even at either end of the walk.
  const camera = new THREE.PerspectiveCamera(64, 1, .08, 600);
  camera.rotation.order = 'YXZ';
  signal.throwIfAborted();
  const rendering = await createAlexandriaRendering(renderer, world.scene, camera, signal);
  cleanupOnError.push(() => rendering.dispose());
  signal.throwIfAborted();
  view.replaceChildren(renderer.domElement);
  view.dataset.detail = world.fallbackAssets.length || !rendering.environmentLoaded ? 'reduced' : 'full';
  const listeners = new AbortController();
  cleanupOnError.push(() => listeners.abort());
  const options = { signal: listeners.signal };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = new Set<string>();
  const held = new Map<number, string>();
  const location = dialog.querySelector<HTMLElement>('[data-alexandria-location]')!;
  const note = dialog.querySelector<HTMLElement>('[data-alexandria-note]')!;
  let position = { x: world.spawn.x, z: world.spawn.z };
  let yaw = world.spawn.yaw;
  let pitch = .22;
  let drag: { id: number; x: number; y: number } | null = null;
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let intro = reduced.matches ? 1 : 0;
  let disposed = false;
  let failed = false;
  let currentLandmark = '';
  let lastPublished = 0;
  cleanupOnError.push(() => { disposed = true; cancelAnimationFrame(frame); });
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const inputKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
  const descriptions: Record<string, string> = {
    court: 'Warm windows. Somewhere, a story is beginning.',
    bridge: 'Above the mist, beneath the northern lights.',
    terrace: 'The castle watches over a sleeping city.',
  };

  function resize() {
    const { width, height } = view.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.5, Math.sqrt(2400000 / Math.max(1, width * height)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(Math.max(width, 1), Math.max(height, 1));
    rendering.resize(Math.max(width, 1), Math.max(height, 1), ratio);
    camera.aspect = Math.max(width, 1) / Math.max(height, 1);
    camera.updateProjectionMatrix();
    requestFrame();
  }
  function clearInput() {
    keys.clear();
    held.clear();
    if (drag && view.hasPointerCapture(drag.id)) view.releasePointerCapture(drag.id);
    drag = null;
    dialog.querySelectorAll('[data-held]').forEach(el => el.removeAttribute('data-held'));
    last = 0;
  }
  function requestFrame() {
    if (!frame && !disposed && !failed && !document.hidden && dialog.open) frame = requestAnimationFrame(tick);
  }
  function actions() {
    const active = new Set(held.values());
    return {
      forward: Number(keys.has('w') || keys.has('arrowup') || active.has('forward')) - Number(keys.has('s') || keys.has('arrowdown') || active.has('backward')),
      strafe: Number(keys.has('d') || active.has('right')) - Number(keys.has('a') || active.has('left')),
      turn: Number(keys.has('arrowleft') || active.has('turn-left')) - Number(keys.has('arrowright') || active.has('turn-right')),
    };
  }
  function step(forward: number, strafe: number, dt: number) {
    if (!forward && !strafe) return;
    position = moveWithinWalkable(position, movementVector(forward, strafe, yaw, 3.2, dt), world.walkable, .38);
  }
  function updateLocation() {
    const landmark = position.z > 12 ? 'court' : position.z < -30 ? 'terrace' : 'bridge';
    if (landmark === currentLandmark) return;
    currentLandmark = landmark;
    location.textContent = landmark === 'court' ? 'The lantern court' : landmark === 'bridge' ? 'The moonlit bridge' : 'The castle terrace';
    note.textContent = descriptions[landmark] + (view.dataset.detail === 'reduced' ? ' Some surface detail could not load.' : '');
  }
  function tick(time: number) {
    frame = 0;
    if (disposed || failed || document.hidden || !dialog.open) return;
    const frameMs = last ? time - last : 1000 / 60;
    const dt = Math.min(frameMs / 1000, .05);
    last = time;
    elapsed += dt;
    intro = reduced.matches ? 1 : Math.min(1, intro + dt / 1.65);
    const { forward, strafe, turn } = actions();
    if (intro === 1) {
      yaw += turn * dt * 1.35;
      step(forward, strafe, dt);
      dialog.dataset.state = 'ready';
    }
    const ease = 1 - Math.pow(1 - intro, 3);
    camera.position.set(position.x, 1.7 + (1 - ease) * 2.1, position.z + (1 - ease) * 5);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    const fov = 64 + (1 - ease) * 12;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    world.update(reduced.matches ? 0 : elapsed, camera);
    renderer.info.reset();
    rendering.render(dt);
    updateLocation();
    // A compact, inspectable pose is useful for keyboard location feedback and QA.
    if (time - lastPublished > 200) {
      view.dataset.position = `${position.x.toFixed(2)},${position.z.toFixed(2)}`;
      view.dataset.heading = yaw.toFixed(3);
      view.dataset.pitch = pitch.toFixed(3);
      view.dataset.renderCalls = String(renderer.info.render.calls);
      view.dataset.triangles = String(renderer.info.render.triangles);
      view.dataset.frameMs = frameMs.toFixed(1);
      lastPublished = time;
    }
    if (!reduced.matches || forward || strafe || turn || intro < 1) requestFrame();
    else last = 0;
  }
  function reset() {
    clearInput();
    position = { x: world.spawn.x, z: world.spawn.z };
    yaw = world.spawn.yaw;
    pitch = .22;
    intro = 1;
    requestFrame();
  }

  view.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || intro < 1 || drag) return;
    view.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    view.setPointerCapture(event.pointerId);
  }, options);
  view.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    yaw -= (event.clientX - drag.x) * .0035;
    pitch = clamp(pitch - (event.clientY - drag.y) * .0028, -.8, .95);
    drag.x = event.clientX;
    drag.y = event.clientY;
    requestFrame();
  }, options);
  function releaseLook(event: PointerEvent) { if (drag?.id === event.pointerId) drag = null; }
  view.addEventListener('pointerup', releaseLook, options);
  view.addEventListener('pointercancel', releaseLook, options);
  view.addEventListener('lostpointercapture', releaseLook, options);
  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !inputKeys.has(event.key.toLowerCase()) || intro < 1) return;
    event.preventDefault();
    const fresh = !keys.has(event.key.toLowerCase());
    keys.add(event.key.toLowerCase());
    if (fresh) {
      const input = actions();
      yaw += input.turn * 1.35 / 60;
      step(input.forward, input.strafe, 1 / 60);
    }
    requestFrame();
  }, options);
  window.addEventListener('keyup', (event) => { keys.delete(event.key.toLowerCase()); }, options);
  dialog.querySelectorAll<HTMLButtonElement>('[data-fp-action]').forEach(button => {
    const action = button.dataset.fpAction!;
    let pressedAt = 0;
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || intro < 1) return;
      pressedAt = performance.now();
      held.set(event.pointerId, action);
      button.dataset.held = '';
      button.setPointerCapture(event.pointerId);
      requestFrame();
    }, options);
    const release = (event: PointerEvent) => { held.delete(event.pointerId); delete button.dataset.held; };
    button.addEventListener('pointerup', release, options);
    button.addEventListener('pointercancel', release, options);
    button.addEventListener('lostpointercapture', release, options);
    button.addEventListener('click', (event) => {
      if (intro < 1 || (event.detail !== 0 && performance.now() - pressedAt > 180)) return;
      if (action === 'turn-left') yaw += .2;
      else if (action === 'turn-right') yaw -= .2;
      else step(action === 'forward' ? 1 : action === 'backward' ? -1 : 0, action === 'right' ? 1 : action === 'left' ? -1 : 0, .23);
      requestFrame();
    }, options);
  });
  dialog.querySelector('[data-alexandria-reset]')!.addEventListener('click', reset, options);
  window.addEventListener('blur', clearInput, options);
  document.addEventListener('visibilitychange', () => {
    clearInput();
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else requestFrame();
  }, options);
  reduced.addEventListener('change', () => { intro = 1; requestFrame(); }, options);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    failed = true;
    clearInput();
    cancelAnimationFrame(frame);
    frame = 0;
    dialog.dataset.state = 'error';
    dialog.querySelector<HTMLElement>('[data-alexandria-loading]')!.textContent = 'The 3D view was interrupted. Return to the gallery, then open Alexandria again.';
  }, options);
  const observer = new ResizeObserver(resize);
  cleanupOnError.push(() => observer.disconnect());
  observer.observe(view);
  resize();
  dialog.dataset.state = reduced.matches ? 'ready' : 'entering';
  requestFrame();
  signal.removeEventListener('abort', abortRenderer);
  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearInput();
      observer.disconnect();
      listeners.abort();
      rendering.dispose();
      world.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === view) view.replaceChildren();
    },
  };
  } catch (error) {
    for (const cleanup of cleanupOnError.reverse()) cleanup();
    if (renderer.domElement.parentNode === view) view.replaceChildren();
    throw error;
  }
}
