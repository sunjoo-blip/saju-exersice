"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toPng } from "html-to-image";
import { captureFontCSS } from "@/lib/captureFonts";
import PassCoupon, { PassCouponTeaser } from "./PassCoupon";
import type { Recommendation } from "@/lib/ai/schema";
import type { SajuSuccess } from "@/lib/types";
import { OHAENG_META, type Ohaeng } from "@/lib/saju/constants";
import { EXERCISE_EMOJI, fillHintSentence } from "@/lib/exercise/catalog";
import { fillMode, fillTargets } from "@/lib/exercise/pick";
import OhaengBars from "./OhaengBars";
import PlaceCTA from "./PlaceCTA";
import ExerciseHelp from "./ExerciseHelp";
import Character, { characterSrc, hasScene, thumbFitStyle } from "./Character";
import { exerciseRarity, typeNameLines } from "@/lib/saju/iljuTypes";
import Brand from "./Brand";
import { Clover, HangingPollock, ObudSeal, Ribbon } from "./Ornaments";

/** 공유 링크 — 환경변수가 없으면 현재 접속 도메인 사용 (localhost 링크가 공유되던 문제 방지) */
function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
}

/**
 * 애플 WebKit(맥 Safari + iOS 의 모든 브라우저)인지. 여기서만 캡처 워밍업 패스가 필요하다.
 * iOS 는 Chrome/Firefox(CriOS/FxiOS)도 내부가 WebKit 이라 포함. 크롬/안드로이드(Blink)는 제외.
 */
function needsCaptureWarmup(): boolean {
  const ua = navigator.userAgent;
  const isIOS = /iP(hone|ad|od)/.test(ua);
  const isMacSafari = /^((?!chrome|android).)*safari/i.test(ua);
  return isIOS || isMacSafari;
}

/**
 * 캡처 영역 안의 모든 <img> 를 디코드 완료까지 기다린다.
 * Safari 는 html-to-image 가 쓰는 <foreignObject> 안의 이미지를 비동기로 그려서,
 * 미처 로드가 끝나지 않으면 3D 캐릭터가 통째로 빠진 채 캡처된다. (안드로이드/크롬은 괜찮음)
 */
async function waitForImages(node: HTMLElement): Promise<void> {
  const imgs = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) =>
      img.decode().catch(() => {
        // decode 실패(미지원/디코드 에러) 시 load 이벤트로 폴백
        if (img.complete) return;
        return new Promise<void>((res) => {
          img.onload = img.onerror = () => res();
        });
      }),
    ),
  );
}

/**
 * 결과지 블러 게이트 on/off. NEXT_PUBLIC_RESULT_GATE=off 면 처음부터 전체 공개.
 * ⚠️ 지금은 화면에서만 가리는 방식이라 응답 데이터에는 전체 결과가 들어 있습니다.
 *    로그인 연동 시 2·1위/상세는 서버에서 로그인 후에만 내려주도록 바꿔야 합니다.
 */
const RESULT_GATE_ON = process.env.NEXT_PUBLIC_RESULT_GATE !== "off";

/**
 * 잠금 해제 시 오붓 카카오 로그인을 거칠지. 오붓 쪽 redirectUrl 처리가 준비되면
 * NEXT_PUBLIC_OBUD_LOGIN=on 으로 켜면 됨. 꺼져 있으면 버튼을 누르는 즉시 그 자리에서 공개.
 * (문구·버튼 모양은 켜고 끄는 것과 상관없이 항상 '로그인' 기준)
 */
const OBUD_LOGIN_ON = process.env.NEXT_PUBLIC_OBUD_LOGIN === "on";
/** 화면 문구는 로그인 연결을 전제로 고정 (플래그는 버튼 동작만 바꿈) */
const LOCK_LABEL = "로그인 후 공개";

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

/** 섹션 머리: 01 나랑 잘 맞는 운동 TOP 3 */
/**
 * AI 인트로에서 "TOP3·팁… 알려드릴게요" 같은 안내 문장을 떼고 사주 요약만 남김.
 * (예전 프롬프트로 만든 결과에도 안내 문장이 붙어 있어서 화면에서 한 번 더 거름)
 */
function introSummary(intro: string): string {
  const sentences = intro.match(/[^.!?。]+[.!?。]+["”’)]*\s*|[^.!?。]+$/g) ?? [intro];
  const kept = sentences.filter((x) => !/알려|TOP\s?3|목차/.test(x));
  return (kept.length ? kept : sentences).join("").trim();
}

/** 문장 단위로 쪼개 개조식(한 줄 = 한 문장)으로 렌더링하기 위한 배열 */
function sentenceLines(text: string): string[] {
  return (text.match(/[^.!?。]+[.!?。]+["”’)]*|[^.!?。]+$/g) ?? [text])
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 잠금 표시용 자물쇠 (선 아이콘) — 섹션 제목·순위·행운부적 미리보기에서 같은 모양으로 */
function LockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
      <rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 10 V7 a4 4 0 0 1 8 0 V10" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function SecHead({ num, label, locked }: { num: string; label: string; locked?: boolean }) {
  return (
    <p className="section-label">
      <span className="sec-num">{num}</span>
      {label}
      {locked && (
        <span className="sec-lock">
          <LockIcon />
          {LOCK_LABEL}
        </span>
      )}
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
  nickname = "",
  onHome,
  onUnlocked,
}: {
  base: SajuSuccess;
  rec: Recommendation | null;
  recError: string | null;
  /** obud 로그인 후 복귀한 경우 true — 처음부터 잠금이 풀린 상태로 렌더 */
  initialUnlocked?: boolean;
  /** 입력한 닉네임 (없으면 "나") — 부적 칩/저장 이미지 상단 문구용 */
  nickname?: string;
  onHome?: () => void;
  /** 로그인 연동 전 바로 잠금 해제했을 때 — page.tsx 가 저장본에 기록 */
  onUnlocked?: () => void;
}) {
  const { saju } = base;
  const recos = rec?.recommendations ?? [];
  const cardRef = useRef<HTMLDivElement>(null);
  // 안드로이드 크롬은 navigator.share() 호출 시 탭 직후의 짧은 사용자 활성화(user activation)가
  // 필요하다. 공유 이미지를 즉석에서 렌더(toPng ×3)하면 그 사이 활성화가 만료돼 공유 시트가
  // 안 뜬다. 그래서 잠금 해제 직후 미리 파일을 만들어 캐싱해 두고, 탭 시 동기적으로 공유한다.
  const shareFileRef = useRef<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [unlocked, setUnlocked] = useState(initialUnlocked);
  // 저장 이미지 디자인 3종 (캔버스 '확정 디자인' 05 리본 / 행운 태그 / 작심삼일 액막이)
  const [capStyle, setCapStyle] = useState<CapStyle>("ribbon");
  const capIdx = CAP_STYLES.indexOf(capStyle);
  const swipeX = useRef(0);
  const dominant = saju.ohaeng.dominant;
  const isMissing = saju.ohaeng.missing.length > 0;
  // 빈 오행이 있으면 그걸 전부 / 최다 오행이 동점이면 가장 적은 오행들 / 아니면 가장 강한 오행의 상생 1개 (예: 금 → 수)
  const mode = fillMode(saju.ohaeng);
  const targets = fillTargets(saju.ohaeng);

  async function renderCard(): Promise<string> {
    const node = cardRef.current!;
    // 360×640 부적을 3배로 → 1080×1920 (인스타 스토리 비율)
    // 캡처 전에 캐릭터 PNG 등 내부 이미지 디코드를 끝까지 기다린다.
    await waitForImages(node);
    // 이미지에 실제로 쓰인 글자 조각만 폰트로 넣는다 (기본값은 한글 폰트 조각 수백 개를 다 받아 느리고 실패함)
    const fontEmbedCSS = await captureFontCSS(node);
    const opts = { pixelRatio: 3, cacheBust: true, width: 360, height: 640, style: { transform: "none" }, fontEmbedCSS };
    // 애플 WebKit 만 <foreignObject> 이미지가 첫 패스에서 비어 나오는 버그가 있어
    // 워밍업 패스를 추가한다. 크롬/안드로이드는 한 번이면 충분(불필요한 재캡처로 느려짐 방지).
    if (needsCaptureWarmup()) {
      await toPng(node, opts);
      await toPng(node, opts);
    }
    return toPng(node, opts);
  }

  async function saveImage() {
    if (!cardRef.current || !rec) return;
    setSaving(true);
    try {
      const link = document.createElement("a");
      link.download = capFileName(capStyle, rec.typeName);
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
  /**
   * SNS 공유용 고정 멘트 (AI 생성 대신 템플릿). 유형명 + 닉네임만 끼워넣고 개인정보는 넣지 않는다.
   * 예) "○○님은 '역마의 질주러'! 당신의 운동 팔자는 뭘까요? 생일만 넣으면 끝!"
   */
  function shareText(): string {
    if (!rec) return "";
    const name = nickname.trim();
    return name
      ? `${name}님은 '${rec.typeName}'! 내 운동 팔자는 뭘까? 생일만 넣으면 끝!\n`
      : `내 운동 팔자는 '${rec.typeName}'! 나는 뭐가 나올까?\n`;
  }

  /** 공유 문구 전체: 한 줄 소개 + 빈 줄 + "테스트 하러가기 👇" + 다음 줄에 링크 */
  function shareMessage(): string {
    return `${shareText()}\n테스트 하러가기 👇\n${siteUrl()}`;
  }

  async function share() {
    if (!rec || !cardRef.current) return;
    const text = shareMessage();
    setSharing(true);
    try {
      if (navigator.share) {
        // 미리 캐싱해 둔 이미지가 있으면 그걸로 즉시 공유(안드로이드 user activation 유지).
        // 캐시가 아직 없으면 느린 즉석 렌더 대신 링크만 공유해 공유 시트를 반드시 띄운다.
        const file = locked ? null : shareFileRef.current;
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text });
          return;
        }
        // 링크는 text 안에 이미 있음 (url 을 따로 넘기면 앱에 따라 링크가 두 번 붙음)
        await navigator.share({ text });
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
      await navigator.clipboard.writeText(shareMessage());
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
      `${shareText()}\n테스트 하러가기 👇\n`,
    )}&url=${encodeURIComponent(siteUrl())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // 페르소나 카드 정보
  const day = saju.pillars.day;
  const ilju = `${day.gan}${day.jiji}`;
  const ganO = day.ganOhaeng as Ohaeng;
  const jiO = day.jijiOhaeng as Ohaeng;
  const [ganH = "", jiH = ""] = Array.from(day.ganjiHanja);
  const who = nickname.trim() || "나";
  const iljuHanja = `${ganH}${jiH}`;
  const elLabel = (o: Ohaeng) => `${o}(${OHAENG_META[o].hanja}) ${OHAENG_WORD[o]}`;
  // 타고난 기운 = 일간 + 일지 오행 (같으면 하나만)
  const bornEls: Ohaeng[] = ganO === jiO ? [ganO] : [ganO, jiO];
  const fillEl = targets[0];


  // 카운트다운 순서: 3위 → 2위 → 1위 (AI 응답은 1위부터 오므로 뒤집어서 표시)
  const countdown = recos.map((r, i) => ({ ...r, rank: i + 1 })).reverse();
  // 블러 게이트: 3위만 공개, 2위·1위와 이후 섹션은 잠금 해제 후 공개
  const locked = RESULT_GATE_ON && !unlocked;
  // 저장 이미지 공통 문구 — 잠금 해제 후엔 1위 운동하는 장면, 잠금 상태(블러 미리보기)에선 기본 포즈
  const capImg = rec?.character ? characterSrc(rec.character, locked ? undefined : recos[0]?.name, false) : null;
  const capChip = `${ilju}(${iljuHanja}) 일주 · ${bornEls.map((o) => `${o}(${OHAENG_META[o].hanja})`).join(" + ")}`;
  const capExercise = locked ? "???" : (recos[0]?.name ?? "").replace(/ 공식$/, "");
  const capLuck = (
    <>
      부족한 <em>{elLabel(fillEl)} 기운</em>을 채우러
      <br />
      <em>오붓</em>에서 <em>{capExercise}</em>에
      <br />
      도전해보는 건 어떨까요?
    </>
  );
  /**
   * 잠금이 풀리고 결과가 준비되면 공유 이미지를 백그라운드에서 미리 렌더해 캐싱한다.
   * (안드로이드 크롬 공유 시트가 안 뜨던 문제 — shareFileRef 주석 참고)
   */
  useEffect(() => {
    if (locked || !rec || !cardRef.current) return;
    let cancelled = false;
    shareFileRef.current = null;
    // 디자인을 빠르게 넘겨볼 때마다 렌더하지 않도록, 멈춘 뒤 잠깐 기다렸다가 한 번만
    const t = setTimeout(async () => {
      try {
        const blob = await (await fetch(await renderCard())).blob();
        if (!cancelled) {
          shareFileRef.current = new File([blob], capFileName(capStyle, rec.typeName), { type: "image/png" });
        }
      } catch {
        // 미리 렌더 실패 시엔 탭 시점에 링크 공유로 폴백한다.
      }
    }, 800);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // rec/locked/디자인이 바뀌면 캐시 재생성
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, rec, capStyle]);

  /**
   * 잠금 해제 = 오붓 카카오 로그인으로 보냄.
   * 로그인을 마치면 obud 가 ?unlocked=1 마커를 달아 이 페이지로 돌려보내고,
   * page.tsx 가 저장해 둔 결과를 복원하면서 initialUnlocked=true 로 다시 렌더한다.
   * (결과 상태는 ephemeral 이라 리다이렉트 전에 sessionStorage 에 저장됨 — page.tsx 참고)
   */
  function unlock() {
    if (!OBUD_LOGIN_ON) {
      // 오붓 로그인 연동 전: 바로 잠금 해제하고 1위 카드로 스크롤
      setUnlocked(true);
      onUnlocked?.();
      requestAnimationFrame(() =>
        document.querySelector(".reco-r1")?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
      return;
    }
    const obudUrl = process.env.NEXT_PUBLIC_OBUD_URL || "https://www.obud.co";
    const returnUrl = `${window.location.origin}/?unlocked=1`;
    window.location.href = `${obudUrl}/login?redirectUrl=${encodeURIComponent(returnUrl)}`;
  }

  return (
    <div className="ny-result">
      {recError && (
        <div className="notice" style={{ marginBottom: 16 }}>
          해석을 불러오지 못했어요: {recError}
        </div>
      )}

      <div className="ny-result-top">
        <Brand />
        {onHome && (
          <button type="button" className="ny-home" onClick={onHome}>
            ↺ 다시 하기
          </button>
        )}
      </div>

      {/* ===== 1. 인트로 — 한지 행운부적 카드 ===== */}
      <HangingPollock style={{ top: 56, right: -14, zIndex: 2 }} />
      <div className="ny-talisman ny-result-talisman">
        <div className="ny-hanji">
          <div className="ny-hanji-in">
            <span className="ny-ilju-chip">
              {who}의 일주 · {ilju}({iljuHanja})
            </span>
            {rec?.character ? (
              <div className="persona-art ny-persona-art">
                <Character name={rec.character} size={170} />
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
            ) : (
              <div style={{ height: 170, display: "grid", placeItems: "center" }}>
                <Clover size={90} className="cl-spin" />
              </div>
            )}
            {rec ? (
              <>
                <h1 className="ny-type-name"><TypeName name={rec.typeName} fit /></h1>
                <p className="ny-hook">{rec.oneLiner}</p>
              </>
            ) : (
              !recError && (
                <div style={{ width: "100%" }}>
                  <Skeleton lines={2} />
                </div>
              )
            )}
            <div className="ny-el-row">
              {bornEls.map((o, i) => (
                <span key={o} style={{ display: "contents" }}>
                  {i > 0 && <span className="ny-el-plus">+</span>}
                  <span className={`ny-el ny-el-${o}`}>{elLabel(o)} 기운</span>
                </span>
              ))}
            </div>
            <ObudSeal className="ny-seal-end" />
          </div>
        </div>
        <Ribbon style={{ top: -38 }} />
      </div>

      {/* ===== 부족한 기운 (오행) — 인트로 바로 아래, 잠금 없이 공개 ===== */}
      <section className="sec">
        <SecHead
          num="04"
          label={`${isMissing ? "부족한 기운" : "채우면 좋은 기운"} · ${targets.map((o) => `${o}(${OHAENG_META[o].hanja})`).join(" · ")}`}
        />
        {/* 한 칸 구성: 오행 막대 → 한 줄 풀이 → 인트로(닉네임 + 볼드 요약 + TOP3 안내) */}
        <OhaengBars counts={saju.ohaeng.counts} total={saju.ohaeng.total} />
        <p className="ny-ohaeng-note">
          {mode === "missing"
            ? `${targets.map((o) => OHAENG_WORD[o]).join("·")} 기운이 적어요.`
            : mode === "low"
              ? `${targets.map((o) => OHAENG_WORD[o]).join("·")} 기운이 상대적으로 적어요.`
              : `${OHAENG_WORD[dominant]} 기운이 가장 강해서, ${OHAENG_WORD[targets[0]]} 기운으로 흘려보내면 균형이 잡혀요.`}{" "}
          {fillHintSentence(targets)}
        </p>
        <div className="ny-intro-box">
          {rec ? (
            <p>
              <b>
                {sentenceLines(introSummary(rec.intro)).map((s, i) => (
                  <span key={i} className="sent-line">
                    {i === 0 && nickname.trim() ? `${nickname.trim()}님, ` : ""}
                    {s}
                  </span>
                ))}
              </b>
            </p>
          ) : (
            !recError && <Skeleton lines={3} />
          )}
        </div>
      </section>

      {/* ===== 나의 운동 성향 ===== */}
      <section className="sec">
        <SecHead num="02" label="나의 운동 성향" />
        {rec ? (
          <p className="sec-quote">
            {sentenceLines(rec.tendency).map((s, i) => (
              <span key={i} className="sent-line">
                {s}
              </span>
            ))}
          </p>
        ) : (
          !recError && <Skeleton lines={3} />
        )}
      </section>

      {/* ===== 잘 맞는 운동 TOP3 (3위 → 1위 카운트다운, 2·1위 잠금) ===== */}
      <section className="sec">
        <SecHead num="01" label="잘 맞는 운동 TOP3" />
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
                    <div className="reco-name">
                      {r.name}
                      <ExerciseHelp name={r.name} />
                    </div>
                    <div className="reco-reason">{r.reason}</div>
                    <div className="reco-rarity">60일주 중 {exerciseRarity(r.name)}%만 받는 1위</div>
                  </div>
                );
              }
              if (hidden) {
                return (
                  <div className={`reco reco-r${r.rank} reco-locked ny-reco-locked`} key={r.name}>
                    <span className="ny-rank-badge">{r.rank}위</span>
                    <div style={{ flex: 1, minWidth: 0 }} aria-hidden>
                      {r.rank === 1 && (
                        <div className="ny-locked-rarity">60일주 중 {exerciseRarity(r.name)}%만 받는 1위</div>
                      )}
                      <div className="ny-dots-mask">● ● ● ●</div>
                    </div>
                    <span className="ny-lock-label">
                      <LockIcon />
                      {LOCK_LABEL}
                    </span>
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
                      <LockIcon size={22} />
                    ) : scene ? (
                      <Character name={rec.character!} exercise={r.name} size={96} style={thumbFitStyle(rec.character!, r.name)} />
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
                    <div className="reco-name">
                      {hidden ? "???" : r.name}
                      {!hidden && <ExerciseHelp name={r.name} align="left" />}
                    </div>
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
                  "카카오 로그인 시 2위, 1위, 27년 운동 개운법, 맞춤 스튜디오까지 전부 열려요.
                </p>
                <button type="button" className="btn btn-kakao" onClick={unlock}>
                  "카카오로 3초 만에 1위 보기"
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
      {/* ===== 27년 운동 개운법 (꾸준히 하는 팁) ===== */}
      <section className="sec">
        <SecHead num="03" label="27년 운동 개운법" locked={locked} />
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

      {/* ===== 어디서 시작하지? (오붓 맞춤 스튜디오) ===== */}
      {rec &&
        (locked ? (
          <section className="sec">
            <SecHead num="05" label="어디서 시작하지?" locked />
            <Locked locked placeholder="내 동네에서 부족한 기운을 채울 수 있는 스튜디오예요.">
              {null}
            </Locked>
          </section>
        ) : (
          <PlaceCTA recommendations={recos} fill={targets} />
        ))}

      {/* ===== 오붓패스 할인 쿠폰 (긁기) — 스튜디오를 본 직후, 결제로 이어지기 좋은 자리 ===== */}
      {rec && <PassCoupon locked={locked} onUnlock={unlock} />}

      {/* ===== 행운부적 저장 (05 · 360×640 → 1080×1920) =====
          잠금 전엔 미리보기를 블러 처리하고 저장 대신 로그인 버튼. 로그인 후엔 1위가 '나랑 맞는 운동' */}
      {rec && (
        <section className="ny-save">
          <h3>나만의 운동 행운부적 받기</h3>
          <p>
            행운부적으로 저장해 SNS에 공유해보세요
            <br />
            친구는 무슨 동물이 나올지도 궁금하잖아요!
          </p>
          <div className="ny-cap-carousel">
            <button
              type="button"
              className="ny-cap-arrow"
              aria-label="이전 디자인"
              onClick={() => setCapStyle(CAP_STYLES[(capIdx + CAP_STYLES.length - 1) % CAP_STYLES.length])}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          <div
            className={`ny-save-preview-wrap${locked ? " is-locked" : ""}`}
            aria-hidden
            onTouchStart={(e) => (swipeX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              const dx = e.changedTouches[0].clientX - swipeX.current;
              if (Math.abs(dx) > 40) setCapStyle(CAP_STYLES[(capIdx + (dx < 0 ? 1 : CAP_STYLES.length - 1)) % CAP_STYLES.length]);
            }}
          >
            {locked && (
              <span className="ny-save-lock">
                <LockIcon />
                {LOCK_LABEL}
              </span>
            )}
            <div className="ny-save-scale">
              <div ref={cardRef} className={`ny-capture ny-cap--${capStyle}`}>
                {capStyle === "ribbon" && (
                  <>
                    <Ribbon width={74} style={{ top: -6 }} />
                    <div className="ny-capture-frame">
                      <span className="ny-cap-to">2027 정미년 · {who}에게</span>
                      <h2 className="ny-cap-title">운동 행운부적</h2>
                      <div className="ny-cap-div">
                        <i />
                        <Clover size={16} color="#3E8A4C" />
                        <i />
                      </div>
                      <div className="ny-cap-art">
                        <Clover size={114} color="#E7F3E0" />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {capImg && <img src={capImg} alt="" />}
                      </div>
                      <p className="ny-cap-name"><TypeName name={rec.typeName} fit minPx={12} /></p>
                      <span className="ny-cap-chip">{capChip}</span>
                      <div className="ny-cap-luck">
                        <span className="ny-cap-luck-head">
                          <Clover size={14} color="#3E8A4C" />
                          2027 행운 받는 법
                        </span>
                        <p className="ny-cap-luck-msg">{capLuck}</p>
                      </div>
                      <CapFoot seal={<ObudSeal size={46} fontSize={15} />} />
                    </div>
                  </>
                )}
                {capStyle === "tag" && (
                  <>
                    <svg className="tag-string" width="60" height="70" viewBox="0 0 60 70" aria-hidden="true">
                      <path d="M22 0 C24 26 28 44 30 58 M38 0 C36 26 32 44 30 58" fill="none" stroke="#C8402F" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                    <div className="tag-card">
                      <span className="tag-hole" />
                      <span className="tag-year">2027 · 丁未年</span>
                      <h2 className="tag-title">운동 행운부적</h2>
                      <span className="tag-rule" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {capImg && <img className="tag-img" src={capImg} alt="" />}
                      <p className="tag-name"><TypeName name={rec.typeName} fit minPx={12} /></p>
                      <span className="tag-sub">{capChip}</span>
                      <div className="tag-luck">
                        <span className="tag-luck-head">2027 행운 받는 법</span>
                        <p className="tag-luck-msg">{capLuck}</p>
                      </div>
                      <CapFoot seal={<div className="serif-seal" style={{ width: 40, height: 40, fontSize: 12 }}>obud</div>} />
                    </div>
                  </>
                )}
                {capStyle === "jaksim" && (
                  <>
                    <div className="jak-frame">
                      <svg width="210" height="54" viewBox="0 0 210 54" aria-hidden="true" className="jak-mount">
                        <path d="M0 50 L30 26 L52 40 L76 14 L105 4 L134 14 L158 40 L180 26 L210 50 Z" fill="#9CC79F" />
                        <path d="M20 50 L52 30 L80 22 L105 12 L130 22 L158 30 L190 50 Z" fill="#3E8A4C" />
                        <path d="M0 50 H210" stroke="#2F7A40" strokeWidth="1.5" />
                        <path d="M40 46 C48 42 56 42 64 46 M146 46 C154 42 162 42 170 46 M95 46 C101 43 109 43 115 46" fill="none" stroke="#FFFDF2" strokeWidth="1.4" strokeLinecap="round" />
                      </svg>
                      <span className="jak-to">2027 정미년 · {who}에게</span>
                      <h2 className="jak-title">작심삼일 액막이</h2>
                      <span className="jak-sub">올해 운동은 사흘 넘기게 해주소서</span>
                      <div className="jak-art">
                        <span />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {capImg && <img src={capImg} alt="" />}
                      </div>
                      <p className="jak-name"><TypeName name={rec.typeName} fit minPx={12} /></p>
                      <span className="jak-chip">{capChip}</span>
                      <div className="jak-luck">
                        <span className="tag-luck-head">2027 행운 받는 법</span>
                        <p className="tag-luck-msg">{capLuck}</p>
                      </div>
                      <CapFoot seal={<div className="serif-seal" style={{ width: 44, height: 44, fontSize: 13, borderWidth: 2.5, transform: "rotate(5deg)" }}>obud</div>} />
                    </div>
                    <Norigae style={{ left: 40 }} />
                    <Norigae style={{ right: 40 }} />
                  </>
                )}
              </div>
            </div>
          </div>
            <button
              type="button"
              className="ny-cap-arrow"
              aria-label="다음 디자인"
              onClick={() => setCapStyle(CAP_STYLES[(capIdx + 1) % CAP_STYLES.length])}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          {/* 디자인 3종 중 몇 번째인지 — 점을 눌러도 바뀜 */}
          <div className="ny-cap-dots" role="group" aria-label="행운부적 디자인 선택">
            {CAP_STYLES.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={`디자인 ${i + 1}`}
                aria-pressed={capStyle === c}
                className={capStyle === c ? "on" : ""}
                onClick={() => setCapStyle(c)}
              />
            ))}
          </div>
          {locked ? (
            <button type="button" className="btn btn-kakao" onClick={unlock}>
              카카오 로그인하고 행운부적 받기
            </button>
          ) : (
            <button className="btn btn-primary" onClick={saveImage} disabled={saving}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ marginRight: 8, verticalAlign: -3 }}>
                <path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {saving ? "부적 만드는 중…" : "행운부적 이미지 저장하기"}
            </button>
          )}
          {/* 공유·복사는 잠금 해제 후에만 — 자랑할 부적 이미지가 생긴 뒤에 노출 */}
          {!locked && (
            <div className="ny-share-row">
              <button className="btn btn-ghost" onClick={share} disabled={sharing}>
                {copied ? "링크 복사됨 ✓" : "친구에게 공유하기"}
              </button>
              <button className="btn btn-ghost" onClick={copyLink}>
                링크 복사
              </button>
            </div>
          )}
        </section>
      )}

      {onHome && (
        <button type="button" className="btn btn-ghost ny-restart" onClick={onHome}>
          다시 해보기
        </button>
      )}

      <p className="disclaimer">
        운동사주는 명리학 기반 엔터테인먼트 콘텐츠예요. 과학적 진단이나 의학적
        조언이 아니며, 재미로 즐겨 주세요.
      </p>
    </div>
  );
}

/** 유형명을 정해둔 위치에서 줄바꿈 (각 줄은 한 덩어리로 유지).
 *  fit: 줄이 칸보다 길면 글자를 1px씩 줄여 맞춤(최소 minPx). 그래도 넘치면 그 줄 안에서만 줄바꿈 */
function TypeName({ name, fit, minPx = 20 }: { name: string; fit?: boolean; minPx?: number }) {
  const lines = typeNameLines(name);
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!fit || !box) return;
    box.style.fontSize = "";
    const spans = Array.from(box.querySelectorAll<HTMLElement>(".type-line"));
    const fits = () => {
      spans.forEach((sp) => (sp.style.whiteSpace = "nowrap"));
      // 제목이 글자 길이만큼 늘어나는 레이아웃이라, 부모 칸의 안쪽 폭과 비교
      const pe = box.parentElement ?? box;
      const pcs = getComputedStyle(pe);
      const avail = pe.clientWidth - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight);
      const ok = spans.every((sp) => sp.scrollWidth <= avail + 1);
      spans.forEach((sp) => (sp.style.whiteSpace = ""));
      return ok;
    };
    const run = () => {
      box.style.fontSize = "";
      let px = parseFloat(getComputedStyle(box).fontSize);
      while (px > minPx && !fits()) {
        px -= 1;
        box.style.fontSize = `${px}px`;
      }
    };
    run();
    // 웹폰트(Jua)가 늦게 붙으면 글자 폭이 달라지니 폰트 로드 뒤 한 번 더
    // 캡처용 Noto Serif KR 처럼 나중에 따로 받아지는 글꼴도 있어서, 글꼴이 새로 붙을 때마다 다시 맞춤
    let alive = true;
    const again = () => alive && run();
    document.fonts?.ready.then(again);
    document.fonts?.addEventListener?.("loadingdone", again);
    return () => {
      alive = false;
      document.fonts?.removeEventListener?.("loadingdone", again);
    };
  }, [name, fit, minPx]);
  return (
    <span ref={ref} style={{ display: "contents" }}>
      {lines.map((l, i) => (
        <span key={i} className="type-line">
          {l}
        </span>
      ))}
    </span>
  );
}

type CapStyle = "ribbon" | "tag" | "jaksim";
const CAP_STYLES: CapStyle[] = ["ribbon", "tag", "jaksim"];
/** 저장 파일 이름에 붙는 디자인 이름 */
const CAP_FILE_LABEL: Record<CapStyle, string> = { ribbon: "리본", tag: "행운태그", jaksim: "작심삼일액막이" };
/** 예: 운동사주_행운태그_지친_친구_옆에서_….png (파일명에 못 쓰는 글자는 뺌) */
function capFileName(style: CapStyle, typeName: string) {
  const safe = typeName.replace(/[\\/:*?"<>|]/g, "").trim().replace(/\s+/g, "_");
  return `운동사주_${CAP_FILE_LABEL[style]}_${safe}.png`;
}

/** 저장 이미지 하단: 브랜드 + 도장 */
function CapFoot({ seal }: { seal: ReactNode }) {
  return (
    <div className="ny-cap-foot">
      <div>
        <b>obud 운동사주</b>
        <span>나는 무슨 동물일까?</span>
      </div>
      {seal}
    </div>
  );
}

/** 작심삼일 액막이 버전의 노리개 장식 */
function Norigae({ style }: { style: CSSProperties }) {
  return (
    <svg className="jak-norigae" width="22" height="44" viewBox="0 0 40 80" aria-hidden="true" style={style}>
      <path d="M20 0 L20 8" stroke="#2F7A40" strokeWidth="2.5" />
      <g fill="#3E8A4C" stroke="#2F7A40" strokeWidth="2">
        <circle cx="20" cy="13" r="5" />
        <circle cx="11" cy="22" r="5" />
        <circle cx="29" cy="22" r="5" />
        <circle cx="20" cy="31" r="5" />
        <rect x="14" y="16" width="12" height="12" rx="2" transform="rotate(45 20 22)" />
      </g>
      <circle cx="20" cy="40" r="4" fill="#F2C14E" stroke="#B8862A" strokeWidth="1.8" />
      <rect x="15" y="44" width="10" height="5" rx="2" fill="#2F7A40" />
      <g stroke="#3E8A4C" strokeWidth="2.2" strokeLinecap="round">
        <path d="M16 49 L14 76 M18.5 49 L17.5 78 M21.5 49 L22.5 78 M24 49 L26 76" />
      </g>
    </svg>
  );
}
