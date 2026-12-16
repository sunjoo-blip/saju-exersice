/**
 * OpenAI 호출 + 응답 검증 (명세 F4, 비기능: AI 실패/잘못된 JSON 예외 처리).
 * 서버 전용 모듈 — OPENAI_API_KEY 환경변수를 사용합니다.
 */

import OpenAI from "openai";
import { recommendationSchema, type Recommendation } from "./schema";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";
import type { SajuResult } from "../saju/types";
import { iljuType } from "../saju/iljuTypes";
import { ALLOWED_EXERCISES, OHAENG_EXERCISES, type Exercise } from "../exercise/catalog";
import { fillTargets } from "../exercise/pick";

/**
 * gpt-5 / o 계열은 추론 모델이라 기본 설정이면 응답이 20초 이상 걸립니다.
 * 카피 작성에는 깊은 추론이 필요 없으므로 effort 를 최소로 낮춥니다.
 * (OPENAI_REASONING_EFFORT 로 덮어쓰기 가능)
 */
function reasoningOptions(model: string): Record<string, string> {
  const override = process.env.OPENAI_REASONING_EFFORT;
  if (override) return { reasoning_effort: override };
  // gpt-5.4 계열은 'minimal' 미지원(none/low/medium/high/xhigh)이라 'none' 사용.
  if (/^gpt-5/.test(model)) return { reasoning_effort: "none" };
  if (/^o\d/.test(model)) return { reasoning_effort: "low" };
  return {};
}

export class RecommendationError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NO_API_KEY"
      | "AI_FAILED"
      | "INVALID_JSON"
      | "SCHEMA_INVALID",
  ) {
    super(message);
    this.name = "RecommendationError";
  }
}

let client: OpenAI | null = null;
function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new RecommendationError(
      "OPENAI_API_KEY 환경변수가 설정되지 않았습니다.",
      "NO_API_KEY",
    );
  }
  if (!client) client = new OpenAI({ apiKey });
  return client;
}

export async function generateRecommendation(
  saju: SajuResult,
  nickname?: string,
): Promise<Recommendation> {
  const openai = getClient();
  const model = process.env.OPENAI_MODEL || "gpt-5.4-mini";

  let raw: string | null = null;
  try {
    const completion = await openai.chat.completions.create({
      model,
      response_format: { type: "json_object" },
      ...reasoningOptions(model),
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(saju, nickname) },
      ],
    });
    raw = completion.choices[0]?.message?.content ?? null;
  } catch (err) {
    throw new RecommendationError(
      `AI 호출에 실패했습니다: ${(err as Error).message}`,
      "AI_FAILED",
    );
  }

  if (!raw) {
    throw new RecommendationError("AI 응답이 비어 있습니다.", "AI_FAILED");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new RecommendationError(
      "AI 응답이 올바른 JSON이 아닙니다.",
      "INVALID_JSON",
    );
  }

  repairRecommendations(parsed, saju);
  const result = recommendationSchema.safeParse(parsed);
  if (!result.success) {
    throw new RecommendationError(
      `AI 응답이 스키마를 만족하지 않습니다: ${result.error.issues
        .map((i) => i.path.join("."))
        .join(", ")}`,
      "SCHEMA_INVALID",
    );
  }

  return applyIljuType(result.data, saju);
}

/**
 * 60일주 표의 고정값을 덮어씀 — AI 가 프롬프트를 어겨도 같은 일주면 항상 같은
 * 유형명·한 줄·캐릭터·1위 운동이 나오도록.
 */
function applyIljuType(rec: Recommendation, saju: SajuResult): Recommendation {
  const t = iljuType(saju.pillars.day.gan, saju.pillars.day.jiji);
  if (!t) return rec;
  const recos = [...rec.recommendations];
  const idx = recos.findIndex((r) => r.name === t.exercise);
  if (idx > 0) {
    const [top] = recos.splice(idx, 1);
    recos.unshift(top);
  } else if (idx === -1) {
    // AI 가 1위 운동을 빠뜨린 경우: 3위를 빼고 1위로 넣음
    recos.pop();
    recos.unshift({
      name: t.exercise,
      reason: `${t.typeName}에게 가장 잘 맞는 운동이에요. ${t.hook}.`,
    });
  }
  return {
    ...rec,
    typeName: t.typeName,
    oneLiner: t.hook,
    character: t.character,
    recommendations: recos,
  };
}

/* ---------- AI 가 운동 이름을 조금 다르게 쓴 경우 바로잡기 ---------- */

const compact = (v: string) => v.toLowerCase().replace(/[\s·._\-/()]/g, "").replace(/공식$/, "");

/** 목록 밖이지만 뜻이 분명한 이름 */
const EXERCISE_ALIAS: Record<string, Exercise> = {
  헬스: "GYM",
  웨이트: "GYM",
  웨이트트레이닝: "GYM",
  근력운동: "GYM",
  피트니스: "GYM",
  하이록스: "하이록스 공식",
  hyrox: "하이록스 공식",
  f45: "F45/FS8",
  fs8: "F45/FS8",
  플라잉: "플라잉 요가",
  에어리얼요가: "플라잉 요가",
  안티그래비티요가: "플라잉 요가",
  번지: "번지 피트니스",
  번지점프피트니스: "번지 피트니스",
  사이클: "스피닝",
  실내사이클: "스피닝",
  킥복싱: "복싱",
  그룹pt: "그룹 트레이닝",
  소도구필라테스: "필라테스",
  기구필라테스: "필라테스",
  리포머필라테스: "필라테스",
  사운드배스: "싱잉볼",
  명상: "싱잉볼",
  암벽등반: "클라이밍",
  볼더링: "클라이밍",
};

export function normalizeExercise(raw: unknown): Exercise | null {
  if (typeof raw !== "string") return null;
  const exact = ALLOWED_EXERCISES.find((e) => e === raw.trim());
  if (exact) return exact;
  const c = compact(raw);
  if (!c) return null;
  const same = ALLOWED_EXERCISES.find((e) => compact(e) === c);
  if (same) return same;
  if (EXERCISE_ALIAS[c]) return EXERCISE_ALIAS[c];
  // "하이록스 클래스", "F45 트레이닝" 처럼 앞뒤에 말이 붙은 경우: 가장 긴 이름부터 포함 여부
  const byLen = [...ALLOWED_EXERCISES].sort((x, y) => compact(y).length - compact(x).length);
  return (
    byLen.find((e) => c.includes(compact(e))) ??
    Object.entries(EXERCISE_ALIAS)
      .sort((x, y) => y[0].length - x[0].length)
      .find(([k]) => c.includes(k))?.[1] ??
    null
  );
}

/**
 * 스키마 검증 전에 recommendations 를 손봄: 이름 표기 보정 → 중복·목록 밖 제거 →
 * 3개가 안 되면 보완 오행 운동으로 채움. (AI 한 번 실수로 결과지 전체가 실패하지 않게)
 */
function repairRecommendations(parsed: unknown, saju: SajuResult) {
  if (!parsed || typeof parsed !== "object") return;
  const obj = parsed as { recommendations?: unknown };
  if (!Array.isArray(obj.recommendations)) return;
  const used = new Set<Exercise>();
  const fixed: { name: Exercise; reason: string; basis?: unknown }[] = [];
  for (const item of obj.recommendations) {
    if (!item || typeof item !== "object") continue;
    const r = item as { name?: unknown; reason?: unknown; basis?: unknown };
    const name = normalizeExercise(r.name);
    if (!name || used.has(name)) {
      console.warn("[recommend] 목록 밖 운동 이름 보정 실패:", r.name);
      continue;
    }
    if (name !== r.name) console.warn("[recommend] 운동 이름 보정:", r.name, "→", name);
    used.add(name);
    const reason = typeof r.reason === "string" && r.reason.trim() ? r.reason.slice(0, 300) : "";
    fixed.push({ ...r, name, reason: reason || "부족한 기운을 채우기 좋은 운동이에요." });
  }
  if (fixed.length < 3) {
    const pool = [...fillTargets(saju.ohaeng).flatMap((o) => OHAENG_EXERCISES[o]), ...ALLOWED_EXERCISES];
    for (const name of pool) {
      if (fixed.length >= 3) break;
      if (used.has(name)) continue;
      used.add(name);
      fixed.push({ name, reason: "부족한 기운을 채우기 좋은 운동이에요." });
    }
  }
  obj.recommendations = fixed.slice(0, 3);
}
