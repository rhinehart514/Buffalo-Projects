"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef } from "react";

export function HomeScreen() {
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mainRef.current) {
      return;
    }
    const ctx = gsap.context(() => {
      // Aurora fade in
      const glow = mainRef.current?.querySelector(".hero-glow");
      if (glow) {
        gsap.fromTo(
          glow,
          { opacity: 0, scale: 0.85 },
          { opacity: 1, scale: 1, duration: 2.5, ease: "power2.out" },
        );
      }

      // Stagger content
      const els = mainRef.current?.querySelectorAll(".hero-stagger");
      if (els?.length) {
        gsap.fromTo(
          els,
          { opacity: 0, y: 15 },
          {
            opacity: 1,
            y: 0,
            duration: 1.2,
            stagger: 0.15,
            ease: "power3.out",
            delay: 0.4,
          },
        );
      }

      // Slow orb float
      gsap.utils.toArray<HTMLElement>(".float-orb").forEach((el, i) => {
        gsap.to(el, {
          y: i % 2 === 0 ? -25 : 25,
          x: i % 2 === 0 ? 15 : -15,
          duration: 8 + i * 3,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      });
    }, mainRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={mainRef}
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-black px-6 text-white selection:bg-[#3B82F6]/30"
    >
      {/* Aurora */}
      <div className="hero-glow pointer-events-none absolute inset-0 opacity-0">
        <div className="float-orb absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-[60%] -translate-y-[55%] rounded-full bg-[#3B82F6]/[0.15] blur-[180px]" />
        <div className="float-orb absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-[30%] -translate-y-[45%] rounded-full bg-[#6366F1]/[0.12] blur-[150px]" />
        <div className="float-orb absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-[70%] -translate-y-[30%] rounded-full bg-[#818CF8]/[0.08] blur-[120px]" />
      </div>

      {/* Content */}
      <div className="relative text-center">
        <h1 className="hero-stagger text-[clamp(3.5rem,10vw,9rem)] font-semibold leading-[1] tracking-tight opacity-0">
          Buffalo Projects
        </h1>
        <p className="hero-stagger mx-auto mt-6 max-w-md text-lg text-white/40 opacity-0">
          A free 10-week builder program. Ship fast. Learn distribution. Present at Demo Day.
        </p>
        <div className="hero-stagger mt-10 flex flex-col items-center gap-4 opacity-0">
          <Link
            href="/apply"
            className="rounded-full bg-white px-8 py-3.5 text-sm font-medium text-black transition-all hover:shadow-[0_0_40px_rgba(59,130,246,0.25)]"
          >
            Apply now
          </Link>
          <p className="text-xs text-white/20">
            Spring 2026 · Buffalo, NY
          </p>
        </div>
      </div>
    </div>
  );
}
