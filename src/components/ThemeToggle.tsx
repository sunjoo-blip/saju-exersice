"use client";

/**
 * 라이트/다크 전환 버튼 (오른쪽 아래 고정).
 * - 처음엔 시스템 설정(prefers-color-scheme)을 따름
 * - 누르면 반대 모드로 고정하고 localStorage("theme")에 기억
 * - <html data-theme="light|dark"> 로 globals.css 의 테마 규칙을 켬
 *   (첫 화면 깜빡임은 layout.tsx 의 인라인 스크립트가 막음)
 */

import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const KEY = "theme";
const THEME_COLOR: Record<Theme, string> = { light: "#f4f6f3", dark: "#0e120f" };

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute("content", THEME_COLOR[theme]));
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {}
    if (saved === "light" || saved === "dark") {
      apply(saved);
      setTheme(saved);
    } else {
      setTheme(systemTheme());
    }

    // 사용자가 고르지 않았으면 시스템 설정이 바뀔 때 따라감
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let fixed: string | null = null;
      try {
        fixed = localStorage.getItem(KEY);
      } catch {}
      if (!fixed) setTheme(mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (!theme) return null;

  const next: Theme = theme === "dark" ? "light" : "dark";
  const toggle = () => {
    apply(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    setTheme(next);
  };

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={next === "dark" ? "다크 모드로 바꾸기" : "라이트 모드로 바꾸기"}
      title={next === "dark" ? "다크 모드" : "라이트 모드"}
    >
      {theme === "dark" ? (
        // 지금 다크 → 해 아이콘(라이트로)
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8" />
        </svg>
      ) : (
        // 지금 라이트 → 달 아이콘(다크로)
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        </svg>
      )}
    </button>
  );
}
