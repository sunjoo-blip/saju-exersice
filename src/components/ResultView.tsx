"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import type { Recommendation } from "@/lib/ai/schema";
import type { SajuSuccess } from "@/lib/types";
import { OHAENG_META, type Ohaeng } from "@/lib/saju/constants";
import { EXERCISE_EMOJI, OHAENG_FILL_HINT } from "@/lib/exercise/catalog";
import { fillTargets } from "@/lib/exercise/pick";
import OhaengBars from "./OhaengBars";
import PlaceCTA from "./PlaceCTA";
import Character, { hasScene } from "./Character";
import { exerciseRarity, iljuNumber } from "@/lib/saju/iljuTypes";

/** 공유 링크 — 환경변수가 없으면 현재 접속 도메인 사용 (localhost 링크가 공유되던 문제 방지) */
function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
}

/**
 * 결과지 블러 게이트 on/off. NEXT_PUBLIC_RESULT_GATE=off 면 처음부터 전체 공개.
 * ⚠️ 지금은 화면에서만 가리는 방식이라 응답 데이터에는 전체 결과가 들어 있습니다.
 *    로그인 연동 시 2·1위/상세는 서버에서 로그인 후에만 내려주도록 바꿔야 합니다.
 */
const RESULT_GATE_ON = process.env.NEXT_PUBLIC_RESULT_GATE !== "off";

/** 잠긴 섹션: 내용 대신 흐린 자리표시 문구를 보여줌 (실제 내용은 렌더하지 않음) */
function Locked({
  locked,
  placeholder,
  children,
}: {
  locked: boolean;
  placeholder: string;
  children: React.ReactNode;
}) {
  if (!locked) return <>{children}</>;
  return (
    <p className="locked-blur" aria-hidden>
      {placeholder}
    </p>
  );
}

const OHAENG_WORD: Record<Ohaeng, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const OHAENG_DOT: Record<Ohaeng, string> = {
  목: "#6f9e6a",
  화: "#d9794a",
  토: "#c9a24a",
  금: "#9a9a92",
  수: "#5f86bf",
};

/** 섹션 머리: 01 나랑 잘 맞는 운동 TOP 3 */
function SecHead({ num, label, locked }: { num: string; label: string; locked?: boolean }) {
  return (
    <p className="section-label">
      <span className="sec-num">{num}</span>
      {label}
      {locked && <span className="sec-lock">🔒 로그인 후 공개</span>}
    </p>
  );
}

/** AI 해석이 오기 전 자리표시 */
function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton-group" aria-busy="true">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{ width: i === lines - 1 ? "60%" : "100%" }}
        />
      ))}
    </div>
  );
}

export default function ResultView({
  base,
  rec,
  recError,
  initialUnlocked = false,
}: {
  base: SajuSuccess;
  rec: Recommendation | null;
  recError: string | null;
  /** obud 로그인 후 복귀한 경우 true — 처음부터 잠금이 풀린 상태로 렌더 */
  initialUnlocked?: boolean;
}) {
  const { saju } = base;
  const recos = rec?.recommendations ?? [];
  const cardRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [unlocked] = useState(initialUnlocked);
  const dominant = saju.ohaeng.dominant;
  const isMissing = saju.ohaeng.missing.length > 0;
  // 비어 있는 오행이 있으면 그걸 전부, 골고루면 가장 강한 오행의 상생 1개 (예: 금 → 수)
  const targets = fillTargets(saju.ohaeng);

  async function renderCard(): Promise<string> {
    return toPng(cardRef.current!, { pixelRatio: 2, cacheBust: true });
  }

  async function saveImage() {
    if (!cardRef.current || !rec) return;
    setSaving(true);
    try {
      const link = document.createElement("a");
      link.download = `운동팔자_${rec.typeName}.png`;
      link.href = await renderCard();
      link.click();
    } catch {
      alert("이미지 저장에 실패했어요. 화면을 캡처해 저장해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  /**
   * 모바일: OS 공유 시트(카카오톡·인스타 스토리 등)로 결과 이미지 + 링크 공유.
   * 공유 시트가 없는 환경(데스크톱 등)에선 링크 복사로 대체.
   */
  async function share() {
    if (!rec || !cardRef.current) return;
    const text = `${rec.shareText}\n${siteUrl()}`;
    setSharing(true);
    try {
      if (navigator.share) {
        try {
          const blob = await (await fetch(await renderCard())).blob();
          const file = new File([blob], "unwoonpalja.png", { type: "image/png" });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], text });
            return;
          }
        } catch (e) {
          if ((e as Error).name === "AbortError") return; // 사용자가 공유 취소
        }
        await navigator.share({ text, url: siteUrl() });
        return;
      }
      await copyLink();
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copyLink();
    } finally {
      setSharing(false);
    }
  }

  async function copyLink() {
    if (!rec) return;
    try {
      await navigator.clipboard.writeText(`${rec.shareText}\n${siteUrl()}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert("복사에 실패했어요. 주소창의 링크를 복사해 주세요.");
    }
  }

  function shareToX() {
    if (!rec) return;
    // 공유 텍스트: 결과 유형 + 서비스 URL (개인 생년월일/생시 미포함 — 명세 F6/4)
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      rec.shareText,
    )}&url=${encodeURIComponent(siteUrl())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // 페르소나 카드 정보
  const day = saju.pillars.day;
  const ilju = `${day.gan}${day.jiji}`;
  const personaNo = iljuNumber(ilju);
  const ganO = day.ganOhaeng as Ohaeng;
  const jiO = day.jijiOhaeng as Ohaeng;
  const [ganH = "", jiH = ""] = Array.from(day.ganjiHanja);
  const whyText = `${day.gan}${ganO}(${ganH})의 ${OHAENG_WORD[ganO]} 기운 + ${day.jiji}${jiO}(${jiH})의 ${OHAENG_WORD[jiO]} 기운`;

  // 카운트다운 순서: 3위 → 2위 → 1위 (AI 응답은 1위부터 오므로 뒤집어서 표시)
  const countdown = recos.map((r, i) => ({ ...r, rank: i + 1 })).reverse();
  // 블러 게이트: 3위만 공개, 2위·1위와 이후 섹션은 잠금 해제 후 공개
  const locked = RESULT_GATE_ON && !unlocked;

  /**
   * 잠금 해제 = 오붓 카카오 로그인으로 보냄.
   * 로그인을 마치면 obud 가 ?unlocked=1 마커를 달아 이 페이지로 돌려보내고,
   * page.tsx 가 저장해 둔 결과를 복원하면서 initialUnlocked=true 로 다시 렌더한다.
   * (결과 상태는 ephemeral 이라 리다이렉트 전에 sessionStorage 에 저장됨 — page.tsx 참고)
   */
  function unlock() {
    const obudUrl = process.env.NEXT_PUBLIC_OBUD_URL || "https://www.obud.co";
    const returnUrl = `${window.location.origin}/?unlocked=1`;
    window.location.href = `${obudUrl}/login?redirectUrl=${encodeURIComponent(returnUrl)}`;
  }

  return (
    <div>
      {recError && (
        <div className="notice" style={{ marginBottom: 16 }}>
          해석을 불러오지 못했어요: {recError}
        </div>
      )}

      {/* ===== 1. 인트로 — 페르소나 카드 ===== */}
      <div className="persona">
        <div className="persona-top">
          <b className="persona-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/obud-logo.png" alt="" width={22} height={22} />
            <span className="persona-wordmark">obud</span>
            <span className="persona-brand-sub">· 운동팔자</span>
          </b>
          <span>PERSONA NO.{String(personaNo).padStart(2, "0")}</span>
        </div>
        <div className="persona-tag">
          <i style={{ background: OHAENG_DOT[ganO] }} />
          {ilju}일주
          {recos[0] && (locked ? <span className="persona-tag-lock"> · 🔒 ???</span> : ` · ${recos[0].name}`)}
        </div>
        {rec ? (
          <>
            <p className="persona-title">{rec.typeName}</p>
            <p className="persona-sub">{rec.oneLiner}</p>
          </>
        ) : (
          !recError && (
            <div style={{ marginTop: 12 }}>
              <Skeleton lines={2} />
            </div>
          )
        )}
        {rec?.character && (
          <div className="persona-art pedestal">
            {/* 인트로는 기본 포즈 — 1위 운동 장면은 TOP3 의 1위 카드에서 공개 */}
            <Character name={rec.character} size={240} />
            {locked && (
              <button
                type="button"
                className="persona-bubble"
                onClick={() =>
                  document.getElementById("gate")?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              >
                나는 어떤 운동이 잘 맞을까?
                <br />
                <b>두근두근…</b>
              </button>
            )}
          </div>
        )}
        <div className="persona-why">
          <span className="num" style={{ color: "#9cc0ec" }}>Why?</span>
          {whyText}
        </div>
      </div>

      <div className="card intro-card">
        {rec ? (
          <p style={{ margin: 0, lineHeight: 1.75 }}>{rec.intro}</p>
        ) : (
          !recError && <Skeleton lines={3} />
        )}
        <p className="muted" style={{ fontSize: 12, letterSpacing: "0.14em", margin: "14px 0 0" }}>
          지금부터 알려줄게요
        </p>
        <ol className="intro-agenda">
          <li>나랑 잘 맞는 운동 TOP 3</li>
          <li>나의 운동 성향</li>
          <li>꾸준히 하는 팁</li>
          <li>내게 부족한 기운</li>
          <li>오붓 맞춤 스튜디오</li>
        </ol>
      </div>

      {/* ===== 2. 잘 맞는 운동 TOP 3 (3위 → 1위 카운트다운, 2·1위 잠금) ===== */}
      <section className="sec">
        <SecHead num="01" label="나랑 잘 맞는 운동 TOP 3" />
        {rec ? (
          <div className="gate-wrap">
            {countdown.map((r) => {
              const hidden = locked && r.rank !== 3;
              const scene = !hidden && rec.character && hasScene(rec.character, r.name);
              if (r.rank === 1 && !hidden) {
                return (
                  <div className="reco reco-top reco-r1" key={r.name}>
                    <span className="reco-pill">1위</span>
                    {scene ? (
                      <Character name={rec.character!} exercise={r.name} size={260} className="reco-hero" />
                    ) : (
                      <div className="reco-emoji-hero" aria-hidden>{EXERCISE_EMOJI[r.name]}</div>
                    )}
                    <div className="reco-name">{r.name}</div>
                    <div className="reco-reason">{r.reason}</div>
                    <div className="reco-rarity">60일주 중 {exerciseRarity(r.name)}%만 받는 1위</div>
                  </div>
                );
              }
              return (
                <div
                  className={`reco reco-r${r.rank}${hidden ? " reco-locked" : ""}`}
                  key={r.name}
                >
                  <div className="reco-thumb" aria-hidden>
                    {hidden ? (
                      "🔒"
                    ) : scene ? (
                      <Character name={rec.character!} exercise={r.name} size={84} />
                    ) : (
                      EXERCISE_EMOJI[r.name]
                    )}
                  </div>
                  <div
                    style={{ flex: 1, minWidth: 0 }}
                    className={hidden ? "locked-blur" : undefined}
                    aria-hidden={hidden || undefined}
                  >
                    <div className="reco-rank">{r.rank}위</div>
                    <div className="reco-name">{hidden ? "???" : r.name}</div>
                    <div className="reco-reason">
                      {hidden ? "로그인하면 공개되는 추천 이유예요." : r.reason}
                    </div>
                  </div>
                </div>
              );
            })}
            {locked && (
              <div className="gate-card" id="gate">
                <p className="gate-title">더 보고 싶다면?</p>
                <p className="gate-sub">
                  카카오 로그인 시 2위·1위, 운동 성향, 꾸준히 하는 팁, 부족한 기운, 맞춤 스튜디오까지 전부 열려요.
                </p>
                <button type="button" className="btn btn-kakao" onClick={unlock}>
                  카카오로 3초 만에 1위 보기
                </button>
              </div>
            )}
          </div>
        ) : (
          !recError &&
          [3, 2, 1].map((n) => (
            <div className={`reco reco-r${n}`} key={n}>
              <div className="reco-thumb" aria-hidden />
              <div style={{ flex: 1 }}>
                <Skeleton lines={2} />
              </div>
            </div>
          ))
        )}
      </section>

      {/* ===== 3. 나의 운동 성향 ===== */}
      <section className="sec">
        <SecHead num="02" label="나의 운동 성향" locked={locked} />
        {rec ? (
          <Locked locked={locked} placeholder="시작 버튼을 누르기까지 오래 걸리는 타입이에요. 대신 루틴이 되면…">
            <p className="sec-quote">{rec.tendency}</p>
          </Locked>
        ) : (
          !recError && <Skeleton lines={3} />
        )}
      </section>

      {/* ===== 4. 꾸준히 하는 팁 ===== */}
      <section className="sec">
        <SecHead num="03" label="꾸준히 하는 팁" locked={locked} />
        {rec ? (
          <Locked locked={locked} placeholder="처음 2주는 같은 요일, 같은 시간에만. 그리고…">
            <ul className="tip-list">
              {rec.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </Locked>
        ) : (
          !recError && <Skeleton lines={3} />
        )}
      </section>

      {/* ===== 5. 채우면 좋은 기운 (오행) ===== */}
      <section className="sec">
        <SecHead num="04" label="채우면 좋은 기운" locked={locked} />
        <Locked locked={locked} placeholder="내 사주에 채우면 좋은 기운과, 그걸 채우는 운동이에요.">
          <div className="card" style={{ margin: 0 }}>
            <p style={{ marginTop: 0 }}>
              {isMissing ? (
                <>
                  {targets.map((o) => `${o}(${OHAENG_META[o].hanja})`).join(" · ")} 기운이
                  비어 있어요.
                </>
              ) : (
                <>
                  {dominant}({OHAENG_META[dominant].hanja}) 기운이 가장 강해요.{" "}
                  <strong>
                    {targets[0]}({OHAENG_META[targets[0]].hanja})
                  </strong>{" "}
                  기운을 채워 흘려보내면 균형이 잡혀요.
                </>
              )}
            </p>
            <OhaengBars counts={saju.ohaeng.counts} total={saju.ohaeng.total} />
            <ul style={{ margin: "12px 0 0", paddingLeft: 18 }} className="muted">
              {targets.map((o) => (
                <li key={o} style={{ marginBottom: 4 }}>
                  {o}: {OHAENG_FILL_HINT[o]} 운동으로 채워보세요
                </li>
              ))}
            </ul>
          </div>
        </Locked>
      </section>

      {/* ===== 6. 오붓 맞춤 스튜디오 ===== */}
      {rec &&
        (locked ? (
          <section className="sec">
            <SecHead num="05" label="오붓 맞춤 스튜디오" locked />
            <Locked locked placeholder="내 동네에서 부족한 기운을 채울 수 있는 스튜디오예요.">
              {null}
            </Locked>
          </section>
        ) : (
          <PlaceCTA recommendations={recos} fill={targets} />
        ))}

      {/* ===== 공유 카드 + 액션 (잠금 해제 후 — 1위 운동이 들어가므로) ===== */}
      {!locked && (
        <>
          <div ref={cardRef} className="persona share-persona">
            <div className="persona-top">
              <b className="persona-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/obud-logo.png" alt="" width={22} height={22} />
            <span className="persona-wordmark">obud</span>
            <span className="persona-brand-sub">· 운동팔자</span>
          </b>
              <span>PERSONA NO.{String(personaNo).padStart(2, "0")}</span>
            </div>
            <div className="persona-tag">
              <i style={{ background: OHAENG_DOT[ganO] }} />
              {ilju}일주{recos[0] ? ` · ${recos[0].name}` : ""}
            </div>
            {rec && (
              <>
                <p className="persona-title">{rec.typeName}</p>
                <p className="persona-sub">{rec.oneLiner}</p>
              </>
            )}
            {rec?.character && (
              <div className="persona-art pedestal">
                <Character
                  name={rec.character}
                  exercise={recos[0]?.name}
                  size={240}
                  animated={false}
                />
              </div>
            )}
            <div className="persona-why">
              <span className="num" style={{ color: "#9cc0ec" }}>Why?</span>
              {whyText}
            </div>
            <p className="muted" style={{ textAlign: "center", fontSize: 11, letterSpacing: "0.2em", margin: "12px 0 0" }}>
              나는 무슨 동물일까? · 운동팔자
            </p>
          </div>

          <div className="stack" style={{ marginTop: 16 }}>
            <button
              className="btn btn-primary"
              onClick={saveImage}
              disabled={saving || !rec}
            >
              {saving ? "이미지 만드는 중…" : "결과 이미지 저장하기"}
            </button>
            <button
              className="btn btn-ghost"
              onClick={share}
              disabled={!rec || sharing}
            >
              {copied ? "링크를 복사했어요 ✓" : "친구에게 공유하기"}
            </button>
            <div className="share-row">
              <button className="link-btn" onClick={copyLink} disabled={!rec}>
                링크 복사
              </button>
            </div>
          </div>

        </>
      )}

      <p className="disclaimer">
        운동팔자는 명리학 기반 엔터테인먼트 콘텐츠예요. 과학적 진단이나 의학적
        조언이 아니며, 재미로 즐겨 주세요.
      </p>
    </div>
  );
}
