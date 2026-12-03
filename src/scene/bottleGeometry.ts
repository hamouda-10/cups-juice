import * as THREE from 'three';

export const BOTTLE_HEIGHT = 2.43;
export const BOTTLE_HALF_H = BOTTLE_HEIGHT * 0.5;

export interface BottleGeometries {
  glass: THREE.BufferGeometry;
  liquid: THREE.BufferGeometry;
  cap: THREE.BufferGeometry;
  frontLabel: THREE.BufferGeometry;
  backLabel: THREE.BufferGeometry;
}

export interface BackLabelUniforms {
  uRowP: { value: THREE.Vector3 };
  uActiveRow: { value: number };
  uDim: { value: number };
  uStreakPos: { value: number };
  uStreakInt: { value: number };
  uStreakRow: { value: number };
}

/**
 * Builds shared procedural bottle geometries with pivot at mid-height (BH = 2.43).
 */
export function createBottleGeometries(): BottleGeometries {
  // 1. Glass: 140-point centripetal Catmull-Rom lathe (112 radial segments)
  const glassCtrl: [number, number][] = [
    [0, 0],
    [0.40, 0],
    [0.485, 0.022],
    [0.515, 0.085],
    [0.52, 0.16],
    [0.52, 1.08],
    [0.524, 1.2],
    [0.517, 1.33],
    [0.47, 1.5],
    [0.385, 1.69],
    [0.295, 1.86],
    [0.24, 2.0],
    [0.217, 2.12],
    [0.21, 2.21],
    [0.226, 2.245],
    [0.229, 2.31],
    [0.214, 2.34],
    [0.18, 2.345],
  ];
  const glassCurve = new THREE.CatmullRomCurve3(
    glassCtrl.map(([r, y]) => new THREE.Vector3(r, y - BOTTLE_HALF_H, 0)),
    false,
    'centripetal'
  );
  const glassPts = glassCurve.getPoints(140).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const glass = new THREE.LatheGeometry(glassPts, 112);
  glass.computeVertexNormals();
  glass.computeTangents();

  // 2. Liquid: 96-segment lathe
  const liqCtrl: [number, number][] = [
    [0, 0.06],
    [0.38, 0.06],
    [0.465, 0.09],
    [0.49, 0.16],
    [0.49, 1.08],
    [0.493, 1.2],
    [0.487, 1.33],
    [0.443, 1.5],
    [0.36, 1.69],
    [0.272, 1.86],
    [0.214, 2.0],
    [0.196, 2.12],
    [0.19, 2.24],
    [0, 2.24],
  ];
  const liqCurve = new THREE.CatmullRomCurve3(
    liqCtrl.map(([r, y]) => new THREE.Vector3(r, y - BOTTLE_HALF_H, 0)),
    false,
    'centripetal'
  );
  const liqPts = liqCurve.getPoints(90).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const liquid = new THREE.LatheGeometry(liqPts, 96);
  liquid.computeVertexNormals();

  // 3. Crown cap: 126-segment lathe with 21 crimps below y = 2.4
  const capPtsRaw: [number, number][] = [
    [0, 2.425],
    [0.17, 2.425],
    [0.222, 2.415],
    [0.244, 2.39],
    [0.252, 2.36],
    [0.254, 2.3],
    [0.246, 2.285],
  ];
  const capCurve = new THREE.CatmullRomCurve3(
    capPtsRaw.map(([r, y]) => new THREE.Vector3(r, y - BOTTLE_HALF_H, 0)),
    false,
    'centripetal'
  );
  const capPts = capCurve.getPoints(32).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const cap = new THREE.LatheGeometry(capPts, 126);
  const capPos = cap.attributes.position;
  for (let i = 0; i < capPos.count; i++) {
    const x = capPos.getX(i);
    const yWorld = capPos.getY(i) + BOTTLE_HALF_H;
    const z = capPos.getZ(i);
    if (yWorld < 2.4) {
      const phi = Math.atan2(z, x);
      const crimp = 1.0 + 0.04 * Math.pow(Math.max(0, Math.cos(21 * phi)), 0.7);
      const skirtBlend = THREE.MathUtils.smoothstep(2.4 - yWorld, 0, 0.045);
      const factor = 1.0 + (crimp - 1.0) * skirtBlend;
      capPos.setX(i, x * factor);
      capPos.setZ(i, z * factor);
    }
  }
  capPos.needsUpdate = true;
  cap.computeVertexNormals();

  // 4. Front label: open cylinder r=0.528, h=0.94, centred on +z, arc=(0.94*2)/0.528, at y=0.6 from base
  const frontArc = (0.94 * 2) / 0.528;
  const frontLabel = new THREE.CylinderGeometry(
    0.528,
    0.528,
    0.94,
    56,
    1,
    true,
    -frontArc * 0.5,
    frontArc
  );
  frontLabel.translate(0, 0.6 - BOTTLE_HALF_H, 0);

  // 5. Back label: open cylinder r=0.528, h=0.88, arc=2.4 centred on pi, at y=0.62 from base
  const backArc = 2.4;
  const backLabel = new THREE.CylinderGeometry(
    0.528,
    0.528,
    0.88,
    56,
    1,
    true,
    Math.PI - backArc * 0.5,
    backArc
  );
  backLabel.translate(0, 0.62 - BOTTLE_HALF_H, 0);

  return { glass, liquid, cap, frontLabel, backLabel };
}

/**
 * Creates the shared specular Fresnel glass material with patched alpha before opaque_fragment.
 */
export function createGlassMaterial(dropletNormalMap: THREE.Texture): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    roughness: 0.04,
    metalness: 0.0,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.1,
    ior: 1.5,
    normalMap: dropletNormalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });

  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float glassFresnel = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
      float glassSpecPeak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      diffuseColor.a = clamp(diffuseColor.a + glassFresnel * 0.3 + smoothstep(0.22, 1.1, glassSpecPeak) * 0.9, 0.0, 1.0);
      #include <opaque_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => 'sunfizz-glass-fresnel-v1';
  return mat;
}

/**
 * Patches a MeshPhysicalMaterial for the back label to implement:
 * - White gradient sweep inside the active row band (only paper turns bright white, ink deepens)
 * - Inactive rows dimming smoothly toward cream
 * - Diagonal white light streak on row change (crossing only the paper)
 */
export function createBackLabelMaterial(
  map: THREE.Texture,
  uniforms: BackLabelUniforms
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    map,
    alphaTest: 0.5,
    roughness: 0.55,
    metalness: 0.0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRowP = uniforms.uRowP;
    shader.uniforms.uActiveRow = uniforms.uActiveRow;
    shader.uniforms.uDim = uniforms.uDim;
    shader.uniforms.uStreakPos = uniforms.uStreakPos;
    shader.uniforms.uStreakInt = uniforms.uStreakInt;
    shader.uniforms.uStreakRow = uniforms.uStreakRow;

    shader.fragmentShader =
      `
      uniform vec3 uRowP;
      uniform float uActiveRow;
      uniform float uDim;
      uniform float uStreakPos;
      uniform float uStreakInt;
      uniform float uStreakRow;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      #ifdef USE_MAP
        {
          vec2 uvL = vMapUv;
          float uCoord = uvL.x;
          float vCoord = uvL.y;

          // Row vertical bounds in UV space (canvas y: 175-315, 325-465, 475-615 on 700px height)
          float r0 = step(0.55, vCoord) * step(vCoord, 0.75);
          float r1 = step(0.335, vCoord) * step(vCoord, 0.535);
          float r2 = step(0.12, vCoord) * step(vCoord, 0.32);
          float inAnyRow = clamp(r0 + r1 + r2, 0.0, 1.0);

          float pVal = r0 * uRowP.x + r1 * uRowP.y + r2 * uRowP.z;

          // RTL right-to-left or smooth horizontal sweep mask feathered at both ends
          float sweepEdge = mix(0.12, 0.90, pVal);
          float sweep = smoothstep(sweepEdge + 0.03, sweepEdge - 0.005, uCoord);
          float feather = smoothstep(0.12, 0.30, uCoord) * smoothstep(0.90, 0.72, uCoord);
          float mask = sweep * feather * inAnyRow * step(0.001, pVal);

          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float paper = smoothstep(0.72, 0.90, luma);

          // Highlight paper toward pure white; deepen ink slightly
          vec3 hiPaper = mix(diffuseColor.rgb, vec3(1.0, 1.0, 1.0), mask * 0.85 * paper);
          vec3 hiInk = hiPaper * mix(1.0, 1.0 - mask * 0.25, 1.0 - paper);

          // Dim inactive rows toward cream when a row is active
          float isRow0Active = 1.0 - step(0.5, abs(uActiveRow - 0.0));
          float isRow1Active = 1.0 - step(0.5, abs(uActiveRow - 1.0));
          float isRow2Active = 1.0 - step(0.5, abs(uActiveRow - 2.0));
          float isCurrentActive = r0 * isRow0Active + r1 * isRow1Active + r2 * isRow2Active;
          float isInactiveRow = inAnyRow * (1.0 - isCurrentActive) * step(-0.5, uActiveRow);

          vec3 cream = vec3(1.0, 0.953, 0.925);
          vec3 resCol = mix(hiInk, cream, isInactiveRow * uDim * 0.66);

          // Diagonal white light streak on row paper only
          float sRowMask = r0 * (1.0 - step(0.5, abs(uStreakRow - 0.0)))
                         + r1 * (1.0 - step(0.5, abs(uStreakRow - 1.0)))
                         + r2 * (1.0 - step(0.5, abs(uStreakRow - 2.0)));
          float rowBottom = r0 * 0.55 + r1 * 0.335 + r2 * 0.12;
          float localV = clamp((vCoord - rowBottom) / 0.2, 0.0, 1.0);
          float diag = (uCoord - 0.12) / 0.78 + (localV - 0.5) * 0.32;
          float streak = exp(-pow((diag - uStreakPos) / 0.11, 2.0)) * uStreakInt * sRowMask * paper;

          diffuseColor.rgb = clamp(resCol + vec3(streak), 0.0, 1.0);
        }
      #endif
      `
    );
  };
  mat.customProgramCacheKey = () => 'sunfizz-backlabel-sweep-v1';
  return mat;
}
