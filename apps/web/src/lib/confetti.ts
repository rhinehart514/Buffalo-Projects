/**
 * Confetti effects using canvas-confetti library.
 * Replaces the DOM-based particle system with GPU-accelerated canvas.
 */

import confetti from "canvas-confetti";

import { COLOR_PRIMITIVES } from "@/tokens";

const CONFETTI_COLORS = [
  COLOR_PRIMITIVES.neutral[700],
  COLOR_PRIMITIVES.green[500],
  COLOR_PRIMITIVES.amber[500],
  COLOR_PRIMITIVES.red[500],
  COLOR_PRIMITIVES.neutral[600],
];

export function fireConfetti() {
  const duration = 2500;
  const end = Date.now() + duration;

  const frame = () => {
    void confetti({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.6 },
      colors: CONFETTI_COLORS,
    });
    void confetti({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.6 },
      colors: CONFETTI_COLORS,
    });

    if (Date.now() < end) {
      window.requestAnimationFrame(frame);
    }
  };

  frame();
}

export function fireBurst() {
  void confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.6 },
    colors: CONFETTI_COLORS,
  });
}
