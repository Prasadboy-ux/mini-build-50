/* MiniBuild_60 Volume 6 Zero-Dependency WebGL2 3D Engine
 * Provides genuine WebGL 2.0 perspective projection, procedural spheres/cylinders/torus/terrain/beveled
 * geometry, Blinn-Phong + Fresnel rim lighting shaders, pattern modes (caustics, concert grid, nebula),
 * and adaptive DPR scaling.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  function mat4Identity() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  function mat4Perspective(fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function mat4Transform(tx, ty, tz, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    const m00 = cy * cz * sx;
    const m01 = cy * szr * sx;
    const m02 = -syr * sx;

    const m10 = (syr * sxr * cz - cx * szr) * sy;
    const m11 = (syr * sxr * szr + cx * cz) * sy;
    const m12 = cy * sxr * sy;

    const m20 = (syr * cx * cz + sxr * szr) * sz;
    const m21 = (syr * cx * szr - sxr * cz) * sz;
    const m22 = cy * cx * sz;

    return new Float32Array([
      m00, m01, m02, 0,
      m10, m11, m12, 0,
      m20, m21, m22, 0,
      tx, ty, tz, 1
    ]);
  }

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`WebGL2 shader compile error: ${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`WebGL2 link error: ${log}`);
    }
    return prog;
  }

  function createMeshFromBuffers(gl, positions, normals, uvs, indices) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const bindAttr = (loc, data, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };

    bindAttr(0, positions, 3);
    bindAttr(1, normals, 3);
    bindAttr(2, uvs, 2);

    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  function buildSphereMesh(gl, stacks = 20, slices = 28) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= stacks; i++) {
      const v = i / stacks;
      const phi = v * Math.PI;
      for (let j = 0; j <= slices; j++) {
        const u = j / slices;
        const theta = u * Math.PI * 2;
        const x = Math.sin(phi) * Math.cos(theta);
        const y = Math.cos(phi);
        const z = Math.sin(phi) * Math.sin(theta);
        pos.push(x, y, z);
        norm.push(x, y, z);
        uv.push(u, v);
      }
    }
    for (let i = 0; i < stacks; i++) {
      for (let j = 0; j < slices; j++) {
        const a = i * (slices + 1) + j;
        const b = a + slices + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  function buildBoxMesh(gl) {
    const faces = [
      [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
      [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
      [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
      [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
      [[1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
      [[-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]
    ];
    const pos = [], norm = [], uv = [], idx = [];
    faces.forEach((f, fi) => {
      const [n, v0, v1, v2, v3] = f;
      [v0, v1, v2, v3].forEach(v => { pos.push(...v); norm.push(...n); });
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      const base = fi * 4;
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  function buildQuadMesh(gl) {
    const pos = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
    const norm = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    const uv = [0, 0, 1, 0, 1, 1, 0, 1];
    const idx = [0, 2, 1, 0, 3, 2];
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  /** Tapered cylinder/cone mesh centered at Y = [-1, 1] for spotlight beams, cannon barrels, trunks & coral */
  function buildCylinderMesh(gl, segs = 20, topR = 1, botR = 1) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= 1; i++) {
      const y = i === 0 ? -1 : 1;
      const r = i === 0 ? botR : topR;
      for (let j = 0; j <= segs; j++) {
        const u = j / segs;
        const a = u * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        pos.push(c * r, y, s * r);
        const ny = (botR - topR) * 0.5;
        const nl = Math.hypot(c, ny, s) || 1;
        norm.push(c / nl, ny / nl, s / nl);
        uv.push(u, i);
      }
    }
    for (let j = 0; j < segs; j++) {
      const a = j;
      const b = j + segs + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  /** 3D Torus ring mesh for rhythm receptors, planetary rings & aquarium portals */
  function buildTorusMesh(gl, majSeg = 26, minSeg = 12, majR = 1.0, minR = 0.24) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= majSeg; i++) {
      const u = i / majSeg;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta), st = Math.sin(theta);
      for (let j = 0; j <= minSeg; j++) {
        const v = j / minSeg;
        const phi = v * Math.PI * 2;
        const cp = Math.cos(phi), sp = Math.sin(phi);
        const x = (majR + minR * cp) * ct;
        const y = minR * sp;
        const z = (majR + minR * cp) * st;
        pos.push(x, y, z);
        norm.push(cp * ct, sp, cp * st);
        uv.push(u, v);
      }
    }
    for (let i = 0; i < majSeg; i++) {
      for (let j = 0; j < minSeg; j++) {
        const a = i * (minSeg + 1) + j;
        const b = a + minSeg + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  /** Undulating sandy seabed terrain mesh with organic dunes and vertex normals */
  function buildWavySeaFloorMesh(gl, segsX = 28, segsZ = 18) {
    const pos = [], norm = [], uv = [], idx = [];
    const heightAt = (x, z) =>
      Math.sin(x * 3.1 + 0.4) * 0.16 +
      Math.cos(z * 3.6 - 0.7) * 0.14 +
      Math.sin((x + z) * 5.2) * 0.06;

    for (let iz = 0; iz <= segsZ; iz++) {
      const vz = iz / segsZ;
      const z = (vz - 0.5) * 2;
      for (let ix = 0; ix <= segsX; ix++) {
        const ux = ix / segsX;
        const x = (ux - 0.5) * 2;
        const y = heightAt(x, z);
        const eps = 0.04;
        const hx = (heightAt(x + eps, z) - heightAt(x - eps, z)) / (2 * eps);
        const hz = (heightAt(x, z + eps) - heightAt(x, z - eps)) / (2 * eps);
        const nl = Math.hypot(-hx, 1, -hz) || 1;
        pos.push(x, y, z);
        norm.push(-hx / nl, 1 / nl, -hz / nl);
        uv.push(ux, vz);
      }
    }
    for (let iz = 0; iz < segsZ; iz++) {
      for (let ix = 0; ix < segsX; ix++) {
        const a = iz * (segsX + 1) + ix;
        const b = a + segsX + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  function buildGemMesh(gl, points = 5) {
    const pos = [], norm = [], uv = [], idx = [];
    const ring = [];
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const a = (i / total) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 1.0 : 0.48;
      ring.push([Math.cos(a) * r, -Math.sin(a) * r]);
    }
    const pushTri = (p0, p1, p2) => {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const base = pos.length / 3;
      [p0, p1, p2].forEach(p => {
        pos.push(p[0], p[1], p[2]);
        norm.push(nx, ny, nz);
        uv.push(p[0] * 0.5 + 0.5, p[1] * 0.5 + 0.5);
      });
      idx.push(base, base + 1, base + 2);
    };
    const apexFront = [0, 0, 0.42];
    const apexBack = [0, 0, -0.42];
    for (let i = 0; i < total; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % total];
      pushTri(apexFront, [a[0], a[1], 0], [b[0], b[1], 0]);
      pushTri(apexBack, [b[0], b[1], 0], [a[0], a[1], 0]);
    }
    return createMeshFromBuffers(gl, pos, norm, uv, idx);
  }

  /** Standard 3D PBR-inspired lit shader with surface pattern modes:
   *  uPattern = 0: clean / optional water caustics (when uCaustic > 0.01)
   *  uPattern = 1: subtle refracted seabed caustics + sand grain
   *  uPattern = 2: concert stage glossy runway grid + beat-pulse tracks
   *  uPattern = 3: cosmic nebula swirl sheen
   */
  const STANDARD_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNorm;
  layout(location=2) in vec2 aUv;
  uniform mat4 uProj;
  uniform mat4 uView;
  uniform mat4 uModel;
  out vec3 vWorldPos;
  out vec3 vNormal;
  out vec2 vUv;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = mat3(uModel) * aNorm;
    vUv = aUv;
    gl_Position = uProj * uView * wp;
  }`;

  const STANDARD_FS = `#version 300 es
  precision highp float;
  in vec3 vWorldPos;
  in vec3 vNormal;
  in vec2 vUv;
  uniform vec3 uCamPos;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform vec3 uLightDir;
  uniform vec3 uFogColor;
  uniform float uSpecular;
  uniform float uFresnel;
  uniform float uEmissive;
  uniform float uCaustic;
  uniform float uPattern;
  uniform float uTime;
  uniform float uAlpha;
  out vec4 fragColor;
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uLightDir);
    vec3 H = normalize(L + V);

    float diff = max(dot(N, L), 0.0);
    float hemi = 0.5 + 0.5 * N.y;
    vec3 amb = mix(vec3(0.08, 0.10, 0.18), vec3(0.24, 0.30, 0.42), hemi);

    float spec = pow(max(dot(N, H), 0.0), 48.0) * uSpecular;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5) * uFresnel;

    float pat = 0.0;
    if (uPattern < 1.5 && uCaustic > 0.01) {
      // Fine sharp refracted underwater caustic lattice
      float w1 = sin(vWorldPos.x * 3.8 + uTime * 1.9 + sin(vWorldPos.z * 3.2 + uTime * 1.3));
      float w2 = cos(vWorldPos.z * 4.1 - uTime * 1.6 + cos(vWorldPos.x * 3.5));
      float ridge = 1.0 - clamp(abs(w1 + w2) * 0.9, 0.0, 1.0);
      pat = pow(ridge, 2.4) * uCaustic * 0.72;
    } else if (uPattern >= 1.5 && uPattern < 2.5) {
      // Concert runway illuminated beat lines & chrome deck grid
      float zLine = smoothstep(0.92, 1.0, cos((vWorldPos.z + uTime * 2.8) * 3.2));
      float beatGlow = 0.5 + 0.5 * sin(uTime * 3.0 + vWorldPos.z * 0.6);
      pat = (zLine * 0.42 + beatGlow * 0.08) * uCaustic;
    } else if (uPattern >= 2.5) {
      // Cosmic nebula cloud & subtle glass shimmer
      float neb = 0.5 + 0.5 * sin(vWorldPos.x * 1.6 + uTime * 0.3) * cos(vWorldPos.y * 1.9 - uTime * 0.22);
      pat = neb * uCaustic * 0.45;
    }

    vec3 col = uColor * (amb + diff * 0.88) + uAccent * (fres + pat + uEmissive) + vec3(1.0, 0.98, 0.95) * spec;
    float dist = length(uCamPos - vWorldPos);
    float fog = clamp((dist - 12.0) / 30.0, 0.0, 0.76);
    col = mix(col, uFogColor, fog);
    fragColor = vec4(col, uAlpha);
  }`;

  window.Vol6WebGL = {
    mat4Identity,
    mat4Perspective,
    mat4Mul,
    mat4Transform,
    createProgram,
    buildSphereMesh,
    buildBoxMesh,
    buildQuadMesh,
    buildCylinderMesh,
    buildTorusMesh,
    buildWavySeaFloorMesh,
    buildGemMesh,
    STANDARD_VS,
    STANDARD_FS
  };
})();
