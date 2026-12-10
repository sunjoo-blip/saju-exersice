"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EXERCISE_EMOJI,
  OBUD_CATEGORY_ID,
  obudDiscoverUrl,
} from "@/lib/exercise/catalog";
import type { Recommendation } from "@/lib/ai/schema";
import {
  REGIONS,
  SEOUL_SUBS,
  obudPlaceUrl,
  type Region,
  type SubArea,
  type Studio,
} from "@/lib/studios/areas";
import type { Ohaeng } from "@/lib/saju/constants";
import StudioMap, { NAVER_MAP_ENABLED } from "./StudioMap";
import SchematicMap from "./SchematicMap";
import { areaOhaeng } from "@/lib/studios/ohaengPlaces";

const OHAENG_WORD: Record<Ohaeng, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const OHAENG_HANJA: Record<Ohaeng, string> = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };
const OHAENG_VAR: Record<Ohaeng, string> = { 목: "mok", 화: "hwa", 토: "to", 금: "geum", 수: "su" };

/** 오행 한자 동그라미 배지 (木·火·土·金·水) — 추천 동네 표시 */
function OhBadge({ o }: { o: Ohaeng }) {
  return (
    <span className="oh-badge" data-o={o} style={{ background: `var(--ohaeng-${OHAENG_VAR[o]})` }} aria-label={`${OHAENG_WORD[o]} 기운`}>
      {OHAENG_HANJA[o]}
    </span>
  );
}

const OBUD_URL = process.env.NEXT_PUBLIC_OBUD_URL || "https://www.obud.co";

type Loc = { id: string; label: string; lat: number; lng: number };

/** 하위 지역(SubArea) → 검색/지도에 쓰는 Loc. "서울 전체"·"경기 전체"는 라벨을 "서울"·"경기"로 */
function subToLoc(s: SubArea): Loc {
  return { id: s.id, label: s.label.replace(/ 전체$/, ""), lat: s.lat, lng: s.lng };
}

/**
 * 오붓 맞춤 스튜디오 (명세 F7).
 * - 지역(프리셋 또는 내 위치)을 고르면 추천 운동을 하는 오붓 스튜디오 3곳을 바로 보여줍니다.
 *   데이터: /api/studios → 오붓 공개 지도 검색 API (실제 등록 장소만, 지어내지 않음)
 * - 더 보고 싶으면 오붓 지도(/discover)로 이동합니다.
 */
export default function PlaceCTA({
  recommendations,
  fill = [],
}: {
  recommendations: Recommendation["recommendations"];
  /** 부족한 오행 — 수·목이면 한강·공원 근처 스튜디오를 먼저 추천 */
  fill?: Ohaeng[];
}) {
  const [selected, setSelected] = useState(recommendations[0]?.name);
  // 지역: 시/도(REGIONS) → 서울·경기는 하위 지역 칩. 나머지는 대표 좌표로 바로 검색.
  const [regionId, setRegionId] = useState("seoul");

  /** 시/도 안에서 처음 보여줄 동네: 기운 맞는 동네 → 아무 동네 순. avail 이 있으면 그 운동이 있는 곳만 */
  function bestSub(r: Region | undefined, avail: Set<string> | null): SubArea | null {
    const real = r?.subs?.filter((x) => x.districts.length > 0 && (!avail || avail.has(x.id))) ?? [];
    const reco = real.find((x) => areaOhaeng(x.lat, x.lng, x.districts).some((o) => fill.includes(o)));
    return reco ?? real[0] ?? null;
  }
  // "서울 전체"로 시작하면 스튜디오가 안 잡혀서, 처음부터 서울 동네 하나를 골라 둠
  const [loc, setLoc] = useState<Loc>(() =>
    subToLoc(bestSub(REGIONS.find((x) => x.id === "seoul"), null) ?? SEOUL_SUBS[0]),
  );

  // 선택한 시/도의 하위 지역 — 보완 오행 맞는 곳을 앞으로 정렬 + 오행 한자 배지 (서울·경기)
  const subRow = useMemo(() => {
    const r = REGIONS.find((x) => x.id === regionId);
    if (!r?.subs) return null;
    // 이 동네가 채워주는 (내게 부족한) 오행
    const match = (s: SubArea): Ohaeng[] =>
      s.districts.length > 0 ? areaOhaeng(s.lat, s.lng, s.districts).filter((o) => fill.includes(o)) : [];
    const isReco = (s: SubArea) => match(s).length > 0;
    const all = r.subs.filter((s) => s.districts.length === 0); // 서울 전체
    const reco = r.subs.filter(isReco);
    const rest = r.subs.filter((s) => s.districts.length > 0 && !isReco(s));
    return {
      list: [...all, ...reco, ...rest],
      recoIds: new Set(reco.map((s) => s.id)),
      recoOh: new Map(reco.map((s) => [s.id, match(s)])),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionId, fill.join(",")]);

  // 지역 선택 바텀시트
  const [sheetOpen, setSheetOpen] = useState(false);
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [sheetOpen]);

  function pickRegion(r: Region) {
    setRegionId(r.id);
    // 하위 지역이 있으면 기운 맞는 첫 동네(없으면 첫 동네)를 바로 골라 둠
    const sub = bestSub(r, null) ?? r.subs?.[0];
    setLoc(sub ? subToLoc(sub) : { id: r.id, label: r.label, lat: r.lat, lng: r.lng });
    if (!r.subs) setSheetOpen(false); // 하위 지역이 없으면 바로 닫기 (서울은 동네까지 고르게 둠)
  }
  const [studios, setStudios] = useState<Studio[] | null>(null);
  // 선택한 운동이 있는 서울 구 id 집합 (null = 조회 전/대상 아님 → 전체 표시)
  const [availSubs, setAvailSubs] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [mapOk, setMapOk] = useState(NAVER_MAP_ENABLED);
  const [picked, setPicked] = useState<string | null>(null);
  const onSelect = useCallback((slug: string) => setPicked(slug), []);
  const onMapUnavailable = useCallback(() => setMapOk(false), []);

  useEffect(() => {
    if (!selected) return;
    const ctrl = new AbortController();
    setLoading(true);
    const qs = new URLSearchParams({
      categoryIds: String(OBUD_CATEGORY_ID[selected]),
      lat: String(loc.lat),
      lng: String(loc.lng),
      limit: "8",
      fill: fill.join(","),
    });
    fetch(`/api/studios?${qs}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((j: { studios?: Studio[] }) => {
        const list = j.studios ?? [];
        setStudios(list);
        setPicked(list[0]?.slug ?? null);
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setStudios([]);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, loc, fill.join(",")]);

  // 하위 지역이 있는 시/도(서울·경기)만, 선택한 운동이 실제로 있는 곳을 조회해 빈 칩을 숨긴다.
  useEffect(() => {
    const r = REGIONS.find((x) => x.id === regionId);
    if (!selected || !r?.subs) {
      setAvailSubs(null);
      return;
    }
    let cancelled = false;
    setAvailSubs(null); // 조회 중엔 전체 표시(이전 운동 기준으로 거르지 않기)
    fetch(`/api/studios/availability?categoryIds=${OBUD_CATEGORY_ID[selected]}&region=${regionId}`)
      .then((res) => res.json())
      .then((j: { subs?: string[] }) => {
        if (!cancelled) setAvailSubs(new Set(j.subs ?? []));
      })
      .catch(() => {
        if (!cancelled) setAvailSubs(null); // 조회 실패 시엔 전부 보여줌(막지 않음)
      });
    return () => {
      cancelled = true;
    };
  }, [selected, regionId]);

  // 선택 중이던 구가 비었거나 "○○ 전체"면, 그 운동이 있는 동네(기운 맞는 곳 먼저)로 옮긴다.
  useEffect(() => {
    if (!availSubs || loc.id === "me") return;
    const r = REGIONS.find((x) => x.id === regionId);
    const cur = r?.subs?.find((s) => s.id === loc.id);
    if (!r?.subs || (cur && cur.districts.length > 0 && availSubs.has(loc.id))) return;
    const next = bestSub(r, availSubs);
    if (next) setLoc(subToLoc(next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availSubs]);

  function pickMyLocation() {
    setLocError(null);
    if (!navigator.geolocation) {
      setLocError("이 브라우저에선 위치를 쓸 수 없어요. 지역을 골라주세요.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLoc({
          id: "me",
          label: "내 위치",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setSheetOpen(false);
      },
      () => setLocError("위치 권한이 없어요. 지역을 골라주세요."),
      { timeout: 8000 },
    );
  }

  // 스튜디오 카드 가로 넘기기 ↔ 지도 핀 동기화
  const railRef = useRef<HTMLDivElement>(null);
  const railScrolling = useRef(false);
  // 핀을 눌러 카드로 자동 스크롤하는 동안엔 스크롤 위치로 선택을 바꾸지 않음 (중간 카드들이 잠깐씩 선택되며 깜빡이던 원인)
  const autoScrolling = useRef(false);
  const autoTimer = useRef<ReturnType<typeof setTimeout>>();
  function onRailScroll() {
    if (autoScrolling.current) {
      clearTimeout(autoTimer.current);
      autoTimer.current = setTimeout(() => (autoScrolling.current = false), 120);
      return;
    }
    const el = railRef.current;
    if (!el || !studios?.length) return;
    const first = el.firstElementChild as HTMLElement | null;
    if (!first) return;
    const step = first.offsetWidth + 10;
    // 마지막 카드는 끝까지 못 밀려서 반올림하면 앞 카드로 잡힘 → 끝에 닿으면 마지막 카드
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
    const i = atEnd
      ? studios.length - 1
      : Math.max(0, Math.min(studios.length - 1, Math.round(el.scrollLeft / step)));
    if (studios[i].slug !== picked) {
      railScrolling.current = true;
      setPicked(studios[i].slug);
    }
  }
  useEffect(() => {
    // 핀을 눌러 picked 가 바뀐 경우에만 해당 카드로 스크롤 (카드를 넘겨서 바뀐 경우는 그대로)
    if (railScrolling.current) {
      railScrolling.current = false;
      return;
    }
    const el = railRef.current;
    const i = studios?.findIndex((x) => x.slug === picked) ?? -1;
    if (!el || i < 0) return;
    const card = el.children[i] as HTMLElement | undefined;
    if (!card) return;
    const left = card.offsetLeft - el.offsetLeft;
    if (Math.abs(el.scrollLeft - left) < 2) return;
    autoScrolling.current = true;
    clearTimeout(autoTimer.current);
    autoTimer.current = setTimeout(() => (autoScrolling.current = false), 800);
    el.scrollTo({ left, behavior: "smooth" });
  }, [picked, studios]);

  function open(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!selected) return null;

  const chip = (active: boolean) => ({
    borderColor: active ? "var(--green-700)" : "var(--line)",
    background: active ? "var(--green-700)" : "var(--paper)",
    color: active ? "#fff" : "var(--ink)",
    width: "auto",
    flex: "0 0 auto",
  });

  const region = REGIONS.find((x) => x.id === regionId);
  const locLabel =
    loc.id === "me"
      ? "내 위치"
      : region?.subs && loc.label !== region.label
        ? `${region.label} · ${loc.label}`
        : region?.label ?? loc.label;
  // 기운 맞는 동네 우선 배지 — 서울 추천 동네를 골랐을 때만
  const showFillBadge =
    fill.length > 0 && loc.id !== "me" && !!subRow?.recoIds.has(loc.id);
  // "서울 전체"·"경기 전체" 칩은 숨김 — 동네를 바로 고르게
  const visibleSubs =
    subRow?.list.filter((x) => x.districts.length > 0 && (!availSubs || availSubs.has(x.id))) ?? [];

  return (
    <div className="card place-cta">
      <p className="section-label">
        <span className="sec-num">05</span>어디서 시작하지?
      </p>

      {/* 운동: 한 줄 (넘치면 가로 스크롤) */}
      <div className="chips place-row" role="group" aria-label="운동">
        {recommendations.map((r) => (
          <button
            key={r.name}
            type="button"
            className="seg"
            style={chip(selected === r.name)}
            onClick={() => setSelected(r.name)}
            aria-pressed={selected === r.name}
          >
            {EXERCISE_EMOJI[r.name]} {r.name}
          </button>
        ))}
      </div>

      {/* 지역: 지금 고른 곳만 보여주고, 누르면 바텀시트 */}
      <div className="place-loc-row">
        <button type="button" className="place-loc-btn" onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
          📍 {locLabel} <span aria-hidden>▾</span>
        </button>
        {showFillBadge && (
          <span className="place-fill-badge">
            {fill.map((o) => <OhBadge key={o} o={o} />)} {fill.map((o) => OHAENG_WORD[o]).join("·")} 기운 동네 우선
          </span>
        )}
      </div>

      <div className="studio-map-wrap" aria-busy={loading}>
        {mapOk ? (
          <StudioMap
            center={loc}
            studios={studios ?? []}
            selected={picked}
            onSelect={onSelect}
            onUnavailable={onMapUnavailable}
          />
        ) : (
          <SchematicMap center={loc} studios={studios ?? []} selected={picked} onSelect={onSelect} />
        )}
        {studios && studios.length === 0 && !loading && (
          <div className="studio-map-empty">
            {loc.label} 근처엔 아직 {selected} 스튜디오가 없어요. 다른 지역이나 운동을 골라보세요.
          </div>
        )}
      </div>

      {/* 스튜디오: 가로로 넘기는 카드 — 넘기면 지도 핀도 같이 바뀜 */}
      {studios && studios.length > 0 && (
        <div className="studio-rail" ref={railRef} onScroll={onRailScroll}>
          {studios.map((s) => (
            <div key={s.slug} className={`studio-rail-item${s.slug === picked ? " is-picked" : ""}`}>
              <StudioCard s={s} />
            </div>
          ))}
        </div>
      )}

      <div className="stack" style={{ marginTop: 12 }}>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => open(obudDiscoverUrl(OBUD_URL, [selected]))}
        >
          오붓 지도에서 {selected} 더 보기
        </button>
      </div>

      {sheetOpen && (
        <div className="place-sheet-backdrop" onClick={() => setSheetOpen(false)}>
          <div
            className="place-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="지역 선택"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="place-sheet-head">
              <b>지역 선택</b>
              <button type="button" className="place-sheet-close" onClick={() => setSheetOpen(false)} aria-label="닫기">
                ✕
              </button>
            </div>

            <button type="button" className="seg place-me" style={chip(loc.id === "me")} onClick={pickMyLocation}>
              📍 내 위치에서 찾기
            </button>
            <p className="muted place-note">
              ‘내 위치’는 가까운 스튜디오를 찾는 데만 쓰여요. 위치 정보는 저장하거나 수집하지 않아요.
            </p>
            {locError && <p className="muted place-note">{locError}</p>}

            <div className="chips">
              {REGIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="seg"
                  style={chip(loc.id !== "me" && regionId === r.id)}
                  onClick={() => pickRegion(r)}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {/* 서울 하위 동네 (✨ 기운 맞는 동네 먼저). 선택한 운동이 없는 동네는 숨김 */}
            {visibleSubs.some((x) => subRow?.recoIds.has(x.id)) && (
              <p className="muted place-note place-reco-note">
                {fill.map((o) => <OhBadge key={o} o={o} />)} 표시는 내 사주에 부족한{" "}
                {fill.map((o) => OHAENG_WORD[o]).join("·")} 기운을 채워주는 추천 동네예요.
              </p>
            )}
            {visibleSubs.length > 0 && (
              <div className="chips place-subs">
                {visibleSubs.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    className="seg"
                    style={chip(loc.id === x.id)}
                    onClick={() => {
                      setLoc(subToLoc(x));
                      setSheetOpen(false);
                    }}
                  >
                    {subRow?.recoOh.get(x.id)?.map((o) => <OhBadge key={o} o={o} />)}
                    {x.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** 스튜디오 카드 — 오붓 지도 하단 카드 스타일 (사진 · 이름 · 별점 · 지역 · 카테고리) */
function StudioCard({ s }: { s: Studio }) {
  return (
    <a
      className="studio-card"
      href={obudPlaceUrl(OBUD_URL, s.slug)}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div className="studio-thumb">
        {s.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.image} alt="" loading="lazy" />
        ) : (
          <div className="studio-noimg" aria-hidden />
        )}
      </div>
      <div className="studio-info">
        <div className="studio-title">{s.title}</div>
        <div className="muted studio-meta">
          {s.reviewAverage ? (
            <>
              <span style={{ color: "#f2b400" }}>★</span> {s.reviewAverage.toFixed(1)}
              {s.reviewCount ? ` (${s.reviewCount})` : ""} ·{" "}
            </>
          ) : null}
          {s.region} · {s.categories.slice(0, 3).join(", ")}
        </div>
        {s.ohaengReason && <div className="studio-ohaeng">{s.ohaengReason}</div>}
      </div>
    </a>
  );
}
