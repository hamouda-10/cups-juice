import * as THREE from 'three';
import { FLAVOURS, INSTANCE_TILTS } from '../data/products';
import {
  BOTTLE_HALF_H,
  BOTTLE_HEIGHT,
  BackLabelUniforms,
  BottleGeometries,
  createBackLabelMaterial,
  createBottleGeometries,
  createGlassMaterial,
} from './bottleGeometry';
import {
  createBackLabelTexture,
  createDropletNormalMap,
  createManifestoTextures,
  createRadialGlowTexture,
  createRowGlowTexture,
  loadFrontLabelTextures,
} from './textures';

export interface SceneUiCallbacks {
  onReady: () => void;
  onIntroUi: () => void;
  onFlavourChange: (flavourIndex: number, direction: 1 | -1) => void;
  onStoryStepChange: (stepIndex: number) => void;
  onOverlayOpacity: (heroOpacity: number, storyOpacity: number, lineupOpacity: number) => void;
}

interface BottleInstance {
  index: number;
  flavourIndex: number;
  group: THREE.Group;
  glassMesh: THREE.Mesh;
  liquidMat: THREE.MeshPhysicalMaterial;
  capMat: THREE.MeshStandardMaterial;
  frontMat: THREE.MeshPhysicalMaterial;
  backMat: THREE.MeshPhysicalMaterial;
  baseLiquidColor: THREE.Color;
  baseEmissiveColor: THREE.Color;
  hoverLift: number;
  hoverLight: number;
}

interface Palette {
  top: THREE.Color;
  bottom: THREE.Color;
  glow: THREE.Color;
  glowPos: THREE.Vector2;
  glowAmt: number;
  glowRad: number;
  clouds: number;
  floor: number;
}

const PALETTES: Record<'hero' | 'story' | 'manifesto' | 'lineup', Palette> = {
  hero: {
    top: new THREE.Color('#EE9F84'),
    bottom: new THREE.Color('#F7BBA2'),
    glow: new THREE.Color('#FFD8C4'),
    glowPos: new THREE.Vector2(0.5, 0.2),
    glowAmt: 0.42,
    glowRad: 2.4,
    clouds: 0,
    floor: 0,
  },
  story: {
    top: new THREE.Color('#F6B8A0'),
    bottom: new THREE.Color('#F09C7F'),
    glow: new THREE.Color('#FFE6D8'),
    glowPos: new THREE.Vector2(0.36, 0.5),
    glowAmt: 0.5,
    glowRad: 1.6,
    clouds: 0,
    floor: 0,
  },
  manifesto: {
    top: new THREE.Color('#F29A87'),
    bottom: new THREE.Color('#E7806E'),
    glow: new THREE.Color('#FFD2C2'),
    glowPos: new THREE.Vector2(0.5, 0.42),
    glowAmt: 0.45,
    glowRad: 1.8,
    clouds: 1,
    floor: 0,
  },
  lineup: {
    top: new THREE.Color('#3E150E'),
    bottom: new THREE.Color('#250A06'),
    glow: new THREE.Color('#7A2E1A'),
    glowPos: new THREE.Vector2(0.3, 0.05),
    glowAmt: 0,
    glowRad: 2.0,
    clouds: 0,
    floor: 1,
  },
};

const ROW_LOCAL_Y = [-0.463, -0.652, -0.84];

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t: number, overshoot = 1.15): number {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function modWrap(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function signedSlotDiff(slotIndex: number, car: number, total: number): number {
  let d = slotIndex - car;
  const half = total * 0.5;
  d = modWrap(d + half, total) - half;
  return d;
}

export class SunfizzScene {
  private canvas: HTMLCanvasElement;
  private callbacks: SceneUiCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private bgScene: THREE.Scene;
  private bgCamera: THREE.OrthographicCamera;
  private bgMat: THREE.ShaderMaterial;

  private isSoftwareGl: boolean;
  private reducedMotion: boolean;
  private destroyed = false;
  private modalPaused = false;

  private geometries: BottleGeometries;
  private bottles: BottleInstance[] = [];
  private glassMeshes: THREE.Mesh[] = [];
  private heroDiscGroup: THREE.Group;
  private discRingMat: THREE.MeshBasicMaterial;
  private discGlowMat: THREE.MeshBasicMaterial;
  private rowGlowMesh: THREE.Mesh;
  private rowGlowMat: THREE.MeshBasicMaterial;
  private backUniforms: BackLabelUniforms;
  private pmremTex: THREE.Texture | null = null;
  private disposableTextures: THREE.Texture[] = [];

  // Viewport
  private vw = window.innerWidth;
  private vh = window.innerHeight;
  private aspect = 1;
  private worldVH = 20 * Math.tan((15 * Math.PI) / 180);
  private worldW = 1;

  // Adaptive DPR
  private currentDpr = 1;
  private avgFrameMs = 16.6;
  private lastDprDropTime = -100;
  private lastDprClimbTime = 0;

  // Scroll spring (critically damped, sub-stepped 240Hz)
  private scrollYCurrent = 0;
  private scrollYVel = 0;

  // Intro state
  private ready = false;
  private introTime = 0;
  private introUiFired = false;

  // Carousel physics
  private car = 0;
  private carVel = 0;
  private carTarget = 0;
  private activeFlavourIdx = 0;
  private activeCenterBottleIdx = 0;

  // Pointer & drag
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragLastTime = 0;
  private dragMoveDist = 0;
  private dragVelSlots = 0;
  private dragCarOrigin = 0;
  private hoveredBottleIdx = -1;
  private pointerNdc = new THREE.Vector2(-9, -9);
  private raycaster = new THREE.Raycaster();
  private lastRaycastTime = 0;
  private wheelSnapTimer: number | null = null;

  // Story highlight & streak state
  private rowP = [0, 0, 0];
  private rowDim = 0;
  private lastStoryRow = -1;
  private streakTime = 10;
  private streakRow = 0;
  private rowGlowY = ROW_LOCAL_Y[0];

  // Smoothed flavour accent color for disc & strip
  private accentColor = new THREE.Color(FLAVOURS[0].cap);
  private targetAccentColor = new THREE.Color(FLAVOURS[0].cap);
  private tmpColor = new THREE.Color();
  private tmpColor2 = new THREE.Color();
  private tmpColor3 = new THREE.Color();
  private tmpVec2 = new THREE.Vector2();

  // Loop
  private rafId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: SceneUiCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.autoClear = false;

    this.currentDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.currentDpr);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, this.vw / Math.max(1, this.vh), 0.1, 100);
    this.camera.position.set(0, 0, 10);
    this.camera.lookAt(0, 0, 0);

    // Background quad scene
    this.bgScene = new THREE.Scene();
    this.bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.backUniforms = {
      uRowP: { value: new THREE.Vector3(0, 0, 0) },
      uActiveRow: { value: -1 },
      uDim: { value: 0 },
      uStreakPos: { value: -1 },
      uStreakInt: { value: 0 },
      uStreakRow: { value: 0 },
    };

    this.bgMat = this.createBackgroundShaderMaterial();
    const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bgMat);
    bgQuad.frustumCulled = false;
    this.bgScene.add(bgQuad);

    // Build studio PMREM environment & lights
    this.setupEnvironmentAndLights();

    // Shared geometries
    this.geometries = createBottleGeometries();

    // Hero disc
    const discParts = this.createHeroDisc();
    this.heroDiscGroup = discParts.group;
    this.discRingMat = discParts.ringMat;
    this.discGlowMat = discParts.glowMat;
    this.scene.add(this.heroDiscGroup);

    // Row glow cylinder (will be attached to active centre bottle)
    const rowGlowTex = createRowGlowTexture();
    this.disposableTextures.push(rowGlowTex);
    const rowGlowGeo = new THREE.CylinderGeometry(0.544, 0.544, 0.3, 40, 1, true, Math.PI - 1.05, 2.1);
    this.rowGlowMat = new THREE.MeshBasicMaterial({
      map: rowGlowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.rowGlowMesh = new THREE.Mesh(rowGlowGeo, this.rowGlowMat);
    this.rowGlowMesh.renderOrder = 8;

    this.handleResize();
    this.bindEvents();
    void this.initAssetsAndStart();
  }

  private setupEnvironmentAndLights() {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#2c1b17');

    const addPanel = (
      w: number,
      h: number,
      colorHex: string,
      intensity: number,
      pos: [number, number, number]
    ) => {
      const col = new THREE.Color(colorHex).multiplyScalar(intensity);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
      );
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    };

    addPanel(1.0, 16, '#ffffff', 7.0, [-5.5, 0, 4.2]);
    addPanel(0.55, 16, '#ffffff', 5.0, [4.8, 0.5, 3.6]);
    addPanel(0.35, 16, '#fff4ea', 3.5, [1.4, 0, 6.5]);
    addPanel(12, 2.5, '#fff1e6', 2.4, [0, 7.5, 1.5]);
    addPanel(10, 9, '#ff9466', 1.3, [0, -1, -8]);
    addPanel(7, 8, '#ffc6a8', 1.1, [-8, -1, -3]);
    addPanel(7, 8, '#ffb08c', 0.9, [8, -1, -2]);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromScene(envScene, 0.035);
    this.pmremTex = rt.texture;
    this.scene.environment = this.pmremTex;
    pmrem.dispose();

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(-3, 5, 6);
    this.scene.add(dirLight);

    const ambLight = new THREE.AmbientLight(0xffe8dc, 0.35);
    this.scene.add(ambLight);
  }

  private createBackgroundShaderMaterial(): THREE.ShaderMaterial {
    const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    dummyTex.needsUpdate = true;

    return new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTop: { value: PALETTES.hero.top.clone() },
        uBottom: { value: PALETTES.hero.bottom.clone() },
        uGlow: { value: PALETTES.hero.glow.clone() },
        uGlowPos: { value: PALETTES.hero.glowPos.clone() },
        uGlowAmt: { value: PALETTES.hero.glowAmt },
        uGlowRad: { value: PALETTES.hero.glowRad },
        uClouds: { value: 0 },
        uFloor: { value: 0 },
        uAspect: { value: 1 },
        uTime: { value: 0 },
        uTxtSharp: { value: dummyTex },
        uTxtSoft: { value: dummyTex },
        uTxtSharpMix: { value: 0 },
        uTxtAmt: { value: 0 },
        uTxtY: { value: 0.5 },
        uTxtW: { value: 0.92 },
        uTxtDrift: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;

        uniform vec3 uTop;
        uniform vec3 uBottom;
        uniform vec3 uGlow;
        uniform vec2 uGlowPos;
        uniform float uGlowAmt;
        uniform float uGlowRad;
        uniform float uClouds;
        uniform float uFloor;
        uniform float uAspect;
        uniform float uTime;

        uniform sampler2D uTxtSharp;
        uniform sampler2D uTxtSoft;
        uniform float uTxtSharpMix;
        uniform float uTxtAmt;
        uniform float uTxtY;
        uniform float uTxtW;
        uniform float uTxtDrift;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash12(i);
          float b = hash12(i + vec2(1.0, 0.0));
          float c = hash12(i + vec2(0.0, 1.0));
          float d = hash12(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * vnoise(p);
            p = rot * p * 2.02 + vec2(17.1, 31.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 col = mix(uBottom, uTop, vUv.y);

          // Radial ambient glow
          vec2 dGlow = (vUv - uGlowPos) * vec2(uAspect, 1.0);
          col += uGlow * uGlowAmt * exp(-dot(dGlow, dGlow) * uGlowRad);

          // Floor sheen in lineup
          col += uGlow * uFloor * smoothstep(0.5, 0.0, vUv.y) * 0.55;

          // Drifting soft clouds during manifesto
          if (uClouds > 0.001) {
            vec2 cp = vUv * vec2(uAspect, 1.0) * 1.35 + vec2(0.022, 0.011) * uTime;
            float n1 = fbm(cp);
            float n2 = fbm(cp * 1.8 - vec2(0.014, 0.007) * uTime);
            float cl = smoothstep(0.42, 0.86, n1 * 0.76 + n2 * 0.32);
            col = mix(col, vec3(1.0, 0.902, 0.855), cl * uClouds * 0.5);
          }

          // Manifesto typography texture
          if (uTxtAmt > 0.001) {
            float boxW = uTxtW;
            float boxH = (boxW * uAspect) * 0.5;
            vec2 tUv = vec2(
              (vUv.x - 0.5 - uTxtDrift) / boxW + 0.5,
              (vUv.y - uTxtY) / boxH + 0.5
            );
            if (tUv.x >= 0.0 && tUv.x <= 1.0 && tUv.y >= 0.0 && tUv.y <= 1.0) {
              float aSoft = texture2D(uTxtSoft, tUv).a;
              float aSharp = texture2D(uTxtSharp, tUv).a;
              float txtA = mix(aSoft, aSharp, uTxtSharpMix);
              float tGrain = mix(0.82, 1.18, hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0));
              vec3 txtCol = vec3(1.0, 0.945, 0.91);
              col = mix(col, txtCol, clamp(txtA * tGrain * uTxtAmt * 0.78, 0.0, 1.0));
            }
          }

          // Global film grain +-0.0225
          float grain = (hash12(gl_FragCoord.xy + fract(uTime * 11.7) * 53.0) - 0.5) * 0.045;
          col = clamp(col + vec3(grain), 0.0, 1.0);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  private createHeroDisc() {
    const group = new THREE.Group();

    const cylGeo = new THREE.CylinderGeometry(1, 1, 0.05, 64);
    const cylMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const cyl = new THREE.Mesh(cylGeo, cylMat);
    group.add(cyl);

    const ringGeo = new THREE.TorusGeometry(1, 0.007, 16, 96);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(FLAVOURS[0].cap),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.026;
    group.add(ring);

    const glowTex = createRadialGlowTexture();
    this.disposableTextures.push(glowTex);
    const glowGeo = new THREE.PlaneGeometry(3.2, 1.1);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: new THREE.Color(FLAVOURS[0].cap),
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowPlane = new THREE.Mesh(glowGeo, glowMat);
    glowPlane.rotation.x = -Math.PI * 0.36;
    glowPlane.position.y = -0.05;
    group.add(glowPlane);

    return { group, ringMat, glowMat };
  }

  private async initAssetsAndStart() {
    // Wait for fonts so canvas textures draw crisp Ruq'ah calligraphy
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => window.setTimeout(r, 2500)),
      ]);
    } catch {
      // ignore
    }

    if (this.destroyed) return;

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const dropletMap = createDropletNormalMap();
    this.disposableTextures.push(dropletMap);
    const sharedGlassMat = createGlassMaterial(dropletMap);

    const frontTextures = await loadFrontLabelTextures(maxAniso);
    if (this.destroyed) return;
    frontTextures.forEach((t) => this.disposableTextures.push(t));

    const backTextures = FLAVOURS.map((f) => createBackLabelTexture(f, maxAniso));
    backTextures.forEach((t) => this.disposableTextures.push(t));

    // Update Manifesto textures after fonts are loaded
    const manifesto = createManifestoTextures();
    this.disposableTextures.push(manifesto.sharp, manifesto.soft);
    this.bgMat.uniforms.uTxtSharp.value = manifesto.sharp;
    this.bgMat.uniforms.uTxtSoft.value = manifesto.soft;

    // Build 16 bottle instances (flavour i % 8)
    for (let i = 0; i < 16; i++) {
      const fIdx = i % 8;
      const flv = FLAVOURS[fIdx];
      const group = new THREE.Group();

      const baseLiquidColor = new THREE.Color(flv.liquid);
      const baseEmissiveColor = new THREE.Color(flv.liquid);

      const liquidMat = new THREE.MeshPhysicalMaterial({
        color: baseLiquidColor.clone(),
        roughness: 0.22,
        metalness: 0.0,
        emissive: baseEmissiveColor.clone(),
        emissiveIntensity: 0.42,
        clearcoat: 0.7,
        clearcoatRoughness: 0.14,
      });
      const liquidMesh = new THREE.Mesh(this.geometries.liquid, liquidMat);
      liquidMesh.renderOrder = 1;
      group.add(liquidMesh);

      const capMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(flv.cap),
        metalness: 0.55,
        roughness: 0.32,
      });
      const capMesh = new THREE.Mesh(this.geometries.cap, capMat);
      capMesh.renderOrder = 2;
      group.add(capMesh);

      const frontMat = new THREE.MeshPhysicalMaterial({
        map: frontTextures[fIdx],
        alphaTest: 0.5,
        roughness: 0.55,
        metalness: 0.0,
        clearcoat: 0.25,
        clearcoatRoughness: 0.25,
      });
      const frontMesh = new THREE.Mesh(this.geometries.frontLabel, frontMat);
      frontMesh.renderOrder = 3;
      group.add(frontMesh);

      const backMat = createBackLabelMaterial(backTextures[fIdx], this.backUniforms);
      const backMesh = new THREE.Mesh(this.geometries.backLabel, backMat);
      backMesh.renderOrder = 3;
      group.add(backMesh);

      const glassMesh = new THREE.Mesh(this.geometries.glass, sharedGlassMat);
      glassMesh.renderOrder = 5;
      glassMesh.userData.bottleIndex = i;
      group.add(glassMesh);

      this.scene.add(group);
      this.glassMeshes.push(glassMesh);
      this.bottles.push({
        index: i,
        flavourIndex: fIdx,
        group,
        glassMesh,
        liquidMat,
        capMat,
        frontMat,
        backMat,
        baseLiquidColor,
        baseEmissiveColor,
        hoverLift: 0,
        hoverLight: 0,
      });
    }

    // Attach row glow to initial centre bottle
    this.bottles[0].group.add(this.rowGlowMesh);

    // Precompile shaders (skip when software GL to avoid blocking startup)
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.compile(this.bgScene, this.bgCamera);
    }

    this.scrollYCurrent = window.scrollY;
    this.ready = true;
    this.introTime = this.reducedMotion ? 1.9 : 0;

    this.callbacks.onReady();
    if (this.reducedMotion) {
      this.introUiFired = true;
      this.callbacks.onIntroUi();
    }

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  public setModalPaused(paused: boolean) {
    this.modalPaused = paused;
  }

  public stepCarousel(delta: number) {
    this.carTarget = Math.round(this.carTarget) + delta;
  }

  public selectFlavourByIndex(flavourIndex: number) {
    // Move to nearest bottle instance with this flavour
    const currentCenter = Math.round(this.carTarget);
    let bestTarget = currentCenter;
    let bestDist = Infinity;
    for (let offset = -4; offset <= 4; offset++) {
      const cand = currentCenter + offset;
      if (modWrap(cand, 8) === flavourIndex && Math.abs(offset) < bestDist) {
        bestDist = Math.abs(offset);
        bestTarget = cand;
      }
    }
    this.carTarget = bestTarget;
  }

  public scrollToSection(section: 'hero' | 'story0' | 'story1' | 'story2' | 'manifesto' | 'lineup') {
    const vh = window.innerHeight;
    const targets: Record<typeof section, number> = {
      hero: 0,
      story0: 1.18 * vh,
      story1: 2.02 * vh,
      story2: 2.86 * vh,
      manifesto: 4.52 * vh,
      lineup: 7.05 * vh,
    };
    window.scrollTo({
      top: targets[section],
      behavior: this.reducedMotion ? 'auto' : 'smooth',
    });
  }

  private getLayoutK(): number {
    return smoothstep(0.72, 1.25, this.aspect);
  }

  private handleResize = () => {
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.aspect = this.vw / Math.max(1, this.vh);
    this.worldVH = 20 * Math.tan((15 * Math.PI) / 180);
    this.worldW = this.worldVH * this.aspect;

    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.vw, this.vh, false);
    this.bgMat.uniforms.uAspect.value = this.aspect;
  };

  private isInHeroInteractiveRange(): boolean {
    const Y = this.scrollYCurrent / Math.max(1, this.vh);
    return Y < 0.32 && !this.modalPaused;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (!this.isInHeroInteractiveRange()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    this.dragging = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.dragLastTime = performance.now();
    this.dragMoveDist = 0;
    this.dragVelSlots = 0;
    this.dragCarOrigin = this.car;
    this.canvas.style.cursor = 'grabbing';
  };

  private handlePointerMove = (e: PointerEvent) => {
    this.pointerNdc.x = (e.clientX / Math.max(1, this.vw)) * 2 - 1;
    this.pointerNdc.y = -(e.clientY / Math.max(1, this.vh)) * 2 + 1;

    if (!this.dragging) {
      if (this.isInHeroInteractiveRange()) {
        const now = performance.now();
        if (now - this.lastRaycastTime > 36) {
          this.lastRaycastTime = now;
          this.updateHoverRaycast();
        }
      } else {
        this.hoveredBottleIdx = -1;
        this.canvas.style.cursor = 'default';
      }
      return;
    }

    const dx = e.clientX - this.dragLastX;
    const totalDx = e.clientX - this.dragStartX;
    const totalDy = e.clientY - this.dragStartY;
    this.dragMoveDist = Math.hypot(totalDx, totalDy);

    const k = this.getLayoutK();
    const s1 = lerp(0.36, 0.15, k);
    const stepPx = Math.max(80, s1 * this.vw);

    // Dragging right moves bottles right (decreases car index)
    const now = performance.now();
    const dtMs = Math.max(4, now - this.dragLastTime);
    const instVel = (-dx / stepPx) / (dtMs / 1000);
    this.dragVelSlots = THREE.MathUtils.clamp(lerp(this.dragVelSlots, instVel, 0.35), -14, 14);

    this.carTarget = this.dragCarOrigin - totalDx / stepPx;
    this.dragLastX = e.clientX;
    this.dragLastTime = now;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;

    const now = performance.now();
    if (now - this.dragLastTime > 90) {
      this.dragVelSlots = 0;
    }

    if (this.dragMoveDist < 6) {
      // Click: raycast side bottle to center it
      this.pointerNdc.x = (e.clientX / Math.max(1, this.vw)) * 2 - 1;
      this.pointerNdc.y = -(e.clientY / Math.max(1, this.vh)) * 2 + 1;
      const hitIdx = this.raycastBottle();
      if (hitIdx !== -1) {
        const d = signedSlotDiff(hitIdx, this.car, 16);
        if (Math.abs(d) > 0.35) {
          this.carTarget = Math.round(this.car + d);
        }
      }
    } else {
      this.carTarget = Math.round(this.car + this.dragVelSlots * 0.22);
    }

    this.canvas.style.cursor = this.hoveredBottleIdx !== -1 ? 'pointer' : 'grab';
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.isInHeroInteractiveRange()) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 2) {
      e.preventDefault();
      this.carTarget += e.deltaX / 220;
      if (this.wheelSnapTimer !== null) window.clearTimeout(this.wheelSnapTimer);
      this.wheelSnapTimer = window.setTimeout(() => {
        this.carTarget = Math.round(this.carTarget);
        this.wheelSnapTimer = null;
      }, 130);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (!this.isInHeroInteractiveRange()) return;
    if (e.key === 'ArrowRight') {
      this.stepCarousel(1);
    } else if (e.key === 'ArrowLeft') {
      this.stepCarousel(-1);
    }
  };

  private raycastBottle(): number {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.glassMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.bottleIndex;
      if (typeof idx === 'number') return idx;
    }
    return -1;
  }

  private updateHoverRaycast() {
    const hit = this.raycastBottle();
    this.hoveredBottleIdx = hit;
    if (hit !== -1) {
      const d = signedSlotDiff(hit, this.car, 16);
      this.canvas.style.cursor = Math.abs(d) > 0.35 ? 'pointer' : 'grab';
    } else {
      this.canvas.style.cursor = 'grab';
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private scheduleNextFrame() {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.rafId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private updateAdaptiveDpr(rawDtMs: number) {
    if (this.isSoftwareGl) return;
    this.avgFrameMs = lerp(this.avgFrameMs, rawDtMs, 0.08);
    const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);

    if (this.avgFrameMs > 19.5 && this.currentDpr > 0.7) {
      this.currentDpr = Math.max(0.7, +(this.currentDpr - 0.15).toFixed(2));
      this.renderer.setPixelRatio(this.currentDpr);
      this.lastDprDropTime = this.elapsed;
      this.avgFrameMs = 16.0;
    } else if (
      this.avgFrameMs < 17.3 &&
      this.currentDpr < maxDpr &&
      this.elapsed - this.lastDprDropTime > 8.0 &&
      this.elapsed - this.lastDprClimbTime > 1.2
    ) {
      this.currentDpr = Math.min(maxDpr, +(this.currentDpr + 0.05).toFixed(2));
      this.renderer.setPixelRatio(this.currentDpr);
      this.lastDprClimbTime = this.elapsed;
    }
  }

  private tick = (now: number) => {
    if (this.destroyed) return;

    const rawDtMs = Math.max(1, now - this.lastTimestamp);
    this.lastTimestamp = now;
    const dt = Math.min(rawDtMs / 1000, 0.05);
    this.elapsed += dt;

    this.updateAdaptiveDpr(rawDtMs);

    if (this.ready && !this.modalPaused) {
      this.updateSimulation(dt);
      this.renderFrame();
    }

    this.scheduleNextFrame();
  };

  private updateSimulation(dt: number) {
    // 1. Intro progression (1.9s)
    const introDur = 1.9;
    if (this.introTime < introDur) {
      this.introTime = Math.min(introDur, this.introTime + dt);
      if (!this.introUiFired && this.introTime / introDur >= 0.7) {
        this.introUiFired = true;
        this.callbacks.onIntroUi();
      }
    }
    const introNorm = this.introTime / introDur;

    // 2. Critically damped scroll spring (omega = 5.6, reduced motion 40), sub-stepped at 240Hz
    const targetScrollY = window.scrollY;
    const omega = this.reducedMotion ? 40 : 5.6;
    const subStep = 1 / 240;
    let rem = dt;
    while (rem > 0) {
      const h = Math.min(rem, subStep);
      const disp = this.scrollYCurrent - targetScrollY;
      const accel = -omega * omega * disp - 2 * omega * this.scrollYVel;
      this.scrollYVel += accel * h;
      this.scrollYCurrent += this.scrollYVel * h;
      rem -= h;
    }

    const Y = this.scrollYCurrent / Math.max(1, this.vh);

    // 3. Timeline phases
    const aRaw = clamp01(Y / 0.75);
    const a = easeInOutCubic(aRaw);
    const s = clamp01((Y - 0.75) / (3.3 - 0.75));
    const bRaw = clamp01((Y - 3.3) / (3.95 - 3.3));
    const b = easeInOutCubic(bRaw);
    const m = clamp01((Y - 3.95) / (5.0 - 3.95));
    const cRaw = clamp01((Y - 5.0) / (5.7 - 5.0));
    const c = easeInOutCubic(cRaw);
    const l = clamp01((Y - 5.7) / (7.05 - 5.7));

    // 4. Overlay opacities
    const heroIntroGate = this.reducedMotion ? 1 : smoothstep(0.75, 0.96, introNorm);
    const heroOpacity = (1 - smoothstep(0.02, 0.35, Y)) * heroIntroGate;
    const storyOpacity = smoothstep(0.5, 0.8, Y) * (1 - smoothstep(3.3, 3.55, Y));
    const lineupOpacity = smoothstep(6.05, 6.75, Y);
    this.callbacks.onOverlayOpacity(heroOpacity, storyOpacity, lineupOpacity);

    // 5. Carousel critically damped spring (k = 46 -> omega = sqrt(46) ≈ 6.78)
    const carK = this.dragging ? 120 : 46;
    const carOmega = Math.sqrt(carK);
    const carDisp = this.car - this.carTarget;
    const carAccel = -carOmega * carOmega * carDisp - 2 * carOmega * this.carVel;
    this.carVel += carAccel * dt;
    this.car += this.carVel * dt;

    // Detect centre bottle & flavour changes while in hero
    const nearestSlot = Math.round(this.car);
    const newBottleIdx = modWrap(nearestSlot, 16);
    const newFlavourIdx = newBottleIdx % 8;
    if (aRaw < 0.08 && newBottleIdx !== this.activeCenterBottleIdx) {
      const dir: 1 | -1 = signedSlotDiff(newBottleIdx, this.activeCenterBottleIdx, 16) >= 0 ? 1 : -1;
      this.activeCenterBottleIdx = newBottleIdx;
      this.bottles[newBottleIdx].group.add(this.rowGlowMesh);
      if (newFlavourIdx !== this.activeFlavourIdx) {
        this.activeFlavourIdx = newFlavourIdx;
        this.targetAccentColor.set(FLAVOURS[newFlavourIdx].cap);
        this.callbacks.onFlavourChange(newFlavourIdx, dir);
      }
    }

    // Smooth flavour accent color for disc & bottom CSS strip
    const accentBlend = 1 - Math.exp(-4 * dt);
    this.accentColor.lerp(this.targetAccentColor, accentBlend);
    const cssHex = '#' + this.accentColor.getHexString();
    const r = Math.round(this.accentColor.r * 255);
    const g = Math.round(this.accentColor.g * 255);
    const bl = Math.round(this.accentColor.b * 255);
    document.documentElement.style.setProperty('--sc', cssHex);
    document.documentElement.style.setProperty('--sg', `rgba(${r},${g},${bl},0.55)`);

    // 6. Layout metrics
    const k = this.getLayoutK();
    const VH = this.worldVH;
    const W = this.worldW;

    // Hero centre bottle scale
    const heroHeightCap = Math.min(lerp(0.38, 0.5, k) * VH, (lerp(0.36, 0.2, k) * W * BOTTLE_HEIGHT) / 1.05);
    const hc = heroHeightCap / BOTTLE_HEIGHT;
    const heroBottomY = lerp(-0.3, -0.35, k) * VH;
    const s1 = lerp(0.36, 0.15, k);
    const s2 = lerp(0.25, 0.104, k);

    // Story metrics (bottle on left-center so right Arabic copy has crisp breathing room)
    const storyStartScale = (lerp(0.9, 1.08, k) * VH) / BOTTLE_HEIGHT;
    const storyStartX = lerp(0, -0.17, k) * W;
    const storyStartTopY = lerp(0.15, 0.44, k) * VH;
    const storyStartY = storyStartTopY - BOTTLE_HALF_H * storyStartScale;
    const storyStartRotZ = lerp(0.12, 0.3, k);

    const storyCloseScale = Math.min(
      storyStartScale * lerp(1.25, 1.22, k),
      (lerp(0.78, 0.36, k) * W) / 1.04
    );
    const storyCloseX = lerp(0, -0.165, k) * W;
    const rowTargetY = lerp(-0.19, 0, k) * VH;

    // Story turn & row follow
    const turn = easeInOutCubic(clamp01(s / 0.12));
    const stepBase = Math.min(2, Math.floor(3 * s));
    const frac3s = 3 * s - Math.floor(3 * s);
    const rowF = Math.min(2, stepBase + smoothstep(0.6, 1.0, frac3s));
    const rowFloorIdx = Math.min(1, Math.floor(rowF));
    const rowLocalYInterp = lerp(
      ROW_LOCAL_Y[rowFloorIdx],
      ROW_LOCAL_Y[rowFloorIdx + 1],
      rowF - rowFloorIdx
    );

    // Active row highlight & diagonal streak
    const activeRow = s >= 0.11 && bRaw < 0.3 ? Math.min(2, Math.floor(3 * s)) : -1;
    if (activeRow !== this.lastStoryRow) {
      if (activeRow >= 0) {
        this.streakTime = 0;
        this.streakRow = activeRow;
        this.callbacks.onStoryStepChange(activeRow);
      }
      this.lastStoryRow = activeRow;
    }

    const sweepRate = 1 / 0.6;
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      if (rIdx === activeRow) {
        this.rowP[rIdx] = Math.min(1, this.rowP[rIdx] + sweepRate * dt);
      } else {
        this.rowP[rIdx] = Math.max(0, this.rowP[rIdx] - sweepRate * 1.4 * dt);
      }
    }
    this.backUniforms.uRowP.value.set(
      easeInOutCubic(this.rowP[0]),
      easeInOutCubic(this.rowP[1]),
      easeInOutCubic(this.rowP[2])
    );
    this.backUniforms.uActiveRow.value = activeRow;
    const targetDim = activeRow >= 0 ? 1 : 0;
    this.rowDim = lerp(this.rowDim, targetDim, 1 - Math.exp(-7 * dt));
    this.backUniforms.uDim.value = this.rowDim;

    if (this.streakTime < 0.95) {
      this.streakTime = Math.min(0.95, this.streakTime + dt);
      const st = this.streakTime / 0.95;
      this.backUniforms.uStreakPos.value = lerp(-0.15, 1.15, easeOutCubic(st));
      this.backUniforms.uStreakInt.value = Math.sin(Math.PI * st) * 0.6;
      this.backUniforms.uStreakRow.value = this.streakRow;
    } else {
      this.backUniforms.uStreakInt.value = 0;
    }

    // Row glow cylinder follows active row smoothly
    const glowTargetRowY = activeRow >= 0 ? ROW_LOCAL_Y[activeRow] : ROW_LOCAL_Y[0];
    this.rowGlowY = lerp(this.rowGlowY, glowTargetRowY, 1 - Math.exp(-8 * dt));
    this.rowGlowMesh.position.y = this.rowGlowY;
    const targetGlowOpacity =
      activeRow >= 0 ? 0.2 + 0.05 * Math.sin(2.2 * this.elapsed) : 0;
    this.rowGlowMat.opacity = lerp(this.rowGlowMat.opacity, targetGlowOpacity, 1 - Math.exp(-8 * dt));

    // Story bottle final pose
    const storyScale = lerp(storyStartScale, storyCloseScale, turn);
    const storyX = lerp(storyStartX, storyCloseX, turn);
    const storyCloseY = rowTargetY - rowLocalYInterp * storyCloseScale;
    const storyY = lerp(storyStartY, storyCloseY, turn);
    const storyRotZ = lerp(storyStartRotZ, 0.025, turn);
    const storyIdleSway = this.reducedMotion ? 0 : Math.sin(0.7 * this.elapsed) * 0.025;
    const storyRotY = turn * Math.PI + (rowF - 1) * 0.14 * turn + storyIdleSway * turn;

    // Manifesto pose
    const maniScale = Math.min(lerp(0.5, 0.7, k) * VH, (0.36 * W * BOTTLE_HEIGHT) / 1.05) / BOTTLE_HEIGHT;
    const maniY = lerp(-0.16, -0.1, k) * VH;
    const maniSpin = this.reducedMotion ? 0 : easeInOutCubic(m) * Math.PI * 2;
    const maniRotY = Math.PI * 2 + maniSpin;

    // Lineup metrics
    const lineupScale = (lerp(0.42, 0.6, k) * VH) / BOTTLE_HEIGHT;
    const lineupFloorY = -0.43 * VH * 0.86;
    const lineupSweep = easeInOutCubic(l) * 2;

    const getLineupPose = (slot: number) => {
      const u = slot - lineupSweep;
      const z = 1.4 - 1.55 * u;
      const tLine = u / 15;
      const xBase = lerp(-0.3 * W * 0.86, 0.48 * W * 3.19, tLine);
      const xExit = Math.min(0, u) * 0.35 * W;
      const x = xBase + xExit;
      const y = lineupFloorY + BOTTLE_HALF_H * lineupScale;
      const rotY = -0.38 + Math.sin(0.8 * u + 2.5 * l) * 0.12;
      return { x, y, z, scale: lineupScale, rotY };
    };

    // 7. Update Hero Disc
    const discIntro = this.reducedMotion ? 1 : easeOutCubic(clamp01(introNorm / 0.68));
    const discScaleX = hc * 1.25;
    const discScaleY = hc * 1.2;
    this.heroDiscGroup.scale.set(discScaleX, discScaleY, discScaleX);
    this.heroDiscGroup.position.set(
      0,
      heroBottomY - 0.03 - (1 - discIntro) * 0.75 * VH - a * 0.85 * VH,
      0
    );
    this.heroDiscGroup.visible = a < 0.99;

    this.tmpColor.copy(this.accentColor).lerp(new THREE.Color('#ffffff'), 0.25).multiplyScalar(1.5);
    this.discRingMat.color.copy(this.tmpColor);
    this.discGlowMat.color.copy(this.accentColor);

    // 8. Update all 16 bottles
    const idleMult = this.reducedMotion ? 0 : 1;

    for (let i = 0; i < 16; i++) {
      const bInst = this.bottles[i];
      const isCenter = i === this.activeCenterBottleIdx;
      const d = signedSlotDiff(i, this.car, 16);
      const absD = Math.abs(d);

      // Hover response for side bottles in hero
      const isHovered = this.hoveredBottleIdx === i && !isCenter && aRaw < 0.08;
      const hBlend = 1 - Math.exp(-10 * dt);
      bInst.hoverLift = lerp(bInst.hoverLift, isHovered ? 0.09 : 0, hBlend);
      bInst.hoverLight = lerp(bInst.hoverLight, isHovered ? 0.55 : 0, hBlend);

      // Hero arc pose
      const heroX = Math.sign(d) * (Math.min(absD, 1) * s1 + Math.max(0, absD - 1) * s2) * W;
      const heroScale = hc * (1 - 0.3 * Math.min(absD, 1) - 0.035 * Math.max(0, absD - 1));
      const sideLift = smoothstep(0, 1, absD) * 0.05 * VH;
      const heroY = heroBottomY + BOTTLE_HALF_H * heroScale + sideLift + bInst.hoverLift;
      const heroZ = -Math.min(absD, 6) * 0.32;
      const heroRotZ = INSTANCE_TILTS[i] * smoothstep(0, 1, absD);
      const heroRotY = -d * 0.2;

      const idleY = Math.sin(1.1 * this.elapsed + 1.7 * i) * 0.035 * idleMult;
      const idleRZ = Math.sin(0.8 * this.elapsed + 2.3 * i) * 0.025 * idleMult;
      const idleRY = Math.sin(0.5 * this.elapsed + i) * 0.06 * idleMult;

      // Intro animation offset
      const pIntro = this.reducedMotion ? 1 : clamp01((introNorm - 0.06 * absD) / 0.62);
      let introOffX = 0;
      let introOffY = 0;
      let introOffRZ = 0;
      if (pIntro < 1) {
        if (absD < 0.5) {
          introOffY = -(1 - easeOutCubic(pIntro)) * 0.75 * VH;
        } else {
          const dirSign = d >= 0 ? 1 : -1;
          const back = easeOutBack(pIntro, 1.15);
          introOffX = dirSign * (1 - back) * 0.85 * W;
          introOffRZ = dirSign * (1 - easeOutCubic(pIntro)) * 0.5;
        }
      }

      // Compute final transform per bottle
      let fx = heroX + introOffX;
      let fy = heroY + idleY * (1 - a) + introOffY;
      let fz = heroZ;
      let fScale = heroScale;
      let fRotZ = heroRotZ + idleRZ * (1 - a) + introOffRZ;
      let fRotY = heroRotY + idleRY * (1 - a);

      // Lighting brightness L (1 for centre, dims up to 48% on sides)
      let lightL = clamp01(1 - smoothstep(0, 1.35, absD) + bInst.hoverLight);

      if (isCenter) {
        // Centre bottle: Hero -> Story -> Manifesto -> Lineup Slot 0
        if (Y <= 3.3) {
          fx = lerp(fx, storyX, a);
          fy = lerp(fy, storyY, a);
          fz = lerp(fz, 0, a);
          fScale = lerp(fScale, storyScale, a);
          fRotZ = lerp(fRotZ, storyRotZ, a);
          fRotY = lerp(fRotY, storyRotY, a);
          lightL = lerp(lightL, 1.0, a);
        } else if (Y <= 5.0) {
          fx = lerp(storyX, 0, b);
          fy = lerp(storyY, maniY, b);
          fz = 0;
          fScale = lerp(storyScale, maniScale, b);
          fRotZ = lerp(storyRotZ, 0, b);
          fRotY = lerp(storyRotY, maniRotY, b);
          lightL = 1.0;
        } else {
          const slot0 = getLineupPose(0);
          fx = lerp(0, slot0.x, c);
          fy = lerp(maniY, slot0.y, c);
          fz = lerp(0, slot0.z, c);
          fScale = lerp(maniScale, slot0.scale, c);
          fRotZ = 0;
          fRotY = lerp(maniRotY, slot0.rotY, c);
          lightL = 1.0;
        }
        bInst.group.visible = true;
      } else {
        // Non-centre bottles: slide out in hero->story, hidden in story/manifesto, slide into lineup in c
        if (Y < 5.0) {
          const sideDir = d >= 0 ? 1 : -1;
          fx += sideDir * 0.9 * W * a;
          fScale *= 1 - 0.25 * a;
          bInst.group.visible = a < 0.99;
        } else {
          // Compute lineup slot 1..15 ordered cleanly from centre bottle
          const slot = modWrap(i - this.activeCenterBottleIdx, 16);
          const lp = getLineupPose(slot);
          const stagger = ((slot % 5) / 5) * 0.15;
          const cp = easeInOutCubic(clamp01((cRaw - stagger) / (1 - stagger)));
          const altSign = slot % 2 === 0 ? 1 : -1;

          fx = lp.x + altSign * (1 - cp) * 1.25 * W;
          fy = lp.y + (1 - cp) * 0.05 * VH;
          fz = lp.z;
          fScale = lp.scale;
          fRotZ = 0;
          fRotY = lp.rotY + altSign * (1 - cp) * 1.2;

          // Gentle depth lighting in receding lineup
          const u = slot - lineupSweep;
          lightL = clamp01(1 - Math.max(0, u) * 0.045);
          bInst.group.visible = cp > 0.005;
        }
      }

      bInst.group.position.set(fx, fy, fz);
      bInst.group.scale.setScalar(fScale);
      bInst.group.rotation.set(0, fRotY, fRotZ);

      // Apply per-bottle lighting attenuation
      const liqFactor = 0.42 + 0.58 * lightL;
      const emisFactor = 0.08 + 0.34 * lightL;
      const lblFactor = 0.48 + 0.52 * lightL;

      bInst.liquidMat.color.copy(bInst.baseLiquidColor).multiplyScalar(liqFactor);
      bInst.liquidMat.emissiveIntensity = emisFactor;
      bInst.frontMat.color.setRGB(lblFactor, lblFactor, lblFactor);
      bInst.backMat.color.setRGB(lblFactor, lblFactor, lblFactor);
    }

    // 9. Update Background Shader Palettes & Manifesto Typography
    const blendPalette = (pA: Palette, pB: Palette, t: number) => {
      this.tmpColor.copy(pA.top).lerp(pB.top, t);
      this.tmpColor2.copy(pA.bottom).lerp(pB.bottom, t);
      this.tmpColor3.copy(pA.glow).lerp(pB.glow, t);
      this.tmpVec2.copy(pA.glowPos).lerp(pB.glowPos, t);

      this.bgMat.uniforms.uTop.value.copy(this.tmpColor);
      this.bgMat.uniforms.uBottom.value.copy(this.tmpColor2);
      this.bgMat.uniforms.uGlow.value.copy(this.tmpColor3);
      this.bgMat.uniforms.uGlowPos.value.copy(this.tmpVec2);
      this.bgMat.uniforms.uGlowAmt.value = lerp(pA.glowAmt, pB.glowAmt, t);
      this.bgMat.uniforms.uGlowRad.value = lerp(pA.glowRad, pB.glowRad, t);
      this.bgMat.uniforms.uClouds.value = lerp(pA.clouds, pB.clouds, t);
      this.bgMat.uniforms.uFloor.value = lerp(pA.floor, pB.floor, t);
    };

    if (Y < 3.3) {
      blendPalette(PALETTES.hero, PALETTES.story, a);
    } else if (Y < 5.0) {
      blendPalette(PALETTES.story, PALETTES.manifesto, b);
    } else {
      blendPalette(PALETTES.manifesto, PALETTES.lineup, c);
    }

    const txtAmt = b * (1 - c);
    const txtSharp = easeOutCubic(m) * 0.62;
    this.bgMat.uniforms.uTxtAmt.value = txtAmt;
    this.bgMat.uniforms.uTxtSharpMix.value = txtSharp;
    this.bgMat.uniforms.uTxtY.value = lerp(0.47, 0.5, k);
    this.bgMat.uniforms.uTxtW.value = lerp(1.02, 0.92, k);
    this.bgMat.uniforms.uTxtDrift.value = (m - 0.5) * 0.03;
    this.bgMat.uniforms.uTime.value = this.elapsed;
  }

  private renderFrame() {
    this.renderer.clear();
    this.renderer.render(this.bgScene, this.bgCamera);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    if (this.wheelSnapTimer !== null) clearTimeout(this.wheelSnapTimer);

    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.disposableTextures.forEach((t) => t.dispose());
    this.pmremTex?.dispose();
    this.geometries.glass.dispose();
    this.geometries.liquid.dispose();
    this.geometries.cap.dispose();
    this.geometries.frontLabel.dispose();
    this.geometries.backLabel.dispose();
    this.bgMat.dispose();
    this.renderer.dispose();
  }
}
