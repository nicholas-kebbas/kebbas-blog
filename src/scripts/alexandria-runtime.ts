import * as THREE from 'three';
import { createCityScene } from '../lib/city-worlds';
import { createAlexandriaRendering } from '../lib/alexandria-rendering';
import { movementVector, moveWithinWalkable } from '../lib/first-person-navigation';
import { joystickInput } from '../lib/touch-joystick';

export interface ExplorationOptions {
  /** Quiz mode conceals landmark text until the answer is revealed by its UI. */
  anonymous?: boolean;
  canNavigate?: () => boolean;
  onError?: () => void;
  /** Fires once, only after the world has rendered successfully. */
  onFirstFrame?: () => void;
}

export async function createAlexandriaExperience(dialog: HTMLDialogElement, view: HTMLElement, signal: AbortSignal, cityId = 'alexandria', settings: ExplorationOptions = {}) {
  // Download and decode before allocating a GPU context. Abort owns all loads.
  const world = await createCityScene(cityId, signal);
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
  const rendering = await createAlexandriaRendering(renderer, world.scene, camera, signal, { puddles: false, environmentIntensity: world.indoor ? .12 : .28 });
  cleanupOnError.push(() => rendering.dispose());
  signal.throwIfAborted();
  view.replaceChildren(renderer.domElement);
  view.dataset.detail = world.fallbackAssets.length || !rendering.environmentLoaded ? 'reduced' : 'full';
  const listeners = new AbortController();
  cleanupOnError.push(() => listeners.abort());
  const options = { signal: listeners.signal };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = new Set<string>();
  const lookKeys = new Set<string>();
  const sticks = Array.from(dialog.querySelectorAll<HTMLElement>('[data-fp-stick]'), element => ({
    element, id: null as number | null, x: 0, y: 0, centerX: 0, centerY: 0, radius: 1,
  }));
  const walkStick = sticks.find(stick => stick.element.dataset.fpStick === 'move')!;
  const lookStick = sticks.find(stick => stick.element.dataset.fpStick === 'look')!;
  const location = dialog.querySelector<HTMLElement>('[data-alexandria-location]')!;
  const note = dialog.querySelector<HTMLElement>('[data-alexandria-note]')!;
  let position = { x: world.spawn.x, z: world.spawn.z };
  let eyeHeight = (world.heightAt?.(position.x,position.z) ?? 0) + 1.7;
  let yaw = world.spawn.yaw;
  let pitch = world.spawn.pitch ?? .04;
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

  function resize() {
    // Rotation or a viewport change must not leave a thumb held at an old origin.
    clearInput();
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
    lookKeys.clear();
    for (const stick of sticks) {
      const pointer = stick.id;
      stick.id = null;
      stick.x = stick.y = 0;
      stick.element.style.removeProperty('--stick-x');
      stick.element.style.removeProperty('--stick-y');
      delete stick.element.dataset.held;
      if (pointer !== null && stick.element.hasPointerCapture(pointer)) stick.element.releasePointerCapture(pointer);
    }
    if (drag && view.hasPointerCapture(drag.id)) view.releasePointerCapture(drag.id);
    drag = null;
    dialog.querySelectorAll('[data-held]').forEach(el => el.removeAttribute('data-held'));
    last = 0;
  }
  let firstFrameDrawn = false;
  function requestFrame() {
    if (!frame && !disposed && !failed && !document.hidden && dialog.open) frame = requestAnimationFrame(tick);
  }
  const canNavigate = () => settings.canNavigate?.() ?? true;
  function actions() {
    if (!canNavigate()) return { forward: 0, strafe: 0, turn: 0, tilt: 0 };
    return {
      // Analog walking is a little slower than keyboard movement for phone precision.
      forward: Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown')) - walkStick.y * .78,
      strafe: Number(keys.has('d')) - Number(keys.has('a')) + walkStick.x * .78,
      turn: Number(keys.has('arrowleft') || lookKeys.has('arrowleft')) - Number(keys.has('arrowright') || lookKeys.has('arrowright')) - lookStick.x,
      tilt: Number(lookKeys.has('arrowup')) - Number(lookKeys.has('arrowdown')) - lookStick.y,
    };
  }
  function step(forward: number, strafe: number, dt: number) {
    if (!forward && !strafe) return;
    position = moveWithinWalkable(position, movementVector(forward, strafe, yaw, 3.2, dt), world.walkable, .38);
  }
  function updateLocation() {
    if (settings.anonymous) return;
    const landmark = world.landmarks.reduce((closest,item) =>
      Math.hypot(item.x-position.x,item.z-position.z)<Math.hypot(closest.x-position.x,closest.z-position.z) ? item : closest);
    if (landmark.id === currentLandmark) return;
    currentLandmark = landmark.id;
    location.textContent = landmark.name;
    note.textContent = landmark.note + (view.dataset.detail === 'reduced' ? ' Some surface detail could not load.' : '');
  }
  function tick(time: number) {
    frame = 0;
    if (disposed || failed || document.hidden || !dialog.open) return;
    const frameMs = last ? time - last : 1000 / 60;
    const dt = Math.min(frameMs / 1000, .05);
    last = time;
    elapsed += dt;
    intro = reduced.matches ? 1 : Math.min(1, intro + dt / 1.65);
    const { forward, strafe, turn, tilt } = actions();
    if (intro === 1) {
      yaw += turn * dt * 1.35;
      pitch = clamp(pitch + tilt * dt * .75, -.8, .95);
      step(forward, strafe, dt);
      dialog.dataset.state = 'ready';
    }
    const ease = 1 - Math.pow(1 - intro, 3);
    const floorEye = (world.heightAt?.(position.x,position.z) ?? 0) + 1.7;
    // Follow real stair heights without snapping the view at each riser. No
    // artificial head-bob; reduced-motion users retain direct positioning.
    eyeHeight = reduced.matches ? floorEye : THREE.MathUtils.lerp(eyeHeight,floorEye,1-Math.exp(-dt*18));
    camera.position.set(position.x, eyeHeight + (1 - ease) * .7, position.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    const fov = 64 + (1 - ease) * 12;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    world.update(reduced.matches ? 0 : elapsed, camera);
    renderer.info.reset();
    try { rendering.render(dt); }
    catch {
      failed = true;
      settings.onError?.();
      return;
    }
    if (!firstFrameDrawn) { firstFrameDrawn = true; settings.onFirstFrame?.(); }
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
    if (!reduced.matches || forward || strafe || turn || tilt || intro < 1) requestFrame();
    else last = 0;
  }
  function reset() {
    clearInput();
    position = { x: world.spawn.x, z: world.spawn.z };
    eyeHeight = (world.heightAt?.(position.x,position.z) ?? 0) + 1.7;
    yaw = world.spawn.yaw;
    pitch = world.spawn.pitch ?? .04;
    intro = 1;
    requestFrame();
  }

  view.addEventListener('pointerdown', (event) => {
    if (!canNavigate() || event.button !== 0 || intro < 1 || drag) return;
    view.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    view.setPointerCapture(event.pointerId);
  }, options);
  view.addEventListener('pointermove', (event) => {
    if (!canNavigate() || !drag || drag.id !== event.pointerId) return;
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
    if (!canNavigate() || (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]'))) return;
    if (event.altKey || event.ctrlKey || event.metaKey || !inputKeys.has(event.key.toLowerCase()) || intro < 1) return;
    event.preventDefault();
    const key = event.key.toLowerCase();
    const targetKeys = event.target === lookStick.element && key.startsWith('arrow') ? lookKeys : keys;
    const fresh = !targetKeys.has(key);
    targetKeys.add(key);
    if (fresh) {
      const input = actions();
      yaw += input.turn * 1.35 / 60;
      pitch = clamp(pitch + input.tilt * .75 / 60, -.8, .95);
      step(input.forward, input.strafe, 1 / 60);
    }
    requestFrame();
  }, options);
  window.addEventListener('keyup', (event) => { keys.delete(event.key.toLowerCase()); lookKeys.delete(event.key.toLowerCase()); }, options);
  for (const stick of sticks) {
    const update = (event: PointerEvent) => {
      const input = joystickInput(event.clientX - stick.centerX, event.clientY - stick.centerY, stick.radius);
      stick.x = input.x;
      stick.y = input.y;
      stick.element.style.setProperty('--stick-x', `${input.knobX}px`);
      stick.element.style.setProperty('--stick-y', `${input.knobY}px`);
      requestFrame();
    };
    stick.element.addEventListener('pointerdown', event => {
      if (!canNavigate() || event.button !== 0 || intro < 1 || stick.id !== null) return;
      event.preventDefault();
      stick.element.focus({ preventScroll: true });
      const bounds = stick.element.getBoundingClientRect();
      stick.centerX = bounds.left + bounds.width / 2;
      stick.centerY = bounds.top + bounds.height / 2;
      stick.radius = Math.max(1, bounds.width / 2 - 25);
      stick.id = event.pointerId;
      stick.element.dataset.held = '';
      stick.element.setPointerCapture(event.pointerId);
      update(event);
    }, options);
    stick.element.addEventListener('pointermove', event => {
      if (canNavigate() && event.pointerId === stick.id) update(event);
    }, options);
    const release = (event: PointerEvent) => {
      if (event.pointerId !== stick.id) return;
      stick.id = null;
      stick.x = stick.y = 0;
      delete stick.element.dataset.held;
      stick.element.style.removeProperty('--stick-x');
      stick.element.style.removeProperty('--stick-y');
      if (stick.element.hasPointerCapture(event.pointerId)) stick.element.releasePointerCapture(event.pointerId);
      requestFrame();
    };
    stick.element.addEventListener('pointerup', release, options);
    stick.element.addEventListener('pointercancel', release, options);
    stick.element.addEventListener('lostpointercapture', release, options);
    stick.element.addEventListener('contextmenu', event => event.preventDefault(), options);
  }
  dialog.querySelector('[data-alexandria-reset]')!.addEventListener('click', reset, options);
  dialog.addEventListener('exploration:pause', clearInput, options);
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
    if (settings.onError) settings.onError();
    else dialog.querySelector<HTMLElement>('[data-alexandria-loading]')!.textContent = 'The 3D view was interrupted. Return to the gallery, then open this world again.';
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
