import {
  ACESFilmicToneMapping,
  SRGBColorSpace,
  WebGPURenderer,
} from 'three/webgpu';
import type { QualityPreset } from './Quality';

export class Renderer {
  private renderer!: WebGPURenderer;
  private webgpu = false;

  async init(canvas: HTMLCanvasElement): Promise<void> {
    const canTryWebGPU = 'gpu' in navigator;

    try {
      await this.createAndInit(canvas, !canTryWebGPU);
    } catch (error) {
      if (!canTryWebGPU) throw error;

      console.warn('[Renderer] WebGPU initialization failed; using WebGL2.', error);
      this.renderer.dispose();
      await this.createAndInit(canvas, true);
    }

    const backend = this.renderer.backend as unknown as { isWebGPUBackend?: boolean };
    this.webgpu = backend.isWebGPUBackend === true;

    this.renderer.setClearColor(0x000000, 1);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
  }

  private async createAndInit(canvas: HTMLCanvasElement, forceWebGL: boolean): Promise<void> {
    this.renderer = new WebGPURenderer({
      canvas,
      antialias: true,
      alpha: false,
      forceWebGL,
    });
    await this.renderer.init();
  }

  isWebGPU(): boolean {
    return this.webgpu;
  }

  get three(): WebGPURenderer {
    return this.renderer;
  }

  setSize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
  }

  setQuality(quality: QualityPreset): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
    this.setSize(window.innerWidth, window.innerHeight);
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
  }
}
