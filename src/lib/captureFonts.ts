/**
 * 행운부적 저장(html-to-image)용 웹폰트 CSS.
 *
 * html-to-image 는 기본으로 "쓰인 글꼴의 @font-face 전부"를 내려받아 이미지에 넣는데,
 * 구글 한글 폰트는 글꼴·굵기마다 조각 파일이 100개 넘게 쪼개져 있어요.
 * (Noto Sans KR 3굵기 + Noto Serif KR 3굵기면 수백 개 → 폰에서 느리거나 브라우저가 요청을 거절)
 * 그래서 이미지 안에 실제로 있는 글자가 들어 있는 조각만 골라 data URL 로 넣어요.
 */

// globals.css 의 @import 와 같은 주소여야 해요
const FONT_CSS_URL =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800&family=Jua&family=Noto+Serif+KR:wght@500;700;900&display=swap";

let cssPromise: Promise<string> | null = null;
const fontCache = new Map<string, Promise<string>>();

function loadCss(): Promise<string> {
  if (!cssPromise) {
    cssPromise = fetch(FONT_CSS_URL)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .catch((e) => {
        cssPromise = null; // 다음 저장 때 다시 시도
        throw e;
      });
  }
  return cssPromise;
}

function toDataUrl(url: string): Promise<string> {
  let p = fontCache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.blob())
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result));
            fr.onerror = reject;
            fr.readAsDataURL(blob);
          }),
      );
    p.catch(() => fontCache.delete(url));
    fontCache.set(url, p);
  }
  return p;
}

const norm = (f: string) => f.trim().replace(/^["']|["']$/g, "").toLowerCase();

/** "U+AC00-D7A3, U+0041" → [[0xAC00, 0xD7A3], [0x41, 0x41]] */
function parseRange(range: string): [number, number][] {
  return range.split(",").map((part) => {
    const [a, b] = part.trim().replace(/^U\+/i, "").split("-");
    const lo = parseInt(a.replace(/\?/g, "0"), 16);
    const hi = b ? parseInt(b, 16) : parseInt(a.replace(/\?/g, "F"), 16);
    return [lo, hi];
  });
}

/** node 안의 글자·글꼴에 맞는 @font-face 만 data URL 로 묶은 CSS. 실패하면 "" (기본 글꼴로 그려짐) */
export async function captureFontCSS(node: HTMLElement): Promise<string> {
  try {
    const css = await loadCss();
    const codes = new Set<number>();
    for (const ch of node.textContent ?? "") codes.add(ch.codePointAt(0)!);
    const families = new Set<string>();
    node.querySelectorAll<HTMLElement>("*").forEach((el) => {
      getComputedStyle(el)
        .fontFamily.split(",")
        .forEach((f) => families.add(norm(f)));
    });

    const blocks = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    const picked = blocks.filter((b) => {
      const fam = /font-family:\s*([^;]+);/.exec(b)?.[1];
      if (!fam || !families.has(norm(fam))) return false;
      const range = /unicode-range:\s*([^;]+);/.exec(b)?.[1];
      if (!range) return true;
      const ranges = parseRange(range);
      for (const c of codes) if (ranges.some(([lo, hi]) => c >= lo && c <= hi)) return true;
      return false;
    });

    const out = await Promise.all(
      picked.map(async (b) => {
        const url = /url\(([^)]+)\)/.exec(b)?.[1]?.replace(/["']/g, "");
        if (!url) return "";
        return b.replace(/url\([^)]+\)/, `url(${await toDataUrl(url)})`);
      }),
    );
    return out.join("\n");
  } catch {
    return "";
  }
}
