import * as THREE from 'three';
import { products } from './catalog';
import { mockup } from './mockups';
import { makeGarment } from './studio-garments';
import pdhUrl from '../Mockup/PDH Custom/pdh.glb?url';

const profiles = [
  [-1.34, .75], [-1.29, .79], [-.82, .81], [-.32, .78], [.13, .77],
  [.29, .72], [.43, .67], [.61, .64], [.8, .65], [1, .69], [1.14, .72], [1.34, .32],
] as const;
const zones = {
  left: { side: 1, x: .38, y: .64, width: .32, height: .19 },
  right: { side: 1, x: -.38, y: .64, width: .32, height: .19 },
  back: { side: -1, x: 0, y: .43, width: 1.04, height: .42 },
} as const;
type Zone = keyof typeof zones;
type Side = 1 | -1;
const shoulderY = 1.34;
const hemY = -1.34;
const armY = .13;
const step = Math.PI / 12;
const formats = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function matchesFormat(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  switch (file.type) {
    case 'image/png': return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte);
    case 'image/jpeg': return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case 'image/webp': return String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)) === 'RIFFWEBP';
    default: return false;
  }
}

function outer(y: number) {
  for (let i = 1; i < profiles.length; i++) {
    const [highY, highX] = profiles[i];
    if (y <= highY) {
      const [lowY, lowX] = profiles[i - 1];
      return THREE.MathUtils.lerp(lowX, highX, (y - lowY) / (highY - lowY));
    }
  }
  return .32;
}

function inner(side: Side, y: number) {
  const base = side === 1 ? .73 : 1.23;
  const t = Math.max(0, (y - base) / (shoulderY - base));
  return (side === 1 ? .009 : 0) * (1 - t) + .32 * t ** (side === 1 ? 1 : .65);
}

function surface(side: Side, x: number, y: number, lift = 0) {
  const u = Math.min(1, Math.abs(x) / outer(y));
  const crown = .05 * Math.cos(y * 1.65) + .011 * Math.sin(8 * x + 3 * y) * Math.cos(5 * y);
  const edge = y > armY ? .095 * Math.sin(Math.PI * Math.min(1, (y - armY) / (shoulderY - armY))) : 0;
  return new THREE.Vector3(x, y, side * ((.31 + crown) * (1 - .48 * u ** 2) - edge * u ** 3 + lift));
}

function grid(nx: number, ny: number, map: (u: number, v: number) => THREE.Vector3, flip = false) {
  const positions: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const v = j / ny;
      positions.push(...map(u, v).toArray());
      uv.push(u, v);
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i;
        const b = a + nx + 1;
        indices.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function fabric() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;
  const pixels = ctx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const offset = (y * 64 + x) * 4;
      const value = 126 + ((x + y) % 3) * 16 - (x % 2) * 18 + (x * 37 + y * 73 + x * y) % 22;
      pixels.data.set([value, value, value, 255], offset);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(tile);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 9);
  return texture;
}

function makeVest() {
  const vest = new THREE.Group();
  const weave = fabric();
  const cloth = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .95, bumpMap: weave, bumpScale: .012 });
  const pocket = cloth.clone();
  const binding = new THREE.MeshStandardMaterial({ roughness: 1 });
  const thread = new THREE.MeshStandardMaterial({ roughness: 1 });
  const zipper = new THREE.MeshStandardMaterial({ color: 0x24292f, roughness: .73 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x525459, metalness: .53, roughness: .32 });
  const reflective = new THREE.MeshStandardMaterial({ color: 0xc5c8ca, roughness: .55, side: THREE.DoubleSide });
  const lining = new THREE.MeshStandardMaterial({ color: 0xe2dfda, roughness: .94 });

  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const object = new THREE.Mesh(geometry, material);
    vest.add(object);
    return object;
  }

  function stitch(map: (t: number) => THREE.Vector3, material: THREE.Material, radius: number, from = 0, to = 1, segments = 30) {
    const points = Array.from({ length: segments + 1 }, (_, i) => map(THREE.MathUtils.lerp(from, to, i / segments)));
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 5, false), material);
  }

  for (const sign of [-1, 1] as const) {
    for (const side of [1, -1] as const) {
      mesh(grid(24, 68, (u, v) => {
        const y = THREE.MathUtils.lerp(hemY, shoulderY, v);
        return surface(side, sign * THREE.MathUtils.lerp(inner(side, y), outer(y), u), y);
      }, side * sign < 0), cloth);
      stitch((t) => {
        const y = THREE.MathUtils.lerp(armY, shoulderY, t);
        return surface(side, sign * outer(y), y);
      }, lining, .014);
      stitch((t) => {
        const base = side === 1 ? .73 : 1.23;
        const y = THREE.MathUtils.lerp(base, shoulderY, t);
        return surface(side, inner(side, y) * sign, y);
      }, binding, .013);
      stitch((t) => surface(side, sign * THREE.MathUtils.lerp(inner(side, hemY), outer(hemY), t), hemY), binding, .014);
      stitch((t) => surface(side, sign * THREE.MathUtils.lerp(.023, outer(hemY + .055) - .02, t), hemY + .055, .008), thread, .004);
    }

    mesh(grid(19, 36, (u, v) => {
      const y = THREE.MathUtils.lerp(hemY, armY, v);
      const x = outer(y) * sign;
      const z = surface(1, x, y).z;
      return new THREE.Vector3(x + sign * .06 * Math.sin(Math.PI * u), y, THREE.MathUtils.lerp(z, -z, u));
    }, sign < 0), cloth);
    stitch((t) => {
      const y = THREE.MathUtils.lerp(hemY, armY, t);
      return new THREE.Vector3(sign * (outer(y) + .062), y, 0);
    }, thread, .008);
    for (const [y, material] of [[armY, binding], [hemY, binding]] as const) {
      stitch((t) => {
        const x = outer(y) * sign;
        const z = surface(1, x, y).z;
        return new THREE.Vector3(x + sign * .06 * Math.sin(Math.PI * t), y, THREE.MathUtils.lerp(z, -z, t));
      }, material, .014);
    }

    const shoulder = (u: number) => {
      const y = THREE.MathUtils.lerp(1.14, shoulderY, u);
      return surface(1, outer(y) * sign, y);
    };
    mesh(grid(20, 16, (u, v) => {
      const point = shoulder(u);
      point.y += .025 * Math.sin(Math.PI * v);
      point.z *= 1 - 2 * v;
      return point;
    }, sign < 0), cloth);
    for (const end of [0, 1]) {
      stitch((t) => {
        const point = shoulder(end);
        point.y += .025 * Math.sin(Math.PI * t);
        point.z *= 1 - 2 * t;
        return point;
      }, binding, .013);
    }

    for (const side of [1, -1] as const) {
      const collar = (u: number, v: number) => {
        const y = THREE.MathUtils.lerp(side === 1 ? .73 : 1.23, shoulderY, u);
        const point = surface(side, sign * inner(side, y), y);
        point.y += v * (side === 1 ? .14 + .13 * u : .29 - .02 * u);
        point.z *= 1 - .09 * v;
        return point;
      };
      mesh(grid(24, 8, collar, side * sign < 0), cloth);
      stitch((t) => collar(t, 1), binding, .009);
      stitch((t) => collar(t, .87), thread, .003);
    }
    const collarSide = (u: number, v: number) => {
      const y = shoulderY + .27 * v;
      const z = surface(1, .32, shoulderY).z * (1 - .09 * v);
      return new THREE.Vector3(sign * (.32 + .028 * Math.sin(Math.PI * u)), y, z * (1 - 2 * u));
    };
    mesh(grid(16, 8, collarSide, sign < 0), cloth);
    stitch((t) => collarSide(t, 1), binding, .009);

    const strip = (u: number, v: number) => surface(1, sign * (.33 + .35 * u), 1.195 - .225 * u + .032 * v, .012);
    mesh(grid(20, 2, strip, sign < 0), reflective);

    const patch = (u: number, v: number, lift: number) => {
      const x = (.17 + .414 * u + .021 * (1 - v) * (1 - 2 * u)) * sign;
      return surface(1, x, -.25 + .72 * v, lift);
    };
    mesh(grid(16, 18, (u, v) => patch(u, v, .032 + .024 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)), sign < 0), pocket);
    const flap = (u: number, v: number) => {
      const inset = .055 * (1 - v) ** 4;
      return patch(THREE.MathUtils.lerp(inset, 1 - inset, u), .66 + .34 * v, .066 - .028 * v);
    };
    mesh(grid(18, 10, flap, sign < 0), pocket);
    for (const edge of [0, 1]) {
      stitch((t) => patch(edge, t, .034), binding, .007);
      stitch((t) => flap(edge, t), binding, .006);
      stitch((t) => flap(t, edge), binding, .006);
    }
    stitch((t) => patch(t, 0, .034), binding, .008);
    stitch((t) => flap(.04 + .92 * t, .11), thread, .003);

    const loop = surface(1, .38 * sign, -.32, .061);
    const tab = mesh(new THREE.BoxGeometry(.105, .11, .025), pocket);
    tab.position.copy(loop).y += .042;
    stitch((t) => {
      const angle = Math.PI * t;
      return loop.clone().add(new THREE.Vector3(.07 * Math.cos(angle), -.092 * Math.sin(angle), .017));
    }, metal, .012);
  }

  const zipPoint = (t: number, lift = .025) => {
    const y = THREE.MathUtils.lerp(hemY + .04, .855, t);
    const point = surface(1, 0, Math.min(y, .73), lift);
    point.y = y;
    return point;
  };
  stitch((t) => zipPoint(t), zipper, .035);
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(.039, .014, .012), metal, 57);
  for (let i = 0; i < teeth.count; i++) {
    const { x, y, z } = zipPoint(i / (teeth.count - 1), .057);
    teeth.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + (i % 2 ? .006 : -.006), y, z));
  }
  vest.add(teeth);
  const pull = mesh(new THREE.BoxGeometry(.066, .105, .032), metal);
  pull.position.copy(zipPoint(.97, .077));
  pull.rotation.z = -.19;

  for (const shift of [0, .044]) {
    stitch((t) => surface(-1, THREE.MathUtils.lerp(-.65, .65, t), .79 - .13 * Math.sin(t * Math.PI) + shift, .008), thread, shift ? .004 : .009);
  }

  function setColor(value: string) {
    cloth.color.set(value);
    pocket.color.copy(cloth.color).multiplyScalar(.85);
    binding.color.copy(cloth.color).multiplyScalar(.53);
    thread.color.copy(cloth.color).lerp(new THREE.Color(0xc9bc9e), .3);
  }

  return { vest, setColor };
}

function viewer(canvas: HTMLCanvasElement, stage: HTMLElement, onAngle: (value: number) => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 35);
  camera.position.set(0, .47, 6);
  camera.lookAt(0, -.025, 0);
  scene.add(new THREE.HemisphereLight(0xfff2dc, 0xb3c7e2, 2.05));
  for (const [x, y, z, color, power] of [[-3, 5, 4, 0xffebd1, 2.55], [3, 1, -4, 0xcadfff, 2.8], [2, -1, 3, 0xe4edff, .65]]) {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const display = new THREE.Group();
  scene.add(display);
  let current: THREE.Group | undefined;
  let dye: ((value: string) => void) | undefined;
  let halfModelWidth = 1.15;
  let halfModelHeight = 1.85;
  let garmentSlug = '';
  let revision = 0;
  let panels: THREE.Object3D[] = [];
  const ray = new THREE.Raycaster();
  const hits: THREE.Intersection[] = [];
  display.rotation.y = -.34;

  function release(object?: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    object?.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      geometries.add(part.geometry);
      for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
        materials.add(material);
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      }
      if (part instanceof THREE.InstancedMesh) part.dispose();
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
  }

  async function choose(slug: string) {
    const version = ++revision;
    let model: ReturnType<typeof makeGarment>;
    let usedGlb = false;
    if (slug === 'rompi') {
      const { vest, setColor } = makeVest();
      model = { object: vest, setColor };
    } else if (slug === 'pdh') {
      try {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const { scene: object } = await new GLTFLoader().loadAsync(pdhUrl);
        const bounds = new THREE.Box3().setFromObject(object);
        const scale = 2.72 / (bounds.max.y - bounds.min.y);
        const center = bounds.getCenter(new THREE.Vector3());
        const fabric: THREE.MeshStandardMaterial[] = [];
        object.scale.setScalar(scale);
        object.position.copy(center).multiplyScalar(-scale);
        object.traverse((node) => {
          if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial && node.material.name === 'fabric_main') {
            node.userData.logoSurface = true;
            fabric.push(node.material);
          }
        });
        model = { object, setColor: (hex) => fabric.forEach((material) => material.color.set(hex)) };
        usedGlb = true;
      } catch {
        model = makeGarment(slug);
      }
    } else {
      model = makeGarment(slug);
    }
    if (version !== revision) {
      release(model.object);
      return false;
    }
    if (current) display.remove(current);
    release(current);
    current = model.object;
    dye = model.setColor;
    garmentSlug = slug;
    panels = [];
    current.traverse((node) => { if (node.userData.logoSurface) panels.push(node); });
    current.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(current);
    halfModelWidth = Math.hypot(Math.max(-bounds.min.x, bounds.max.x), Math.max(-bounds.min.z, bounds.max.z)) + .14;
    halfModelHeight = Math.max(-bounds.min.y, bounds.max.y) + .29;
    display.add(current);
    resize();
    return usedGlb;
  }

  const logoMaterial = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: .035, depthWrite: false, roughness: .96, polygonOffset: true, polygonOffsetFactor: -2 });
  const logo = new THREE.Mesh(new THREE.BufferGeometry(), logoMaterial);
  logo.renderOrder = 1;
  display.add(logo);
  const guide = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xf7e3b2, transparent: true, opacity: .78, dashSize: .036, gapSize: .023 }));
  display.add(guide);

  let aspect = 1;
  let frame = 0;
  function draw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => renderer.render(scene, camera));
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const ratio = width / height;
    const halfHeight = Math.max(halfModelHeight, halfModelWidth / ratio);
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.left = -halfHeight * ratio;
    camera.right = halfHeight * ratio;
    camera.updateProjectionMatrix();
    draw();
  }
  function rotate(value: number) {
    display.rotation.y = value % (Math.PI * 2);
    onAngle((Math.round(THREE.MathUtils.radToDeg(display.rotation.y)) + 360) % 360);
    draw();
  }
  function placement(key: Zone, scale: number, horizontal: number, vertical: number) {
    if (!current) return;
    const base = zones[key];
    const { side } = base;
    const x = garmentSlug === 'pdh' ? Math.sign(base.x) * .416 : base.x;
    const y = garmentSlug === 'pdh' ? (side === 1 ? .625 : .46) : base.y;
    const width = side === -1 || garmentSlug === 'rompi' ? base.width : garmentSlug === 'pdh' ? .29 : .34;
    const height = side === -1 ? .50 : garmentSlug === 'rompi' || garmentSlug === 'pdh' ? .19 : .25;
    const w = logoMaterial.map ? Math.min(width, height * aspect) * scale : width * scale;
    const h = logoMaterial.map ? w / aspect : height * scale;
    display.updateMatrixWorld(true);
    const point = (u: number, v: number, lift: number) => {
      const px = x + side * ((u - .5) * w + horizontal * (width - w) / 2);
      const py = y + (v - .5) * h + vertical * (height - h) / 2;
      if (garmentSlug === 'rompi') return surface(side, px, py, lift);
      const start = display.localToWorld(new THREE.Vector3(px, py, side * 3));
      const direction = new THREE.Vector3(0, 0, -side).transformDirection(display.matrixWorld);
      ray.set(start, direction);
      hits.length = 0;
      ray.intersectObjects(panels, false, hits);
      const z = hits.length ? display.worldToLocal(hits[0].point).z : side * .30;
      return new THREE.Vector3(px, py, z + side * lift);
    };
    logo.geometry.dispose();
    logo.geometry = grid(16, 12, (u, v) => point(u, v, .019));
    logo.visible = Boolean(logoMaterial.map);
    guide.visible = !logo.visible;
    if (guide.visible) {
      const points: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 10;
        const u = t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0;
        const v = t < 1 ? 0 : t < 2 ? t - 1 : t < 3 ? 1 : 4 - t;
        points.push(point(u, v, .023));
      }
      guide.geometry.dispose();
      guide.geometry = new THREE.BufferGeometry().setFromPoints(points);
      guide.computeLineDistances();
    }
    draw();
  }
  function setLogo(image: HTMLImageElement | null) {
    logoMaterial.map?.dispose();
    const longest = image ? Math.max(image.naturalWidth, image.naturalHeight) : 0;
    const tile = document.createElement('canvas');
    logoMaterial.map = null;
    aspect = 1;
    if (image) {
      aspect = image.naturalWidth / image.naturalHeight;
      const shrink = Math.min(1, Math.min(1024, renderer.capabilities.maxTextureSize) / longest);
      tile.width = Math.max(1, Math.round(image.naturalWidth * shrink));
      tile.height = Math.max(1, Math.round(image.naturalHeight * shrink));
      const ctx = tile.getContext('2d');
      if (!ctx) throw new Error('Pratinjau logo tidak tersedia.');
      ctx.drawImage(image, 0, 0, tile.width, tile.height);
      const texture = new THREE.CanvasTexture(tile);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      logoMaterial.map = texture;
    }
    logoMaterial.needsUpdate = true;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();
  rotate(display.rotation.y);
  return {
    choose,
    turn: (amount: number) => rotate(display.rotation.y + amount),
    face: (key: string) => rotate(key === 'back' ? Math.PI : 0),
    setColor: (value: string) => { dye?.(value); draw(); },
    placement,
    setLogo,
    dispose: () => {
      revision++;
      observer.disconnect();
      cancelAnimationFrame(frame);
      release(current);
      release(logo);
      guide.geometry.dispose();
      guide.material.dispose();
      renderer.dispose();
    },
  };
}

function setup(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]')!;
  const fallback = root.querySelector<HTMLImageElement>('[data-fallback]')!;
  const mode = root.querySelector<HTMLElement>('[data-view-mode]')!;
  const angle = root.querySelector<HTMLElement>('[data-angle]')!;
  const actions = root.querySelector<HTMLElement>('[data-rotate-actions]')!;
  const help = root.querySelector<HTMLElement>('[data-rotate-help]')!;
  const colorName = root.querySelector<HTMLElement>('[data-color-name]')!;
  const fileInput = root.querySelector<HTMLInputElement>('[data-file]')!;
  const clear = root.querySelector<HTMLButtonElement>('[data-clear]')!;
  const status = root.querySelector<HTMLElement>('[data-file-status]')!;
  const size = root.querySelector<HTMLInputElement>('[data-size]')!;
  const sizeValue = root.querySelector<HTMLOutputElement>('[data-size-value]')!;
  const quote = root.querySelector<HTMLAnchorElement>('[data-quote]')!;
  const category = root.querySelector<HTMLSelectElement>('[data-category]')!;
  const model = root.querySelector<HTMLSelectElement>('[data-model]')!;
  const modelStatus = root.querySelector<HTMLElement>('[data-model-status]')!;
  const picker = root.querySelector<HTMLInputElement>('[data-custom-color]')!;
  const hexInput = root.querySelector<HTMLInputElement>('[data-hex]')!;
  const xInput = root.querySelector<HTMLInputElement>('[data-logo-x]')!;
  const yInput = root.querySelector<HTMLInputElement>('[data-logo-y]')!;
  const xValue = root.querySelector<HTMLOutputElement>('[data-x-value]')!;
  const yValue = root.querySelector<HTMLOutputElement>('[data-y-value]')!;
  const move = root.querySelector<HTMLButtonElement>('[data-logo-move]')!;
  const presets = [...root.querySelectorAll<HTMLInputElement>('input[name="studio-color"]')];
  let preview: ReturnType<typeof viewer> | undefined;
  let fileVersion = 0;
  let modelVersion = 0;
  let hasLogo = false;
  let hex = picker.value;
  const checkedZone = () => root.querySelector<HTMLInputElement>('input[name="studio-zone"]:checked')!;
  const selectedProduct = () => products.find((item) => item.id === category.value) ?? products[products.length - 1];

  function update() {
    const zone = checkedZone();
    const percent = `${size.value}%`;
    sizeValue.value = percent;
    xValue.value = xInput.value;
    yValue.value = yInput.value;
    preview?.setColor(hex);
    preview?.placement(zone.value as Zone, size.valueAsNumber / 100, xInput.valueAsNumber / 100, yInput.valueAsNumber / 100);
    const bordir = hasLogo ? `; logo ${zone.dataset.name}, ukuran relatif ${percent}, posisi H ${xInput.value}/V ${yInput.value}. Logo dilampirkan terpisah` : '';
    const catatan = `Simulasi Studio 360°: warna kain ${hex.toUpperCase()}${bordir}.`;
    quote.href = `/penawaran/?${new URLSearchParams({ produk: selectedProduct().name, model: model.selectedOptions[0]?.text ?? '', catatan })}`;
  }

  function setColor(value: string) {
    hex = value.toLowerCase();
    picker.value = hex;
    hexInput.value = hex.toUpperCase();
    hexInput.removeAttribute('aria-invalid');
    for (const input of presets) input.checked = input.value === hex;
    colorName.textContent = presets.find((input) => input.checked)?.dataset.name ?? 'Warna khusus';
    update();
  }

  function setMoving(value: boolean) {
    move.setAttribute('aria-pressed', String(value));
    canvas.classList.toggle('moving-logo', value);
    if (value) preview?.face(checkedZone().value);
  }

  function modelOptions(preferred?: string) {
    model.replaceChildren(...selectedProduct().models.map(([slug, label]) => new Option(label, slug)));
    if (preferred && [...model.options].some(({ value }) => value === preferred)) model.value = preferred;
  }

  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let modelFade: Animation | undefined;
  motion.addEventListener('change', () => { if (!motion.matches) modelFade?.cancel(); });

  async function selectModel() {
    modelFade?.cancel();
    const version = ++modelVersion;
    const slug = model.value;
    const label = model.selectedOptions[0]?.text ?? 'Pakaian';
    fallback.src = slug === 'rompi' ? '/mockup-rompi.svg' : mockup(slug);
    fallback.alt = `Ilustrasi ${label}`;
    canvas.setAttribute('aria-label', `Model 3D ${label}`);
    xInput.value = yInput.value = '0';
    setMoving(false);
    if (!preview) {
      modelStatus.textContent = `${label} · Pratinjau statis`;
      update();
      return;
    }
    modelStatus.textContent = `Memuat ${label}…`;
    update();
    try {
      const usedGlb = await preview.choose(slug);
      if (version !== modelVersion || !preview) return;
      modelStatus.textContent = `${label} · ${slug === 'pdh' && usedGlb ? 'Model GLB' : 'Simulasi 3D'}`;
      preview.face(checkedZone().value);
      update();
      if (motion.matches && typeof canvas.animate === 'function') {
        modelFade = canvas.animate([{ opacity: .38 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
      }
    } catch {
      if (version !== modelVersion) return;
      showFallback();
      modelStatus.textContent = `${label} · Pratinjau statis`;
    }
  }

  function showFallback() {
    preview?.dispose();
    preview = undefined;
    canvas.hidden = true;
    fallback.hidden = false;
    actions.hidden = angle.hidden = true;
    mode.textContent = 'Pratinjau statis';
    help.textContent = '3D tidak tersedia. Pilihan tetap bisa ditambahkan ke penawaran.';
    modelStatus.textContent = `${model.selectedOptions[0]?.text ?? 'Pakaian'} · Pratinjau statis`;
    setMoving(false);
  }

  try {
    preview = viewer(canvas, stage, (value) => { angle.textContent = `${value}°`; });
    canvas.hidden = false;
    fallback.hidden = true;
    actions.hidden = angle.hidden = false;
    mode.textContent = 'Model 3D';
    help.textContent = 'Geser mendatar atau gunakan tombol panah untuk memutar.';
  } catch {
    showFallback();
  }
  canvas.addEventListener('webglcontextlost', showFallback);

  for (const button of actions.querySelectorAll<HTMLButtonElement>('button')) {
    button.addEventListener('click', () => {
      if (button.dataset.face) preview?.face(button.dataset.face);
      else preview?.turn(Number(button.dataset.turn) * step);
    });
  }
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      preview?.turn(event.key === 'ArrowLeft' ? -step : step);
    }
  });

  let pointer: { id: number; x: number; y: number } | undefined;
  move.addEventListener('click', () => setMoving(move.getAttribute('aria-pressed') !== 'true'));
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    if (move.getAttribute('aria-pressed') === 'true') {
      const offset = (input: HTMLInputElement, delta: number) => {
        input.value = String(Math.round(THREE.MathUtils.clamp(input.valueAsNumber + delta * 2, -100, 100)));
      };
      offset(xInput, event.clientX - pointer.x);
      offset(yInput, pointer.y - event.clientY);
      update();
    } else {
      preview?.turn((event.clientX - pointer.x) * .012);
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = undefined; });

  for (const input of presets) input.addEventListener('change', () => setColor(input.value));
  picker.addEventListener('input', () => setColor(picker.value));
  hexInput.addEventListener('input', () => {
    const value = hexInput.value.trim();
    if (/^#?[0-9a-f]{6}$/i.test(value)) setColor(`#${value.replace(/^#/, '')}`);
    else hexInput.setAttribute('aria-invalid', 'true');
  });
  hexInput.addEventListener('blur', () => { if (hexInput.hasAttribute('aria-invalid')) setColor(hex); });
  for (const input of root.querySelectorAll<HTMLInputElement>('input[name="studio-zone"]')) {
    input.addEventListener('change', () => {
      xInput.value = yInput.value = '0';
      update();
      preview?.face(input.value);
    });
  }
  for (const input of [size, xInput, yInput]) input.addEventListener('input', update);
  category.addEventListener('change', () => { modelOptions(); void selectModel(); });
  model.addEventListener('change', () => { void selectModel(); });

  function fileStatus(message: string, error = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', error);
  }

  function resetFile() {
    fileVersion++;
    fileInput.value = '';
    clear.disabled = true;
    hasLogo = false;
    setMoving(false);
    preview?.setLogo(null);
    update();
  }

  clear.addEventListener('click', () => {
    resetFile();
    fileStatus('Logo dihapus.');
    fileInput.focus();
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const version = ++fileVersion;
    clear.disabled = false;
    hasLogo = false;
    preview?.setLogo(null);
    update();
    fileStatus('Memeriksa logo…');
    try {
      if (!formats.has(file.type)) throw new Error('Pilih gambar PNG, JPEG, atau WebP.');
      if (!file.size || file.size > 5_000_000) throw new Error('Ukuran file harus lebih dari 0 dan maksimal 5 MB.');
      if (!(await matchesFormat(file))) throw new Error('Isi file tidak cocok dengan format gambar.');
      if (version !== fileVersion) return;
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => { throw new Error('Gambar tidak bisa dibaca.'); });
        if (version !== fileVersion) return;
        if (image.naturalWidth > 4096 || image.naturalHeight > 4096) throw new Error('Dimensi gambar maksimal 4.096 px per sisi.');
        preview?.setLogo(image);
        hasLogo = true;
        update();
        preview?.face(checkedZone().value);
        fileStatus(preview ? `Logo siap: ${file.name}` : 'Logo valid, tetapi tidak tampil pada pratinjau statis.');
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      if (version !== fileVersion) return;
      resetFile();
      fileStatus(error instanceof Error ? error.message : 'Gambar tidak bisa dibaca.', true);
    }
  });

  const requested = new URLSearchParams(location.search).get('model');
  const match = products.find(({ models }) => models.some(([slug]) => slug === requested));
  if (match) category.value = match.id;
  modelOptions(match ? requested ?? undefined : undefined);
  void selectModel();
}

const studio = document.querySelector<HTMLElement>('[data-studio]');
if (studio) setup(studio);
