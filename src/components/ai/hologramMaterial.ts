import * as THREE from 'three';

export interface HologramHandle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: {
    uHoloTime: { value: number };
    uHoloProgress: { value: number };
  };
  baseGroup: THREE.Group;
  update: (elapsed: number, progress: number, baseScale?: number) => void;
  dispose: () => void;
}

/**
 * Bright electric sky-blue / icy-cyan holographic material with reduced glaze
 * and bottom-to-top assembly/dissolve (no hull outline).
 */
export function createHologramMaterial(
  rawMaterial: THREE.Material | THREE.Material[],
  maxAniso: number,
): HologramHandle {
  const src = (Array.isArray(rawMaterial) ? rawMaterial[0] : rawMaterial) as THREE.MeshStandardMaterial;

  if (src?.map) {
    src.map.colorSpace = THREE.SRGBColorSpace;
    src.map.anisotropy = maxAniso;
    src.map.minFilter = THREE.LinearMipmapLinearFilter;
    src.map.magFilter = THREE.LinearFilter;
    src.map.generateMipmaps = true;
    src.map.needsUpdate = true;
  }

  if (src?.normalMap) {
    src.normalMap.colorSpace = THREE.NoColorSpace;
    src.normalMap.anisotropy = maxAniso;
    src.normalMap.minFilter = THREE.LinearMipmapLinearFilter;
    src.normalMap.magFilter = THREE.LinearFilter;
    src.normalMap.generateMipmaps = true;
    src.normalMap.needsUpdate = true;
  }

  const uniforms = {
    uHoloTime: { value: 0 },
    uHoloProgress: { value: 0 },
  };

  // Bright cyan-blue hologram with restrained glaze (no plastic white glare).
  const material = new THREE.MeshPhysicalMaterial({
    color: src?.color ? src.color.clone() : new THREE.Color('#ffffff'),
    map: src?.map ?? null,
    normalMap: src?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.62,
    metalness: 0.08,
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
    sheen: 0.14,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#7ce8ff'),
    envMapIntensity: 0.58,
    transparent: true,
    opacity: 0.93,
    depthWrite: true,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHoloTime = uniforms.uHoloTime;
    shader.uniforms.uHoloProgress = uniforms.uHoloProgress;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vHoloWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 holoWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          holoWp = instanceMatrix * holoWp;
        #endif
        vHoloWorldPos = (modelMatrix * holoWp).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform float uHoloProgress;
        varying vec3 vHoloWorldPos;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        // Bottom-to-top part-by-part holographic build / dissolve edge.
        float blockHash = fract(sin(dot(floor(vec2(vHoloWorldPos.x * 16.0, vHoloWorldPos.z * 16.0)), vec2(12.9898, 78.233))) * 43758.5453);
        float edgeJitter = (blockHash - 0.5) * 0.13 * (1.0 - smoothstep(0.92, 1.0, uHoloProgress));
        float buildY = uHoloProgress * 2.18 - 0.06 + edgeJitter;
        if (vHoloWorldPos.y > buildY) {
          discard;
        }
        float activeBuild = (1.0 - smoothstep(0.96, 1.0, uHoloProgress)) * smoothstep(0.0, 0.04, uHoloProgress);
        float buildLine = smoothstep(0.18, 0.0, buildY - vHoloWorldPos.y) * activeBuild;
        float buildCore = smoothstep(0.045, 0.0, buildY - vHoloWorldPos.y) * activeBuild;

        vec3 hN = normalize(normal);
        vec3 hV = normalize(vViewPosition);
        float ndv = clamp(abs(dot(hN, hV)), 0.0, 1.0);

        // Previous bright electric sky-blue / icy-cyan hologram palette.
        float rimTight = pow(1.0 - ndv, 2.55);
        float rimSoft  = pow(1.0 - ndv, 1.32);

        vec3 holoDeepBlue = vec3(0.12, 0.58, 1.00);
        vec3 holoCyan     = vec3(0.26, 0.92, 1.00);
        vec3 holoIceWhite = vec3(0.86, 0.97, 1.00);
        vec3 holoTint     = mix(holoDeepBlue, holoCyan, clamp(0.45 + 0.55 * sin(vHoloWorldPos.y * 2.6 - uHoloTime * 0.9), 0.0, 1.0));

        // Keep face, eyes, and glasses clear with vivid bright-blue holographic grading.
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 boosted = gl_FragColor.rgb * 1.15 + vec3(0.02, 0.05, 0.1);
        vec3 graded = mix(boosted, (lum * 1.48 + 0.12) * holoTint, 0.50 + rimSoft * 0.30);

        // Crisp optical scanlines & travelling bright blue photon pulse.
        float fineScan   = 0.88 + 0.12 * sin(vHoloWorldPos.y * 170.0 - uHoloTime * 5.2);
        float coarseScan = 0.94 + 0.06 * sin(vHoloWorldPos.y * 36.0 - uHoloTime * 2.1);

        float sweepPhase = fract(vHoloWorldPos.y * 0.54 - uHoloTime * 0.34);
        float sweepBand  = smoothstep(0.14, 0.0, abs(sweepPhase - 0.5));
        float sweepCore  = smoothstep(0.035, 0.0, abs(sweepPhase - 0.52));

        // Grazing-angle holographic micro-grid.
        float latticeY = smoothstep(0.76, 0.95, abs(sin(vHoloWorldPos.y * 62.0)));
        float latticeX = smoothstep(0.82, 0.97, abs(sin((vHoloWorldPos.x + vHoloWorldPos.z) * 62.0)));
        float lattice = max(latticeY, latticeX) * rimSoft * 0.24;

        float shimmer = 0.97 + 0.03 * sin(uHoloTime * 7.8 + sin(uHoloTime * 2.6) * 2.0);
        float footBounce = exp(-max(vHoloWorldPos.y, 0.0) * 2.6) * 0.18;

        vec3 finalRgb = graded * fineScan * coarseScan * shimmer;
        finalRgb += mix(holoDeepBlue, holoCyan, 0.72) * (rimTight * 1.32 + rimSoft * 0.3);
        finalRgb += holoIceWhite * rimTight * 0.42;
        finalRgb += mix(holoCyan, holoIceWhite, 0.35) * (sweepBand * 0.06 + sweepCore * 0.11);
        finalRgb += holoCyan * lattice;
        finalRgb += mix(holoDeepBlue, holoCyan, 0.65) * footBounce;
        finalRgb += holoCyan * buildLine * 1.35 + holoIceWhite * buildCore * 1.8;

        gl_FragColor.rgb = finalRgb;
        gl_FragColor.a = clamp(0.84 + rimTight * 0.16 + sweepBand * 0.04 + buildCore * 0.14, 0.80, 1.0);

        #include <dithering_fragment>`,
      );
  };

  material.customProgramCacheKey = () => 'jiya-hologram-v6-blue-restored';

  // Bright electric-blue emitter base: reticle rings + volumetric light cone.
  const baseGroup = new THREE.Group();
  const ringUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };

  const ringGeo = new THREE.PlaneGeometry(1.52, 1.52);
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float a = atan(vUv.y, vUv.x);

        float outer = smoothstep(0.03, 0.0, abs(r - 0.72));
        float dashedMid = smoothstep(0.022, 0.0, abs(r - 0.56)) * step(0.08, sin(a * 12.0 - uTime * 1.4));
        float innerTick = smoothstep(0.018, 0.0, abs(r - 0.40)) * (0.55 + 0.45 * sin(a * 6.0 + uTime * 2.0));
        float coreGlow = smoothstep(0.76, 0.0, r) * 0.42;

        float fade = smoothstep(0.95, 0.74, r);
        float alpha = (outer * 0.98 + dashedMid * 0.72 + innerTick * 0.58 + coreGlow) * fade * uOpacity;
        vec3 col = mix(vec3(0.14, 0.62, 1.0), vec3(0.38, 0.96, 1.0), 0.5 + 0.5 * sin(uTime * 1.0 + r * 3.5));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.008;
  baseGroup.add(ringMesh);

  const coneGeo = new THREE.CylinderGeometry(0.72, 0.52, 1.25, 48, 1, true);
  const coneMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      void main() {
        float edge = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewV))), 1.15);
        float vertical = pow(1.0 - vUv.y, 2.1);
        float rays = 0.62 + 0.38 * sin(vUv.x * 62.83 + uTime * 1.8);
        float alpha = vertical * (0.28 + 0.72 * edge) * rays * 0.13 * uOpacity;
        vec3 col = mix(vec3(0.22, 0.88, 1.0), vec3(0.14, 0.58, 1.0), vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.position.y = 0.625;
  baseGroup.add(coneMesh);

  const update = (elapsed: number, progress: number, baseScale = 1): void => {
    uniforms.uHoloTime.value = elapsed;
    uniforms.uHoloProgress.value = progress;
    ringUniforms.uTime.value = elapsed;
    ringUniforms.uOpacity.value = THREE.MathUtils.clamp(progress * 3.2, 0, 1) * baseScale;
  };

  const dispose = (): void => {
    material.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    coneGeo.dispose();
    coneMat.dispose();
  };

  return {
    material,
    uniforms,
    baseGroup,
    update,
    dispose,
  };
}
