import {
  Color,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const glassShader = {
  uniforms: {
    color: { value: new Color(0x3b9c79) },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTexel: { value: new Vector2(1 / 1024, 1 / 1024) },
    uTime: { value: 0 },
    uGlassEnabled: { value: 1 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vReflectionUv;
    varying vec3 vWorldPosition;

    void main() {
      vReflectionUv = textureMatrix * vec4(position, 1.0);
      vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform vec2 uTexel;
    uniform float uTime;
    uniform float uGlassEnabled;
    varying vec4 vReflectionUv;
    varying vec3 vWorldPosition;

    void main() {
      vec2 reflectedUv = vReflectionUv.xy / vReflectionUv.w;
      float ripple = sin(vWorldPosition.x * 0.31 + uTime * 0.75)
        * sin(vWorldPosition.z * 0.27 - uTime * 0.55);
      reflectedUv.x += ripple * 0.0015 * uGlassEnabled;

      vec3 reflected;
      if (uGlassEnabled > 0.5) {
        vec2 blurStep = vec2(0.0, uTexel.y * 6.0);
        reflected = texture2D(tDiffuse, reflectedUv).rgb * 0.20;
        reflected += texture2D(tDiffuse, reflectedUv + blurStep).rgb * 0.16;
        reflected += texture2D(tDiffuse, reflectedUv - blurStep).rgb * 0.16;
        reflected += texture2D(tDiffuse, reflectedUv + blurStep * 2.0).rgb * 0.12;
        reflected += texture2D(tDiffuse, reflectedUv - blurStep * 2.0).rgb * 0.12;
        reflected += texture2D(tDiffuse, reflectedUv + blurStep * 3.0).rgb * 0.08;
        reflected += texture2D(tDiffuse, reflectedUv - blurStep * 3.0).rgb * 0.08;
        reflected += texture2D(tDiffuse, reflectedUv + blurStep * 4.0).rgb * 0.04;
        reflected += texture2D(tDiffuse, reflectedUv - blurStep * 4.0).rgb * 0.04;
      } else {
        vec2 spread = uTexel * 2.5;
        reflected = texture2D(tDiffuse, reflectedUv).rgb * 0.20;
        reflected += texture2D(tDiffuse, reflectedUv + vec2(spread.x, 0.0)).rgb * 0.12;
        reflected += texture2D(tDiffuse, reflectedUv - vec2(spread.x, 0.0)).rgb * 0.12;
        reflected += texture2D(tDiffuse, reflectedUv + vec2(0.0, spread.y)).rgb * 0.12;
        reflected += texture2D(tDiffuse, reflectedUv - vec2(0.0, spread.y)).rgb * 0.12;
        reflected += texture2D(tDiffuse, reflectedUv + spread).rgb * 0.08;
        reflected += texture2D(tDiffuse, reflectedUv - spread).rgb * 0.08;
        reflected += texture2D(tDiffuse, reflectedUv + vec2(spread.x, -spread.y)).rgb * 0.08;
        reflected += texture2D(tDiffuse, reflectedUv + vec2(-spread.x, spread.y)).rgb * 0.08;
      }

      float viewDistance = distance(vWorldPosition.xz, cameraPosition.xz);
      float distanceFade = 1.0 - smoothstep(12.0, 95.0, viewDistance);
      vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
      float grazing = pow(1.0 - max(viewDirection.y, 0.0), 2.0);
      float reflectedLight = smoothstep(0.003, 0.18, dot(reflected, vec3(0.25, 0.65, 0.10)));

      if (uGlassEnabled > 0.5) {
        float reflectionGradient = 1.0 - smoothstep(4.0, 55.0, viewDistance);
        float opacity = (0.012 + reflectedLight * 0.32 * reflectionGradient)
          * mix(0.45, 1.0, grazing) * distanceFade;
        vec3 glass = vec3(0.003, 0.022, 0.028);
        vec3 tintedReflection = reflected * color * vec3(0.42, 0.78, 0.88) * 0.95;
        gl_FragColor = vec4(glass + tintedReflection, clamp(opacity, 0.0, 0.72));
      } else {
        float opacity = (0.003 + reflectedLight * 0.26) * mix(0.35, 1.0, grazing) * distanceFade;
        vec3 glass = vec3(0.002, 0.015, 0.018);
        vec3 tintedReflection = reflected * color * 1.35;
        gl_FragColor = vec4(glass + tintedReflection, opacity);
      }
    }
  `,
};

export class GlassFloor {
  readonly object: Mesh;
  private readonly reflector: Reflector;
  private readonly geometry: PlaneGeometry;

  constructor() {
    this.geometry = new PlaneGeometry(320, 320);
    this.reflector = new Reflector(this.geometry, {
      clipBias: 0.003,
      color: 0x3b9c79,
      textureWidth: 1024,
      textureHeight: 1024,
      multisample: 0,
      shader: glassShader,
    });
    this.reflector.rotation.x = -Math.PI / 2;
    this.reflector.position.y = 0;
    this.reflector.renderOrder = 2;
    const material = this.reflector.material as ShaderMaterial;
    material.transparent = true;
    material.depthWrite = false;
    this.object = this.reflector;
  }

  setGlassReflection(enabled: boolean): void {
    const material = this.reflector.material as ShaderMaterial;
    material.uniforms.uGlassEnabled.value = enabled ? 1 : 0;
  }

  update(camera: PerspectiveCamera, time: number): void {
    this.object.position.x = camera.position.x;
    this.object.position.z = camera.position.z;
    const material = this.reflector.material as ShaderMaterial;
    material.uniforms.uTime.value = time;
  }

  dispose(): void {
    this.geometry.dispose();
    this.reflector.dispose();
  }
}
