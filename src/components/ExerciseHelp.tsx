"use client";

import { useEffect, useRef, useState } from "react";
import { EXERCISE_DESC, type Exercise } from "@/lib/exercise/catalog";

/**
 * 운동명 옆 "?" 버튼 — 데스크톱은 hover/포커스, 모바일은 탭으로 짧은 설명 말풍선을 띄움.
 * 설명이 없는 운동이면 아무것도 렌더하지 않음.
 */
export default function ExerciseHelp({ name, align = "center" }: { name: string; align?: "center" | "left" }) {
  const desc = EXERCISE_DESC[name as Exercise];
  const [open, setOpen] = useState(false);
  // 버튼을 눌러 닫았을 때, 마우스가 아직 위에 있어도 hover 로 다시 뜨지 않게 막음 (마우스가 나가면 해제)
  const [muted, setMuted] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  if (!desc) return null;
  return (
    <span
      ref={ref}
      className={`ex-help ex-help-${align}${open ? " is-open" : ""}${muted ? " is-muted" : ""}`}
      onMouseLeave={() => {
        setMuted(false);
        // 마우스 환경에선 버튼에서 벗어나면 닫힘 (모바일은 바깥 탭으로 닫힘)
        if (window.matchMedia("(hover: hover)").matches) setOpen(false);
      }}
    >
      <button
        type="button"
        className="ex-help-btn"
        aria-label={`${name}는 어떤 운동인가요?`}
        aria-expanded={open}
        onClick={() => {
          setMuted(open);
          setOpen(!open);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            setMuted(true);
          }
        }}
      >
        ?
      </button>
      <span role="tooltip" className="ex-help-pop">
        {desc}
      </span>
    </span>
  );
}
