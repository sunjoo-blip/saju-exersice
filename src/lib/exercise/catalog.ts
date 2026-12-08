/**
 * 운동 카탈로그 — 오붓 카테고리 ID, 오행/신살 → 운동 매핑 (콘텐츠 기획용 규칙).
 *
 * 추천 운동은 AI 가 고르지 않고 이 규칙으로 결정합니다. (같은 사주 → 항상 같은 추천)
 * AI 는 이미 정해진 운동에 대해 "왜 어울리는지" 문장만 씁니다.
 *
 * ⚠️ 매핑은 과학적 판정이 아닌 엔터테인먼트용 기획 규칙입니다. 튜닝은 여기서만 하면 됩니다.
 */

import type { Ohaeng } from "../saju/constants";

export const ALLOWED_EXERCISES = [
  "요가",
  "필라테스",
  "바레",
  "발레",
  "하이록스 공식",
  "크로스핏",
  "GYM",
  "싱잉볼",
  "클라이밍",
  "번지 피트니스",
  "플라잉 요가",
  "SNPE",
  "스피닝",
  "F45/FS8",
  "그룹 트레이닝",
  "복싱",
] as const;

export type Exercise = (typeof ALLOWED_EXERCISES)[number];

/** 오붓 지도(/discover?categoryIds=) 카테고리 ID */
export const OBUD_CATEGORY_ID: Record<Exercise, number> = {
  요가: 1,
  필라테스: 2,
  바레: 4,
  발레: 9,
  "하이록스 공식": 34,
  크로스핏: 35,
  GYM: 33,
  싱잉볼: 14,
  클라이밍: 15,
  "번지 피트니스": 23,
  "플라잉 요가": 24,
  SNPE: 12,
  스피닝: 25,
  "F45/FS8": 31,
  "그룹 트레이닝": 5,
  복싱: 36,
};

/** 결과 카드/추천 목록에 쓰는 운동 아이콘 */
export const EXERCISE_EMOJI: Record<Exercise, string> = {
  요가: "🧘",
  필라테스: "🤸",
  바레: "🩰",
  발레: "🩰",
  "하이록스 공식": "🏃",
  크로스핏: "🏋️",
  GYM: "💪",
  싱잉볼: "🔔",
  클라이밍: "🧗",
  "번지 피트니스": "🪢",
  "플라잉 요가": "🕊️",
  SNPE: "🦴",
  스피닝: "🚴",
  "F45/FS8": "⏱️",
  "그룹 트레이닝": "👯",
  복싱: "🥊",
};

/**
 * 오행 보완 운동 — "부족한 기운을 채워주는" 운동. (메인 추천 근거)
 * 목: 늘이고 뻗는 / 화: 심박을 올려 발산 / 토: 코어·중심 / 금: 근력·정확함 / 수: 흐르듯 부드러운
 */
export const OHAENG_EXERCISES: Record<Ohaeng, Exercise[]> = {
  목: ["요가", "플라잉 요가", "클라이밍"],
  화: ["복싱", "스피닝", "번지 피트니스", "그룹 트레이닝"],
  토: ["필라테스", "바레", "SNPE"],
  금: ["GYM", "크로스핏", "하이록스 공식", "F45/FS8"],
  수: ["발레", "싱잉볼", "바레"],
};

/** 오행 보완 방향 설명 (프롬프트/화면 공용) */
export const OHAENG_FILL_HINT: Record<Ohaeng, string> = {
  목: "몸을 길게 늘이고 뻗어 성장의 기운을 채우는",
  화: "심박을 올려 열정과 발산의 기운을 채우는",
  토: "코어와 중심을 잡아 안정의 기운을 채우는",
  금: "근력과 정확함으로 단단한 기운을 채우는",
  수: "흐르듯 부드러운 움직임으로 유연함의 기운을 채우는",
};

/** 여러 기운을 한 문장으로 묶을 때 쓰는 짧은 표현 — [이어질 때(~고), 끝날 때(~는)] */
const OHAENG_FILL_SHORT: Record<Ohaeng, [string, string]> = {
  목: ["몸을 길게 늘이고", "몸을 길게 늘이는"],
  화: ["심박을 올리고", "심박을 올리는"],
  토: ["중심을 잡고", "중심을 잡는"],
  금: ["근력을 키우고", "근력을 키우는"],
  수: ["부드럽게 흐르고", "부드럽게 흐르는"],
};

/** "…운동으로 채워보세요." 한 문장. 기운이 여러 개면 하나로 묶어 반복을 피함 */
export function fillHintSentence(targets: Ohaeng[]): string {
  if (targets.length === 0) return "";
  if (targets.length === 1) return `${OHAENG_FILL_HINT[targets[0]]} 운동으로 채워보세요.`;
  const parts = targets.map((o, i) => OHAENG_FILL_SHORT[o][i === targets.length - 1 ? 1 : 0]);
  return `${parts.join(", ")} 운동으로 채워보세요.`;
}

/** 신살 성향 운동 — 보조 추천 근거 */
export const SINSAL_EXERCISES: Record<string, Exercise[]> = {
  역마살: ["바레", "클라이밍", "스피닝", "하이록스 공식"],
  화개살: ["요가", "필라테스", "싱잉볼", "SNPE"],
  도화살: ["발레", "바레", "플라잉 요가", "그룹 트레이닝"],
  백호살: ["복싱", "크로스핏", "하이록스 공식"],
};

export const SINSAL_HINT: Record<string, string> = {
  역마살: "변화·이동감 있는 운동",
  화개살: "혼자 몰입하거나 내면에 집중하는 운동",
  도화살: "표현·교류를 즐기는 운동",
  백호살: "강렬하게 발산하는 운동",
};

/**
 * 오붓 지도 링크 + UTM (오붓도비 캠페인).
 * utm_content = "cat_" + 카테고리 ID 목록 (예: 단일 "cat_1", 추천 3개 "cat_1_2_4")
 * → GA4 에서 어떤 추천 결과로 넘어왔는지 구분. 값은 소문자/숫자/_ 만 사용.
 */
export function obudDiscoverUrl(base: string, exercises: Exercise[]): string {
  const params = new URLSearchParams();
  const ids = exercises.map((e) => OBUD_CATEGORY_ID[e]);
  for (const id of ids) params.append("categoryIds", String(id));
  params.set("utm_source", "saju_exercise");
  params.set("utm_medium", "referral");
  params.set("utm_campaign", "obud_dobby");
  params.set("utm_content", `cat_${ids.join("_")}`);
  return `${base.replace(/\/$/, "")}/discover?${params.toString()}`;
}

/**
 * 일반인에게 낯설 수 있는 운동의 한두 문장 설명 — 결과지 운동명 옆 "?" 말풍선에 노출.
 * 없는 운동(요가·필라테스·GYM·복싱·발레·클라이밍·스피닝)은 "?" 버튼이 안 나옴.
 */
export const EXERCISE_DESC: Partial<Record<Exercise, string>> = {
  바레: "발레 바(봉)를 잡고 발레·필라테스·요가 동작을 섞어 하는 근력 운동. 작은 동작을 반복해 하체와 코어를 탄탄하게 만들어요.",
  "하이록스 공식":
    "1km 달리기 8번 사이사이에 썰매 밀기·로잉·월볼 같은 운동 8가지를 끼워 넣는 피트니스 레이스. 하이록스 공식 인증 짐에서 대회 방식 그대로 훈련해요.",
  "번지 피트니스": "천장에 연결된 번지 줄을 허리에 차고 뛰고 날듯이 움직이는 유산소 운동. 관절 부담은 적고 재미는 커요.",
  "F45/FS8":
    "F45는 45분 동안 여러 기구를 도는 고강도 서킷 그룹 운동, FS8은 같은 브랜드의 필라테스·요가·근력을 섞은 저충격 서킷 수업이에요.",
  SNPE: "바른자세 척추운동. 전용 벨트와 도구로 틀어진 척추·골반을 스스로 바로잡고 속근육을 강화하는 국내 개발 교정 운동이에요.",
  싱잉볼: "금속 그릇(싱잉볼)을 두드리거나 문질러 나는 소리와 진동에 맞춰 호흡하고 쉬는 명상·이완 수업이에요.",
  크로스핏: "역도·체조·달리기를 섞은 고강도 운동을 매일 바뀌는 프로그램(WOD)으로 다 같이 하는 운동이에요.",
  "플라잉 요가": "천장에 매단 해먹(천)에 몸을 맡기고 하는 요가. 거꾸로 매달리는 동작으로 척추를 시원하게 늘려줘요.",
  "그룹 트레이닝": "코치 한 명이 소규모 인원을 함께 이끄는 근력·체력 수업. 혼자보다 덜 지루하고 자세도 봐줘요.",
};
