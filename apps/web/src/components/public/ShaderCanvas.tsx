"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** A float, or an RGB color as a vec3. */
export type UniformValue = number | Float32Array;
export type Uniforms = Record<string, UniformValue>;

export interface ShaderTexture {
  src: string;
  /** A sharper copy, loaded when the canvas is drawn wider than 1800px. */
  hiDpiSrc?: string;
  /** Mipmapped textures must be power-of-two sized. */
  mipmap?: boolean;
}

/** Below this average frame time (ms) the canvas keeps its resolution. */
const FRAME_BUDGET = 24;

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}";

/** "#2196F3" → [0.13, 0.59, 0.95], the shape a vec3 uniform expects. */
export function hex(color: string): Float32Array {
  const value = Number.parseInt(color.replace("#", ""), 16);
  return new Float32Array([
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  ]);
}

/* The canvas shaders measure everything in CSS pixels. Dividing the fragment
   coordinate by the device pixel ratio keeps those sizes while rendering at
   full resolution. */
function prepare(source: string) {
  return source
    .replace(
      "precision highp float;",
      "precision highp float;\nuniform float u_dpr;",
    )
    .replace(/gl_FragCoord\.xy/g, "(gl_FragCoord.xy / u_dpr)");
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

/**
 * Runs one full-surface fragment shader behind its parent. Draws only while
 * on screen, draws a single still frame under reduced motion, and leaves the
 * parent's background showing if WebGL is unavailable. Decorative.
 */
export function ShaderCanvas({
  load,
  uniforms,
  textures,
  respond,
  stillTime = 0,
  maxDpr = 2,
  minDpr = 1,
  onFrame,
  holdAt = null,
  clock,
  className,
}: {
  /** Lazily imports the shader source so it stays out of the first bundle. */
  load: () => Promise<string>;
  uniforms: Uniforms;
  textures: Record<string, ShaderTexture>;
  /** Uniforms that depend on the drawn size, recomputed on resize. */
  respond?: (width: number, height: number) => Uniforms;
  /** The time drawn when motion is reduced. */
  stillTime?: number;
  /** Pixel density ceiling; a slow device steps down toward minDpr. */
  maxDpr?: number;
  minDpr?: number;
  /** Called after every draw with the shader's clock and the drawn size. */
  onFrame?: (seconds: number, width: number, height: number) => void;
  /** Draw this moment (seconds) instead of the running clock. */
  holdAt?: number | null;
  /** Maps real seconds since the first frame to the shader's seconds. */
  clock?: (seconds: number) => number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settings = useRef({
    uniforms,
    respond,
    stillTime,
    onFrame,
    holdAt,
    clock,
  });
  settings.current = { uniforms, respond, stillTime, onFrame, holdAt, clock };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      return;
    }

    let disposed = false;
    let frame = 0;
    let visible = false;
    let ready = false;
    let started = 0;
    let quality = maxDpr;
    let lastFrame = 0;
    let frameCost = 0;
    let frames = 0;
    let program: WebGLProgram | null = null;
    const locations = new Map<string, WebGLUniformLocation | null>();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const location = (name: string) => {
      if (!program) {
        return null;
      }
      if (!locations.has(name)) {
        locations.set(name, gl.getUniformLocation(program, name));
      }
      return locations.get(name) ?? null;
    };

    const setUniform = (name: string, value: UniformValue) => {
      const at = location(name);
      if (!at) {
        return;
      }
      if (value instanceof Float32Array) {
        gl.uniform3fv(at, value);
      } else {
        gl.uniform1f(at, value);
      }
    };

    const draw = (now: number) => {
      if (!ready || !program) {
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, quality);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const pixelWidth = Math.max(1, Math.round(width * dpr));
      const pixelHeight = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      const current = settings.current;
      for (const [name, value] of Object.entries(current.uniforms)) {
        setUniform(name, value);
      }
      for (const [name, value] of Object.entries(
        current.respond?.(width, height) ?? {},
      )) {
        setUniform(name, value);
      }
      const at = location("u_res");
      if (at) {
        gl.uniform2f(at, pixelWidth / dpr, pixelHeight / dpr);
      }
      setUniform("u_dpr", pixelWidth / width || dpr);
      const elapsed = (now - started) / 1000;
      const seconds =
        current.holdAt ??
        (motion.matches
          ? current.stillTime
          : (current.clock?.(elapsed) ?? elapsed));
      setUniform("u_time", seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      current.onFrame?.(seconds, width, height);
    };

    /* Average the frame time; if this device can't keep up, draw fewer
       pixels rather than drop frames. */
    const measure = (now: number) => {
      const delta = now - lastFrame;
      lastFrame = now;
      if (delta <= 0 || delta > 250) {
        return;
      }
      frameCost = frames === 0 ? delta : frameCost * 0.95 + delta * 0.05;
      frames += 1;
      if (frames > 90 && frameCost > FRAME_BUDGET && quality > minDpr) {
        quality = Math.max(minDpr, quality - 0.25);
        frames = 0;
      }
    };

    const loop = (now: number) => {
      measure(now);
      draw(now);
      if (visible && !motion.matches && !disposed) {
        frame = window.requestAnimationFrame(loop);
      }
    };

    const restart = () => {
      window.cancelAnimationFrame(frame);
      if (!disposed && ready && visible) {
        frame = window.requestAnimationFrame(loop);
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      restart();
    });
    observer.observe(canvas);
    const resize = new ResizeObserver(() => {
      if (motion.matches) {
        draw(performance.now());
      }
    });
    resize.observe(canvas);
    motion.addEventListener("change", restart);

    void (async () => {
      try {
        const source = await load();
        const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
        const fragment = compile(gl, gl.FRAGMENT_SHADER, prepare(source));
        if (disposed || !vertex || !fragment) {
          return;
        }
        program = gl.createProgram();
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          program = null;
          return;
        }
        gl.useProgram(program);

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 3, -1, -1, 3]),
          gl.STATIC_DRAW,
        );
        const attribute = gl.getAttribLocation(program, "a");
        gl.enableVertexAttribArray(attribute);
        gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);

        const entries = Object.entries(textures);
        const images = await Promise.all(
          entries.map(([, texture]) => {
            const drawnWidth =
              canvas.clientWidth *
              Math.min(window.devicePixelRatio || 1, maxDpr);
            const sharp =
              texture.hiDpiSrc &&
              drawnWidth > 1800 &&
              Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) >= 4096;
            return loadImage(
              sharp ? (texture.hiDpiSrc ?? texture.src) : texture.src,
            );
          }),
        );
        if (disposed) {
          return;
        }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        entries.forEach(([name, texture], unit) => {
          const image = images[unit];
          if (!image) {
            return;
          }
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGB,
            gl.RGB,
            gl.UNSIGNED_BYTE,
            image,
          );
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          if (texture.mipmap) {
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(
              gl.TEXTURE_2D,
              gl.TEXTURE_MIN_FILTER,
              gl.LINEAR_MIPMAP_LINEAR,
            );
          } else {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          }
          const at = location(name);
          if (at) {
            gl.uniform1i(at, unit);
          }
        });

        ready = true;
        started = performance.now();
        canvas.dataset["ready"] = "";
        draw(started);
        restart();
      } catch {
        // A failed texture or shader leaves the section's plain background.
      }
    })();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", restart);
      // Give the context back only once the canvas has left the page. In
      // development React runs this cleanup and then the effect again on the
      // same canvas; a context lost here could never draw again.
      if (!canvas.isConnected) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
    // The shader, textures, and pixel cap are fixed for a canvas's lifetime;
    // uniforms are read through a ref every frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 size-full opacity-0 transition-opacity duration-700 data-[ready]:opacity-100",
        className,
      )}
    />
  );
}
