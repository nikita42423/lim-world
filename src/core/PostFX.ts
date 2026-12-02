import type { PerspectiveCamera, Scene } from 'three';
import { PostProcessing } from 'three/webgpu';
import {
  dot,
  float,
  fract,
  luminance,
  max,
  mix,
  pass,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { chromaticAberration } from 'three/addons/tsl/display/ChromaticAberrationNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import type { Renderer } from './Renderer';
import type { QualityPreset } from './Quality';

export const POST_FX_DEFAULTS = {
  grain: 0.018,
  vignette: 0.14,
  distortion: 0.035,
  warmth: 1,
  saturation: 1,
  contrast: 1,
  exposure: 1,
};

export type PostFXSetting = keyof typeof POST_FX_DEFAULTS;

export class PostFX {
  private readonly postProcessing: PostProcessing;
  private readonly bloomPass?: ReturnType<typeof bloom>;
  private readonly parameters = {
    grain: uniform(POST_FX_DEFAULTS.grain),
    vignette: uniform(POST_FX_DEFAULTS.vignette),
    distortion: uniform(POST_FX_DEFAULTS.distortion),
    warmth: uniform(POST_FX_DEFAULTS.warmth),
    saturation: uniform(POST_FX_DEFAULTS.saturation),
    contrast: uniform(POST_FX_DEFAULTS.contrast),
    exposure: uniform(POST_FX_DEFAULTS.exposure),
  };
  private quality: QualityPreset;
  private failed = false;

  constructor(
    private readonly renderer: Renderer,
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    quality: QualityPreset,
  ) {
    this.quality = quality;
    this.postProcessing = new PostProcessing(renderer.three);

    const scenePass = pass(scene, camera);
    const sceneColor = scenePass.getTextureNode();
    const useFullEffects = renderer.isWebGPU();

    // TSL passes expose different concrete node classes; the pipeline is intentionally typed loosely.
    let color: any = sceneColor;

    if (useFullEffects) {
      color = dof(color, scenePass.getViewZNode(), 6, 18, 0.012);
      color = chromaticAberration(color, this.parameters.distortion, vec2(0.5, 0.5), float(0.06));
      this.bloomPass = bloom(color, quality.bloomStrength, 0.12, 0.92);
      color = color.add(this.bloomPass);
    } else {
      console.info('[PostFX] WebGL2: effects reduced');
    }

    const exposed = color.rgb.mul(this.parameters.exposure);
    const warmed = exposed.mul(vec3(this.parameters.warmth, 1, float(2).sub(this.parameters.warmth)));
    const gray = luminance(warmed);
    const saturated = mix(vec3(gray), warmed, this.parameters.saturation);
    const graded = max(
      saturated.sub(0.18).mul(this.parameters.contrast).add(0.18),
      vec3(0),
    );

    const noiseSeed = uv().mul(vec2(1920, 1080)).add(time.mul(73));
    const noise = fract(sin(dot(noiseSeed, vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5);
    const grainMask = smoothstep(0.002, 0.025, luminance(graded));
    const withGrain = graded.add(noise.mul(this.parameters.grain).mul(grainMask));

    const distanceFromCenter = uv().sub(vec2(0.5, 0.5)).length();
    const vignette = smoothstep(0.25, 0.72, distanceFromCenter)
      .mul(this.parameters.vignette)
      .oneMinus();
    this.postProcessing.outputNode = vec4(withGrain.mul(vignette), 1);
  }

  setSetting(key: PostFXSetting, value: number): void {
    this.parameters[key].value = value;
  }

  setQuality(quality: QualityPreset): void {
    this.quality = quality;
    if (this.bloomPass) this.bloomPass.strength.value = quality.bloomStrength;
  }

  render(): void {
    if (!this.quality.postProcessing || this.failed) {
      this.renderer.three.render(this.scene, this.camera);
      return;
    }

    try {
      this.postProcessing.render();
    } catch (error) {
      this.failed = true;
      console.warn('[PostFX] Node pipeline failed; effects reduced.', error);
      this.renderer.three.render(this.scene, this.camera);
    }
  }

  dispose(): void {
    this.postProcessing.dispose();
  }
}
