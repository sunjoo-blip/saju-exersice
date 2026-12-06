/**
 * GET /api/studios/availability?categoryIds=14&region=seoul
 * 선택한 운동(카테고리)에 대해 서울·경기 하위 지역 중 어디에 등록된 스튜디오가 있는지만 알려줍니다.
 * - 각 서울 구를 실제 검색과 동일한 bounds 로 limit=1 프록시 조회
 *   → 칩을 선택했을 때 실제로 스튜디오가 뜰 구만 반환(= 빈 구 칩을 숨기기 위함)
 * - "서울 전체"(seoul_all)는 하위 구가 하나라도 있으면 사용 가능으로 봄
 * - 로그인/토큰 불필요 (오붓 쪽 OptionalAuth), obud 응답은 300초 캐시
 * - 서울만 하위 구를 가지므로 시/도 줄은 필터하지 않음(요청 수 최소화)
 */

import { NextResponse } from "next/server";
import { boundsAround, REGIONS } from "@/lib/studios/areas";

export const runtime = "nodejs";

const OBUD_API = process.env.OBUD_API_URL || "https://api.obud.co";

/** 해당 좌표 bounds 안에 그 카테고리 스튜디오가 1곳이라도 있는지 */
async function hasStudio(lat: number, lng: number, categoryIds: number[]): Promise<boolean> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    limit: "1",
    sort: "distance",
  });
  const b = boundsAround(lat, lng);
  for (const [k, v] of Object.entries(b)) params.set(k, String(v));
  for (const id of categoryIds) params.append("categoryIds", String(id));
  try {
    const res = await fetch(`${OBUD_API}/v4/search/places/list?${params}`, {
      headers: { "accept-language": "ko" },
      next: { revalidate: 300 },
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { value?: unknown[] };
    return (json.value?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const categoryIds = (url.searchParams.get("categoryIds") ?? "")
    .split(",")
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 3);

  if (categoryIds.length === 0) {
    return NextResponse.json({ ok: false, subs: [] }, { status: 400 });
  }

  // ?region=seoul|gyeonggi (기본 seoul) — 그 시/도의 실 하위 지역만 병렬 조회 ("○○ 전체"는 districts 가 비어 제외)
  const regionId = url.searchParams.get("region") || "seoul";
  const region = REGIONS.find((r) => r.id === regionId);
  if (!region?.subs) return NextResponse.json({ ok: true, subs: [] });
  const realSubs = region.subs.filter((s) => s.districts.length > 0);
  const flags = await Promise.all(realSubs.map((s) => hasStudio(s.lat, s.lng, categoryIds)));

  const subs = realSubs.filter((_, i) => flags[i]).map((s) => s.id);
  const allId = region.subs.find((s) => s.districts.length === 0)?.id;
  if (subs.length > 0 && allId) subs.push(allId); // 하위 지역이 하나라도 있으면 "○○ 전체" 노출

  return NextResponse.json({ ok: true, subs });
}
