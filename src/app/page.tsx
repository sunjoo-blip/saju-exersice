"use client";

import { useRef, useEffect, useState } from "react";
import InputForm from "@/components/InputForm";
import ResultView from "@/components/ResultView";
import Character from "@/components/Character";
import Brand from "@/components/Brand";
import {
  Clover,
  PollockCharm,
  Ribbon,
  TalismanCorners,
  WalkingAnimals,
} from "@/components/Ornaments";
import type { SajuInput } from "@/lib/saju/types";
import type { Recommendation } from "@/lib/ai/schema";
import type { AnalyzeResponse, SajuResponse, SajuSuccess } from "@/lib/types";

type Step = "landing" | "input" | "loading" | "result" | "error";

/**
 * 마지막 결과를 브라우저(localStorage)에 보관하는 키.
 * - 같은 브라우저로 다시 접속하면 결과 화면을 그대로 보여줌 (30일, '처음으로' 누르면 지움)
 * - obud 로그인 왕복(?unlocked=1) 뒤에도 이걸로 복원
 */
const RESULT_STORAGE_KEY = "unwoonpalja:result";
/** 저장한 결과를 다시 보여주는 기간 (30일) */
const RESULT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export default function Home() {
  const [step, setStep] = useState<Step>("landing");
  // 사주 계산 결과(즉시) + AI 해석(나중에 채움)을 따로 들고 있음
  const [base, setBase] = useState<SajuSuccess | null>(null);
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [code, setCode] = useState<string>("");
  // 오늘 한도를 넘겼으면 안내 문구(= 버튼 비활성화 신호). null 이면 이용 가능.
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  // obud 로그인 후 복귀했는지 — true 면 결과지를 잠금 해제 상태로 렌더.
  const [unlocked, setUnlocked] = useState(false);
  // 저장 이미지(행운부적) 상단 "2027 정미년 · {닉네임}에게" 용. 결과 저장본과 같이 보관.
  const [nickname, setNickname] = useState<string>("");

  // 접속 코드는 localStorage 에 기억해 재입력 수고를 덜어줍니다.
  useEffect(() => {
    setCode(localStorage.getItem("accessCode") ?? "");
  }, []);

  // 같은 브라우저로 다시 오면 마지막 결과를 그대로 보여준다 (localStorage, 서버 저장 없음).
  // obud 로그인 후 복귀(?unlocked=1)면 잠금도 푼다.
  const didRestore = useRef(false);
  useEffect(() => {
    // 개발 모드(StrictMode)에선 effect 가 두 번 도는데, 두 번째엔 ?unlocked 가 이미 지워져 있어 잠금이 다시 걸림 → 한 번만
    if (didRestore.current) return;
    didRestore.current = true;
    const params = new URLSearchParams(window.location.search);
    const fromLogin = params.get("unlocked") === "1";
    try {
      const saved =
        localStorage.getItem(RESULT_STORAGE_KEY) ?? sessionStorage.getItem(RESULT_STORAGE_KEY);
      if (saved) {
        const {
          base: b,
          rec: r,
          recError: e,
          nickname: n,
          unlocked: u,
          savedAt,
        } = JSON.parse(saved) as {
          base: SajuSuccess | null;
          rec: Recommendation | null;
          recError: string | null;
          nickname?: string;
          unlocked?: boolean;
          savedAt?: number;
        };
        const fresh = !savedAt || Date.now() - savedAt < RESULT_TTL_MS;
        // AI 해석이 실패했던 결과는 다시 보여주지 않음 (새로 해보게)
        if (b && fresh && (r || fromLogin)) {
          setBase(b);
          setRec(r ?? null);
          setRecError(e ?? null);
          setNickname(n ?? "");
          setUnlocked(fromLogin || !!u);
          setStep("result");
          window.scrollTo({ top: 0 });
        } else if (!fresh) {
          localStorage.removeItem(RESULT_STORAGE_KEY);
        }
      }
    } catch {
      // 저장본이 깨졌으면 그냥 랜딩으로 둔다.
    }
    if (!fromLogin) return;
    // 마커는 한 번 쓰고 URL 에서 지운다(새로고침/공유 시 깔끔하게).
    const url = new URL(window.location.href);
    url.searchParams.delete("unlocked");
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, []);

  // 결과가 생기면(또는 AI 해석이 채워지면) 브라우저에 저장 — 로그인 왕복 + 다시 접속했을 때 그대로 보여주기.
  useEffect(() => {
    if (step !== "result" || !base) return;
    try {
      localStorage.setItem(
        RESULT_STORAGE_KEY,
        JSON.stringify({ base, rec, recError, nickname, unlocked, savedAt: Date.now() }),
      );
    } catch {
      // 저장 실패(용량/프라이빗 모드)해도 기능 자체엔 지장 없음.
    }
  }, [step, base, rec, recError, nickname, unlocked]);

  /** 결과에서 처음으로: 저장본을 지워서 다음 접속 땐 새로 시작 */
  function goHomeFromResult() {
    try {
      localStorage.removeItem(RESULT_STORAGE_KEY);
      sessionStorage.removeItem(RESULT_STORAGE_KEY);
    } catch {}
    setUnlocked(false);
    setStep("landing");
  }

  function saveCode(next: string) {
    setCode(next);
    localStorage.setItem("accessCode", next);
  }

  // 랜딩 '입장' 버튼: 입력 화면으로 넘어가기 전에 코드를 먼저 검증.
  // 성공하면 input 단계로 이동, 실패하면 Landing 에 에러를 돌려줌.
  async function enter(): Promise<string | null> {
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "x-access-code": encodeURIComponent(code) },
      });
      if (!res.ok) return "접속 코드가 올바르지 않아요.";
      // 입장과 동시에 오늘 한도를 미리 확인 → 초과면 입력 화면 버튼을 비활성화.
      await refreshQuota();
      setStep("input");
      return null;
    } catch {
      return "접속 확인 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.";
    }
  }

  /** 오늘 분석 가능 여부를 읽기 전용으로 확인(비용 없음). 실패 시엔 허용으로 간주. */
  async function refreshQuota() {
    try {
      const q = await (
        await fetch("/api/quota", {
          headers: { "x-access-code": encodeURIComponent(code) },
        })
      ).json();
      setBlockedMsg(q.ok && q.allowed === false ? q.message : null);
    } catch {
      setBlockedMsg(null);
    }
  }

  function post(path: string, input: SajuInput) {
    return fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-access-code": encodeURIComponent(code),
      },
      body: JSON.stringify(input),
    });
  }

  /** AI 해석 — 결과 화면을 먼저 보여준 뒤 백그라운드로 채움 */
  async function loadInterpretation(input: SajuInput) {
    setRec(null);
    setRecError(null);
    try {
      const data: AnalyzeResponse = await (
        await post("/api/analyze", input)
      ).json();
      if (!data.ok) {
        setRecError(data.error);
        return;
      }
      setRec(data.recommendation);
    } catch {
      setRecError("네트워크 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  async function analyze(input: SajuInput) {
    setNickname(input.nickname ?? "");
    setStep("loading");
    try {
      // 1) 사주 계산 + 추천 운동은 규칙 기반이라 즉시 응답.
      //    하루 한도를 넘겼으면 여기서 막혀 결과 화면으로 넘어가지 않음.
      const data: SajuResponse = await (await post("/api/saju", input)).json();
      if (!data.ok) {
        setErrorMsg(data.error);
        setStep("error");
        return;
      }
      setBase(data);
      // 2) AI 해석까지 받은 뒤에 결과 화면으로 — 그동안은 로딩(부적) 화면 유지.
      //    해석이 실패해도 결과 화면으로 넘어가 에러 안내를 보여줌.
      await loadInterpretation(input);
      setStep("result");
      window.scrollTo({ top: 0 });
    } catch {
      setErrorMsg("네트워크 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
      setStep("error");
    }
  }

  return (
    <main className="shell">
      {step === "landing" && (
        <Landing code={code} onCodeChange={saveCode} onEnter={enter} />
      )}

      {step === "input" && (
        <InputForm
          onSubmit={analyze}
          onBack={() => setStep("landing")}
          blockedMessage={blockedMsg}
        />
      )}

      {step === "loading" && <Loading />}

      {step === "result" && base && (
        <ResultView
          base={base}
          rec={rec}
          recError={recError}
          initialUnlocked={unlocked}
          nickname={nickname}
          onUnlocked={() => setUnlocked(true)}
          onHome={goHomeFromResult}
        />
      )}

      {step === "error" && (
        <ErrorView
          message={errorMsg}
          onRetry={() => setStep("input")}
          onHome={() => setStep("landing")}
        />
      )}
    </main>
  );
}

function Landing({
  code,
  onCodeChange,
  onEnter,
}: {
  code: string;
  onCodeChange: (v: string) => void;
  onEnter: () => Promise<string | null>;
}) {
  const [verifying, setVerifying] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  async function handleEnter() {
    if (code.trim().length === 0 || verifying) return;
    setVerifying(true);
    setCodeError(null);
    const err = await onEnter();
    if (err) setCodeError(err);
    setVerifying(false);
  }

  return (
    <div className="landing">
      <div className="ny-hero">
        <span className="ny-badge">
          <Clover size={14} color="#CDEFD2" />
          2027 정미년 신년 운동운
        </span>
        <h1 className="display">
          내 사주 속
          <br />
          새해 운동을 골라줄게
        </h1>
        <p className="sub">올해 나를 지켜줄 일주 동물은 누구?</p>
      </div>

      <div className="ny-talisman ny-landing-talisman" aria-hidden>
        <div className="ny-hanji">
          <div className="ny-hanji-in">
            <TalismanCorners size={28} inset={22} />
            <Clover
              size={190}
              color="var(--clover-pale)"
              className="ny-stage-clover"
            />
            <Character name="사자" size={150} className="ny-stage-main" />
            <Character
              name="여우"
              size={78}
              animated={false}
              className="ny-stage-left"
            />
            <Character
              name="토끼"
              size={76}
              animated={false}
              className="ny-stage-right"
            />
          </div>
        </div>
        <Ribbon style={{ top: -38 }} />
        <PollockCharm style={{ right: -26, bottom: -40 }} />
      </div>

      <div className="ny-code-card">
        <label htmlFor="access-code">접속 코드</label>
        <input
          id="access-code"
          className="input"
          placeholder="초대받은 코드를 입력하세요"
          value={code}
          onChange={(e) => {
            onCodeChange(e.target.value);
            if (codeError) setCodeError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleEnter();
          }}
          autoComplete="off"
        />
        {codeError && (
          <p className="error-text" style={{ margin: 0 }}>
            {codeError}
          </p>
        )}
        <button
          className="btn btn-primary"
          onClick={handleEnter}
          disabled={code.trim().length === 0 || verifying}
        >
          {verifying ? "확인 중…" : "내 새해 운동 부적 받기"}
        </button>
        <p className="ny-under">액운은 막고, 운동운은 올리고</p>
      </div>

      <section className="roster">
        <h2 className="roster-title">이 친구들 중 하나가 나와요</h2>
        <ul className="roster-grid">
          {ROSTER.map((name) => (
            <li key={name}>
              <span className="roster-tile">
                <Character name={name} size={56} animated={false} />
              </span>
              {name}
            </li>
          ))}
        </ul>
      </section>

      <p className="disclaimer">
        초대받은 분만 접속 코드로 이용할 수 있어요. 생년월일은 결과 계산에만
        쓰고 저장하지 않아요.
        <br />
        명리학 기반 엔터테인먼트 콘텐츠이며 과학적 진단이 아닙니다.
      </p>
    </div>
  );
}

const ROSTER = [
  "사자",
  "여우",
  "곰",
  "토끼",
  "고양이",
  "다람쥐",
  "기린",
  "학",
  "돌고래",
  "거북이",
];

function Loading() {
  return (
    <div className="ny-loading" role="status" aria-live="polite">
      <WalkingAnimals />
      <div className="ny-load-card">
        <div className="ny-hanji">
          <div className="ny-hanji-in">
            <TalismanCorners size={28} inset={22} />
            <Clover size={96} className="cl-spin" />
          </div>
        </div>
        <div className="ny-load-seal stamp-in" aria-hidden>
          obud
        </div>
      </div>
      <div className="ny-load-text">
        <h2>사주를 풀어보는 중…</h2>
        <p>
          오행과 신살을 살펴
          <br />내 운동 동물을 찾고 있어요.
        </p>
        <p className="ny-load-eta">⏱ 30초밖에 안 걸려요!</p>
      </div>
      <div className="ny-dots" aria-hidden>
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

function ErrorView({
  message,
  onRetry,
  onHome,
}: {
  message: string;
  onRetry: () => void;
  onHome: () => void;
}) {
  return (
    <div className="center" style={{ paddingTop: 64 }}>
      <h1 className="display">앗, 문제가 생겼어요</h1>
      <div className="notice" style={{ textAlign: "left", margin: "16px 0" }}>
        {message}
      </div>
      <div className="stack">
        <button className="btn btn-primary" onClick={onRetry}>
          다시 시도하기
        </button>
        <button className="btn btn-ghost" onClick={onHome}>
          처음으로
        </button>
      </div>
    </div>
  );
}
