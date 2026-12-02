import { BackSide as ye, BufferAttribute as $t, BufferGeometry as Fe, Group as fe, InstancedBufferAttribute as Cl, InstancedBufferGeometry as Ul, Matrix4 as ee, Mesh as Pe, PlaneGeometry as ki, ShaderMaterial as de, SphereGeometry as Ta, Vector3 as I } from "three";
class Cm {
  constructor() {
    this.isBaked = false, this._vertices = [], this._springs = [], this.objects = [], this.time = 0, this.timeSinceLastStep = 0, this.dampening = 0.998, this.hasMouse = false, this.mouseOrigin = { x: 0, y: 0, z: 0 }, this.mouseDir = { x: 0, y: 0, z: 1 }, this.stepsPerSecond = 360;
  }
  addObject(t) {
    this.objects.push(t);
  }
  addVertex(t, e = false) {
    const n = this._vertices.length;
    return this._vertices.push({ id: n, x: t.x, y: t.y, z: t.z, w: e ? 0 : 1 }), this._vertices[n];
  }
  addSpring(t, e, n, s = 1) {
    const r = this._springs.length;
    return this._springs.push({ id: r, v0: t.id, v1: e.id, stiffness: n, restLengthFactor: s }), r;
  }
  get vertexCount() {
    return this._vertices.length;
  }
  bake() {
    const t = this._vertices.length, e = this._springs.length;
    this.count = t, this.springCount = e;
    const n = 360 / this.stepsPerSecond;
    this.dampening = Math.pow(0.998, n), this.mouseScale = 2e-5 * n, this.positions = new Float64Array(t * 4), this.forces = new Float64Array(t * 3);
    for (let s = 0; s < t; s++) {
      const r = this._vertices[s];
      this.positions[s * 4] = r.x, this.positions[s * 4 + 1] = r.y, this.positions[s * 4 + 2] = r.z, this.positions[s * 4 + 3] = r.w;
    }
    this.springVerts = new Uint32Array(e * 2), this.springParams = new Float64Array(e * 3);
    for (let s = 0; s < e; s++) {
      const r = this._springs[s];
      this.springVerts[s * 2] = r.v0, this.springVerts[s * 2 + 1] = r.v1, this.springParams[s * 3] = r.stiffness * n, this.springParams[s * 3 + 2] = r.restLengthFactor;
    }
    this.isBaked = true;
  }
  setPosition(t, e, n, s) {
    this.positions[t * 4] = e, this.positions[t * 4 + 1] = n, this.positions[t * 4 + 2] = s;
  }
  computeRestLengths() {
    const t = this.positions, e = this.springVerts, n = this.springParams;
    for (let s = 0; s < this.springCount; s++) {
      const r = e[s * 2] * 4, a = e[s * 2 + 1] * 4, o = t[a] - t[r], l = t[a + 1] - t[r + 1], c = t[a + 2] - t[r + 2];
      n[s * 3 + 1] = Math.sqrt(o * o + l * l + c * c) * n[s * 3 + 2];
    }
  }
  writeTextureData(t) {
    const e = this.positions;
    for (let n = 0; n < e.length; n++) t[n] = e[n];
  }
  setMouseRay(t, e) {
    this.mouseOrigin = { x: t.x, y: t.y, z: t.z }, this.mouseDir = { x: e.x, y: e.y, z: e.z }, this.hasMouse = true;
  }
  integrate() {
    const t = this.positions, e = this.forces, n = this.dampening;
    if (this.hasMouse) {
      const a = this.mouseOrigin, o = this.mouseDir, l = this.mouseScale;
      for (let c = 0; c < this.count; c++) {
        const u = c * 3, d = c * 4;
        let f = e[u] * n, m = e[u + 1] * n, g = e[u + 2] * n;
        const S = t[d], p = t[d + 1], h = t[d + 2], w = S - a.x, y = p - a.y, _ = h - a.z, T = Math.sqrt(w * w + y * y + _ * _), b = a.x + o.x * T, A = a.y + o.y * T, P = a.z + o.z * T, x = S - b, M = p - A, C = h - P, U = Math.sqrt(x * x + M * M + C * C);
        if (U > 1e-9) {
          const F = Math.max(0, 1 - 0.7 * U) * l / U;
          f += x * F, m += M * F, g += C * F;
        }
        e[u] = f, e[u + 1] = m, e[u + 2] = g;
      }
    } else for (let a = 0; a < e.length; a++) e[a] *= n;
    const s = this.springVerts, r = this.springParams;
    for (let a = 0; a < this.springCount; a++) {
      const o = s[a * 2], l = s[a * 2 + 1], c = o * 4, u = l * 4, d = t[u] - t[c], f = t[u + 1] - t[c + 1], m = t[u + 2] - t[c + 2];
      let g = Math.sqrt(d * d + f * f + m * m);
      g < 1e-6 && (g = 1e-6);
      const S = (g - r[a * 3 + 1]) * r[a * 3] * 0.5 / g, p = S * d, h = S * f, w = S * m, y = o * 3, _ = l * 3;
      e[y] += p, e[y + 1] += h, e[y + 2] += w, e[_] -= p, e[_ + 1] -= h, e[_ + 2] -= w;
    }
    for (let a = 0; a < this.count; a++) {
      const o = a * 4;
      if (t[o + 3] > 0.5) {
        const l = a * 3;
        t[o] += e[l], t[o + 1] += e[l + 1], t[o + 2] += e[l + 2];
      }
    }
  }
  update(t) {
    if (!this.isBaked) throw new Error("Verlet system not yet baked!");
    const e = 1 / this.stepsPerSecond;
    t = Math.max(Math.min(t, 1 / 60), 1e-4), this.timeSinceLastStep += t;
    let n = 0;
    for (; this.timeSinceLastStep >= e && n++ < 12; ) {
      this.time += e, this.timeSinceLastStep -= e;
      for (let s = 0; s < this.objects.length; s++) this.objects[s].update(e, this.time);
      this.integrate();
    }
  }
}
class Ds {
  constructor() {
    this.positionArray = [], this.vertexIdArray = [], this.zenithArray = [], this.azimuthArray = [], this.sideArray = [], this.uvArray = [], this.indices = [], this.vertexCount = 0;
  }
  _addVertex(t, e, n, s, r, a, o, l) {
    const c = this.vertexCount, u = Math.sin(e) * t, d = Math.cos(e) * t;
    return this.positionArray.push(0, 0, 0), this.vertexIdArray.push(n, s, r, a), this.uvArray.push(u, d), this.zenithArray.push(t), this.azimuthArray.push(e), this.sideArray.push(o.x, o.y, o.z, l), this.vertexCount++, c;
  }
  getAvgAngle(t) {
    let e = 0, n = 0;
    for (const s of t) e += Math.sin(s), n += Math.cos(s);
    return Math.atan2(e, n);
  }
  addVertexFromParams(t, e, n = { x: 0, y: 0, z: 1 }, s = 0) {
    return this._addVertex(t, e, -1, -1, -1, -1, n, s);
  }
  addVertexFromVertices(t, e, n, s, r, a) {
    const o = this.getAvgAngle([t.azimuth, e.azimuth, n.azimuth, s.azimuth]);
    let l = (t.zenith + e.zenith + n.zenith + s.zenith) * 0.25;
    return l -= (t.offset.y + e.offset.y + n.offset.y + s.offset.y) * 0.25, l += r.y * a, this._addVertex(l, o, t.id, e.id, n.id, s.id, r, a);
  }
  addFace(t, e, n) {
    this.indices.push(t, e, n);
  }
  bakeGeometry() {
    const t = new Fe();
    return t.setAttribute("position", new $t(new Float32Array(this.positionArray), 3)), t.setAttribute("vertexIds", new $t(new Float32Array(this.vertexIdArray), 4)), t.setAttribute("zenith", new $t(new Float32Array(this.zenithArray), 1)), t.setAttribute("azimuth", new $t(new Float32Array(this.azimuthArray), 1)), t.setAttribute("sideData", new $t(new Float32Array(this.sideArray), 4)), t.setAttribute("uv", new $t(new Float32Array(this.uvArray), 2)), t.setIndex(this.indices), t;
  }
}
function Pm(i) {
  const t = new Ds(), e = new Ds(), n = 0.951057, s = 1 / (2 * Math.sin(36 * (Math.PI / 180))), r = Math.acos(s), a = n - Math.sin(r), o = n, l = [], c = [];
  for (let _ = 0; _ <= 5; _++) {
    const T = _ * (2 * Math.PI / 5), b = (0.5 + _) * (2 * Math.PI / 5);
    l.push([Math.sin(T) * s, a, Math.cos(T) * s]), c.push([Math.sin(b) * s, -a, Math.cos(b) * s]);
  }
  const u = (_, T, b) => [_[0] + (T[0] - _[0]) * b, _[1] + (T[2] !== void 0 ? (T[1] - _[1]) * b : 0), _[2] + (T[2] - _[2]) * b], d = (_) => {
    const T = Math.hypot(_[0], _[1], _[2]);
    return [_[0] / T, _[1] / T, _[2] / T];
  }, f = (_, T) => (b) => {
    const A = Math.hypot(b[0], b[2]), P = Math.atan2(A, b[1]) / (Math.PI * 0.5), x = Math.atan2(b[0], b[2]);
    return { ptr: _.addVertexFromParams(P, x, { x: 0, y: 0, z: T }, 0), azimuth: x, zenith: P };
  }, m = f(t, 1), g = f(e, -1), S = (_) => {
    const T = [];
    T.push([]);
    const b = [0, o, 0];
    for (let A = 1; A <= i; A++) {
      const P = [];
      for (let x = 0; x < 5; x++) {
        const M = u(b, l[x], A / i), C = u(b, l[x + 1], A / i);
        for (let U = 0; U < A; U++) P.push(_(d(u(M, C, U / A))));
      }
      P.push(P[0]), P.push(P[1]), T.push(P);
    }
    for (let A = 1; A <= i / 2; A++) {
      const P = [];
      for (let x = 0; x < 5; x++) {
        const M = u(l[x], c[x], A / i), C = u(l[x + 1], c[x], A / i), U = u(l[x + 1], c[x + 1], A / i);
        for (let F = 0; F < i - A; F++) P.push(_(d(u(M, C, F / (i - A)))));
        for (let F = 0; F < A; F++) P.push(_(d(u(C, U, F / A))));
      }
      P.push(P[0]), P.push(P[1]), T.push(P);
    }
    return T;
  }, p = (_, T, b) => {
    const A = (C, U, F) => _[U][C * U + F].ptr, P = (C, U, F) => _[i + U][C * i + F].ptr, x = (C, U, F) => _[i + U][C * i + (i - U) + F].ptr, M = b ? (C, U, F) => T.addFace(C, F, U) : (C, U, F) => T.addFace(C, U, F);
    {
      const [C, U, F, q, k] = _[1];
      M(C.ptr, U.ptr, F.ptr), M(C.ptr, F.ptr, q.ptr), M(C.ptr, q.ptr, k.ptr);
    }
    for (let C = 2; C <= i; C++) for (let U = 0; U < 5; U++) for (let F = 0; F < C; F++) {
      const q = A(U, C, F), k = A(U, C - 1, F), X = A(U, C, F + 1);
      if (M(X, k, q), F < C - 1) {
        const Z = A(U, C - 1, F + 1);
        M(k, X, Z);
      }
    }
    for (let C = 1; C <= i / 2; C++) for (let U = 0; U < 5; U++) {
      for (let F = 0; F < i - C; F++) {
        const q = P(U, C, F), k = P(U, C - 1, F + 1), X = P(U, C, F + 1), Z = P(U, C - 1, F + 2);
        M(X, k, q), M(k, X, Z);
      }
      for (let F = 0; F < C; F++) {
        const q = x(U, C, F), k = x(U, C - 1, F), X = x(U, C, F + 1);
        M(X, k, q);
        const Z = x(U, C - 1, F + 1);
        M(k, X, Z);
      }
    }
  }, h = S(m);
  p(h, t, false);
  const w = S(g);
  p(w, e, true);
  const y = h[h.length - 1].map((_) => ({ zenith: _.zenith, azimuth: _.azimuth }));
  return { outer: t.bakeGeometry(), inner: e.bakeGeometry(), lastRow: y, marginWidth: 5 * i };
}
const Ei = `
float jf_hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
}

float jf_valueNoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = jf_hash13(i);
    float n100 = jf_hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = jf_hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = jf_hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = jf_hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = jf_hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = jf_hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = jf_hash13(i + vec3(1.0, 1.0, 1.0));
    return mix(
        mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
        mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
        u.z);
}

// 3-octave fbm, drifting along z with time. Output roughly in [0, 1].
float triNoise3D(vec3 p, float speed, float t) {
    vec3 q = p + vec3(0.0, 0.0, t * speed);
    return jf_valueNoise3(q) * 0.5714
         + jf_valueNoise3(q * 2.03 + vec3(17.1)) * 0.2857
         + jf_valueNoise3(q * 4.01 + vec3(41.7)) * 0.1428;
}
`;
function vs(i) {
  return i - Math.floor(i);
}
function yn(i, t, e) {
  let n = vs(i * 0.1031), s = vs(t * 0.1031), r = vs(e * 0.1031);
  const a = n * (s + 31.32) + s * (r + 31.32) + r * (n + 31.32);
  return n += a, s += a, r += a, vs((n + s) * r);
}
function mr(i) {
  return i * i * (3 - 2 * i);
}
function _r(i, t, e) {
  const n = Math.floor(i), s = Math.floor(t), r = Math.floor(e), a = i - n, o = t - s, l = e - r, c = mr(a), u = mr(o), d = mr(l), f = yn(n, s, r), m = yn(n + 1, s, r), g = yn(n, s + 1, r), S = yn(n + 1, s + 1, r), p = yn(n, s, r + 1), h = yn(n + 1, s, r + 1), w = yn(n, s + 1, r + 1), y = yn(n + 1, s + 1, r + 1), _ = f + (m - f) * c, T = g + (S - g) * c, b = p + (h - p) * c, A = w + (y - w) * c, P = _ + (T - _) * u, x = b + (A - b) * u;
  return P + (x - P) * d;
}
function zi(i, t, e, n, s) {
  const r = e + s * n;
  return _r(i, t, r) * 0.5714 + _r(i * 2.03 + 17.1, t * 2.03 + 17.1, r * 2.03 + 17.1) * 0.2857 + _r(i * 4.01 + 41.7, t * 4.01 + 41.7, r * 4.01 + 41.7) * 0.1428;
}
function As(i, t, e) {
  return zi(i, t, e, 0, 0) * 2 - 1;
}
function Dm(i, t) {
  return As(i, t, 0.5);
}
const Hl = `
uniform float uTime;

vec3 getBellPosition(float phase, float zenith, float azimuth, float bottomFactor) {
    float sinAzimuth = sin(azimuth);
    float cosAzimuth = cos(azimuth);
    float zenithNoise = triNoise3D(vec3(sinAzimuth * 0.02, cosAzimuth * 0.02, 12.69), 0.2, uTime) * 6.0;
    float modifiedZenith = zenith * (zenithNoise * 0.03 + 0.9);

    float modifiedPhase = phase;
    modifiedPhase -= mix(0.0, modifiedZenith * 0.95, modifiedZenith);
    modifiedPhase += ${Math.PI * 0.5};
    float xr = sin(modifiedPhase) * 0.3 + 1.3;

    float riffles = mix(1.0, sin(azimuth * 16.0 + ${0.5 * Math.PI}) * 0.02 + 1.0, smoothstep(0.5, 1.0, zenith));

    xr *= riffles;
    float polarAngle = (sin(modifiedPhase + 3.0) * 0.15 + 0.5) * modifiedZenith * ${Math.PI};
    vec3 result;
    result.x = sin(polarAngle) * xr;
    result.y = cos(polarAngle);
    result.z = cosAzimuth * result.x;
    result.x = sinAzimuth * result.x;

    float bumpNoise = triNoise3D(vec3(sinAzimuth * modifiedZenith * 0.02, cosAzimuth * modifiedZenith * 0.02, 42.69), 0.2, uTime) * 6.0;
    result += vec3(bumpNoise * 0.02);

    float mixFactor = smoothstep(0.0, 0.95, 1.0 - zenith) * 0.1 * bottomFactor;
    result.y = mix(result.y, 0.0, mixFactor);

    return result;
}
`, Ho = Math.PI * 0.5, Lm = Math.PI;
function Go(i, t, e, n, s, r, a) {
  const o = Math.sin(e), l = Math.cos(e), c = zi(o * 0.02, l * 0.02, 12.69, 0.2, s) * 6, u = t * (c * 0.03 + 0.9);
  let d = i;
  d -= u * 0.95 * u, d += Ho;
  let f = Math.sin(d) * 0.3 + 1.3;
  const m = (t - 0.5) / 0.5, g = m <= 0 ? 0 : m >= 1 ? 1 : m * m * (3 - 2 * m);
  f *= 1 + Math.sin(e * 16 + Ho) * 0.02 * g;
  const S = (Math.sin(d + 3) * 0.15 + 0.5) * u * Lm;
  let p = Math.sin(S) * f;
  const h = p, w = Math.cos(S), y = l * h;
  p = o * h;
  const _ = zi(o * u * 0.02, l * u * 0.02, 42.69, 0.2, s) * 6 * 0.02, T = t > 1 ? 0 : 1 - t, b = T <= 0 || T >= 0.95 ? T <= 0 ? 0 : 1 : T / 0.95, P = b * b * (3 - 2 * b) * 0.1 * n;
  r[a] = p + _, r[a + 1] = w * (1 - P) + _, r[a + 2] = y + _;
}
const Nm = `
float waterCaustics(vec3 worldPos, vec3 worldNormal, float t) {
    float up = max(worldNormal.y, 0.0);
    if (up <= 0.0) return 0.0;
    mat3 m = mat3(-2.0/3.0, -1.0/3.0, 2.0/3.0,
                   3.0/3.0, -2.0/3.0, 1.0/3.0,
                   1.0/3.0,  2.0/3.0, 2.0/3.0);
    vec3 water = vec3(worldPos.xz * 1.5, t * 0.5);
    water = m * water;
    float a = length(vec3(0.5) - fract(water));
    water = m * water;
    a = min(a, length(vec3(0.5) - fract(water)));
    return max(up * pow(a + 0.4, 8.0) * 4.0, 0.0);
}
`, yi = `
uniform float uFadeStart;
uniform float uFadeEnd;
float viewFog(float viewZ) {
    return 1.0 - smoothstep(uFadeStart, uFadeEnd, -viewZ);
}
`, Ca = `
uniform sampler2D uPosTex;
uniform float uPosTexSize;
vec3 getVerlet(float id) {
    float x = mod(id, uPosTexSize);
    float y = floor(id / uPosTexSize);
    return texture2D(uPosTex, (vec2(x, y) + 0.5) / uPosTexSize).xyz;
}
`, ko = `
${Ei}
${Hl}
${Ca}

attribute vec4 vertexIds;
attribute float zenith;
attribute float azimuth;
attribute vec4 sideData;

uniform float uPhase;
uniform mat4 uMedusaMatrix;
uniform float uBottomFactor;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec2 vUv;
varying float vEmissive;
varying float vViewZ;

void main() {
    vec3 position, tangent, bitangent;
    if (vertexIds.x < -0.5) {
        vec3 p  = getBellPosition(uPhase, zenith, azimuth, uBottomFactor);
        vec3 p0 = getBellPosition(uPhase, zenith + 0.001, azimuth - 0.001, uBottomFactor);
        vec3 p1 = getBellPosition(uPhase, zenith + 0.001, azimuth + 0.001, uBottomFactor);
        position  = (uMedusaMatrix * vec4(p, 1.0)).xyz;
        tangent   = (uMedusaMatrix * vec4(p0, 1.0)).xyz - position;
        bitangent = (uMedusaMatrix * vec4(p1, 1.0)).xyz - position;
    } else {
        vec3 p0 = getVerlet(vertexIds.x);
        vec3 p1 = getVerlet(vertexIds.y);
        vec3 p2 = getVerlet(vertexIds.z);
        vec3 p3 = getVerlet(vertexIds.w);
        vec3 top = (p0 + p1) * 0.5;
        vec3 bottom = (p2 + p3) * 0.5;
        vec3 left = (p0 + p2) * 0.5;
        vec3 right = (p1 + p3) * 0.5;
        bitangent = right - left;
        tangent = bottom - top;
        position = (top + bottom) * 0.5;
    }

    vec3 normal = normalize(cross(tangent, bitangent)) * sideData.z;
    float tl = length(tangent);
    if (tl > 1e-7) normal += (tangent / tl) * sideData.y;
    position += normal * sideData.w;

    // inner glow: how close the view ray passes to the medusa center
    vec3 medusaCenter = (uMedusaMatrix * vec4(0.0, uBottomFactor > 0.5 ? 0.6 : 0.3, 0.0, 1.0)).xyz;
    vec3 rayOrigin = position;
    vec3 rayDir = normalize(rayOrigin - cameraPosition);
    float distRayToCenter = length(cross(rayDir, medusaCenter - rayOrigin));
    vEmissive = (1.0 - smoothstep(0.0, uBottomFactor > 0.5 ? 1.8 : 1.0, distRayToCenter)) * 0.4;

    vNormalW = normal;
    vWorldPos = position;
    vUv = uv;
    vec4 viewPos = viewMatrix * vec4(position, 1.0);
    vViewZ = viewPos.z;
    gl_Position = projectionMatrix * viewPos;
}
`, Wo = `
${Ei}
${Nm}
${yi}

uniform float uPhase;
uniform float uCharge;
uniform float uTime;
uniform float uOpacity;
uniform float uBottomFactor; // 0 = outer surface, 1 = inner surface

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec2 vUv;
varying float vEmissive;
varying float vViewZ;

// radial line / speckle pattern, ported from medusaBellPattern.js
vec3 bellPattern(vec2 uv0) {
    vec2 vUv = uv0 * 0.8;
    float d = length(vUv);

    float azimuth = atan(vUv.x, vUv.y);
    float a = mod(azimuth / 3.14159265 * 4.0, 0.5) - 0.25;
    float noiseRaw = triNoise3D(vec3(uv0 * 0.6, 1.34), 0.5, uTime);
    float noise = noiseRaw * 3.0 - 1.0;

    float lineNoise = noise * 0.1 * (1.0 - smoothstep(0.23, 0.25, abs(a)));
    a += lineNoise;
    a *= smoothstep(0.2, 0.25, d);
    a *= 1.0 - smoothstep(0.6, 0.85, d);

    float line = smoothstep(0.02, 0.08, abs(a));
    float lineRed = smoothstep(0.0, 0.02, abs(a));

    float fade2 = smoothstep(0.80, 0.96, d + noise * 0.03);
    float fade2red = smoothstep(0.65, 0.85, d + noise * 0.03);
    float innerCircle = 1.0 - smoothstep(0.15, 0.2, d);

    float linePattern = max(max(line, fade2), innerCircle);
    float linePattern2 = max(max(lineRed, fade2red), innerCircle);

    float rx = linePattern;
    float ry = linePattern2;

    float circlesFade = 1.0 - smoothstep(0.90, 1.0, d + noise * 0.05);
    rx = min(rx, circlesFade);

    float specklesNoiseRaw = triNoise3D(vec3(uv0 * 0.1, 12.34), 0.0, 0.0);
    float specklesNoise = smoothstep(0.0, 0.4, specklesNoiseRaw);
    float specklesFade = smoothstep(0.7, 0.9, d);
    float specklesFade2 = 1.0 - smoothstep(0.0, 0.2, d);
    float speckles = max(max(specklesNoise, specklesFade), specklesFade2);
    rx = min(rx, speckles);

    return vec3(rx, ry, noiseRaw);
}

void main() {
    vec3 value = bellPattern(vUv);
    float noise = value.z * 0.2;
    vec3 mint = vec3(0.38, 0.92, 0.60) - noise;
    vec3 emerald = vec3(0.025, 0.62, 0.30) - noise;
    vec3 deepGreen = vec3(0.010, 0.25, 0.13) - noise;

    float metal = 1.0 - value.x;
    float pulse = pow(sin(uPhase) * 0.5 + 0.5, 10.0);
    vec3 emissive = vec3(0.020, 0.82, 0.34) * (1.0 - value.y) * pulse * 1.55;
    emissive += deepGreen * value.y * 0.16;
    emissive += emerald * vEmissive * 1.05;

    vec3 color = mix(emerald, mint, value.x);
    color = mix(deepGreen, color, value.y);

    // simple underwater lighting: up-facing caustics + hemisphere ambient
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.0);

    float caustics = uBottomFactor > 0.5 ? 0.0 : waterCaustics(vWorldPos, N, uTime);
    float skyLight = max(N.y * 0.5 + 0.5, 0.0);
    vec3 ambient = mix(vec3(0.006, 0.025, 0.035), vec3(0.025, 0.18, 0.15), skyLight) * 0.25;

    vec3 shaded = color * (ambient + vec3(0.55, 1.0, 0.72) * caustics * 0.55 + skyLight * 0.18);
    shaded += color * fresnel * 0.35;
    shaded += emissive * (1.0 + uCharge * 2.0);

    float fog = viewFog(vViewZ);
    float opacity = (metal * 0.35 + 0.3 + vEmissive * 0.45) * fog * uOpacity;
    gl_FragColor = vec4(shaded, clamp(opacity, 0.0, 1.0));
}
`, Fm = `
${Ca}

attribute vec2 vertexIds;
attribute float angle;
attribute float width;

uniform float uPhase;

varying float vViewZ;
varying vec3 vNormalW;

void main() {
    vec3 p0 = getVerlet(vertexIds.x);
    vec3 p1 = getVerlet(vertexIds.y);
    vec3 tangent = p1 - p0;
    float tl = length(tangent);
    tangent = tl > 1e-7 ? tangent / tl : vec3(0.0, 1.0, 0.0);
    vec3 bitangent = cross(tangent, vec3(1.0, 0.0, 0.0));
    float bl = length(bitangent);
    bitangent = bl > 1e-7 ? bitangent / bl : vec3(0.0, 0.0, 1.0);
    vec3 bitangent2 = cross(tangent, bitangent);

    vec3 normal = sin(angle) * bitangent + cos(angle) * bitangent2;
    vec3 position = (p0 + p1) * 0.5 + normal * width;

    vNormalW = normal;
    vec4 viewPos = viewMatrix * vec4(position, 1.0);
    vViewZ = viewPos.z;
    gl_Position = projectionMatrix * viewPos;
}
`, Om = `
${yi}
uniform float uCharge;
uniform float uOpacity;
varying float vViewZ;
varying vec3 vNormalW;

void main() {
    float fog = viewFog(vViewZ);
    vec3 color = vec3(0.34, 0.90, 0.62);
    float glow = pow(abs(normalize(vNormalW).z), 3.0);
    vec3 shaded = color * (0.4 + glow * 0.5) + vec3(0.12, 0.80, 0.38) * uCharge * 0.65;
    gl_FragColor = vec4(shaded, 0.3 * fog * uOpacity);
}
`, Bm = `
${Ca}

attribute vec4 vertexIds;
attribute vec4 sideData;

uniform float uPhase;

varying vec2 vUv;
varying float vViewZ;

void main() {
    vec3 p0 = getVerlet(vertexIds.x);
    vec3 p1 = getVerlet(vertexIds.y);
    vec3 p2 = getVerlet(vertexIds.z);
    vec3 p3 = getVerlet(vertexIds.w);
    vec3 top = (p0 + p1) * 0.5;
    vec3 bottom = (p2 + p3) * 0.5;
    vec3 left = (p0 + p2) * 0.5;
    vec3 right = (p1 + p3) * 0.5;
    vec3 bitangent = right - left;
    vec3 tangent = bottom - top;
    vec3 position = (top + bottom) * 0.5;

    vec3 normal = normalize(cross(tangent, bitangent)) * sideData.z;
    float tl = length(tangent);
    if (tl > 1e-7) normal += (tangent / tl) * sideData.y;
    float bl = length(bitangent);
    if (bl > 1e-7) normal += (bitangent / bl) * sideData.x;
    position += normal * sideData.w;

    vUv = uv;
    vec4 viewPos = viewMatrix * vec4(position, 1.0);
    vViewZ = viewPos.z;
    gl_Position = projectionMatrix * viewPos;
}
`, zm = `
${Ei}
${yi}
uniform float uCharge;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
varying float vViewZ;

void main() {
    float noise = triNoise3D(vec3(vUv * 2.0, 1.34), 0.0, uTime);
    vec3 mint = vec3(0.62, 1.0, 0.76) - noise;
    vec3 emerald = vec3(0.04, 0.72, 0.38) - noise;
    vec3 deepGreen = vec3(0.015, 0.30, 0.17);

    float a = vUv.x + noise * 0.3;
    float limit = sin(vUv.y * 100.0) * 0.03 + 0.3;
    float value = 1.0 - smoothstep(limit, 0.6, a);
    float emissive = (1.0 - value) * 0.5 + uCharge * 0.5;

    vec3 color = mix(emerald, mint, value);
    vec3 shaded = color * (0.45 + 0.25 * value) + vec3(0.025, 0.85, 0.36) * emissive * 0.35;

    float fog = viewFog(vViewZ);
    float opacity = smoothstep(0.05, 0.20, vUv.y) * 0.5 * fog * uOpacity;
    gl_FragColor = vec4(shaded, opacity);
}
`;
function Vm(i, t) {
  const e = { uPosTex: { value: i }, uPosTexSize: { value: t }, uPhase: { value: 0 }, uCharge: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 1 }, uFadeStart: { value: 20 }, uFadeEnd: { value: 40 } }, n = (l, c, u) => new de({ uniforms: { ...e, ...l }, vertexShader: c, fragmentShader: u, transparent: true, depthWrite: false }), s = n({ uMedusaMatrix: { value: new ee() }, uBottomFactor: { value: 0 } }, ko, Wo), r = n({ uMedusaMatrix: { value: new ee() }, uBottomFactor: { value: 1 } }, ko, Wo), a = n({}, Fm, Om), o = n({}, Bm, zm);
  return { bellOuter: s, bellInner: r, tentacles: a, arms: o };
}
function Hm(i, t, e) {
  i.uniforms.uPhase.value = t.phase, i.uniforms.uCharge.value = t.charge, i.uniforms.uTime.value = e, i.uniforms.uOpacity.value = t.opacity, i.uniforms.uMedusaMatrix && i.uniforms.uMedusaMatrix.value.copy(t.transformationObject.matrix);
}
class Gm {
  constructor(t) {
    this.medusa = t;
  }
  create() {
    const { physics: t, dome: e } = this.medusa, { lastRow: n } = e, s = this.medusa.marginWidth, r = 8, a = [];
    for (let y = 0; y < r; y++) {
      const _ = [];
      for (let T = 0; T < s; T++) {
        const b = n[T], { zenith: A, azimuth: P } = b, x = t.addVertex(new I(), y === 0), M = new I(Math.sin(P) * y * 0.06, y * -0.06, Math.cos(P) * y * 0.06).multiplyScalar(0.7);
        if (x.offset = M.clone(), x.zenith = A, x.azimuth = P, this.medusa.registerAnchor(x, A, P, false, M.clone(), 0, y === 0), _.push(x), y >= 1 && y <= 3) {
          const C = new I(0, 0, 0), U = t.addVertex(new I(), true);
          this.medusa.registerAnchor(U, A, P, false, C.clone(), -M.y, true), t.addSpring(x, U, 0.01 / Math.pow(y, 3), 0);
        }
      }
      _.push(_[0]), a.push(_);
    }
    for (let y = 1; y < r; y++) for (let _ = 0; _ < s; _++) {
      const b = a[y][_], A = a[y - 1][_], P = a[y][_ + 1], x = a[y - 1][_ + 1];
      t.addSpring(b, A, 2e-3, 1), t.addSpring(b, P, 2e-3, 1), t.addSpring(A, P, 2e-3, 1), t.addSpring(b, x, 2e-3, 1);
    }
    this.bellMarginRows = a, this.bellMarginWidth = s;
    const o = this.geometryOutside = new Ds(), l = this.geometryInside = new Ds(), c = new I(0, 0, 1), u = new I(0, 0, -1), d = new I(0, 1, 0), f = [], m = [];
    {
      const y = [], _ = [];
      for (let T = 0; T < s; T++) {
        const b = n[T];
        _.push(o.addVertexFromParams(b.zenith, b.azimuth, c, 0)), y.push(l.addVertexFromParams(b.zenith, b.azimuth, u, 0));
      }
      _.push(_[0]), y.push(y[0]), f.push(_), m.push(y);
    }
    const g = [], S = [], p = 0.025;
    for (let y = 2; y < r; y++) {
      const _ = [], T = [];
      for (let b = 0; b < s; b++) {
        const A = a[y - 1][b], P = a[y - 1][b + 1], x = a[y][b], M = a[y][b + 1], C = (y - 1) / (r - 2) * p;
        T.push(o.addVertexFromVertices(A, P, x, M, c, C)), _.push(l.addVertexFromVertices(A, P, x, M, u, C)), y === r - 1 && (g.push(o.addVertexFromVertices(A, P, x, M, d, C)), S.push(l.addVertexFromVertices(A, P, x, M, d, C)));
      }
      T.push(T[0]), _.push(_[0]), f.push(T), m.push(_);
    }
    g.push(g[0]), S.push(S[0]);
    const h = [...f, g];
    for (let y = 1; y < h.length; y++) for (let _ = 0; _ < s; _++) {
      const T = h[y - 1][_], b = h[y - 1][_ + 1], A = h[y][_], P = h[y][_ + 1];
      o.addFace(A, b, T), o.addFace(b, A, P);
    }
    const w = [S, ...m.toReversed()];
    for (let y = 1; y < w.length; y++) for (let _ = 0; _ < s; _++) {
      const T = w[y - 1][_], b = w[y - 1][_ + 1], A = w[y][_], P = w[y][_ + 1];
      l.addFace(A, b, T), l.addFace(b, A, P);
    }
  }
}
let Pi = 4302793;
function dn() {
  Pi = Pi + 1831565813 | 0;
  let i = Math.imul(Pi ^ Pi >>> 15, 1 | Pi);
  return i = i + Math.imul(i ^ i >>> 7, 61 | i) ^ i, ((i ^ i >>> 14) >>> 0) / 4294967296;
}
class km {
  constructor(t) {
    this.medusa = t, this.object = null;
  }
  create() {
    const { physics: t } = this.medusa, { bellMarginRows: e, bellMarginWidth: n } = this.medusa.margin, s = 20, r = 20, a = [];
    for (let h = 0; h < s; h++) {
      const w = [], _ = Math.floor(h * (n / s));
      w.push(e[e.length - 3][_]), w.push(e[e.length - 2][_]);
      const T = e[e.length - 1][_];
      w.push(T);
      const { zenith: b, azimuth: A } = T, P = T.offset.clone(), x = 0.24 + dn() * 0.06;
      for (let M = 3; M < r; M++) {
        const C = t.addVertex(new I(), false);
        P.y -= x, this.medusa.registerAnchor(C, b, A, false, P.clone(), 0, false), t.addSpring(w[M - 1], C, 5e-3, 1), M > 1 && t.addSpring(w[M - 2], C, 5e-3, 1), w.push(C);
      }
      a.push(w);
    }
    this.tentacles = a;
    const o = [], l = [], c = [], u = [], d = [];
    let f = 0;
    const m = (h, w, y, _) => {
      const T = f++;
      return o.push(0, 0, 0), l.push(h.id, w.id), u.push(y), c.push(_), T;
    }, g = 6, S = 0.015;
    for (let h = 0; h < s; h++) {
      const w = [];
      for (let y = 1; y < r; y++) {
        const _ = [], T = a[h][y - 1], b = a[h][y];
        for (let A = 0; A < g; A++) {
          const P = A / g * Math.PI * 2, x = y === 1 ? 0 : Math.sqrt(1 - y / (r - 1)) * S;
          _.push(m(T, b, P, x));
        }
        _.push(_[0]), w.push(_);
      }
      for (let y = 1; y < r - 1; y++) for (let _ = 0; _ < g; _++) {
        const T = w[y - 1][_], b = w[y - 1][_ + 1], A = w[y][_], P = w[y][_ + 1];
        d.push(A, b, T), d.push(b, A, P);
      }
    }
    const p = new Fe();
    p.setAttribute("position", new $t(new Float32Array(o), 3)), p.setAttribute("vertexIds", new $t(new Float32Array(l), 2)), p.setAttribute("angle", new $t(new Float32Array(u), 1)), p.setAttribute("width", new $t(new Float32Array(c), 1)), p.setIndex(d), this.geometry = p;
  }
}
class Wm {
  constructor(t) {
    this.medusa = t, this.geometry = null;
  }
  create() {
    const { physics: t } = this.medusa, e = 4, n = 35, s = 5, r = [];
    for (let w = 0; w < e; w++) {
      const y = [], T = w / e * Math.PI * 2, b = new I(0, 0.05, 0);
      for (let A = 0; A < n; A++) {
        const P = [];
        for (let x = 0; x < s; x++) {
          b.x = (dn() - 0.5) * 0.1;
          const M = 0.2 + (x / (s - 1) - 0.5) * 2 * (0.05 + (1 - A / n) * 0.1), C = t.addVertex(new I(), A === 0);
          this.medusa.registerAnchor(C, M, T, true, b.clone(), 0, A === 0), P.push(C);
        }
        b.y -= 0.1 * (1 + dn() * 0.5), y.push(P);
      }
      r.push(y);
      for (let A = 1; A < n; A++) for (let P = 0; P < s; P++) {
        const x = y[A][P], M = y[A - 1][P];
        if (t.addSpring(x, M, 5e-3, 1), P > 0 && t.addSpring(x, y[A][P - 1], 5e-3, 1), P > 1 && t.addSpring(x, y[A][P - 2], 5e-3, 1), A > 1 && t.addSpring(x, y[A - 2][P], 5e-3, 1), A > 5 && (A - 3) % 5 === 0) {
          const C = 0.3 + dn() * 0.2;
          t.addSpring(x, y[A - 5][P], 5e-3 * 0.2, C);
        }
      }
    }
    this.arms = r;
    const a = [], o = [], l = [], c = [], u = [];
    let d = 0;
    const f = (w, y, _, T, b, A, P, x) => {
      const M = d++;
      return a.push(0, 0, 0), o.push(w ? w.id : 0, y ? y.id : 0, _ ? _.id : 0, T ? T.id : 0), c.push(P, x), l.push(b.x, b.y, b.z, A), M;
    }, m = new I(0, 0, 1), g = new I(0, 0, -1), S = new I(1, 0, 0), p = new I(-1, 0, 0);
    for (let w = 0; w < e; w++) {
      const y = r[w], _ = [];
      for (let T = 1; T < n; T++) {
        const b = [], A = [];
        for (let P = 0; P < s - 1; P++) {
          const x = T === n - 1 ? 0 : 0.02 + (1 - T / n) * 0.02, M = y[T - 1][P], C = y[T - 1][P + 1], U = y[T][P], F = y[T][P + 1];
          P === 0 && b.push(f(M, C, U, F, p, x, 0, T * 0.05)), b.push(f(M, C, U, F, m, x, 0.1 + P * 0.1, T * 0.05)), A.push(f(M, C, U, F, g, x, 0.1 + P * 0.1, T * 0.05)), P === s - 2 && b.push(f(M, C, U, F, S, x, 0.2 + P * 0.1, T * 0.05));
        }
        b.push(...A.reverse()), b.push(b[0]), _.push(b);
      }
      for (let T = 1; T < n - 1; T++) for (let b = 0; b < _[T].length - 1; b++) {
        const A = _[T - 1][b], P = _[T - 1][b + 1], x = _[T][b], M = _[T][b + 1];
        u.push(x, P, A), u.push(P, x, M);
      }
    }
    const h = new Fe();
    h.setAttribute("position", new $t(new Float32Array(a), 3)), h.setAttribute("vertexIds", new $t(new Float32Array(o), 4)), h.setAttribute("sideData", new $t(new Float32Array(l), 4)), h.setAttribute("uv", new $t(new Float32Array(c), 2)), h.setIndex(u), this.geometry = h;
  }
}
const Xo = Math.PI * 0.5, Xm = 0, Yo = 1, Ym = 2, qm = 3, jm = 4, qo = 5, jo = 6, Zo = 7, Zm = 8, Km = 9, $m = 10, Ko = 11, $o = 12, Jo = 13, Qo = 14, tl = 15, el = 16;
class Jm {
  constructor(t, e, n, s, r, a) {
    this.physics = t, this.dome = e, this.materials = n, this.medusaId = s, this.subdivisions = a, this.marginWidth = 5 * a, this.time = dn() * 5, this.noiseSeed = dn() * 1e3, this.phase = 0, this.charge = 0, this.opacity = 1, this.respawnCount = 0, this.needsPositionUpdate = true, this.object = new fe(), this.transformationObject = new fe(), this.object.add(this.transformationObject);
    const o = s * 0.61803398875 % 1, l = s * 0.41421356237 % 1;
    this.transformationObject.position.set((o - 0.5) * 12 + (dn() - 0.5) * 1, (s / r + dn() * 0.1 - 0.5) * 36, (l - 0.5) * 8 + (dn() - 0.5) * 1), this._anchorIds = [], this._anchorData = [], this._anchorFixed = [], this.margin = new Gm(this), this.margin.create(), this.tentacles = new km(this), this.tentacles.create(), this.arms = new Wm(this), this.arms.create(), this._finalizeAnchors(), this._buildMeshes(), this.updateTransform(), this.transformationObject.updateMatrix();
  }
  registerAnchor(t, e, n, s, r, a, o) {
    this._anchorIds.push(t.id);
    const l = Math.sin(n), c = Math.cos(n);
    let u = (e - 0.5) / 0.5;
    u = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
    const d = 1 + Math.sin(n * 16 + Xo) * 0.02 * u, f = Math.min(Math.max((1 - e) / 0.95, 0), 1), m = f * f * (3 - 2 * f) * 0.1 * (s ? 1 : 0);
    this._anchorData.push(e, n, r.x, r.y, r.z, a, l, c, d, m, 0, 0, e, 0, 0, 0), this._anchorFixed.push(o ? 1 : 0);
  }
  _finalizeAnchors() {
    const t = this._anchorIds.length;
    this.anchorCount = t, this.anchorIds = Uint32Array.from(this._anchorIds), this.anchorData = Float32Array.from(this._anchorData), this.anchorFixed = Uint8Array.from(this._anchorFixed), this.fixedList = [];
    for (let e = 0; e < t; e++) this.anchorFixed[e] && this.fixedList.push(e);
    this.fixedList = Uint32Array.from(this.fixedList), this._anchorIds = this._anchorData = this._anchorFixed = null;
  }
  _buildMeshes() {
    const { materials: t } = this, e = (n, s) => {
      const r = new Pe(n, s);
      return r.frustumCulled = false, r.onBeforeRender = () => Hm(s, this, this.sharedTime || 0), this.object.add(r), r;
    };
    this.domeOuterMesh = e(this.dome.outer, t.bellOuter), this.domeInnerMesh = e(this.dome.inner, t.bellInner), this.marginOuterMesh = e(this.margin.geometryOutside.bakeGeometry(), t.bellOuter), this.marginInnerMesh = e(this.margin.geometryInside.bakeGeometry(), t.bellInner), this.tentaclesMesh = e(this.tentacles.geometry, t.tentacles), this.armsMesh = e(this.arms.geometry, t.arms), this.insideMeshes = [this.domeInnerMesh, this.marginInnerMesh], this.outsideMeshes = [this.domeOuterMesh, this.marginOuterMesh];
  }
  updateCaches(t, e) {
    const n = this.anchorData;
    for (let s = e; s < this.anchorCount; s += 3) {
      const r = s * el, a = n[r + Xm], o = n[r + jo], l = n[r + Zo], c = zi(o * 0.02, l * 0.02, 12.69, 0.2, t) * 6, u = a * (c * 0.03 + 0.9);
      if (n[r + $m] = c, n[r + $o] = u, n[r + Ko] = zi(o * u * 0.02, l * u * 0.02, 42.69, 0.2, t) * 6 * 0.02, n[r + qo] !== 0) {
        const d = this._tmp0 || (this._tmp0 = new Float32Array(3)), f = this._tmp1 || (this._tmp1 = new Float32Array(3));
        Go(this.phase, a, n[r + Yo], 0, t, d, 0), Go(this.phase, a + 1e-3, n[r + Yo], 0, t, f, 0);
        let m = f[0] - d[0], g = f[1] - d[1], S = f[2] - d[2];
        const p = Math.sqrt(m * m + g * g + S * S) || 1;
        n[r + Jo] = m / p, n[r + Qo] = g / p, n[r + tl] = S / p;
      }
    }
  }
  _evalAnchor(t, e) {
    const n = this.anchorData, s = t * el, r = n[s + $o], o = this._evalPhase - 0.95 * r * r + Xo, l = (Math.sin(o) * 0.3 + 1.3) * n[s + Zm], c = (Math.sin(o + 3) * 0.15 + 0.5) * r * Math.PI, d = Math.sin(c) * l, f = n[s + Ko], m = n[s + qo], g = n[s + jo] * d + f + n[s + Ym] + n[s + Jo] * m, S = Math.cos(c) * (1 - n[s + Km]) + f + n[s + qm] + n[s + Qo] * m, p = n[s + Zo] * d + f + n[s + jm] + n[s + tl] * m, h = this._matrixElements, w = this.anchorIds[t] * 4;
    e[w] = h[0] * g + h[4] * S + h[8] * p + h[12], e[w + 1] = h[1] * g + h[5] * S + h[9] * p + h[13], e[w + 2] = h[2] * g + h[6] * S + h[10] * p + h[14];
  }
  updateTransform() {
    const t = this.time * 0.1, e = As(this.noiseSeed, 13.37, t) * Math.PI * 0.2, n = As(this.noiseSeed, 12.37, t * 0.1) * Math.PI * 0.4, s = As(this.noiseSeed, 11.37, t) * Math.PI * 0.2;
    this.transformationObject.rotation.set(e, n, s, "XZY");
  }
  update(t, e) {
    this.time += t * (1 + Dm(this.noiseSeed, e * 0.1) * 0.1 + this.charge * 0.5), this.phase = this.time * 0.2 % 1 * Math.PI * 2, this.updateTransform();
    const n = (1 + Math.sin(this.phase + 4.4) * 0.35 + this.charge * 1) * t, s = Qm.set(0, n, 0).applyEuler(this.transformationObject.rotation);
    this.transformationObject.position.add(s);
    this.transformationObject.updateMatrix(), this._matrixElements = this.transformationObject.matrix.elements, this._evalPhase = this.phase;
    const r = this.physics.positions;
    if (this.needsPositionUpdate) {
      this.updateCaches(this.time, 0), this.updateCaches(this.time, 1), this.updateCaches(this.time, 2);
      for (let a = 0; a < this.anchorCount; a++) this._evalAnchor(a, r);
      this.needsPositionUpdate = false;
    } else {
      const a = this.fixedList;
      for (let o = 0; o < a.length; o++) this._evalAnchor(a[o], r);
    }
  }
  initPositions() {
    this.transformationObject.updateMatrix(), this._matrixElements = this.transformationObject.matrix.elements, this._evalPhase = 0, this.updateCaches(0, 0), this.updateCaches(0, 1), this.updateCaches(0, 2);
    const t = this.physics.positions;
    for (let e = 0; e < this.anchorCount; e++) this._evalAnchor(e, t);
    this.needsPositionUpdate = false;
  }
  updatePointerInteraction(t) {
    const e = t.distanceToPoint(this.transformationObject.position);
    this.charge += (1 - Math.min(Math.max(0, e - 0.5), 1)) * 0.05, this.charge = Math.min(this.charge, 1), this.charge *= 0.95;
  }
}
const Qm = new I(), t_ = `
varying vec3 vWorldPos;
void main() {
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`, e_ = `
${Ei}
uniform float uTime;
varying vec3 vWorldPos;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    vec3 rayDir = normalize(vWorldPos - cameraPosition);
    float value = 0.0;
    vec3 uvRay = vec3(normalize(rayDir.xz) * 3.0, 0.0);
    vec2 initialRayOffset = mix(rayDir.xz, uvRay.xy, 0.5);
    vec3 p = vec3(cameraPosition.xz + initialRayOffset * 3.0, rayDir.y * 2.0);
    float factor = 0.005;
    p *= factor;
    uvRay *= factor;
    for (int i = 0; i < 5; i++) {
        value += triNoise3D(p, 0.2, uTime);
        p += uvRay;
    }
    value /= 5.0;
    value *= 1.3;

    float y = rayDir.y * 0.5 + 0.5;
    vec3 abyss = vec3(0.0015, 0.0045, 0.0090);
    vec3 upperWater = vec3(0.008, 0.025, 0.032);
    vec3 color = mix(abyss, upperWater, pow(y, 1.35)) * (0.32 + value * 0.12);

    color += (hash12(gl_FragCoord.xy) - 0.5) * (1.0 / 255.0);
    gl_FragColor = vec4(color, 1.0);
}
`;
class n_ {
  constructor() {
    const t = new Ta(400, 32, 24);
    this.material = new de({ uniforms: { uTime: { value: 0 } }, vertexShader: t_, fragmentShader: e_, side: ye, depthWrite: false, fog: false }), this.object = new Pe(t, this.material), this.object.frustumCulled = false, this.object.renderOrder = -10;
  }
  update(t) {
    this.material.uniforms.uTime.value = t;
  }
}
const i_ = `
${Ei}
${yi}

attribute float aInstance;
attribute vec2 corner;

uniform vec3 uCamCenter;
uniform float uBounds;
uniform float uTime;

varying float vFog;
varying float vFlicker;
varying vec2 vUv;

float jhash(float n) {
    return fract(sin(n * 127.1) * 43758.5453);
}

void main() {
    float id = aInstance * 4.0 + 1.0;
    vec3 pos = vec3(jhash(id), jhash(id + 1.0), jhash(id + 2.0)) * uBounds;
    pos += vec3(
        triNoise3D(vec3(pos.xy * 0.1, uTime * 0.1), 0.0, 0.0) - 0.5,
        triNoise3D(vec3(pos.yx * 0.1 + 7.7, uTime * 0.1), 0.0, 0.0) - 0.5,
        triNoise3D(vec3(pos.xx * 0.1 + 3.1, uTime * 0.1), 0.0, 0.0) - 0.5
    ) * 4.0;

    // wrap around camera
    pos = mod(pos - uCamCenter + uBounds * 0.5, uBounds) - uBounds * 0.5 + uCamCenter;

    vec4 viewPos = viewMatrix * vec4(pos, 1.0);
    float size = jhash(id + 3.0) * 0.8 + 0.6;
    viewPos.xy += corner * 0.05 * size;

    vFog = viewFog(viewPos.z) * smoothstep(1.0, 3.0, -viewPos.z);
    vFlicker = triNoise3D(vec3(aInstance, 13.12, 13.37), 0.5, uTime);
    vUv = corner;

    gl_Position = projectionMatrix * viewPos;
}
`, s_ = `
varying float vFog;
varying float vFlicker;
varying vec2 vUv;

void main() {
    float opacity = pow(max(1.0 - length(vUv), 0.0), 3.0) * vFog * 0.2 * vFlicker;
    gl_FragColor = vec4(vec3(0.52, 0.92, 0.74), opacity);
}
`;
class r_ {
  constructor(t = 1e3) {
    const e = new ki(1, 1), n = new Ul();
    n.index = e.index, n.setAttribute("position", e.attributes.position.clone()), n.setAttribute("corner", e.attributes.position.clone()), n.setAttribute("uv", e.attributes.uv.clone());
    const s = new Float32Array(t);
    for (let r = 0; r < t; r++) s[r] = r;
    n.setAttribute("aInstance", new Cl(s, 1)), n.instanceCount = t, this.material = new de({ uniforms: { uCamCenter: { value: new I() }, uBounds: { value: 40 }, uTime: { value: 0 }, uFadeStart: { value: 20 }, uFadeEnd: { value: 40 } }, vertexShader: i_, fragmentShader: s_, transparent: true, depthWrite: false }), this.object = new Pe(n, this.material), this.object.frustumCulled = false, this.object.renderOrder = 100, this._dir = new I();
  }
  update(t, e) {
    this.material.uniforms.uTime.value = t, e.getWorldDirection(this._dir), this.material.uniforms.uCamCenter.value.copy(e.position).addScaledVector(this._dir, 15);
  }
}
const a_ = `
${Ei}
${Hl}
${yi}

attribute vec3 params; // zenith, azimuth, offset
attribute float aInstance;

uniform mat4 uMatrices[COUNT];
uniform mat4 uMatricesInv[COUNT];
uniform float uPhases[COUNT];
uniform float uOpacities[COUNT];
uniform vec3 uLightDir;

varying float vOffset;
varying float vAzimuth;
varying float vViewZ;
varying float vOpacity;

void main() {
    int i = int(aInstance + 0.5);
    mat4 M = uMatrices[i];
    mat4 Mi = uMatricesInv[i];
    float phase = uPhases[i];

    float zenith = params.x;
    float azimuth = params.y;
    float offset = params.z;

    vec3 up = vec3(0.0, 1.0, 0.0);
    float medusaY = M[3][1];
    vec3 cam = normalize((Mi * vec4(cameraPosition.x, medusaY, cameraPosition.z, 1.0)).xyz);
    vec3 ortho = normalize(cross(up, cam));
    float angle = atan(ortho.x, ortho.z) + 3.14159265;

    vec3 bellPosition = getBellPosition(phase, zenith, azimuth + angle, 0.0);
    bellPosition.xz *= 1.5;
    bellPosition += cam * 0.8;
    vec3 position = (M * vec4(bellPosition, 1.0)).xyz;
    position += uLightDir * offset * 20.0;

    vOffset = offset;
    vAzimuth = azimuth;
    vOpacity = uOpacities[i];
    vec4 viewPos = viewMatrix * vec4(position, 1.0);
    vViewZ = viewPos.z;
    gl_Position = projectionMatrix * viewPos;
}
`, o_ = `
${yi}
varying float vOffset;
varying float vAzimuth;
varying float vViewZ;
varying float vOpacity;

void main() {
    float normalFactor = pow(abs(sin(vAzimuth)), 2.0);
    float fog = viewFog(vViewZ) * smoothstep(1.0, 3.0, -vViewZ);
    float offsetFactor = (1.0 - vOffset) * smoothstep(0.00, 0.04, vOffset);
    float opacity = normalFactor * offsetFactor * fog * vOpacity * 0.15;
    gl_FragColor = vec4(vec3(0.0), opacity);
}
`;
class l_ {
  constructor(t, e) {
    this.medusae = t, this.count = t.length;
    const n = [], s = [], r = [];
    let a = 0;
    const o = (g, S, p) => {
      const h = a++;
      return n.push(0, 0, 0), s.push(g, S, p), h;
    }, l = 8, c = [], u = [];
    for (let g = 0; g < l; g++) {
      const S = g / (l - 1) * Math.PI;
      c.push(o(1, S, 0)), u.push(o(1, S, 1));
    }
    c.push(c[0]), u.push(u[0]);
    for (let g = 0; g < l; g++) {
      const S = c[g], p = c[g + 1], h = u[g], w = u[g + 1];
      r.push(h, p, S), r.push(p, h, w);
    }
    const d = new Ul();
    d.setAttribute("position", new $t(new Float32Array(n), 3)), d.setAttribute("params", new $t(new Float32Array(s), 3)), d.setIndex(r);
    const f = new Float32Array(this.count);
    for (let g = 0; g < this.count; g++) f[g] = g;
    d.setAttribute("aInstance", new Cl(f, 1)), d.instanceCount = this.count;
    const m = () => new ee();
    this.material = new de({ uniforms: { uMatrices: { value: Array.from({ length: this.count }, m) }, uMatricesInv: { value: Array.from({ length: this.count }, m) }, uPhases: { value: new Float32Array(this.count) }, uOpacities: { value: new Float32Array(this.count) }, uLightDir: { value: e }, uTime: { value: 0 }, uFadeStart: { value: 20 }, uFadeEnd: { value: 40 } }, defines: { COUNT: this.count }, vertexShader: a_, fragmentShader: o_, transparent: true, depthWrite: false }), this.object = new Pe(d, this.material), this.object.frustumCulled = false, this.object.renderOrder = -1, this.object.onBeforeRender = () => {
      const g = this.material.uniforms;
      for (let S = 0; S < this.count; S++) {
        const p = this.medusae[S];
        g.uMatrices.value[S].copy(p.transformationObject.matrix), g.uMatricesInv.value[S].copy(p.transformationObject.matrix).invert(), g.uPhases.value[S] = p.phase, g.uOpacities.value[S] = p.opacity;
      }
    };
  }
  update(t) {
    this.material.uniforms.uTime.value = t;
  }
}
export {
  Jm as Medusa,
  l_ as MedusaShadows,
  r_ as SeaParticles,
  Cm as VerletSystem,
  n_ as WaterVolume,
  Pm as buildDomeGeometry,
  Vm as createMedusaMaterials
};
