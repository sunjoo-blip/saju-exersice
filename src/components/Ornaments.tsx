// 운동팔자 2027 신년 에디션 · 공통 장식 컴포넌트
// (handoff/components/Ornaments.tsx 기반) 모두 직접 그린 SVG라 외부 에셋 없이 쓸 수 있어요. 색은 tokens.css 변수를 씁니다.
import type { CSSProperties, ReactNode } from "react";

/* ── 네잎클로버 (하트 잎 4장) ─────────────────────────────
   동그라미 4개로 그린 클로버는 환공포증 피드백이 있어 쓰지 않아요. */
const LEAF =
  "M12 12 C10.5 9.5 6.5 8 6.5 5 C6.5 3 8.5 2 10 3 C11 3.6 11.7 4.4 12 5.2 C12.3 4.4 13 3.6 14 3 C15.5 2 17.5 3 17.5 5 C17.5 8 13.5 9.5 12 12 Z";

export function Clover({ size = 16, color = "var(--green-500)", className, style }:
  { size?: number; color?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} style={style}>
      <g fill={color}>
        {[0, 90, 180, 270].map((a) => <path key={a} d={LEAF} transform={`rotate(${a} 12 12)`} />)}
      </g>
    </svg>
  );
}

/* ── 액막이 명태 (위에서 실에 매달려 내려옴) ───────────────
   부모를 position: relative로 두고 style의 top/right로 위치를 잡아요.
   결과 화면: top 56, right 2, 96×210 / 저장 이미지: top 0, right 18, 80×182 */
export function HangingPollock({ width = 96, height = 210, style }:
  { width?: number; height?: number; style?: CSSProperties }) {
  return (
    <svg width={width} height={height} viewBox="0 0 220 480" aria-hidden="true"
      style={{ position: "absolute", transform: "rotate(-5deg)", transformOrigin: "110px 0", ...style }}>
      <path d="M112 0 C108 100 116 220 110 350" fill="none" stroke="var(--pollock-thread)" strokeWidth={5} strokeLinecap="round" />
      <g transform="translate(0 160) rotate(-14 110 220)">
        <path d="M8 220 C32 202 92 198 152 206 L178 208 L208 190 L198 220 L208 250 L178 232 L152 234 C92 242 32 238 8 220 Z"
          fill="var(--pollock-body)" stroke="var(--pollock-line)" strokeWidth={4} strokeLinejoin="round" />
        <path d="M46 206 C53 214 53 228 46 236" fill="none" stroke="var(--pollock-line)" strokeWidth={4} strokeLinecap="round" />
        <path d="M70 214 L130 212 M74 226 L134 226" fill="none" stroke="#C9B27C" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={26} cy={215} r={5.5} fill="#2E2416" />
        {/* 흰 실 매듭 */}
        <ellipse cx={106} cy={220} rx={13} ry={30} fill="none" stroke="#FFFFFF" strokeWidth={12} />
        <ellipse cx={119} cy={220} rx={11} ry={27} fill="none" stroke="#EDEBE3" strokeWidth={11} />
        <path d="M100 196 L112 204 M98 212 L112 220 M98 228 L112 236 M113 198 L124 206 M113 214 L125 222 M113 230 L125 238"
          stroke="#C8C4B6" strokeWidth={2.5} strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* ── 부적 위 매듭 리본 ───────────────────────────────── */
export function Ribbon({ width = 92, style }: { width?: number; style?: CSSProperties }) {
  return (
    <svg width={width} height={(width * 64) / 92} viewBox="0 0 92 64" aria-hidden="true"
      style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", ...style }}>
      <path d="M46 34 C30 6 6 8 10 24 C13 36 32 38 46 34 Z" fill="var(--ribbon-fill)" stroke="var(--seal-red)" strokeWidth={3} strokeLinejoin="round" />
      <path d="M46 34 C62 6 86 8 82 24 C79 36 60 38 46 34 Z" fill="var(--ribbon-fill)" stroke="var(--seal-red)" strokeWidth={3} strokeLinejoin="round" />
      <path d="M42 36 L34 62 M50 36 L58 62" stroke="var(--seal-red)" strokeWidth={4} strokeLinecap="round" />
      <circle cx={46} cy={34} r={7} fill="var(--seal-red)" />
    </svg>
  );
}

/* ── obud 도장 ───────────────────────────────────────
   결과 카드에선 내용 맨 끝 오른쪽 아래 (align-self: flex-end). */
export function ObudSeal({ size = 38, fontSize = 12, className, style }:
  { size?: number; fontSize?: number; className?: string; style?: CSSProperties }) {
  return (
    <div aria-hidden="true" className={className} style={{
      width: size, height: size, border: "2px solid var(--seal-red)", borderRadius: 4, color: "var(--seal-red)",
      fontFamily: "'Jua', sans-serif", fontSize, lineHeight: 1, display: "flex", alignItems: "center",
      justifyContent: "center", transform: "rotate(8deg)", ...style,
    }}>obud</div>
  );
}

/* ── 한지 부적 프레임 (이중 테두리 + 단색 그림자) ─────────
   라이트/다크 모두 한지색 그대로 둬요. */
export function HanjiTalisman({ children, padding = "30px 22px 26px", style }:
  { children: ReactNode; padding?: string; style?: CSSProperties }) {
  return (
    <div style={{ background: "var(--hanji)", borderRadius: 14, padding: 10, boxShadow: "0 10px 0 var(--card-shadow-solid)", ...style }}>
      <div style={{
        border: "3px solid var(--hanji-border)", borderRadius: 8, outline: "1.5px solid var(--hanji-border)", outlineOffset: -9,
        padding, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center",
        color: "var(--hanji-text)", position: "relative",
      }}>{children}</div>
    </div>
  );
}

/* ── 로딩: 동물들이 부적 뒤로 걸어가기 ─────────────────────
   animations.css의 .walk / .bob 필요. 부적은 z-index: 1로 이 행보다 위에. */
const ANIMALS = ["lion", "fox", "bear", "rabbit", "cat", "squirrel", "giraffe", "crane", "dolphin", "turtle"];
export function WalkingAnimals({ top, ground = "var(--card-border)" }: { top?: number; ground?: string }) {
  const row = [...ANIMALS, ...ANIMALS];
  return (
    <div aria-hidden="true" className="ny-walk-row" style={{ position: "absolute", left: 0, right: 0, top, height: 76, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 6, height: 2, background: ground }} />
      <div className="walk" style={{ paddingTop: 6 }}>
        {row.map((a, i) => (
          <img key={i} className="bob" src={`/characters/${a}/idle.png`} alt=""
            style={{ width: 58, height: 58, objectFit: "contain", animationDelay: `-${(i % 4) * 0.15}s` }} />
        ))}
      </div>
    </div>
  );
}

/* ── 랜딩용 명태 부적 (가로로 누운 명태 + 아래 네잎클로버) ── */
export function PollockCharm({ width = 150, style }: { width?: number; style?: CSSProperties }) {
  return (
    <svg width={width} height={(width * 140) / 220} viewBox="0 0 220 140" aria-hidden="true"
      style={{ position: "absolute", transform: "rotate(-16deg)", ...style }}>
      <path d="M8 60 C32 42 92 38 152 46 L178 48 L208 30 L198 60 L208 90 L178 72 L152 74 C92 82 32 78 8 60 Z"
        fill="var(--pollock-body)" stroke="var(--pollock-line)" strokeWidth={3} strokeLinejoin="round" />
      <path d="M46 46 C53 54 53 68 46 76" fill="none" stroke="var(--pollock-line)" strokeWidth={3} strokeLinecap="round" />
      <circle cx={26} cy={55} r={4.5} fill="#2E2416" />
      <ellipse cx={106} cy={60} rx={13} ry={30} fill="none" stroke="#FFFFFF" strokeWidth={11} />
      <ellipse cx={119} cy={60} rx={11} ry={27} fill="none" stroke="#E9E6DC" strokeWidth={10} />
      <path d="M100 36 L112 44 M98 52 L112 60 M98 68 L112 76 M113 38 L124 46 M113 54 L125 62 M113 70 L125 78"
        stroke="#BDB8A8" strokeWidth={2} strokeLinecap="round" />
      <path d="M112 90 L112 112" stroke="#C8A24A" strokeWidth={3} strokeLinecap="round" />
      <g transform="translate(98 104) scale(1.1)" fill="var(--green-500)">
        {[0, 90, 180, 270].map((a) => <path key={a} d={LEAF} transform={`rotate(${a} 12 12)`} />)}
      </g>
    </svg>
  );
}

/* ── 부적 네 귀퉁이 글자 (운·동·부·적) ── */
export function TalismanCorners({ size = 26, inset = 20 }: { size?: number; inset?: number }) {
  const base: CSSProperties = {
    position: "absolute", fontFamily: "'Jua', sans-serif", fontSize: size, lineHeight: 1,
    color: "var(--hanji-border)",
  };
  return (
    <>
      <span aria-hidden="true" style={{ ...base, left: inset, top: inset }}>운</span>
      <span aria-hidden="true" style={{ ...base, right: inset, top: inset }}>동</span>
      <span aria-hidden="true" style={{ ...base, left: inset, bottom: inset }}>부</span>
      <span aria-hidden="true" style={{ ...base, right: inset, bottom: inset }}>적</span>
    </>
  );
}
