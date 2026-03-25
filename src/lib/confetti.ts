/**
 * Lightweight confetti animation — zero dependencies.
 * Creates DOM particles with CSS keyframe animations, cleans up after itself.
 */

const CONFETTI_COLORS = [
  "#3b82f6", // blue-500
  "#10b981", // emerald-500
  "#f59e0b", // amber-500
  "#ec4899", // pink-500
  "#8b5cf6", // violet-500
];

const PARTICLE_COUNT = 60;
const DURATION_MS = 2800;

let styleInjected = false;

function injectStyles() {
  if (styleInjected) {
    return;
  }
  const style = document.createElement("style");
  style.textContent = `
    @keyframes buffalo-confetti-fall {
      0% {
        transform: translateY(0) rotate(0deg) scale(1);
        opacity: 1;
      }
      20% {
        opacity: 1;
      }
      100% {
        transform: translateY(100vh) rotate(720deg) scale(0.3);
        opacity: 0;
      }
    }
    @keyframes buffalo-confetti-drift {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(15px); }
      75% { transform: translateX(-15px); }
    }
  `;
  document.head.appendChild(style);
  styleInjected = true;
}

export function fireConfetti() {
  injectStyles();

  const container = document.createElement("div");
  container.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(container);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const particle = document.createElement("div");
    const color =
      CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    const x = Math.random() * 100;
    const delay = Math.random() * 0.6;
    const size = 6 + Math.random() * 6;
    const isCircle = Math.random() > 0.5;

    particle.style.cssText = `
      position:absolute;
      top:-12px;
      left:${x}%;
      width:${size}px;
      height:${isCircle ? size : size * 0.6}px;
      background:${color};
      border-radius:${isCircle ? "50%" : "2px"};
      opacity:0;
      animation:
        buffalo-confetti-fall ${1.8 + Math.random() * 1.2}s ${delay}s ease-out forwards,
        buffalo-confetti-drift ${0.8 + Math.random() * 0.6}s ${delay}s ease-in-out infinite;
    `;
    container.appendChild(particle);
  }

  setTimeout(() => container.remove(), DURATION_MS + 200);
}
