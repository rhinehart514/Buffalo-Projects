/** The browser parts the sky draws with, which jsdom has none of. */
import { vi } from "vitest";

/** Every buffer the sky sent to be drawn: eight numbers a dot. */
export interface Drawn {
  frames: Float32Array[];
  dots: number;
}

const nothing = () => undefined;

/** A pen that says every point it is asked about is inside the shape. */
const pen = {
  translate: nothing,
  fill: nothing,
  fillRect: nothing,
  fillText: nothing,
  beginPath: nothing,
  arc: nothing,
  roundRect: nothing,
  drawImage: nothing,
  measureText: () => ({ width: 100 }),
  getImageData: (_x: number, _y: number, w: number, h: number) => ({
    data: new Uint8ClampedArray(w * h * 4).fill(255),
  }),
};

const graphics = (drawn: Drawn) => ({
  createProgram: () => ({}),
  createShader: () => ({}),
  shaderSource: nothing,
  compileShader: nothing,
  attachShader: nothing,
  linkProgram: nothing,
  useProgram: nothing,
  createBuffer: () => ({}),
  bindBuffer: nothing,
  bufferData: nothing,
  getAttribLocation: () => 0,
  enableVertexAttribArray: nothing,
  vertexAttribPointer: nothing,
  getUniformLocation: () => ({}),
  enable: nothing,
  blendFunc: nothing,
  viewport: nothing,
  clearColor: nothing,
  clear: nothing,
  uniform1f: nothing,
  uniform2f: nothing,
  bufferSubData: (_to: number, _at: number, of: Float32Array) => {
    drawn.frames.push(of.slice());
  },
  drawArrays: (_how: number, _from: number, n: number) => {
    drawn.dots = n;
  },
});

export function canvasStandsIn(withGl = false): Drawn {
  const drawn: Drawn = { frames: [], dots: 0 };
  const gl = withGl ? graphics(drawn) : null;
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    // SAFETY: the sky asks for these two kinds and calls only what is above.
    ((kind: string) =>
      kind === "2d"
        ? pen
        : gl) as typeof HTMLCanvasElement.prototype.getContext,
  );
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: () => Promise.resolve([]) },
  });
  HTMLCanvasElement.prototype.setPointerCapture = nothing;
  Element.prototype.scrollIntoView = nothing;
  return drawn;
}
