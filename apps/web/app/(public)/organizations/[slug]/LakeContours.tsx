"use client";

import { useEffect, useRef } from "react";

const VERTEX = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// Slow fbm contour lines: Buffalo sits on the lake, so the record does too.
// With derivatives the lines stay one hairline wide on flat ground too.
const fragmentSource = (derivatives: boolean) => `
${derivatives ? "#extension GL_OES_standard_derivatives : enable" : ""}
precision mediump float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_field;
uniform vec3 u_line;
uniform float u_scale;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = gl_FragCoord.xy / (640.0 * u_scale);
  float t = u_time * 0.04;
  float h = fbm(uv * 1.6 + vec2(t, t * 0.4)) + 0.35 * uv.y;
  float bands = h * 32.0;
  ${
    derivatives
      ? `float d = abs(fract(bands - 0.5) - 0.5) / max(fwidth(bands), 1e-4);
  float line = 1.0 - smoothstep(0.0, u_scale, d);`
      : "float line = smoothstep(0.43, 0.485, abs(fract(bands) - 0.5));"
  }
  gl_FragColor = vec4(mix(u_field, u_line, line), 1.0);
}
`;

/** Reads a resolved CSS color (sRGB function or `color(srgb …)`) as 0–1 channels. */
function channels(value: string): [number, number, number] | null {
  const numbers = value.match(/[\d.]+/gu)?.map(Number) ?? [];
  if (numbers.length < 3) {
    return null;
  }
  const [r = 0, g = 0, b = 0] = numbers;
  const scale = value.startsWith("color(") ? 1 : 255;
  return [r / scale, g / scale, b / scale];
}

function compile(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/**
 * Drifting lake contours behind the organization hero. Draws one still frame
 * under reduced motion and pauses while offscreen or in a hidden tab. Colors
 * come from the canvas's own CSS `color` and `background-color`.
 */
export function LakeContours({ className }: { readonly className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!("WebGLRenderingContext" in window)) {
      return;
    }
    const gl = canvas?.getContext("webgl", {
      antialias: false,
      premultipliedAlpha: false,
    });
    if (!canvas || !gl) {
      return;
    }
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(
      gl,
      gl.FRAGMENT_SHADER,
      fragmentSource(gl.getExtension("OES_standard_derivatives") !== null),
    );
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const style = window.getComputedStyle(canvas);
    const field = channels(style.backgroundColor) ?? [0.98, 0.976, 0.965];
    const line = channels(style.color) ?? [0.81, 0.886, 0.92];
    gl.uniform3f(uniform("u_field"), ...field);
    gl.uniform3f(uniform("u_line"), ...line);

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let visible = true;
    let frame = 0;
    const start = performance.now();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniform("u_resolution"), canvas.width, canvas.height);
      gl.uniform1f(uniform("u_scale"), ratio);
    };
    const draw = (now: number) => {
      gl.uniform1f(uniform("u_time"), (now - start) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const loop = (now: number) => {
      draw(now);
      frame =
        visible && !document.hidden ? window.requestAnimationFrame(loop) : 0;
    };
    const resume = () => {
      if (!reduceMotion && visible && !document.hidden && frame === 0) {
        frame = window.requestAnimationFrame(loop);
      }
    };

    resize();
    draw(start);
    canvas.dataset["ready"] = "true";
    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    resizeObserver.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      resume();
    });
    intersection.observe(canvas);
    document.addEventListener("visibilitychange", resume);
    resume();

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
