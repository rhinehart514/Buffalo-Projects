/**
 * @schema 2.10
 * @input particles: number = 90
 * @input trailLength: number = 28
 * @input step: number = 4
 * @input fieldScale: number = 0.0045
 * @input hueShift: number = 0.4
 */

const W = pencil.width;
const H = pencil.height;
const nodes = [];

const particles = Math.max(1, Math.floor(pencil.input.particles));
const trailLength = Math.max(2, Math.floor(pencil.input.trailLength));
const step = pencil.input.step;
const s = pencil.input.fieldScale;
const hueShift = pencil.input.hueShift;

function angleAt(x, y) {
  return (
    (Math.sin(x * s) * 0.9 +
      Math.cos(y * s * 1.25) * 0.8 +
      Math.sin((x + y) * s * 0.6) * 0.5) *
    Math.PI
  );
}

function hex2(n) {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

nodes.push({
  type: "rectangle",
  x: 0,
  y: 0,
  width: W,
  height: H,
  cornerRadius: 20,
  fill: [
    { type: "color", color: "#000000" },
    {
      type: "gradient",
      gradientType: "radial",
      center: { x: 0.3, y: 0.5 },
      size: { width: 1.4, height: 1.2 },
      colors: [
        { color: "#0B1E3D", position: 0 },
        { color: "#00000000", position: 1 },
      ],
    },
    {
      type: "gradient",
      gradientType: "radial",
      center: { x: 0.85, y: 0.2 },
      size: { width: 0.9, height: 0.9 },
      colors: [
        { color: "#1C2F55", position: 0 },
        { color: "#00000000", position: 1 },
      ],
    },
  ],
});

for (let p = 0; p < particles; p++) {
  let x = Math.random() * W;
  let y = Math.random() * H;

  const tone = Math.random();
  const baseColor =
    tone < hueShift
      ? "#60A5FA"
      : tone < hueShift + 0.25
        ? "#93C5FD"
        : "#3B82F6";

  const segPerChunk = Math.floor(trailLength / 3);
  const chunks = [
    { len: segPerChunk, alpha: 220, width: 1.6 },
    { len: segPerChunk, alpha: 140, width: 1.2 },
    { len: trailLength - 2 * segPerChunk, alpha: 70, width: 1 },
  ];

  for (const chunk of chunks) {
    let d = `M ${x.toFixed(2)} ${y.toFixed(2)}`;
    let drew = false;
    for (let t = 0; t < chunk.len; t++) {
      const ang = angleAt(x, y);
      const nx = x + Math.cos(ang) * step;
      const ny = y + Math.sin(ang) * step;
      d += ` L ${nx.toFixed(2)} ${ny.toFixed(2)}`;
      x = nx;
      y = ny;
      drew = true;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) break;
    }
    if (!drew) break;

    nodes.push({
      type: "path",
      x: 0,
      y: 0,
      width: W,
      height: H,
      viewBox: [0, 0, W, H],
      geometry: d,
      stroke: {
        align: "center",
        thickness: chunk.width,
        fill: baseColor + hex2(chunk.alpha),
        cap: "round",
        join: "round",
      },
    });
  }
}

for (let i = 0; i < 40; i++) {
  const gx = Math.random() * W;
  const gy = Math.random() * H;
  const r = 1 + Math.random() * 2;
  const a = 120 + Math.floor(Math.random() * 100);
  nodes.push({
    type: "ellipse",
    x: gx - r,
    y: gy - r,
    width: r * 2,
    height: r * 2,
    fill: "#DBEAFE" + hex2(a),
    effect: {
      type: "shadow",
      shadowType: "outer",
      offset: { x: 0, y: 0 },
      blur: 8,
      spread: 0,
      color: "#3B82F6B3",
    },
  });
}

return nodes;
