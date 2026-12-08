/**
 * 운동사주 캐릭터 — 3D 토이 스타일 동물 10종 × 운동 16종 장면 160개.
 * 이미지: public/characters/<동물>/<운동>.webp (12프레임 반복) · .png (공유 카드용 정지 컷)
 * - name: 캐릭터 (기린·고양이·사자·여우·곰·다람쥐·토끼·학·돌고래·거북이)
 * - exercise: 운동. 없거나 그 동물의 장면이 없으면 기본 포즈(idle).
 *   → 잠금 상태에서는 exercise 를 넘기지 않아 1위 운동이 그림으로 새지 않게 함.
 * - animated=false: 고해상도 정지 PNG 640px (공유 카드 캡처·도감용, 픽셀 확대 없이 부드럽게)
 */

import type { Exercise } from "@/lib/exercise/catalog";
import { THUMB_FIT } from "@/lib/exercise/thumbFit";

export const ANIMAL_KEY: Record<string, string> = {
  기린: "giraffe",
  고양이: "cat",
  사자: "lion",
  여우: "fox",
  곰: "bear",
  다람쥐: "squirrel",
  토끼: "rabbit",
  학: "crane",
  돌고래: "dolphin",
  거북이: "turtle",
};

export const EXERCISE_SLUG: Record<Exercise, string> = {
  바레: "barre",
  스피닝: "spinning",
  싱잉볼: "singingbowl",
  요가: "yoga",
  필라테스: "pilates",
  "번지 피트니스": "bungee",
  클라이밍: "climbing",
  "플라잉 요가": "aerial",
  "F45/FS8": "f45",
  GYM: "gym",
  복싱: "boxing",
  크로스핏: "crossfit",
  "하이록스 공식": "hyrox",
  SNPE: "snpe",
  "그룹 트레이닝": "group",
  발레: "ballet",
};

/** 이 동물이 이 운동을 하는 장면이 있는지 */
export function hasScene(name: string, exercise?: string): boolean {
  const key = ANIMAL_KEY[name];
  const slug = exercise ? EXERCISE_SLUG[exercise as Exercise] : undefined;
  return !!key && !!slug;
}

/** 캐릭터 그림을 다시 뽑으면 올려주세요 — CDN 에선 이 값이 폴더 이름이 돼서 옛 그림 캐시와 안 섞여요.
 *  올릴 때: scripts/upload-characters.sh (이 값을 읽어서 같은 폴더로 업로드) */
export const ASSET_VERSION = "20261208";

/** 설정하면 S3/CloudFront 에서 그림을 가져옴. 비우면 public/characters (로컬 개발용)
 *  예) NEXT_PUBLIC_CHARACTER_CDN=https://dxxxx.cloudfront.net/saju/characters */
const CDN = (process.env.NEXT_PUBLIC_CHARACTER_CDN || "").replace(/\/+$/, "");
export const CHARACTER_FROM_CDN = Boolean(CDN);

/** 동물키/슬러그/확장자 → 실제 URL */
export function characterAsset(animalKey: string, slug: string, ext: "webp" | "png"): string {
  return CDN
    ? `${CDN}/${ASSET_VERSION}/${animalKey}/${slug}.${ext}`
    : `/characters/${animalKey}/${slug}.${ext}?v=${ASSET_VERSION}`;
}

/** 이미지 경로. 장면이 없으면 기본 포즈. */
export function characterSrc(name: string, exercise?: string, animated = true): string | null {
  const key = ANIMAL_KEY[name];
  if (!key) return null;
  const slug = hasScene(name, exercise) ? EXERCISE_SLUG[exercise as Exercise] : "idle";
  return characterAsset(key, slug, animated ? "webp" : "png");
}

/** TOP3 썸네일용: 장면별로 잘리지 않는 만큼 확대·가운데 정렬하는 스타일 */
export function thumbFitStyle(name: string, exercise?: string): React.CSSProperties | undefined {
  const key = ANIMAL_KEY[name];
  if (!key) return undefined;
  const slug = hasScene(name, exercise) ? EXERCISE_SLUG[exercise as Exercise] : "idle";
  const fit = THUMB_FIT[`${key}/${slug}`];
  if (!fit) return undefined;
  const [s, dx, dy] = fit;
  return { width: `${s * 100}%`, transform: `translate(${dx}%, ${dy}%)` };
}

export default function Character({
  name,
  exercise,
  size = 240,
  animated = true,
  className,
  style,
}: {
  name: string;
  exercise?: string;
  size?: number;
  animated?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const src = characterSrc(name, exercise, animated);
  if (!src) return null;
  const label = hasScene(name, exercise) ? `${exercise}하는 ${name}` : name;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`toy-char${animated ? "" : " toy-still"}${className ? ` ${className}` : ""}`}
      style={style}
      src={src}
      alt={label}
      width={size}
      height={size}
      draggable={false}
      // 공유 이미지 저장(html-to-image)이 CDN 그림을 캔버스에 그리려면 CORS 요청이어야 함
      crossOrigin={CHARACTER_FROM_CDN ? "anonymous" : undefined}
    />
  );
}
