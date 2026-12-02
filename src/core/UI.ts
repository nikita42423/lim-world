import { POST_FX_DEFAULTS, type PostFXSetting } from './PostFX';
import type { QualityLevel } from './Quality';

interface UICallbacks {
  onWorldSelect: (name: string) => void;
  onQualityChange: (quality: QualityLevel) => void;
  onTune: (key: PostFXSetting, value: number) => void;
  onDeepSeaTune: (visibility: number) => void;
  onGlassReflectionChange: (enabled: boolean) => void;
}

const TUNING_CONTROLS: Array<{
  key: PostFXSetting;
  label: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: 'grain', label: 'Grain & noise', min: 0, max: 0.08, step: 0.001 },
  { key: 'vignette', label: 'Vignette', min: 0, max: 0.55, step: 0.01 },
  { key: 'distortion', label: 'Aberration', min: 0, max: 0.16, step: 0.001 },
  { key: 'warmth', label: 'Warmth', min: 0.75, max: 1.25, step: 0.01 },
  { key: 'saturation', label: 'Saturation', min: 0, max: 1.6, step: 0.01 },
  { key: 'contrast', label: 'Contrast', min: 0.75, max: 1.3, step: 0.01 },
  { key: 'exposure', label: 'Exposure', min: 0.65, max: 1.45, step: 0.01 },
];

export class UI {
  private readonly menu: HTMLElement;
  private readonly walkHint: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly tuning: HTMLElement;
  private readonly renderStatus: HTMLElement;

  constructor(root: HTMLElement, private readonly callbacks: UICallbacks) {
    root.innerHTML = `
      <section class="menu" aria-label="World selection">
        <div class="menu__panel">
          <p class="menu__eyebrow">Lim World / Phase 2</p>
          <h1>Choose your escape</h1>
          <div class="worlds">
            <button class="world" data-world="prairie">
              <span>Golden prairie</span><span class="world__phase">Enter</span>
            </button>
            <button class="world" data-world="deepSea">
              <span>Deep sea</span><span class="world__phase">Enter</span>
            </button>
          </div>
          <div class="menu__footer">
            <div class="quality" aria-label="Render quality">
              ${(['LOW', 'MEDIUM', 'HIGH'] as QualityLevel[]).map((level) => `
                <button class="quality__button" data-quality="${level}" aria-pressed="${level === 'HIGH'}">${level}</button>
              `).join('')}
            </div>
            <span class="render-status">Initializing renderer…</span>
          </div>
        </div>
      </section>
      <div class="walk-hint" hidden>Click to walk</div>
      <div class="hud" hidden>WASD walk · Shift run · Z perception · Esc menu</div>
      <aside class="tuning" aria-label="World perception" hidden>
        <div class="tuning__header">
          <div>
            <p class="tuning__eyebrow">World perception</p>
            <h2>Post-processing</h2>
          </div>
          <kbd>Z</kbd>
        </div>
        <p class="tuning__note">Adjust with the mouse. Changes are live.</p>
        <div class="tuning__controls">
          ${TUNING_CONTROLS.map((control) => {
            const value = POST_FX_DEFAULTS[control.key];
            return `
              <label class="tuning__control tuning__control--postfx">
                <span>${control.label}</span>
                <output data-value-for="${control.key}">${this.formatValue(value, control.step)}</output>
                <input
                  type="range"
                  data-tune="${control.key}"
                  min="${control.min}"
                  max="${control.max}"
                  step="${control.step}"
                  value="${value}"
                />
              </label>
            `;
          }).join('')}
          <label class="tuning__control tuning__control--deep-sea" hidden>
            <span>Visibility</span>
            <output data-deep-sea-value>40 m</output>
            <input
              type="range"
              data-deep-sea-visibility
              min="10"
              max="40"
              step="10"
              value="40"
            />
          </label>
          <label class="tuning__control tuning__control--deep-sea tuning__control--checkbox" hidden>
            <span>Glass reflection</span>
            <input type="checkbox" data-deep-sea-glass checked />
          </label>
        </div>
        <p class="tuning__footnote">LOW bypasses post-processing.</p>
      </aside>
    `;

    this.menu = this.requireElement(root, '.menu');
    this.walkHint = this.requireElement(root, '.walk-hint');
    this.hud = this.requireElement(root, '.hud');
    this.tuning = this.requireElement(root, '.tuning');
    this.renderStatus = this.requireElement(root, '.render-status');

    root.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((button) => {
      button.addEventListener('click', () => {
        this.callbacks.onWorldSelect(button.dataset.world!);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((button) => {
      button.addEventListener('click', () => {
        this.callbacks.onQualityChange(button.dataset.quality as QualityLevel);
      });
    });

    root.querySelectorAll<HTMLInputElement>('[data-tune]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.tune as PostFXSetting;
        const value = Number(input.value);
        const output = root.querySelector<HTMLOutputElement>(`[data-value-for="${key}"]`);
        const step = TUNING_CONTROLS.find((control) => control.key === key)?.step ?? 0.01;
        if (output) output.value = this.formatValue(value, step);
        this.callbacks.onTune(key, value);
      });
    });

    const visibilityInput = this.requireElement(root, '[data-deep-sea-visibility]');
    const visibilityOutput = this.requireElement(root, '[data-deep-sea-value]');
    visibilityInput.addEventListener('input', () => {
      if (!(visibilityInput instanceof HTMLInputElement)) return;
      const value = Number(visibilityInput.value);
      visibilityOutput.textContent = `${value} m`;
      this.callbacks.onDeepSeaTune(value);
    });

    const glassInput = this.requireElement(root, '[data-deep-sea-glass]');
    glassInput.addEventListener('change', () => {
      if (glassInput instanceof HTMLInputElement) {
        this.callbacks.onGlassReflectionChange(glassInput.checked);
      }
    });
  }

  private formatValue(value: number, step: number): string {
    return value.toFixed(step < 0.01 ? 3 : 2);
  }

  private requireElement(root: HTMLElement, selector: string): HTMLElement {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`Missing UI element: ${selector}`);
    return element;
  }

  setWorldTheme(name: string): void {
    const deepSea = name === 'deepSea';
    document.body.dataset.world = name;
    this.hud.textContent = 'WASD walk · Shift run · Z perception · Esc menu';
    this.tuning.querySelector('h2')!.textContent = deepSea ? 'Deep sea' : 'Post-processing';
    this.tuning.querySelector('.tuning__note')!.textContent = deepSea
      ? 'Horizontal space wraps around your position.'
      : 'Adjust with the mouse. Changes are live.';
    this.tuning.querySelector('.tuning__footnote')!.textContent = deepSea
      ? 'Zero visibility: 10–40 m. Wrapping preserves depth and phase.'
      : 'LOW bypasses post-processing.';
    this.tuning.querySelectorAll<HTMLElement>('.tuning__control--postfx').forEach((control) => {
      control.hidden = deepSea;
    });
    this.tuning.querySelectorAll<HTMLElement>('.tuning__control--deep-sea').forEach((control) => {
      control.hidden = !deepSea;
    });
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      deepSea ? '#01070b' : '#000000',
    );
    document.title = deepSea ? 'Lim World — Deep Sea' : 'Lim World — Prairie';
  }

  setRendererStatus(status: string): void {
    this.renderStatus.textContent = status;
  }

  setQuality(quality: QualityLevel): void {
    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.quality === quality));
    });
  }

  setTuningOpen(open: boolean): void {
    this.tuning.hidden = !open;
    if (open) {
      this.menu.hidden = true;
      this.walkHint.hidden = true;
      this.hud.hidden = false;
    }
  }

  showMenu(): void {
    this.menu.hidden = false;
    this.tuning.hidden = true;
    this.walkHint.hidden = true;
    this.hud.hidden = true;
  }

  hideMenu(): void {
    this.menu.hidden = true;
    this.hud.hidden = false;
  }

  setWalking(locked: boolean): void {
    if (locked) {
      this.hideMenu();
      this.walkHint.hidden = true;
    } else {
      this.showMenu();
    }
  }

  showWalkHint(): void {
    this.menu.hidden = true;
    this.walkHint.hidden = false;
    this.hud.hidden = false;
  }
}
