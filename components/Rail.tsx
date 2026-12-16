"use client";
import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
export default function Rail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => {
    const el = ref.current; if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * Math.min(680, el.clientWidth * 0.85), behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <div className="rail-wrap">
      <button className="rail-btn left" aria-label="Scroll products back" onClick={() => scroll(-1)}><ChevronLeft size={22} /></button>
      <div className="rail" ref={ref} tabIndex={0} aria-label="Product carousel">{children}</div>
      <button className="rail-btn right" aria-label="Scroll products forward" onClick={() => scroll(1)}><ChevronRight size={22} /></button>
    </div>
  );
}
