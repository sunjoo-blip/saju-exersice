/**
 * 오행 보완 대상 계산 — "채워야 할 기운"을 구하는 보조 유틸.
 *
 * (운동 종목 선정은 AI 가 담당합니다. 여기서는 프롬프트/화면에 보여줄
 *  "보완 오행" 만 결정적으로 계산합니다.)
 */

import { ALL_OHAENG, OHAENG_SAENG, type Ohaeng } from "../saju/constants";
import type { OhaengDistribution } from "../saju/types";

/** 보완 기운을 고른 방식 — 화면 문구가 달라짐 */
export type FillMode = "missing" | "low" | "flow";

/** 가장 많은 오행들 (동점이면 여러 개) */
export function topOhaeng(ohaeng: OhaengDistribution): Ohaeng[] {
  const max = Math.max(...ALL_OHAENG.map((o) => ohaeng.counts[o]));
  return ALL_OHAENG.filter((o) => ohaeng.counts[o] === max);
}

/**
 * - missing: 비어 있는(0개) 오행이 있으면 그걸 전부 채움
 * - low:     빈 오행은 없는데 가장 많은 오행이 동점 → "가장 강한 기운"을 하나로 못 정하니 가장 적은 오행들을 채움
 * - flow:    가장 강한 오행이 하나 → 그 기운을 상생(相生)으로 흘려보낼 다음 오행 하나. 예) 금이 가장 강하면 금생수 → 수
 */
export function fillMode(ohaeng: OhaengDistribution): FillMode {
  if (ohaeng.missing.length > 0) return "missing";
  return topOhaeng(ohaeng).length > 1 ? "low" : "flow";
}

/** 보완해야 할 오행 */
export function fillTargets(ohaeng: OhaengDistribution): Ohaeng[] {
  const mode = fillMode(ohaeng);
  if (mode === "missing") return ohaeng.missing;
  if (mode === "low") {
    const min = Math.min(...ALL_OHAENG.map((o) => ohaeng.counts[o]));
    return ALL_OHAENG.filter((o) => ohaeng.counts[o] === min);
  }
  return [OHAENG_SAENG[ohaeng.dominant]];
}
