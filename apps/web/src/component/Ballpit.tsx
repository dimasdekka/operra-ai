'use client';

import { gsap } from 'gsap';
import { Observer } from 'gsap/Observer';
import React, { useEffect, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  AmbientLight,
  CanvasTexture,
  Color,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  RectAreaLight,
  Raycaster,
  Scene,
  ShaderChunk,
  SRGBColorSpace,
  Timer,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLRendererParameters
} from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

gsap.registerPlugin(Observer);

interface XConfig {
  canvas?: HTMLCanvasElement;
  id?: string;
  rendererOptions?: Partial<WebGLRendererParameters>;
  size?: 'parent' | { width: number; height: number };
}

interface SizeData {
  width: number;
  height: number;
  wWidth: number;
  wHeight: number;
  ratio: number;
  pixelRatio: number;
}

class X {
  #config: XConfig;
  #postprocessing: any;
  #resizeObserver?: ResizeObserver;
  #intersectionObserver?: IntersectionObserver;
  #resizeTimer?: number;
  #animationFrameId: number = 0;
  #timer: Timer = new Timer();
  #animationState = { elapsed: 0, delta: 0 };
  #isAnimating: boolean = false;
  #isVisible: boolean = false;
  // Bind once: `.bind()` returns a new function on every call, so binding again
  // in the teardown would hand removeEventListener a function that was never
  // registered, leaving the listener attached for the lifetime of the page.
  #boundResize = this.#onResize.bind(this);
  #boundVisibilityChange = this.#onVisibilityChange.bind(this);

  canvas!: HTMLCanvasElement;
  camera!: PerspectiveCamera;
  cameraMinAspect?: number;
  cameraMaxAspect?: number;
  cameraFov!: number;
  maxPixelRatio?: number;
  minPixelRatio?: number;
  scene!: Scene;
  renderer!: WebGLRenderer;
  size: SizeData = {
    width: 0,
    height: 0,
    wWidth: 0,
    wHeight: 0,
    ratio: 0,
    pixelRatio: 0
  };

  render: () => void = this.#render.bind(this);
  onBeforeRender: (state: { elapsed: number; delta: number }) => void = () => {};
  onAfterRender: (state: { elapsed: number; delta: number }) => void = () => {};
  onAfterResize: (size: SizeData) => void = () => {};
  isDisposed: boolean = false;

  constructor(config: XConfig) {
    this.#config = { ...config };
    this.#initCamera();
    this.#initScene();
    this.#initRenderer();
    this.resize();
    this.#initObservers();
  }

  #initCamera() {
    this.camera = new PerspectiveCamera();
    this.cameraFov = this.camera.fov;
  }

  #initScene() {
    this.scene = new Scene();
  }

  #initRenderer() {
    if (this.#config.canvas) {
      this.canvas = this.#config.canvas;
    } else if (this.#config.id) {
      const elem = document.getElementById(this.#config.id);
      if (elem instanceof HTMLCanvasElement) {
        this.canvas = elem;
      } else {
        console.error('Three: Missing canvas or id parameter');
      }
    } else {
      console.error('Three: Missing canvas or id parameter');
    }
    this.canvas!.style.display = 'block';
    const rendererOptions: WebGLRendererParameters = {
      canvas: this.canvas,
      powerPreference: 'high-performance',
      ...(this.#config.rendererOptions ?? {})
    };
    this.renderer = new WebGLRenderer(rendererOptions);
    this.renderer.outputColorSpace = SRGBColorSpace;
  }

  #initObservers() {
    if (!(this.#config.size instanceof Object)) {
      window.addEventListener('resize', this.#boundResize);
      if (this.#config.size === 'parent' && this.canvas.parentNode) {
        this.#resizeObserver = new ResizeObserver(this.#onResize.bind(this));
        this.#resizeObserver.observe(this.canvas.parentNode as Element);
      }
    }
    this.#intersectionObserver = new IntersectionObserver(this.#onIntersection.bind(this), {
      root: null,
      rootMargin: '0px',
      threshold: 0
    });
    this.#intersectionObserver.observe(this.canvas);
    document.addEventListener('visibilitychange', this.#boundVisibilityChange);
  }

  #onResize() {
    if (this.#resizeTimer) clearTimeout(this.#resizeTimer);
    this.#resizeTimer = window.setTimeout(this.resize.bind(this), 100);
  }

  resize() {
    let w: number, h: number;
    if (this.#config.size instanceof Object) {
      w = this.#config.size.width;
      h = this.#config.size.height;
    } else if (this.#config.size === 'parent' && this.canvas.parentNode) {
      w = (this.canvas.parentNode as HTMLElement).offsetWidth;
      h = (this.canvas.parentNode as HTMLElement).offsetHeight;
    } else {
      w = window.innerWidth;
      h = window.innerHeight;
    }
    this.size.width = w;
    this.size.height = h;
    this.size.ratio = w / h;
    this.#updateCamera();
    this.#updateRenderer();
    this.onAfterResize(this.size);
  }

  #updateCamera() {
    this.camera.aspect = this.size.width / this.size.height;
    if (this.camera.isPerspectiveCamera && this.cameraFov) {
      if (this.cameraMinAspect && this.camera.aspect < this.cameraMinAspect) {
        this.#adjustFov(this.cameraMinAspect);
      } else if (this.cameraMaxAspect && this.camera.aspect > this.cameraMaxAspect) {
        this.#adjustFov(this.cameraMaxAspect);
      } else {
        this.camera.fov = this.cameraFov;
      }
    }
    this.camera.updateProjectionMatrix();
    this.updateWorldSize();
  }

  #adjustFov(aspect: number) {
    const tanFov = Math.tan(MathUtils.degToRad(this.cameraFov / 2));
    const newTan = tanFov / (this.camera.aspect / aspect);
    this.camera.fov = 2 * MathUtils.radToDeg(Math.atan(newTan));
  }

  updateWorldSize() {
    if (this.camera.isPerspectiveCamera) {
      const fovRad = (this.camera.fov * Math.PI) / 180;
      this.size.wHeight = 2 * Math.tan(fovRad / 2) * this.camera.position.length();
      this.size.wWidth = this.size.wHeight * this.camera.aspect;
    } else if ((this.camera as any).isOrthographicCamera) {
      const cam = this.camera as any;
      this.size.wHeight = cam.top - cam.bottom;
      this.size.wWidth = cam.right - cam.left;
    }
  }

  #updateRenderer() {
    this.renderer.setSize(this.size.width, this.size.height);
    this.#postprocessing?.setSize(this.size.width, this.size.height);
    let pr = window.devicePixelRatio;
    if (this.maxPixelRatio && pr > this.maxPixelRatio) {
      pr = this.maxPixelRatio;
    } else if (this.minPixelRatio && pr < this.minPixelRatio) {
      pr = this.minPixelRatio;
    }
    this.renderer.setPixelRatio(pr);
    this.size.pixelRatio = pr;
  }

  get postprocessing() {
    return this.#postprocessing;
  }
  set postprocessing(value: any) {
    this.#postprocessing = value;
    this.render = value.render.bind(value);
  }

  #onIntersection(entries: IntersectionObserverEntry[]) {
    this.#isAnimating = entries[0].isIntersecting;
    this.#isAnimating ? this.#startAnimation() : this.#stopAnimation();
  }

  #onVisibilityChange() {
    if (this.#isAnimating) {
      document.hidden ? this.#stopAnimation() : this.#startAnimation();
    }
  }

  #startAnimation() {
    if (this.#isVisible) return;
    const animateFrame = () => {
      this.#animationFrameId = requestAnimationFrame(animateFrame);
      this.#timer.update();
      this.#animationState.delta = this.#timer.getDelta();
      this.#animationState.elapsed += this.#animationState.delta;
      this.onBeforeRender(this.#animationState);
      this.render();
      this.onAfterRender(this.#animationState);
    };
    this.#isVisible = true;
    this.#timer.reset();
    animateFrame();
  }

  #stopAnimation() {
    if (this.#isVisible) {
      cancelAnimationFrame(this.#animationFrameId);
      this.#isVisible = false;
    }
  }

  #render() {
    this.renderer.render(this.scene, this.camera);
  }

  clear() {
    this.scene.traverse(obj => {
      if ((obj as any).isMesh && typeof (obj as any).material === 'object' && (obj as any).material !== null) {
        Object.keys((obj as any).material).forEach(key => {
          const matProp = (obj as any).material[key];
          if (matProp && typeof matProp === 'object' && typeof matProp.dispose === 'function') {
            matProp.dispose();
          }
        });
        (obj as any).material.dispose();
        (obj as any).geometry.dispose();
      }
    });
    this.scene.clear();
  }

  dispose() {
    this.#onResizeCleanup();
    this.#stopAnimation();
    this.#timer.dispose();
    this.clear();
    this.#postprocessing?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.isDisposed = true;
  }

  #onResizeCleanup() {
    window.removeEventListener('resize', this.#boundResize);
    this.#resizeObserver?.disconnect();
    this.#intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.#boundVisibilityChange);
  }
}

interface WConfig {
  count: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  maxSize: number;
  minSize: number;
  size0: number;
  gravity: number;
  friction: number;
  wallBounce: number;
  maxVelocity: number;
  depthMotion?: boolean;
  controlSphere0?: boolean;
  followCursor?: boolean;
}

function physicsNoise(seed: number) {
  const value = Math.sin(seed * 91.731 + 17.117) * 143758.5453;
  return value - Math.floor(value);
}

class W {
  config: WConfig;
  positionData: Float32Array;
  velocityData: Float32Array;
  sizeData: Float32Array;
  center: Vector3 = new Vector3();

  constructor(config: WConfig) {
    this.config = config;
    this.positionData = new Float32Array(3 * config.count).fill(0);
    this.velocityData = new Float32Array(3 * config.count).fill(0);
    this.sizeData = new Float32Array(config.count).fill(1);
    this.center = new Vector3();
    this.setSizes();
    this.#initializePositions();
  }

  #initializePositions() {
    const { config, positionData, velocityData } = this;
    const landscape = config.maxX >= config.maxY;
    const abstractSlots: Array<[number, number]> = landscape
      ? [
          [0.94, -0.02],
          [0.32, 0.97],
          [-0.77, 0.64],
          [0, 0],
          [-0.72, -0.78],
          [0.44, -1]
        ]
      : [
          [-0.95, -0.82],
          [0.95, -0.55],
          [-0.95, -0.06],
          [0.95, 0.2],
          [-0.95, 0.68],
          [0.95, 0.92]
        ];
    const placed: Array<{ position: Vector3; radius: number }> = [];

    for (let i = 0; i < config.count; i++) {
      const idx = 3 * i;
      const radius = this.sizeData[i];
      const availableX = Math.max(0, config.maxX - radius);
      const availableY = Math.max(0, config.maxY - radius);
      const candidate = new Vector3();

      if (i < abstractSlots.length) {
        const [slotX, slotY] = abstractSlots[i];
        candidate.set(slotX * availableX, slotY * availableY, 0);
      } else {
        let bestClearance = Number.NEGATIVE_INFINITY;
        for (let attempt = 0; attempt < 180; attempt++) {
          const test = new Vector3(
            (physicsNoise(i * 401 + attempt * 17 + 1) * 2 - 1) * availableX,
            (physicsNoise(i * 409 + attempt * 19 + 2) * 2 - 1) * availableY,
            0
          );
          let clearance = Number.POSITIVE_INFINITY;
          placed.forEach(other => {
            clearance = Math.min(clearance, test.distanceTo(other.position) - radius - other.radius);
          });
          if (clearance > bestClearance) {
            bestClearance = clearance;
            candidate.copy(test);
          }
          if (clearance > 0.04) break;
        }
      }

      candidate.z = config.depthMotion
        ? (physicsNoise(i * 43 + 7) * 2 - 1) * Math.max(0, config.maxZ - radius)
        : 0;
      candidate.toArray(positionData, idx);
      placed.push({ position: candidate.clone(), radius });

      const inwardAngle = Math.atan2(-candidate.y, -candidate.x);
      const angle = inwardAngle + (physicsNoise(i * 53 + 11) - 0.5) * 1.08;
      const speed = config.maxVelocity * (0.74 + physicsNoise(i * 59 + 13) * 0.2);
      velocityData[idx] = Math.cos(angle) * speed;
      velocityData[idx + 1] = Math.sin(angle) * speed;
      velocityData[idx + 2] = config.depthMotion
        ? (physicsNoise(i * 61 + 17) - 0.5) * speed * 0.22
        : 0;
    }

    for (let iteration = 0; iteration < 12; iteration++) {
      this.#resolveCollisions(1);
      this.#constrainBounds();
    }
  }

  setSizes() {
    const { config, sizeData } = this;
    if (config.count === 0) return;
    sizeData[0] = config.size0;
    for (let i = 1; i < config.count; i++) {
      sizeData[i] = config.minSize + (config.maxSize - config.minSize) * physicsNoise(i * 37 + 5);
    }
  }

  resetLayout() {
    this.setSizes();
    this.#initializePositions();
  }

  #resolveCollisions(iterations: number) {
    const { config, positionData, sizeData, velocityData } = this;
    const restitution = Math.min(0.985, config.wallBounce);

    for (let iteration = 0; iteration < iterations; iteration++) {
      for (let idx = 0; idx < config.count; idx++) {
        const base = 3 * idx;
        const position = new Vector3().fromArray(positionData, base);
        const velocity = new Vector3().fromArray(velocityData, base);
        const radius = sizeData[idx];

        for (let otherIdx = idx + 1; otherIdx < config.count; otherIdx++) {
          const otherBase = 3 * otherIdx;
          const otherPosition = new Vector3().fromArray(positionData, otherBase);
          const otherVelocity = new Vector3().fromArray(velocityData, otherBase);
          const normal = otherPosition.clone().sub(position);
          let distance = normal.length();
          const contactDistance = radius + sizeData[otherIdx] + 0.015;
          if (distance >= contactDistance) continue;

          if (distance < 0.0001) {
            const fallbackAngle = physicsNoise(idx * 97 + otherIdx * 31) * Math.PI * 2;
            normal.set(Math.cos(fallbackAngle), Math.sin(fallbackAngle), 0);
            distance = 0.0001;
          } else {
            normal.multiplyScalar(1 / distance);
          }

          const inverseMass = config.controlSphere0 && idx === 0 ? 0 : 1 / Math.max(0.001, radius * radius);
          const otherInverseMass = config.controlSphere0 && otherIdx === 0
            ? 0
            : 1 / Math.max(0.001, sizeData[otherIdx] * sizeData[otherIdx]);
          const inverseMassSum = inverseMass + otherInverseMass;
          if (inverseMassSum === 0) continue;

          const penetration = contactDistance - distance;
          const correction = normal.clone().multiplyScalar((penetration * 0.88) / inverseMassSum);
          position.addScaledVector(correction, -inverseMass);
          otherPosition.addScaledVector(correction, otherInverseMass);

          const relativeVelocity = otherVelocity.clone().sub(velocity);
          const normalVelocity = relativeVelocity.dot(normal);
          if (normalVelocity < 0) {
            const impulseMagnitude = (-(1 + restitution) * normalVelocity) / inverseMassSum;
            const impulse = normal.clone().multiplyScalar(impulseMagnitude);
            velocity.addScaledVector(impulse, -inverseMass);
            otherVelocity.addScaledVector(impulse, otherInverseMass);
          }

          velocity.clampLength(0, config.maxVelocity);
          otherVelocity.clampLength(0, config.maxVelocity);
          position.toArray(positionData, base);
          velocity.toArray(velocityData, base);
          otherPosition.toArray(positionData, otherBase);
          otherVelocity.toArray(velocityData, otherBase);
        }
      }
    }
  }

  #constrainBounds() {
    const { config, positionData, sizeData, velocityData } = this;

    for (let idx = 0; idx < config.count; idx++) {
      if (config.controlSphere0 && idx === 0) continue;
      const base = 3 * idx;
      const position = new Vector3().fromArray(positionData, base);
      const velocity = new Vector3().fromArray(velocityData, base);
      const radius = sizeData[idx];
      const limitX = Math.max(0, config.maxX - radius);
      const limitY = Math.max(0, config.maxY - radius);

      if (position.x < -limitX) {
        position.x = -limitX;
        if (velocity.x < 0) velocity.x *= -config.wallBounce;
      } else if (position.x > limitX) {
        position.x = limitX;
        if (velocity.x > 0) velocity.x *= -config.wallBounce;
      }

      if (config.gravity === 0) {
        if (position.y < -limitY) {
          position.y = -limitY;
          if (velocity.y < 0) velocity.y *= -config.wallBounce;
        } else if (position.y > limitY) {
          position.y = limitY;
          if (velocity.y > 0) velocity.y *= -config.wallBounce;
        }
      } else if (position.y < -limitY) {
        position.y = -limitY;
        if (velocity.y < 0) velocity.y *= -config.wallBounce;
      }

      if (config.depthMotion) {
        const limitZ = Math.max(0, config.maxZ - radius);
        if (position.z < -limitZ) {
          position.z = -limitZ;
          if (velocity.z < 0) velocity.z *= -config.wallBounce;
        } else if (position.z > limitZ) {
          position.z = limitZ;
          if (velocity.z > 0) velocity.z *= -config.wallBounce;
        }
      } else {
        position.z = 0;
        velocity.z = 0;
      }

      position.toArray(positionData, base);
      velocity.toArray(velocityData, base);
    }
  }

  update(deltaInfo: { delta: number }) {
    const { config, center, positionData, sizeData, velocityData } = this;
    const frameDelta = Math.min(0.05, Math.max(0, deltaInfo.delta));
    if (frameDelta === 0) return;

    if (config.controlSphere0 && config.count > 0) {
      const firstPosition = new Vector3().fromArray(positionData, 0);
      const smoothing = 1 - Math.pow(0.001, frameDelta);
      firstPosition.lerp(center, smoothing).toArray(positionData, 0);
      new Vector3().toArray(velocityData, 0);
    }

    const smallestRadius = Math.max(0.1, Math.min(...Array.from(sizeData)));
    const maxTravelPerStep = smallestRadius * 0.045;
    const substeps = Math.max(
      2,
      Math.min(8, Math.ceil((config.maxVelocity * frameDelta) / maxTravelPerStep))
    );
    const stepDelta = frameDelta / substeps;

    for (let step = 0; step < substeps; step++) {
      for (let idx = 0; idx < config.count; idx++) {
        if (config.controlSphere0 && idx === 0) continue;
        const base = 3 * idx;
        const position = new Vector3().fromArray(positionData, base);
        const velocity = new Vector3().fromArray(velocityData, base);
        velocity.y -= stepDelta * config.gravity * sizeData[idx];
        velocity.multiplyScalar(Math.pow(config.friction, stepDelta * 60));
        velocity.clampLength(0, config.maxVelocity);
        position.addScaledVector(velocity, stepDelta);
        if (!config.depthMotion) {
          position.z = 0;
          velocity.z = 0;
        }
        position.toArray(positionData, base);
        velocity.toArray(velocityData, base);
      }

      for (let iteration = 0; iteration < 5; iteration++) {
        this.#resolveCollisions(1);
        this.#constrainBounds();
      }
    }
  }
}

class Y extends MeshPhysicalMaterial {
  uniforms: { [key: string]: { value: any } } = {
    thicknessDistortion: { value: 0.1 },
    thicknessAmbient: { value: 0 },
    thicknessAttenuation: { value: 0.1 },
    thicknessPower: { value: 2 },
    thicknessScale: { value: 10 },
    dimpleFrequency: { value: 6.1 },
    dimpleStrength: { value: 0.052 },
    redBandColor: { value: new Color(0xff2c20) },
    redBandWidth: { value: 1.45 },
    redBandIntensity: { value: 1.45 }
  };
  defines: { USE_UV: string };

  constructor(params: any) {
    super(params);
    this.defines = { USE_UV: '' };
    this.customProgramCacheKey = () => 'operra-crisp-hex-cells-v3';
    this.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader =
        `
        varying vec3 vOperraObjectPosition;
        ` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vOperraObjectPosition = position;
        `
      );
      shader.fragmentShader =
        `
        varying vec3 vOperraObjectPosition;
        uniform float thicknessPower;
        uniform float thicknessScale;
        uniform float thicknessDistortion;
        uniform float thicknessAmbient;
        uniform float thicknessAttenuation;
        uniform float dimpleFrequency;
        uniform float dimpleStrength;
        uniform vec3 redBandColor;
        uniform float redBandWidth;
        uniform float redBandIntensity;
        ` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        `
        float operraHexDistance(vec2 point) {
          vec2 gridPoint = point * dimpleFrequency;
          vec2 gridSize = vec2(1.0, 1.7320508);
          vec2 halfGrid = gridSize * 0.5;
          vec2 cellA = mod(gridPoint, gridSize) - halfGrid;
          vec2 cellB = mod(gridPoint - halfGrid, gridSize) - halfGrid;
          vec2 cell = dot(cellA, cellA) < dot(cellB, cellB) ? cellA : cellB;
          vec2 absoluteCell = abs(cell);
          return max(
            absoluteCell.y,
            dot(absoluteCell, vec2(0.8660254, 0.5))
          );
        }

        float operraHexRelief(vec2 point) {
          float hexDistance = operraHexDistance(point);
          return 1.0 - smoothstep(0.205, 0.325, hexDistance);
        }

        float operraHexOutline(vec2 point) {
          float hexDistance = operraHexDistance(point);
          return 1.0 - smoothstep(0.012, 0.032, abs(hexDistance - 0.345));
        }

        float operraTriplanarDimples(vec3 point) {
          vec3 blend = pow(abs(normalize(point)), vec3(22.0));
          blend /= max(blend.x + blend.y + blend.z, 0.0001);
          vec3 samples = vec3(
            operraHexRelief(point.yz),
            operraHexRelief(point.xz),
            operraHexRelief(point.xy)
          );
          return dot(samples, blend);
        }

        float operraTriplanarHexOutline(vec3 point) {
          vec3 blend = pow(abs(normalize(point)), vec3(22.0));
          blend /= max(blend.x + blend.y + blend.z, 0.0001);
          vec3 samples = vec3(
            operraHexOutline(point.yz),
            operraHexOutline(point.xz),
            operraHexOutline(point.xy)
          );
          return dot(samples, blend);
        }

        vec3 operraPerturbNormal(
          vec3 surfacePosition,
          vec3 surfaceNormal,
          vec2 heightDerivatives
        ) {
          vec3 sigmaX = dFdx(surfacePosition);
          vec3 sigmaY = dFdy(surfacePosition);
          vec3 reciprocalX = cross(sigmaY, surfaceNormal);
          vec3 reciprocalY = cross(surfaceNormal, sigmaX);
          float determinant = dot(sigmaX, reciprocalX);
          vec3 gradient = sign(determinant) * (
            heightDerivatives.x * reciprocalX + heightDerivatives.y * reciprocalY
          );
          return normalize(abs(determinant) * surfaceNormal - gradient);
        }

        void RE_Direct_Scattering(const in IncidentLight directLight, const in vec2 uv, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, inout ReflectedLight reflectedLight) {
          vec3 scatteringHalf = normalize(directLight.direction + (geometryNormal * thicknessDistortion));
          float scatteringDot = pow(saturate(dot(geometryViewDir, -scatteringHalf)), thicknessPower) * thicknessScale;
          #ifdef USE_COLOR
            vec3 scatteringIllu = (scatteringDot + thicknessAmbient) * vColor.rgb;
          #else
            vec3 scatteringIllu = (scatteringDot + thicknessAmbient) * diffuse;
          #endif
          reflectedLight.directDiffuse += scatteringIllu * thicknessAttenuation * directLight.color;
        }

        void main() {
        `
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        float operraDimpleHeight = -operraTriplanarDimples(vOperraObjectPosition) * dimpleStrength;
        float operraHexOutlineMask = operraTriplanarHexOutline(vOperraObjectPosition);
        normal = operraPerturbNormal(
          -vViewPosition,
          normal,
          vec2(dFdx(operraDimpleHeight), dFdy(operraDimpleHeight))
        );
        `
      );
      const lightsChunk = ShaderChunk.lights_fragment_begin.replaceAll(
        'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
        `
          RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          RE_Direct_Scattering(directLight, vUv, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, reflectedLight);
        `
      );
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lightsChunk);
      shader.fragmentShader = shader.fragmentShader.replace(
        'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',
        `
          float operraRedDistance = abs(vViewPosition.x) / max(redBandWidth, 0.001);
          float operraRedBand = exp(-2.15 * operraRedDistance * operraRedDistance);
          float operraRedCore = exp(-6.5 * operraRedDistance * operraRedDistance);
          float operraRedFacing = 0.34 + 0.66 * saturate(
            dot(normal, normalize(vec3(0.32, 0.16, 1.0)))
          );
          vec3 operraRedGradient = mix(
            redBandColor * 0.2,
            vec3(0.86, 0.035, 0.012),
            operraRedCore
          );
          vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
          #ifdef USE_COLOR
            outgoingLight += vColor.rgb * 0.009;
          #else
            outgoingLight += diffuseColor.rgb * 0.009;
          #endif
          outgoingLight += operraRedGradient * operraRedBand * redBandIntensity * operraRedFacing;
          vec3 operraHexEdgeColor = mix(
            vec3(0.09, 0.055, 0.044),
            redBandColor * 0.22,
            operraRedBand
          );
          outgoingLight = mix(
            outgoingLight,
            outgoingLight * 0.42 + operraHexEdgeColor,
            operraHexOutlineMask * 0.68
          );
        `
      );
      if (this.onBeforeCompile2) this.onBeforeCompile2(shader);
    };
  }
  onBeforeCompile2?: (shader: any) => void;
}

const XConfig = {
  count: 200,
  colors: [0, 0, 0],
  ambientColor: 0xffffff,
  ambientIntensity: 1,
  lightColor: 0xffffff,
  redAreaLightIntensity: 8,
  redBandColor: 0xff2c20,
  redBandWidth: 1.45,
  redBandIntensity: 1.45,
  keyLightColor: 0xffffff,
  keyLightIntensity: 12,
  materialParams: {
    metalness: 0.5,
    roughness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.15
  },
  minSize: 0.5,
  maxSize: 1,
  size0: 1,
  gravity: 0.5,
  friction: 0.9975,
  wallBounce: 0.95,
  maxVelocity: 0.15,
  depthMotion: true,
  spinSpeed: 0.1,
  lightMotion: 1,
  maxX: 5,
  maxY: 5,
  maxZ: 2,
  boundsX: null as number | null,
  boundsY: null as number | null,
  controlSphere0: false,
  followCursor: true,
  labels: [] as string[],
  accentLabel: 'CORE',
  detectorEnabled: true,
  detectorColor: 0xe4271e,
  detectorInterval: 0.36
};

const U = new Object3D();

function detectorNoise(seed: number) {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function createGolfBallGeometry() {
  const sourceGeometry = new IcosahedronGeometry(1, 6);
  sourceGeometry.deleteAttribute('normal');
  sourceGeometry.deleteAttribute('uv');
  const geometry = mergeVertices(sourceGeometry, 1e-5);
  sourceGeometry.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

function createSurfaceLabelGeometry() {
  const sourceGeometry = createGolfBallGeometry();
  const sourceMesh = new Mesh(sourceGeometry);
  sourceMesh.updateMatrixWorld(true);

  const geometry = new DecalGeometry(
    sourceMesh,
    new Vector3(0, 0, 0.65),
    new Euler(0, 0, 0),
    new Vector3(2.42, 0.8, 1.08)
  );

  sourceGeometry.dispose();
  (sourceMesh.material as MeshBasicMaterial).dispose();
  return geometry;
}

function createLabelTexture(label: string, accent: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 384;
  const context = canvas.getContext('2d');
  if (!context) return null;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = accent ? '#e5b4ad' : '#dedcd6';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  let fontSize = 286;
  do {
    context.font = `750 ${fontSize}px Arial, sans-serif`;
    fontSize -= 6;
  } while (context.measureText(label).width > 1420 && fontSize > 120);

  context.fillText(label, canvas.width / 2, canvas.height / 2 + 10);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createDetectionFrame(color: number) {
  const frame = new Group();
  const material = new MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });
  const horizontalGeometry = new PlaneGeometry(0.6, 0.018);
  const verticalGeometry = new PlaneGeometry(0.018, 0.52);

  for (const sideX of [-1, 1]) {
    for (const sideY of [-1, 1]) {
      const horizontal = new Mesh(horizontalGeometry.clone(), material);
      const vertical = new Mesh(verticalGeometry.clone(), material);
      horizontal.renderOrder = 7;
      vertical.renderOrder = 7;
      horizontal.position.set(sideX * 0.875, sideY * 1.075, 0);
      vertical.position.set(sideX * 1.175, sideY * 0.815, 0);
      frame.add(horizontal, vertical);
    }
  }
  horizontalGeometry.dispose();
  verticalGeometry.dispose();
  frame.userData.material = material;
  frame.renderOrder = 7;
  return frame;
}

let globalPointerActive = false;
const pointerPosition = new Vector2();

interface PointerData {
  position: Vector2;
  nPosition: Vector2;
  hover: boolean;
  touching: boolean;
  onEnter: (data: PointerData) => void;
  onMove: (data: PointerData) => void;
  onClick: (data: PointerData) => void;
  onLeave: (data: PointerData) => void;
  dispose?: () => void;
}

const pointerMap = new Map<HTMLElement, PointerData>();

function createPointerData(options: Partial<PointerData> & { domElement: HTMLElement }): PointerData {
  const defaultData: PointerData = {
    position: new Vector2(),
    nPosition: new Vector2(),
    hover: false,
    touching: false,
    onEnter: () => {},
    onMove: () => {},
    onClick: () => {},
    onLeave: () => {},
    ...options
  };
  if (!pointerMap.has(options.domElement)) {
    pointerMap.set(options.domElement, defaultData);
    if (!globalPointerActive) {
      document.body.addEventListener('pointermove', onPointerMove as EventListener);
      document.body.addEventListener('pointerleave', onPointerLeave as EventListener);
      document.body.addEventListener('click', onPointerClick as EventListener);

      document.body.addEventListener('touchstart', onTouchStart as EventListener, { passive: false });
      document.body.addEventListener('touchmove', onTouchMove as EventListener, { passive: false });
      document.body.addEventListener('touchend', onTouchEnd as EventListener, { passive: false });
      document.body.addEventListener('touchcancel', onTouchEnd as EventListener, { passive: false });
      globalPointerActive = true;
    }
  }
  defaultData.dispose = () => {
    pointerMap.delete(options.domElement);
    if (pointerMap.size === 0) {
      document.body.removeEventListener('pointermove', onPointerMove as EventListener);
      document.body.removeEventListener('pointerleave', onPointerLeave as EventListener);
      document.body.removeEventListener('click', onPointerClick as EventListener);

      document.body.removeEventListener('touchstart', onTouchStart as EventListener);
      document.body.removeEventListener('touchmove', onTouchMove as EventListener);
      document.body.removeEventListener('touchend', onTouchEnd as EventListener);
      document.body.removeEventListener('touchcancel', onTouchEnd as EventListener);
      globalPointerActive = false;
    }
  };
  return defaultData;
}

function onPointerMove(e: PointerEvent) {
  pointerPosition.set(e.clientX, e.clientY);
  processPointerInteraction();
}

function processPointerInteraction() {
  for (const [elem, data] of pointerMap) {
    const rect = elem.getBoundingClientRect();
    if (isInside(rect)) {
      updatePointerData(data, rect);
      if (!data.hover) {
        data.hover = true;
        data.onEnter(data);
      }
      data.onMove(data);
    } else if (data.hover && !data.touching) {
      data.hover = false;
      data.onLeave(data);
    }
  }
}

function onTouchStart(e: TouchEvent) {
  if (e.touches.length > 0) {
    e.preventDefault();
    pointerPosition.set(e.touches[0].clientX, e.touches[0].clientY);
    for (const [elem, data] of pointerMap) {
      const rect = elem.getBoundingClientRect();
      if (isInside(rect)) {
        data.touching = true;
        updatePointerData(data, rect);
        if (!data.hover) {
          data.hover = true;
          data.onEnter(data);
        }
        data.onMove(data);
      }
    }
  }
}

function onTouchMove(e: TouchEvent) {
  if (e.touches.length > 0) {
    e.preventDefault();
    pointerPosition.set(e.touches[0].clientX, e.touches[0].clientY);
    for (const [elem, data] of pointerMap) {
      const rect = elem.getBoundingClientRect();
      updatePointerData(data, rect);
      if (isInside(rect)) {
        if (!data.hover) {
          data.hover = true;
          data.touching = true;
          data.onEnter(data);
        }
        data.onMove(data);
      } else if (data.hover && data.touching) {
        data.onMove(data);
      }
    }
  }
}

function onTouchEnd() {
  for (const [, data] of pointerMap) {
    if (data.touching) {
      data.touching = false;
      if (data.hover) {
        data.hover = false;
        data.onLeave(data);
      }
    }
  }
}

function onPointerClick(e: PointerEvent) {
  pointerPosition.set(e.clientX, e.clientY);
  for (const [elem, data] of pointerMap) {
    const rect = elem.getBoundingClientRect();
    updatePointerData(data, rect);
    if (isInside(rect)) data.onClick(data);
  }
}

function onPointerLeave() {
  for (const data of pointerMap.values()) {
    if (data.hover) {
      data.hover = false;
      data.onLeave(data);
    }
  }
}

function updatePointerData(data: PointerData, rect: DOMRect) {
  data.position.set(pointerPosition.x - rect.left, pointerPosition.y - rect.top);
  data.nPosition.set((data.position.x / rect.width) * 2 - 1, (-data.position.y / rect.height) * 2 + 1);
}

function isInside(rect: DOMRect) {
  return (
    pointerPosition.x >= rect.left &&
    pointerPosition.x <= rect.left + rect.width &&
    pointerPosition.y >= rect.top &&
    pointerPosition.y <= rect.top + rect.height
  );
}

const { randFloat, randFloatSpread } = MathUtils;
const F = new Vector3();
const I = new Vector3();
const O = new Vector3();
const V = new Vector3();
const B = new Vector3();
const N = new Vector3();
const _ = new Vector3();
const j = new Vector3();
const H = new Vector3();
const T = new Vector3();

class Z extends InstancedMesh {
  config: typeof XConfig;
  physics: W;
  ambientLight: AmbientLight | undefined;
  redAreaLight: RectAreaLight | undefined;
  keyLight: RectAreaLight | undefined;
  labelMeshes: Mesh[] = [];
  detectionFrames: Group[] = [];
  detectorElapsed = 0;

  constructor(_renderer: WebGLRenderer, params: Partial<typeof XConfig> = {}) {
    const config = { ...XConfig, ...params };
    const geometry = createGolfBallGeometry();
    const material = new Y({
      ...config.materialParams
    });
    material.uniforms.redBandColor.value.set(config.redBandColor);
    material.uniforms.redBandWidth.value = config.redBandWidth;
    material.uniforms.redBandIntensity.value = config.redBandIntensity;
    super(geometry, material, config.count);
    this.config = config;
    this.physics = new W(config);
    this.#setupLights();
    this.#setupLabels(_renderer);
    if (config.detectorEnabled) this.#setupDetections();
    this.setColors(config.colors);
  }

  #setupLights() {
    RectAreaLightUniformsLib.init();
    this.ambientLight = new AmbientLight(this.config.ambientColor, this.config.ambientIntensity);
    this.add(this.ambientLight);

    this.redAreaLight = new RectAreaLight(this.config.lightColor, this.config.redAreaLightIntensity, 1.35, 9.5);
    this.redAreaLight.position.set(0, 0, 6.2);
    this.redAreaLight.lookAt(0, 0, 0);
    this.add(this.redAreaLight);

    this.keyLight = new RectAreaLight(this.config.keyLightColor, this.config.keyLightIntensity, 2.4, 2.1);
    this.add(this.keyLight);
    this.syncLightRig();
  }

  syncLightRig() {
    if (!this.keyLight) return;
    this.keyLight.position.set(this.config.maxX + 4.8, this.config.maxY + 5.2, 10.8);
    this.keyLight.lookAt(0, 0, 0);
  }

  #setupLabels(renderer: WebGLRenderer) {
    const geometry = createSurfaceLabelGeometry();
    this.config.labels.slice(0, this.count).forEach((label, index) => {
      const texture = createLabelTexture(label, label === this.config.accentLabel);
      if (!texture) return;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const material = new MeshPhysicalMaterial({
        map: texture,
        transparent: true,
        opacity: label === this.config.accentLabel ? 0.9 : 0.82,
        alphaTest: 0.025,
        depthTest: true,
        depthWrite: false,
        toneMapped: true,
        metalness: 0.02,
        roughness: Math.min(1, this.config.materialParams.roughness + 0.04),
        clearcoat: this.config.materialParams.clearcoat,
        clearcoatRoughness: this.config.materialParams.clearcoatRoughness,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const mesh = new Mesh(geometry, material);
      mesh.renderOrder = 2;
      mesh.userData.ballIndex = index;
      this.labelMeshes.push(mesh);
      this.add(mesh);
    });
  }

  #setupDetections() {
    for (let index = 0; index < this.count; index++) {
      const frame = createDetectionFrame(this.config.detectorColor);
      frame.userData.ballIndex = index;
      this.detectionFrames.push(frame);
      this.add(frame);
    }
  }

  setColors(colors: number[]) {
    if (Array.isArray(colors) && colors.length > 1) {
      const colorUtils = (function (colorsArr: number[]) {
        let baseColors: number[] = colorsArr;
        let colorObjects: Color[] = [];
        baseColors.forEach(col => {
          colorObjects.push(new Color(col));
        });
        return {
          setColors: (cols: number[]) => {
            baseColors = cols;
            colorObjects = [];
            baseColors.forEach(col => {
              colorObjects.push(new Color(col));
            });
          },
          getColorAt: (ratio: number, out: Color = new Color()) => {
            const clamped = Math.max(0, Math.min(1, ratio));
            const scaled = clamped * (baseColors.length - 1);
            const idx = Math.floor(scaled);
            const start = colorObjects[idx];
            if (idx >= baseColors.length - 1) return start.clone();
            const alpha = scaled - idx;
            const end = colorObjects[idx + 1];
            out.r = start.r + alpha * (end.r - start.r);
            out.g = start.g + alpha * (end.g - start.g);
            out.b = start.b + alpha * (end.b - start.b);
            return out;
          }
        };
      })(colors);
      for (let idx = 0; idx < this.count; idx++) {
        this.setColorAt(idx, colorUtils.getColorAt(idx / this.count));
      }

      if (!this.instanceColor) return;
      this.instanceColor.needsUpdate = true;
    }
  }

  update(deltaInfo: { delta: number; elapsed?: number }) {
    this.detectorElapsed += deltaInfo.delta;
    this.physics.update(deltaInfo);
    const elapsed = deltaInfo.elapsed ?? this.detectorElapsed;
    if (this.keyLight && this.config.lightMotion > 0) {
      const sway = this.config.lightMotion;
      this.keyLight.position.set(
        this.config.maxX + 4.8 + Math.sin(elapsed * 0.54) * 0.34 * sway,
        this.config.maxY + 5.2 + Math.cos(elapsed * 0.43) * 0.26 * sway,
        10.8 + Math.sin(elapsed * 0.31) * 0.16 * sway
      );
      this.keyLight.lookAt(0, 0, 0);
    }
    for (let idx = 0; idx < this.count; idx++) {
      U.position.fromArray(this.physics.positionData, 3 * idx);
      const spin = elapsed * this.config.spinSpeed;
      U.rotation.set(spin * (0.62 + (idx % 3) * 0.09), spin * (0.9 + (idx % 2) * 0.12) + idx * 0.7, 0);
      U.scale.setScalar(this.physics.sizeData[idx]);
      U.updateMatrix();
      this.setMatrixAt(idx, U.matrix);
      const labelMesh = this.labelMeshes.find(mesh => mesh.userData.ballIndex === idx);
      if (labelMesh) {
        const size = this.physics.sizeData[idx];
        labelMesh.visible = true;
        labelMesh.position.copy(U.position);
        labelMesh.quaternion.copy(U.quaternion);
        labelMesh.scale.setScalar(size);
      }

      const detectionFrame = this.detectionFrames[idx];
      if (detectionFrame) {
        const size = this.physics.sizeData[idx];
        const cycle = Math.floor(this.detectorElapsed / this.config.detectorInterval);
        const seed = cycle * 31 + idx * 17;
        const detected = detectorNoise(seed + 1) > 0.38;
        const scaleX = 0.78 + detectorNoise(seed + 2) * 0.54;
        const scaleY = 0.8 + detectorNoise(seed + 3) * 0.48;
        const offsetX = (detectorNoise(seed + 4) - 0.5) * size * 0.12;
        const offsetY = (detectorNoise(seed + 5) - 0.5) * size * 0.1;
        const material = detectionFrame.userData.material as MeshBasicMaterial;
        material.opacity = MathUtils.damp(material.opacity, detected ? 0.86 : 0, 22, deltaInfo.delta);
        detectionFrame.visible = material.opacity > 0.012;
        detectionFrame.position.copy(U.position);
        detectionFrame.position.x += offsetX;
        detectionFrame.position.y += offsetY;
        detectionFrame.position.z += size * 1.035;
        detectionFrame.rotation.z = (detectorNoise(seed + 6) - 0.5) * 0.08;
        detectionFrame.scale.set(size * scaleX, size * scaleY, 1);
      }
    }
    this.instanceMatrix.needsUpdate = true;
  }
}

interface CreateBallpitReturn {
  three: X;
  spheres: Z;
  setCount: (count: number) => void;
  updateConfig: (newProps: { [key: string]: any }) => void;
  togglePause: () => void;
  dispose: () => void;
}

function createBallpit(canvas: HTMLCanvasElement, config: any = {}): CreateBallpitReturn {
  const threeInstance = new X({
    canvas,
    size: 'parent',
    rendererOptions: { antialias: true, alpha: true }
  });
  let spheres: Z;
  threeInstance.maxPixelRatio = 2;
  threeInstance.renderer.toneMapping = ACESFilmicToneMapping;
  threeInstance.camera.position.set(0, 0, 20);
  threeInstance.camera.lookAt(0, 0, 0);
  threeInstance.cameraMaxAspect = 1.5;
  threeInstance.resize();
  initialize(config);
  const raycaster = new Raycaster();
  const plane = new Plane(new Vector3(0, 0, 1), 0);
  const intersectionPoint = new Vector3();
  let isPaused = false;

  canvas.style.touchAction = config.followCursor === false ? 'pan-y' : 'none';
  canvas.style.userSelect = 'none';
  (canvas.style as any).webkitUserSelect = 'none';

  const pointerData = createPointerData({
    domElement: canvas,
    onMove() {
      if (!spheres.config.followCursor) {
        spheres.config.controlSphere0 = false;
        return;
      }
      raycaster.setFromCamera(pointerData.nPosition, threeInstance.camera);
      threeInstance.camera.getWorldDirection(plane.normal);
      raycaster.ray.intersectPlane(plane, intersectionPoint);
      spheres.physics.center.copy(intersectionPoint);
      spheres.config.controlSphere0 = true;
    },
    onLeave() {
      spheres.config.controlSphere0 = false;
    }
  });
  function initialize(cfg: any) {
    if (spheres) {
      threeInstance.clear();
      threeInstance.scene.remove(spheres);
    }
    spheres = new Z(threeInstance.renderer, cfg);
    threeInstance.scene.add(spheres);
  }
  threeInstance.onBeforeRender = deltaInfo => {
    if (!isPaused) spheres.update(deltaInfo);
  };
  threeInstance.onAfterResize = size => {
    spheres.config.maxX = Math.min(size.wWidth / 2, spheres.config.boundsX ?? Number.POSITIVE_INFINITY);
    spheres.config.maxY = Math.min(size.wHeight / 2, spheres.config.boundsY ?? Number.POSITIVE_INFINITY);
    spheres.syncLightRig();
  };
  return {
    three: threeInstance,
    get spheres() {
      return spheres;
    },
    setCount(count: number) {
      initialize({ ...spheres.config, count });
    },
    updateConfig(newProps: { [key: string]: any }) {
      if (newProps.count !== undefined && newProps.count !== spheres.config.count) {
        initialize({ ...spheres.config, ...newProps });
      } else {
        const layoutChanged =
          newProps.minSize !== undefined ||
          newProps.maxSize !== undefined ||
          newProps.size0 !== undefined ||
          newProps.boundsX !== undefined ||
          newProps.boundsY !== undefined ||
          newProps.maxVelocity !== undefined;
        Object.assign(spheres.config, newProps);
        const sphereMaterial = spheres.material as Y;
        if (newProps.redBandColor !== undefined) {
          sphereMaterial.uniforms.redBandColor.value.set(newProps.redBandColor);
        }
        if (newProps.redBandWidth !== undefined) {
          sphereMaterial.uniforms.redBandWidth.value = newProps.redBandWidth;
        }
        if (newProps.redBandIntensity !== undefined) {
          sphereMaterial.uniforms.redBandIntensity.value = newProps.redBandIntensity;
        }
        if (newProps.followCursor !== undefined) {
          canvas.style.touchAction = newProps.followCursor ? 'none' : 'pan-y';
          if (!newProps.followCursor) spheres.config.controlSphere0 = false;
        }
        if (newProps.colors) {
          spheres.setColors(spheres.config.colors);
        }
        if (newProps.boundsX !== undefined) {
          spheres.config.maxX = Math.min(threeInstance.size.wWidth / 2, newProps.boundsX ?? Number.POSITIVE_INFINITY);
        }
        if (newProps.boundsY !== undefined) {
          spheres.config.maxY = Math.min(threeInstance.size.wHeight / 2, newProps.boundsY ?? Number.POSITIVE_INFINITY);
        }
        if (layoutChanged) spheres.physics.resetLayout();
        spheres.syncLightRig();
      }
    },
    togglePause() {
      isPaused = !isPaused;
    },
    dispose() {
      pointerData.dispose?.();
      threeInstance.dispose();
    }
  };
}

interface BallpitProps {
  className?: string;
  followCursor?: boolean;
  [key: string]: any;
}

const Ballpit: React.FC<BallpitProps> = ({ className = '', followCursor = true, ...props }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spheresInstanceRef = useRef<CreateBallpitReturn | null>(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    spheresInstanceRef.current = createBallpit(canvas, {
      followCursor,
      ...props
    });

    return () => {
      if (spheresInstanceRef.current) {
        spheresInstanceRef.current.dispose();
        spheresInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (spheresInstanceRef.current) {
      spheresInstanceRef.current.updateConfig({ followCursor, ...props });
    }
  }, [props, followCursor]);

  return <canvas className={className} ref={canvasRef} style={{ width: '100%', height: '100%' }} />;
};

export default Ballpit;
