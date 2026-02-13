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
      const glow = mainRef.current?.querySelector(".hero-glow");
      if (glow) {
        gsap.fromTo(
          glow,
          { opacity: 0 },
          { opacity: 1, duration: 3, ease: "power2.out" },
        );
      }

      const els = mainRef.current?.querySelectorAll(".hero-stagger");
      if (els?.length) {
        gsap.fromTo(
          els,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 1.2,
            stagger: 0.15,
            ease: "power3.out",
            delay: 0.5,
          },
        );
      }

      // Slow rotation on the mesh
      const mesh = mainRef.current?.querySelector(".mesh-rotate");
      if (mesh) {
        gsap.to(mesh, {
          rotation: 360,
          duration: 120,
          ease: "none",
          repeat: -1,
        });
      }

      // Float orbs
      gsap.utils.toArray<HTMLElement>(".float-orb").forEach((el, i) => {
        gsap.to(el, {
          y: i % 2 === 0 ? -30 : 30,
          x: i % 3 === 0 ? 20 : -15,
          duration: 10 + i * 4,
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
      {/* Mesh gradient background */}
      <div className="hero-glow pointer-events-none absolute inset-0 opacity-0">
        <div className="mesh-rotate absolute left-1/2 top-1/2 h-[140vh] w-[140vh] -translate-x-1/2 -translate-y-1/2">
          <div className="float-orb absolute left-[10%] top-[20%] h-[45%] w-[45%] rounded-full bg-[#3B82F6]/25 blur-[120px]" />
          <div className="float-orb absolute right-[10%] top-[15%] h-[35%] w-[35%] rounded-full bg-[#A855F7]/20 blur-[100px]" />
          <div className="float-orb absolute bottom-[15%] left-[25%] h-[40%] w-[40%] rounded-full bg-[#EC4899]/15 blur-[110px]" />
          <div className="float-orb absolute bottom-[25%] right-[20%] h-[30%] w-[30%] rounded-full bg-[#06B6D4]/18 blur-[100px]" />
          <div className="float-orb absolute left-[40%] top-[40%] h-[35%] w-[35%] rounded-full bg-[#10B981]/12 blur-[90px]" />
          <div className="float-orb absolute right-[35%] top-[10%] h-[25%] w-[25%] rounded-full bg-[#F59E0B]/10 blur-[80px]" />
        </div>
      </div>

      {/* Noise texture overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          backgroundRepeat: "repeat",
          backgroundSize: "128px 128px",
        }}
      />

      {/* Content */}
      <div className="relative text-center">
        <h1 className="hero-stagger text-[clamp(3.5rem,10vw,9rem)] font-bold leading-[0.95] tracking-tight opacity-0">
          Buffalo
          <br />
          Projects
        </h1>
        <p className="hero-stagger mx-auto mt-8 max-w-lg text-lg leading-relaxed text-white/60 opacity-0">
          A free 10-week builder program.
          <br />
          Ship fast. Learn distribution. Present at Demo Day.
        </p>
        <div className="hero-stagger mt-12 flex flex-col items-center gap-5 opacity-0">
          <Link
            href="/apply"
            className="rounded-full bg-white px-10 py-4 text-sm font-semibold text-black transition-all hover:scale-[1.02] hover:shadow-[0_0_50px_rgba(59,130,246,0.3)]"
          >
            Apply now
          </Link>
          <p className="text-sm text-white/30">
            Spring 2026 · Buffalo, NY
          </p>
        </div>
      </div>
    </div>
  );
}
