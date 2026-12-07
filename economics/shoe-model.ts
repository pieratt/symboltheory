/**
 * The first scene's shoe, as a solid: a model of the shoe, turned with the
 * figure and drawn to small sheets of its own, which the figure then lays on
 * its page like any other picture.
 *
 * The model has no colour of its own. Its colours are a sheet painted from the
 * side, thrown straight through it from one side to the other: the figure
 * gives public/models/shoe-side.png, which tools/shoe-paint.py makes from the
 * model's own seams. It is drawn three ways: in those colours; plain, as the
 * thing it is once what is symbol in it has left; and as a flat black shape.
 *
 * The mesh is public/models/shoe.bin, made by tools/shoe-decimate.py. In the
 * file the shoe's length runs along y with the toe at the low end, z is up,
 * and x is across it.
 */

/** How far each way from its middle the sheet reaches, where the shoe's length is 2. */
export const SHOE_REACH = 1.2;

export type ShoeModel = {
  /** The shoe in its colours, the shoe plain, and its flat shape. Square, and all one size. */
  coloured: HTMLCanvasElement;
  plain: HTMLCanvasElement;
  shape: HTMLCanvasElement;
  /** Draw all three again for a turn, a tilt and a size in device pixels, if any of them has changed. */
  render: (turn: number, tilt: number, size: number) => void;
  /**
   * Where a point of the near side lands once the shoe is turned and tilted:
   * `along` its length and `up` its height on the colour sheet, each 0 to 1,
   * and how far `out` from the shoe's middle the side is there. In steps right
   * and down from the middle of the sheets, where the shoe's length is 2.
   */
  at: (turn: number, tilt: number, along: number, up: number, out: number) => [number, number];
  dispose: () => void;
};

/**
 * @param paint draws the shoe's colours from the side into a sheet `wide` by
 *   `tall`: the toe to the left, the sole along the bottom edge, the top of
 *   the collar at the top edge.
 */
export async function loadShoe(
  src: string,
  paint: (pen: CanvasRenderingContext2D, wide: number, tall: number) => void
): Promise<ShoeModel | null> {
  const [THREE, file] = await Promise.all([import("three"), fetch(src).then((r) => (r.ok ? r.arrayBuffer() : null))]);
  if (!file) return null;

  const head = new Uint32Array(file, 0, 2);
  const count = head[0];
  const triangles = head[1];
  const packed = new Int16Array(file, 8, count * 3);
  const indexAt = 8 + count * 6 + ((4 - ((count * 6) % 4)) % 4);
  const index = new Uint32Array(file, indexAt, triangles * 3);

  const position = new Float32Array(count * 3);
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < count * 3; i++) position[i] = packed[i] / 32767;
  for (let i = 2; i < count * 3; i += 3) {
    if (position[i] < low) low = position[i];
    if (position[i] > high) high = position[i];
  }
  // The drawing is laid along the shoe's length and up its height.
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    uv[i * 2] = (position[i * 3 + 1] + 1) / 2;
    uv[i * 2 + 1] = (position[i * 3 + 2] - low) / (high - low);
  }
  const welded = new THREE.BufferGeometry();
  welded.setAttribute("position", new THREE.BufferAttribute(position, 3));
  welded.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  welded.setIndex(new THREE.BufferAttribute(index, 1));
  welded.computeVertexNormals();
  // The sheet goes straight through, so the inside of the collar, and the lid the model closes it with a little way
  // down, would take the colours of the ankle outside. They are the dark of the inside of a shoe: up there, a face
  // turned in towards the middle of the opening, or one lying flat within its walls, is shaded nearly to black. The
  // walls are thin and share their points inside and out, so this goes by the face, each with points of its own.
  const geometry = welded.toNonIndexed();
  welded.dispose();
  const point = geometry.getAttribute("position");
  const shade = new Float32Array(point.count * 3).fill(1);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const facing = new THREE.Vector3();
  for (let i = 0; i < point.count; i += 3) {
    a.fromBufferAttribute(point, i);
    b.fromBufferAttribute(point, i + 1);
    c.fromBufferAttribute(point, i + 2);
    const across = (a.x + b.x + c.x) / 3;
    const along = ((a.y + b.y + c.y) / 3 + 1) / 2;
    const up = ((a.z + b.z + c.z) / 3 - low) / (high - low);
    if (along < 0.6 || along > 0.96 || up < 0.45) continue;
    facing.subVectors(b, a).cross(c.sub(a)).normalize();
    // Towards the middle of the opening, which is this far along the shoe.
    const inX = -across;
    const inY = 0.78 * 2 - 1 - (a.y + b.y + c.y) / 3;
    const lining = (facing.x * inX + facing.y * inY) / Math.hypot(inX, inY) > 0.3;
    const lid = facing.z > 0.6 && up < 0.88 && Math.abs(across) < 0.22;
    if (lining || lid) shade.fill(0.1, i * 3, i * 3 + 9);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  // Stood on the middle of its height, so that it turns about its own middle.
  const middle = (low + high) / 2;

  const art = document.createElement("canvas");
  art.width = 1024;
  art.height = 640;
  const artPen = art.getContext("2d");
  if (!artPen) return null;
  paint(artPen, art.width, art.height);
  const map = new THREE.CanvasTexture(art);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const inColour = new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0, vertexColors: true });
  const bare = new THREE.MeshStandardMaterial({ color: 0xf1efea, roughness: 0.8, metalness: 0 });
  const mesh = new THREE.Mesh(geometry, inColour);
  mesh.matrixAutoUpdate = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8a86, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-0.6, 1.4, 1.6);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-SHOE_REACH, SHOE_REACH, SHOE_REACH, -SHOE_REACH, 0.1, 20);
  camera.position.set(0, 0, 8);

  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);

  const sheet = () => document.createElement("canvas");
  const coloured = sheet();
  const plain = sheet();
  const shape = sheet();
  const basis = new THREE.Matrix4();
  const shift = new THREE.Matrix4().makeTranslation(0, 0, -middle);
  let drawnFor = "";

  function render(turn: number, tilt: number, size: number) {
    const px = Math.max(16, Math.min(1400, Math.round(size)));
    const key = `${turn.toFixed(4)} ${tilt.toFixed(4)} ${px}`;
    if (key === drawnFor) return;
    drawnFor = key;
    const cosY = Math.cos(turn);
    const sinY = Math.sin(turn);
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    // Where a point of the model lands: along the figure (its length), up it (its height) and across it, then through the figure's own turn and tilt.
    const to = (mx: number, my: number, mz: number) => {
      const x = my;
      const y = -mz;
      const z = mx;
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      return new THREE.Vector3(x1, -(y * cosT - z1 * sinT), y * sinT + z1 * cosT);
    };
    basis.makeBasis(to(1, 0, 0), to(0, 1, 0), to(0, 0, 1));
    mesh.matrix.multiplyMatrices(basis, shift);
    mesh.matrixWorldNeedsUpdate = true;

    renderer.setSize(px, px, false);
    for (const [material, into] of [
      [inColour, coloured],
      [bare, plain],
    ] as const) {
      mesh.material = material;
      renderer.render(scene, camera);
      if (into.width !== px) {
        into.width = px;
        into.height = px;
      }
      const pen = into.getContext("2d");
      if (!pen) continue;
      pen.clearRect(0, 0, px, px);
      pen.drawImage(renderer.domElement, 0, 0);
    }
    if (shape.width !== px) {
      shape.width = px;
      shape.height = px;
    }
    const pen = shape.getContext("2d");
    if (pen) {
      pen.globalCompositeOperation = "source-over";
      pen.clearRect(0, 0, px, px);
      pen.drawImage(plain, 0, 0);
      pen.globalCompositeOperation = "source-in";
      pen.fillStyle = "#0c0c0c";
      pen.fillRect(0, 0, px, px);
    }
  }

  function at(turn: number, tilt: number, along: number, up: number, out: number): [number, number] {
    const x = along * 2 - 1;
    const y = -(low + up * (high - low) - middle);
    const x1 = x * Math.cos(turn) + out * Math.sin(turn);
    const z1 = -x * Math.sin(turn) + out * Math.cos(turn);
    return [x1, y * Math.cos(tilt) - z1 * Math.sin(tilt)];
  }

  return {
    coloured,
    plain,
    shape,
    render,
    at,
    dispose() {
      geometry.dispose();
      map.dispose();
      inColour.dispose();
      bare.dispose();
      renderer.dispose();
    },
  };
}
