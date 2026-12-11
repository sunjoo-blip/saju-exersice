"use client";

import { useEffect, useRef, useState } from "react";

/** 운동사주 전용 오붓패스 할인 쿠폰 — 손가락(마우스)으로 긁으면 코드가 나와요 */
export const PASS_COUPON = {
  title: "오붓이 준비한 새해 선물",
  code: "W6X56MZ8PL",
  until: "2027.01.31",
};

// 오붓패스 소개/구매 페이지 (NEXT_PUBLIC_OBUD_PASS_URL 로 덮어쓸 수 있음)
const PASS_URL = process.env.NEXT_PUBLIC_OBUD_PASS_URL || "https://www.obud.co/obud-pass";

function passUrl() {
  const u = new URL(PASS_URL);
  u.searchParams.set("utm_source", "saju_exercise");
  u.searchParams.set("utm_medium", "referral");
  u.searchParams.set("utm_campaign", "obud_dobby");
  u.searchParams.set("utm_content", "pass_coupon");
  return u.toString();
}

const REVEAL_AT = 0.7; // 이만큼 긁히면 나머지를 벗겨줌

export default function PassCoupon({ locked, onUnlock }: { locked: boolean; onUnlock: () => void }) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);

  // 긁는 은박 그리기 (글꼴이 늦게 붙으면 한 번 더)
  useEffect(() => {
    if (revealed || locked) return;
    paint();
    let alive = true;
    document.fonts?.ready.then(() => alive && moves.current === 0 && paint());
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, locked]);

  function paint() {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = c.getBoundingClientRect();
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const g = c.getContext("2d");
    if (!g) return;
    g.scale(dpr, dpr);
    g.fillStyle = "#C3CAC0";
    g.fillRect(0, 0, width, height);
    g.strokeStyle = "rgba(255,255,255,.35)";
    g.lineWidth = 3;
    for (let x = -height; x < width; x += 12) {
      g.beginPath();
      g.moveTo(x, height);
      g.lineTo(x + height, 0);
      g.stroke();
    }
    g.fillStyle = "#3F4A40";
    g.font = '17px "Jua", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("무슨 선물일까? 긁어보세요", width / 2, height / 2);
  }

  function reveal() {
    // 남은 은박은 스르륵 사라지게. 저장 안 함: 들어올 때마다 새로 긁기
    const c = canvasRef.current;
    if (!c) return setRevealed(true);
    drawing.current = false;
    c.style.pointerEvents = "none";
    c.style.transition = "opacity .45s ease";
    c.style.opacity = "0";
    setTimeout(() => setRevealed(true), 450);
  }

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function scratch(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current;
    const g = c?.getContext("2d");
    if (!c || !g || !drawing.current) return;
    const p = point(e);
    g.globalCompositeOperation = "destination-out";
    g.strokeStyle = "#000"; // 불투명 펜이어야 한 번에 깨끗이 지워짐
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 22;
    g.beginPath();
    const from = last.current ?? p;
    g.moveTo(from.x, from.y);
    g.lineTo(p.x, p.y);
    g.stroke();
    last.current = p;
    // 가끔씩만 긁힌 비율을 재서 넘으면 다 벗김
    if (++moves.current % 6 === 0) checkCleared();
  }

  function checkCleared() {
    const c = canvasRef.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const data = g.getImageData(0, 0, c.width, c.height).data;
    let clear = 0;
    let n = 0;
    for (let i = 3; i < data.length; i += 4 * 16) {
      n++;
      if (data[i] < 40) clear++;
    }
    if (n && clear / n > REVEAL_AT) reveal();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(PASS_COUPON.code);
    } catch {
      const t = document.createElement("textarea");
      t.value = PASS_COUPON.code;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="pass-coupon" aria-label={PASS_COUPON.title}>
      <div className="pc-top">
        <h3>
          오붓이 준비한 <em>새해 선물</em>
        </h3>
        <p>
          27년 운동, 오붓이 같이 시작할게요.
          <br />
          끝까지 긁으면 선물이 나와요.
        </p>
      </div>
      <div className="pc-cut" aria-hidden />
      <div className="pc-bottom">
        <div className="pc-scratch">
          <div className="pc-code">
            <div>
              <span>
                오붓패스 <em>1만원 할인</em> 코드
              </span>
              <b>{locked ? "••••••••••" : PASS_COUPON.code}</b>
              <small className="pc-how">오붓패스 결제 시 코드 입력</small>
            </div>
            {revealed && !locked && (
              <button type="button" className="pc-copy" onClick={copy}>
                {copied ? "복사됨" : "복사"}
              </button>
            )}
          </div>
          {locked ? (
            <button type="button" className="pc-cover pc-locked" onClick={onUnlock}>
              로그인 후 긁을 수 있어요
            </button>
          ) : (
            !revealed && (
              <canvas
                ref={canvasRef}
                className="pc-cover"
                aria-label="긁어서 선물 확인하기"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && reveal()}
                onPointerDown={(e) => {
                  drawing.current = true;
                  last.current = point(e);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scratch(e);
                }}
                onPointerMove={scratch}
                onPointerUp={() => {
                  drawing.current = false;
                  last.current = null;
                  checkCleared();
                }}
                onPointerCancel={() => (drawing.current = false)}
              />
            )
          )}
        </div>
        {/* 다 긁어야 나타남 */}
        {revealed && !locked && (
          <a className="btn btn-primary pc-go" href={passUrl()} target="_blank" rel="noopener noreferrer">
            오붓패스 보러가기
          </a>
        )}
      </div>
    </section>
  );
}

/** TOP3 아래 예고 띠: 끝까지 스크롤하게 */
export function PassCouponTeaser() {
  return (
    <button
      type="button"
      className="pc-teaser"
      onClick={() => document.querySelector(".pass-coupon")?.scrollIntoView({ behavior: "smooth", block: "center" })}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4Z" fill="none" stroke="#C9952A" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M14 6v12" stroke="#C9952A" strokeWidth="1.6" strokeDasharray="2 2" />
      </svg>
    </button>
  );
}
