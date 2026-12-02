import { PerspectiveCamera } from 'three';
import { Input, type PlayerControl } from './core/Input';
import { PostFX } from './core/PostFX';
import { QUALITY_PRESETS, type QualityLevel } from './core/Quality';
import { Renderer } from './core/Renderer';
import { SceneManager } from './core/SceneManager';
import { UI } from './core/UI';
import { PrairieScene } from './scenes/prairie/PrairieScene';
import { DeepSeaScene } from './scenes/deepSea/DeepSeaScene';
import type { WorldState } from './scenes/Scene';

async function bootstrap(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#world');
  const uiRoot = document.querySelector<HTMLElement>('#ui');
  if (!canvas || !uiRoot) throw new Error('Missing canvas or UI root.');

  const renderer = new Renderer();
  await renderer.init(canvas);

  const camera = new PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 180);
  const manager = new SceneManager(camera, renderer);
  const deepSea = new DeepSeaScene();
  const playerControl: PlayerControl = { enabled: true };
  manager.register(new PrairieScene(playerControl));
  manager.register(deepSea);

  let qualityLevel: QualityLevel = 'HIGH';
  renderer.setQuality(QUALITY_PRESETS[qualityLevel]);
  await manager.activate('prairie');

  const postFX = new PostFX(renderer, manager.scene, camera, QUALITY_PRESETS[qualityLevel]);
  const state: WorldState = {
    elapsed: 0,
    rain: false,
    wind: true,
    isWebGPU: renderer.isWebGPU(),
  };

  let input: Input;
  let tuningOpen = false;
  const ui = new UI(uiRoot, {
    onWorldSelect: (name) => {
      ui.setWorldTheme(name);
      ui.setRendererStatus(name === 'deepSea'
        ? 'WebGL2 · Deep Sea'
        : renderer.isWebGPU() ? 'WebGPU' : 'WebGL2 fallback · effects reduced');
      void manager.activate(name).then(() => {
        input.setElement(manager.getInteractionElement(canvas));
        tuningOpen = false;
        ui.setTuningOpen(false);
        ui.showWalkHint();
        input.lock();
      });
    },
    onQualityChange: (level) => {
      qualityLevel = level;
      const quality = QUALITY_PRESETS[level];
      renderer.setQuality(quality);
      manager.setQuality(quality);
      postFX.setQuality(quality);
      ui.setQuality(level);
    },
    onTune: (key, value) => postFX.setSetting(key, value),
    onDeepSeaTune: (visibility) => deepSea.setVisibility(visibility),
    onGlassReflectionChange: (enabled) => deepSea.setGlassReflection(enabled),
  });

  input = new Input(camera, canvas, {
    onTuningToggle: () => {
      if (tuningOpen) {
        tuningOpen = false;
        ui.setTuningOpen(false);
        ui.showWalkHint();
        input.lock();
      } else {
        tuningOpen = true;
        ui.setTuningOpen(true);
        if (input.isLocked) input.unlock();
      }
    },
    onMenu: () => {
      tuningOpen = false;
      ui.setTuningOpen(false);
      ui.showMenu();
    },
    onLockChange: (locked) => {
      if (locked) {
        tuningOpen = false;
        ui.setTuningOpen(false);
        ui.setWalking(true);
      } else if (tuningOpen) {
        ui.setTuningOpen(true);
      } else {
        ui.setWalking(false);
      }
    },
  }, (x, z) => manager.getGroundHeight(x, z),
  (previous, next) => manager.resolveMovement(previous, next), playerControl);

  ui.setWorldTheme('prairie');
  ui.setRendererStatus(renderer.isWebGPU() ? 'WebGPU' : 'WebGL2 fallback · effects reduced');
  ui.setQuality(qualityLevel);
  ui.showMenu();

  document.addEventListener('click', (event) => {
    if (event.target !== manager.getInteractionElement(canvas)) return;
    if (!tuningOpen && !input.isLocked) input.lock();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let previousTime = performance.now();
  renderer.three.setAnimationLoop((now) => {
    const dt = Math.min((now - previousTime) / 1000, 0.05);
    previousTime = now;
    state.elapsed += dt;

    input.update(dt);
    manager.update(dt, state);
    if (!manager.render()) postFX.render();
  });

  window.addEventListener('beforeunload', () => {
    input.dispose();
    manager.dispose();
    postFX.dispose();
    renderer.dispose();
  }, { once: true });
}

void bootstrap().catch((error: unknown) => {
  console.error(error);
  const root = document.querySelector<HTMLElement>('#ui');
  if (root) {
    root.innerHTML = '<div class="menu"><div class="menu__panel"><h1>Unable to start</h1><p>This scene needs a browser with WebGPU or WebGL2.</p></div></div>';
  }
});
