/**
 * Star Trails
 * Component by @ham7a311 on 21st.dev: https://21st.dev/@ham7a311/components/star-trails
 * License: MIT. Copyright (c) ham7a311.
 * Source: uploaded file STAR TRAILS ALL FILES.txt and Star Trails AGENT PROMPT.txt.
 * The component code below is kept as provided, with small local performance
 * changes: fewer stars and a lower pixel ratio on narrow screens, pointer
 * tracking on the window, and the loop sleeps while the canvas is off screen.
 * Full notice in THIRD_PARTY_NOTICES.md.
 */
"use client";
import { useEffect, useRef } from "react";

type Props = { hue?: number; count?: number; className?: string };
type Star = { r: number; a: number; s: number; h: number };

export function StarTrails({ hue = 215, count = 420, className = "" }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = cv.current!,
      box = wrap.current!,
      ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let w = 0,
      h = 0,
      raf = 0,
      visible = true,
      ang = 0;
    let cx = 0.5,
      cy = 0.42,
      tx = 0.5,
      ty = 0.42;
    let stars: Star[] = [];
    const spawn = (length: number) => {
      stars = Array.from({ length }, () => ({
        r: Math.pow(Math.random(), 0.75),
        a: Math.random() * 6.283,
        s: 0.25 + Math.random() * 1.1,
        h: hue + (Math.random() - 0.5) * 70,
      }));
    };
    const plot = (step: number) => {
      const R = Math.hypot(w, h) * 0.9;
      for (const s of stars) {
        const a0 = s.a + ang,
          a1 = a0 + step;
        const x0 = cx * w + Math.cos(a0) * s.r * R,
          y0 = cy * h + Math.sin(a0) * s.r * R;
        const x1 = cx * w + Math.cos(a1) * s.r * R,
          y1 = cy * h + Math.sin(a1) * s.r * R;
        ctx.strokeStyle = `hsla(${s.h},70%,${72 + s.s * 10}%,${0.5 + s.s * 0.3})`;
        ctx.lineWidth = s.s;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ang += step;
    };
    const resize = () => {
      const narrow = box.clientWidth < 700;
      const dpr = Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 2);
      const activeCount = narrow ? Math.min(count, 150) : count;
      w = box.clientWidth;
      h = box.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#03050b";
      ctx.fillRect(0, 0, w, h);
      spawn(activeCount);
      ang = 0;
      const pre = reduce ? 700 : 160;
      for (let i = 0; i < pre; i++) plot(0.0035);
    };
    const draw = () => {
      raf = 0;
      if (!visible) return;
      cx += (tx - cx) * 0.05;
      cy += (ty - cy) * 0.05;
      ctx.fillStyle = "rgba(3,5,11,0.012)";
      ctx.fillRect(0, 0, w, h);
      plot(0.0016);
      raf = requestAnimationFrame(draw);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduce && !raf) raf = requestAnimationFrame(draw);
    });
    io.observe(box);
    const mv = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      tx = 0.5 + ((e.clientX - r.left) / r.width - 0.5) * 0.5;
      ty = 0.42 + ((e.clientY - r.top) / r.height - 0.5) * 0.4;
    };
    window.addEventListener("pointermove", mv, { passive: true });
    if (!reduce) raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", mv);
    };
  }, [hue, count]);

  return (
    <div
      ref={wrap}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 240,
        background: "#03050b",
      }}
    >
      <canvas
        ref={cv}
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}

export default StarTrails;
