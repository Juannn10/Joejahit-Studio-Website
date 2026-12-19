import * as THREE from 'three';

const turn = Math.PI * 2;
const mix = THREE.MathUtils.lerp;
const vector = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

type Cut = readonly [width: number, hem: number, sleeveX: number, sleeveY: number, cuff: number];
const cuts = {
  regular: [.73, -1.31, 1.18, .24, .245],
  boxy: [.86, -1.08, 1.29, .32, .275],
  oversize: [.94, -1.37, 1.38, .07, .29],
  raglan: [.75, -1.31, 1.22, .19, .25],
  longsleeve: [.74, -1.33, 1.32, -1.24, .15],
  polo: [.74, -1.32, 1.19, .22, .23],
  formal: [.71, -1.35, 1.30, -1.25, .143],
  kasual: [.77, -1.24, 1.34, -1.21, .16],
  pdh: [.77, -1.33, 1.31, -1.22, .155],
  workshirt: [.81, -1.32, 1.24, .18, .247],
  parka: [.85, -1.49, 1.36, -1.24, .174],
  coach: [.80, -1.24, 1.36, -1.22, .159],
  work: [.86, -1.35, 1.38, -1.26, .175],
  varsity: [.84, -1.25, 1.37, -1.23, .149],
  bomber: [.88, -1.20, 1.38, -1.22, .151],
  harrington: [.80, -1.23, 1.34, -1.22, .148],
  drill: [.84, -1.33, 1.35, -1.23, .164],
  hoodie: [.89, -1.30, 1.38, -1.25, .157],
  jersey: [.74, -1.30, 1.22, .26, .226],
} as const satisfies Record<string, Cut>;

type Model = keyof typeof cuts;

function grid(nx: number, ny: number, point: (u: number, v: number) => THREE.Vector3, flip = false) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const { x, y, z } = point(i / nx, j / ny);
      positions.push(x, y, z);
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i;
        const b = a + nx + 1;
        indices.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeGarment(slug: string): { object: THREE.Group; setColor: (hex: string) => void } {
  const model: Model = Object.hasOwn(cuts, slug) ? slug as Model : 'regular';
  const [width, hem, sleeveX, sleeveY, cuff] = cuts[model];
  const ribbed = ['varsity', 'bomber', 'harrington', 'hoodie'].includes(model);
  const shirttail = ['formal', 'kasual', 'pdh', 'workshirt'].includes(model);
  const hooded = model === 'parka' || model === 'hoodie';
  const raglan = model === 'raglan' || model === 'jersey';
  const long = sleeveY < 0;
  const object = new THREE.Group();
  object.name = model;

  const textile = (roughness = .93) => new THREE.MeshStandardMaterial({ roughness, side: THREE.DoubleSide });
  const cloth = textile(model === 'bomber' || model === 'coach' ? .69 : .93);
  const facing = textile();
  const rib = textile();
  const trim = textile();
  const thread = textile();
  const lining = textile();
  const hardware = new THREE.MeshStandardMaterial({ color: 0x34373b, roughness: .64 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x898985, roughness: .4, metalness: .62 });
  const stone = new THREE.Color(0xd2c7b4);

  function setColor(hex: string) {
    cloth.color.set(hex);
    facing.color.copy(cloth.color).multiplyScalar(.84);
    rib.color.copy(cloth.color).multiplyScalar(.65);
    thread.color.copy(cloth.color).lerp(stone, .12);
    trim.color.copy(cloth.color).lerp(stone, model === 'varsity' ? .84 : model === 'raglan' || model === 'work' ? .57 : .29);
    lining.color.copy(cloth.color).multiplyScalar(.47);
  }
  setColor('#364b63');

  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const part = new THREE.Mesh(geometry, material);
    object.add(part);
    return part;
  }

  function seam(point: (t: number) => THREE.Vector3, material = thread, radius = .006, steps = 24, closed = false) {
    const points = Array.from({ length: steps + (closed ? 0 : 1) }, (_, i) => point(i / steps));
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), steps, radius, 5, closed), material);
  }

  let buttonShape: THREE.CylinderGeometry | undefined;
  function button(point: THREE.Vector3, scale = 1, shiny = false) {
    const part = mesh(buttonShape ??= new THREE.CylinderGeometry(.033, .035, .022, 12), shiny ? metal : hardware);
    part.rotation.x = Math.PI / 2;
    part.position.copy(point);
    part.scale.setScalar(scale);
  }

  const foldCollar = model === 'polo' || shirttail || model === 'coach' || model === 'work' || model === 'drill';
  const neck = model === 'jersey' ? .87 : foldCollar ? .97 : 1.045;
  const widths = [width * (ribbed ? .88 : .98), width * (ribbed ? 1.02 : .99), width * (model === 'formal' ? .91 : model === 'boxy' ? 1 : .96), width * .995, width, model === 'oversize' ? .32 : .285];
  const depths = [.277, .314, .347, .363, .316, .268];

  function heights(side: number, front: boolean) {
    const bottom = hem + (shirttail ? .16 * side ** 4 : .025 * side ** 2);
    const neckline = front ? neck + (1.34 - neck) * (model === 'jersey' ? side : side ** 2) : 1.24 + .10 * side ** 2;
    return [bottom, bottom + .18, -.40, .29, .75 + .34 * side ** 3, neckline];
  }

  function torsoRing(angle: number, row: number, ys = heights(Math.abs(Math.sin(angle)), Math.cos(angle) >= 0)) {
    const c = Math.cos(angle);
    const i = Math.min(4, Math.floor(row));
    const t = row - i;
    const d = mix(depths[i], i === 4 && c < 0 ? .23 : depths[i + 1], t);
    const fold = Math.sin(Math.PI * row / 5) * (.009 * Math.sin(7 * angle + row * 2) + .005 * Math.sin(13 * angle - row * 2));
    return vector(mix(widths[i], widths[i + 1], t) * Math.sin(angle), mix(ys[i], ys[i + 1], t), (d + fold) * Math.sign(c) * Math.abs(c) ** .74);
  }

  function atHeight(angle: number, y: number) {
    const ys = heights(Math.abs(Math.sin(angle)), Math.cos(angle) >= 0);
    let i = 0;
    while (i < 4 && y > ys[i + 1]) i++;
    const t = THREE.MathUtils.clamp((y - ys[i]) / (ys[i + 1] - ys[i]), 0, 1);
    return torsoRing(angle, i + t, ys);
  }

  function surface(x: number, y: number, lift = 0, back = false) {
    let low = 0;
    let high = Math.PI / 2;
    const angle = (a: number) => (back ? Math.PI - a : a) * Math.sign(x || 1);
    for (let i = 0; i < 13; i++) {
      const a = (low + high) / 2;
      if (Math.abs(atHeight(angle(a), y).x) < Math.abs(x)) low = a;
      else high = a;
    }
    const point = atHeight(angle((low + high) / 2), y);
    point.z += back ? -lift : lift;
    return point;
  }

  const torso = mesh(grid(64, 45, (u, v) => torsoRing(u * turn, v * 5)), cloth);
  torso.userData.logoSurface = true;

  const hemBand = (u: number, v: number) => {
    const point = torsoRing(u * turn, v * (ribbed ? .78 : .21));
    const lift = ribbed ? .012 + .005 * Math.cos(turn * u * 64) : .008;
    point.x += Math.sin(turn * u) * lift;
    point.z += Math.cos(turn * u) * lift;
    return point;
  };
  mesh(grid(ribbed ? 192 : 64, 4, hemBand), ribbed ? rib : facing);
  mesh(grid(64, 3, (u, v) => {
    const point = hemBand(u, 0);
    point.x *= 1 - .046 * v;
    point.z *= 1 - .09 * v;
    point.y += .025 * v;
    return point;
  }), lining);
  seam(t => hemBand(t, 1), facing, .008, 64, true);
  if (model === 'varsity') seam(t => hemBand(t, .42), trim, .018, 64, true);

  for (const sign of [-1, 1]) {
    const startX = width - (raglan ? .135 : .075);
    const startY = model === 'oversize' ? .59 : model === 'boxy' ? .68 : .74;
    const dx = sleeveX - startX;
    const dy = startY - sleeveY;
    const length = Math.hypot(dx, dy);
    const endBand = long ? (ribbed ? .102 : .068) : model === 'polo' || model === 'jersey' ? .16 : .095;
    const sleeveMaterial = model === 'varsity' || model === 'raglan' ? trim : cloth;
    const cuffMaterial = ribbed || model === 'polo' ? rib : model === 'jersey' || model === 'kasual' ? trim : facing;
    const sleeve = (u: number, t: number, offset = 0) => {
      const a = u * turn;
      const puff = Math.sin(Math.PI * t) * (model === 'bomber' ? .073 : .021);
      const fold = Math.sin(Math.PI * t) * (.012 * Math.sin(5 * a + t * 9) + .007 * Math.sin(9 * a - t * 12));
      const r = mix(long ? .344 : .347, cuff, t) + puff + fold + offset;
      const depth = mix(.265, cuff * (long ? .84 : .87), t) + puff + fold + offset;
      const radial = Math.sin(a) * r;
      return vector(sign * (startX + dx * t + radial * dy / length), startY - dy * t + radial * dx / length, Math.cos(a) * depth + .031 * t);
    };
    const sleeveBody = (u: number, v: number) => {
      const t = (v - .21) * (1 - endBand) / .79;
      const root = sleeve(u, Math.max(0, t));
      const join = Math.max(0, -t * .79 / (.21 * (1 - endBand)));
      root.x = mix(root.x, sign * width * .59, join * .70);
      root.y = mix(root.y, model === 'oversize' ? .94 : 1.015, join * .82);
      root.z *= 1 - .61 * join;
      return root;
    };
    mesh(grid(48, 24, sleeveBody, sign > 0), sleeveMaterial);
    mesh(grid(ribbed ? 96 : 48, 6, (u, v) => sleeve(u, 1 - endBand + v * endBand, .008 + (ribbed ? .004 * Math.cos(u * turn * 32) : 0)), sign > 0), cuffMaterial);
    mesh(grid(48, 5, (u, v) => sleeve(u, 1 - .14 * v, .008 - (.026 + (long ? 0 : .007)) * Math.min(1, v * 5)), sign < 0), lining);
    seam(t => sleeve(t, 1 - endBand, .01), cuffMaterial, .008, 48, true);
    if (model === 'varsity' || model === 'polo' || model === 'jersey') {
      seam(t => sleeve(t, 1 - endBand * .48, .011), model === 'polo' ? trim : model === 'jersey' ? rib : trim, .012, 48, true);
    }
    if (shirttail && long || ['parka', 'drill', 'work'].includes(model)) {
      const tab = (u: number, v: number) => sleeve(.87 + .24 * u, 1 - endBand * (.23 + .63 * v), .023);
      mesh(grid(10, 3, tab, sign < 0), facing);
      button(tab(.7, .48), .55);
    }
    if (model === 'bomber' && sign < 0) {
      const utility = (u: number, v: number) => sleeve(.90 + .22 * u, .21 + .29 * v, .024);
      mesh(grid(10, 8, utility), facing);
      seam(t => utility(.37, .08 + .84 * t), hardware, .014);
      button(utility(.37, .24), .65, true);
    }
  }

  function ribbon(x0: number, y0: number, x1: number, y1: number, w: number, lift = .02, material = facing, back = false) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy);
    const point = (u: number, v: number) => surface(x0 + dx * v + (u - .5) * w * dy / length, y0 + dy * v - (u - .5) * w * dx / length, lift, back);
    mesh(grid(4, 22, point, back), material);
    return point;
  }

  if (raglan) {
    for (const sign of [-1, 1]) {
      for (const back of [false, true]) {
        const panel = (u: number, v: number) => {
          const y = mix(.45, back ? 1.21 : 1.14, v);
          const inner = mix(width * .88, .30, v ** .75);
          return surface(sign * mix(inner, width * (1 - .46 * v ** 5), u), y, .012, back);
        };
        mesh(grid(14, 18, panel, back === (sign > 0)), model === 'raglan' ? trim : facing);
        seam(t => panel(0, t), model === 'raglan' ? facing : trim, .009);
      }
    }
  }

  if (model === 'jersey') {
    for (const sign of [-1, 1]) {
      for (const back of [false, true]) {
        ribbon(sign * .677, hem + .036, sign * .676, .40, .086, .017, rib, back);
        ribbon(sign * .621, hem + .038, sign * .635, .33, .016, .013, trim, back);
      }
    }
  }

  const stand = model === 'harrington' || model === 'bomber';
  const neckHeight = model === 'harrington' ? .24 : model === 'bomber' ? .12 : .135;
  const neckBand = (u: number, v: number) => {
    const split = foldCollar || model === 'harrington' ? .23 : 0;
    const angle = mix(split, turn - split, u);
    const point = torsoRing(angle, 5);
    if (stand || foldCollar) {
      point.x *= 1 - .065 * v;
      point.z *= 1 - .075 * v;
      point.y += neckHeight * v;
    } else {
      point.x *= 1 - .165 * v;
      point.z *= 1 - .105 * v;
      point.y += .040 * v;
    }
    return point;
  };
  mesh(grid(64, 6, neckBand), foldCollar ? facing : rib);
  seam(t => neckBand(t, 1), model === 'jersey' || model === 'varsity' ? trim : facing, .011, 64, !(foldCollar || model === 'harrington'));
  if (model === 'varsity') seam(t => neckBand(t, .38), trim, .009, 64, true);

  if (foldCollar) {
    for (const sign of [-1, 1]) {
      const collar = (u: number, v: number) => {
        const point = neckBand(sign > 0 ? u * .26 : 1 - u * .26, .94);
        const tip = surface(sign * mix(.29, .495, u), mix(.80, 1.155, u), .039);
        return point.lerp(tip, v).add(vector(0, .016 * Math.sin(Math.PI * v), .079 * Math.sin(Math.PI * v) * (1 - .62 * u)));
      };
      const material = model === 'work' ? trim : facing;
      mesh(grid(16, 8, collar, sign < 0), material);
      seam(t => collar(t, 1), material, .012);
      seam(t => collar(0, t), material, .010);
    }
  }

  if (hooded) {
    const parka = model === 'parka';
    const hood = (u: number, v: number, inset = 0) => {
      const a = u * turn;
      const c = Math.cos(a);
      const sweep = v * (Math.PI / 2 - .014);
      const span = Math.cos(sweep);
      const x = (parka ? .455 : .51) * Math.sin(a) * (c < 0 ? 1 + .24 * c : 1) * span;
      const y = 1.53 + (c >= 0 ? (parka ? .43 : .51) : .39) * c * span - .074 * v;
      const z = .115 + .084 * c * span - (parka ? .62 : .67) * Math.sin(sweep);
      return vector(x * (1 - inset), mix(y, 1.53, inset), mix(z, .095, inset));
    };
    mesh(grid(60, 20, hood), cloth);
    mesh(grid(60, 20, (u, v) => hood(u, v, .053), true), lining);
    mesh(grid(60, 3, (u, v) => hood(u, 0, .053 * v)), facing);
    seam(t => hood(t, 0), facing, .019, 60, true);
    seam(t => hood(0, t), facing, .008);
    const neckJoin = (u: number, v: number) => {
      const hoodEdge = hood(mix(.29, .71, u), 0);
      return torsoRing(mix(1.12, -1.12, u), 5).lerp(hoodEdge, v);
    };
    mesh(grid(28, 7, neckJoin), cloth);
    for (const sign of [-1, 1]) {
      const root = surface(sign * .183, .98, .052);
      button(root, .74, true);
      const end = .57 + (sign > 0 ? .045 : 0);
      seam(t => surface(sign * (.183 + .055 * Math.sin(t * 2.7)), mix(.98, end, t), .058 + .023 * Math.sin(Math.PI * t)), parka ? trim : rib, .015);
      seam(t => surface(sign * (.183 + .055 * Math.sin(2.7)), end - .052 * t, .058), metal, .016, 4);
    }
  }

  function placket(top: number, bottom: number, count: number, wide = .107, snaps = false) {
    const edge = ribbon(0, bottom, 0, top, wide, .022, facing);
    for (const u of [.13, .87]) seam(t => edge(u, t).add(vector(0, 0, .005)), thread, .004);
    for (let i = 0; i < count; i++) {
      button(surface(0, mix(top - .075, bottom + .10, i / Math.max(1, count - 1)), .045), model === 'polo' ? .69 : .87, snaps);
    }
  }

  function zipper(top: number, bottom: number) {
    ribbon(0, bottom, 0, top, .092, .018, facing);
    seam(t => surface(0, mix(bottom, top, t), .03), hardware, .024);
    const count = Math.ceil((top - bottom) / .037);
    const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(.039, .014, .013), metal, count);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const point = surface(i % 2 ? .006 : -.006, mix(bottom, top, i / (count - 1)), .053);
      teeth.setMatrixAt(i, matrix.makeTranslation(point.x, point.y, point.z));
    }
    object.add(teeth);
    const pull = mesh(new THREE.BoxGeometry(.046, .105, .019), metal);
    pull.position.copy(surface(0, top - .084, .078));
    pull.rotation.z = -.22;
  }

  function pocket(x: number, y: number, w: number, h: number, flap = false, pleat = false) {
    const patch = (u: number, v: number, lift = 0) => {
      const taper = .11 * Math.max(0, 1 - v * 7);
      return surface(x + (mix(taper, 1 - taper, u) - .5) * w, y + h * v, .023 + lift + .021 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    };
    mesh(grid(14, 16, patch), facing);
    for (const u of [.035, .965]) seam(t => patch(u, .025 + .95 * t, .004), thread, .005);
    seam(t => patch(t, .025, .004), thread, .005);
    if (pleat) seam(t => patch(.5, .08 + .72 * t, .012), cloth, .012);
    if (flap) {
      const flapPoint = (u: number, v: number) => surface(x + (u - .5) * (w + .023), y + h - .105 + .027 * Math.abs(2 * u - 1) + .117 * v, .052 + .016 * (1 - v));
      mesh(grid(14, 6, flapPoint), cloth);
      seam(t => flapPoint(t, .12).add(vector(0, 0, .005)), thread, .005);
      seam(t => flapPoint(t, 1), facing, .008);
      button(flapPoint(.5, .45).add(vector(0, 0, .017)), .7);
    } else {
      seam(t => patch(t, .96, .005), rib, .011);
    }
  }

  function handPockets(flaps = false) {
    for (const sign of [-1, 1]) {
      const welt = ribbon(sign * .61, -.84, sign * .41, -.43, flaps ? .162 : .099, .034, flaps ? facing : rib);
      seam(t => welt(.8, .045 + .91 * t).add(vector(0, 0, .009)), thread, .007);
      if (flaps) button(welt(.51, .37).add(vector(0, 0, .017)), .77);
    }
  }

  function yoke(back: boolean, y: number) {
    seam(t => surface((2 * t - 1) * width * .91, y + .11 * Math.abs(2 * t - 1) ** 2, .009, back), facing, .009, 32);
  }

  switch (model) {
    case 'polo':
      placket(.965, .46, 3, .125);
      break;
    case 'formal':
      placket(.965, hem + .05, 7, .092);
      yoke(true, .97);
      for (const sign of [-1, 1]) seam(t => surface(sign * mix(.36, .44, t), mix(hem + .13, -.45, t), .008), facing, .005);
      break;
    case 'kasual':
      placket(.965, hem + .055, 6);
      pocket(.43, .05, .36, .36);
      yoke(true, .94);
      break;
    case 'pdh':
    case 'workshirt':
      placket(.965, hem + .045, 6, .112);
      yoke(true, .91);
      for (const sign of [-1, 1]) {
        pocket(sign * .43, model === 'pdh' ? -.015 : -.15, model === 'pdh' ? .37 : .42, model === 'pdh' ? .42 : .53, true, model === 'workshirt');
        if (model === 'pdh') {
          const tab = ribbon(sign * .35, 1.23, sign * .65, 1.10, .092, .03);
          button(tab(.5, .18).add(vector(0, 0, .02)), .66);
        }
      }
      break;
    case 'parka':
      zipper(1.03, hem + .12);
      ribbon(-.093, hem + .07, -.093, 1.02, .147, .066);
      for (const y of [-1.29, -.81, -.29, .22, .83]) button(surface(-.083, y, .088), .85, true);
      for (const sign of [-1, 1]) {
        pocket(sign * .47, -1.27, .46, .54, true, true);
        ribbon(sign * .27, .14, sign * .639, .23, .085, .022, rib);
      }
      yoke(false, -.55);
      yoke(true, -.55);
      break;
    case 'coach':
      placket(.965, hem + .045, 6, .115, true);
      handPockets();
      for (const sign of [-1, 1]) {
        button(surface(sign * .57, hem + .064, .026), .62);
        seam(t => surface(sign * (.57 + .045 * Math.sin(t * 2.7)), hem + .064 - .046 * t, .03).add(vector(0, -.125 * t, .009 * t)), trim, .012);
      }
      break;
    case 'work':
      placket(.965, hem + .054, 5, .13, true);
      pocket(-.45, .025, .38, .39, true);
      for (const sign of [-1, 1]) pocket(sign * .46, -1.20, .47, .58);
      yoke(true, .86);
      break;
    case 'varsity':
      placket(1.045, hem + .04, 6, .12, true);
      handPockets();
      break;
    case 'bomber':
      zipper(1.04, hem + .042);
      handPockets();
      break;
    case 'harrington':
      zipper(1.04, hem + .037);
      for (const v of [.25, .76]) button(neckBand(.013, v).add(vector(0, 0, .025)), .78);
      handPockets(true);
      yoke(true, .81);
      break;
    case 'drill':
      zipper(.965, hem + .06);
      handPockets();
      for (const sign of [-1, 1]) {
        ribbon(sign * .17, .36, sign * .71, .44, .14, .024);
        const welt = ribbon(sign * .20, .31, sign * .65, .38, .055, .036, hardware);
        button(welt(.5, .11).add(vector(0, 0, .016)), .65, true);
      }
      yoke(true, .72);
      break;
    case 'hoodie': {
      const pouch = (u: number, v: number) => surface((2 * u - 1) * (.53 - .16 * Math.max(0, (v - .24) / .76)), -.1 - .99 + .55 * v, .024 + .056 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
      mesh(grid(20, 16, pouch), facing);
      for (const u of [0, 1]) seam(t => pouch(u, .22 + .78 * t), rib, .022);
      for (const v of [.04, 1]) seam(t => pouch(t, v).add(vector(0, 0, .004)), thread, .007);
      break;
    }
  }

  return { object, setColor };
}
