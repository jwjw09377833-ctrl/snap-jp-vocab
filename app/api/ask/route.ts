import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const MODEL_CANDIDATES = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-3.5-flash-lite"];

const PARTICLE_HINTS: Record<string, string> = {
  を: "を(오)는 동작을 당하는 대상('~을/를')을 표시하는 조사예요. が(이/가)는 주어, で(에서/으로)는 장소·수단이라 구분해서 외우면 쉬워요.\n• 예: ごはんを食べる(밥을 먹다), みずをのむ(물을 마시다)",
  は: "は(와)는 문장의 주제('~은/는')를 세울 때 써요. 글자는 は(하)지만 조사일 땐 '와'로 읽어요.\n• 예: わたしはがくせいです(저는 학생이에요)",
  が: "が(가)는 주어('~이/가')를 표시해요. 좋아하다(すきだ), 있다(ある/いる) 앞에는 꼭 が를 써요.\n• 예: ねこがすきです(고양이를 좋아해요)",
  に: "に(니)는 시간('~시에'), 가만히 있는 위치('~에'), 대상('~에게'), 도착점('~에 가다')을 나타내요.\n• 예: 7じにおきる(7시에 일어나다), へやにいる(방에 있다)",
  で: "で(데)는 동작이 일어나는 장소('~에서')와 수단('~으로')을 나타내요. 가만히 있는 위치(に)와 구분해요.\n• 예: カフェでべんきょうする(카페에서 공부하다), バスでいく(버스로 가다)",
  と: "と(토)는 '~와/과', '~랑(함께)'을 뜻해요.\n• 예: ともだちとあそぶ(친구랑 놀다)",
  の: "の(노)는 명사와 명사를 잇는 '~의', '~인' 연결고리예요.\n• 예: にほんごのほん(일본어 책)",
  も: "も(모)는 '~도(역시)'라는 뜻으로 は·が·を 자리에 대신 들어가요.\n• 예: わたしもいく(나도 갈래)",
  から: "から(카라)는 시작('~부터', '~에서')과 이유('~니까')를 나타내요.\n• 예: 9じから(9시부터)",
  まで: "まで(마데)는 끝('~까지')을 나타내요.\n• 예: えきまであるく(역까지 걷다)",
  へ: "へ(에)는 이동 방향('~쪽으로', '~로')을 나타내며, 조사일 땐 '에'로 읽어요.\n• 예: とうきょうへいく(도쿄로 가다)",
};

async function lookupJisho(term: string) {
  const clean = term.replace(/[①②③★〜~\s/]+/g, " ").trim().split(" ")[0] ?? "";
  if (!clean || clean.length > 20) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(
      `https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(clean)}`,
      { signal: controller.signal },
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: Array<{
        japanese?: Array<{ word?: string; reading?: string }>;
        senses?: Array<{ parts_of_speech?: string[] }>;
      }>;
    };
    const first = data.data?.[0];
    if (!first) return null;
    return {
      word: first.japanese?.[0]?.word ?? "",
      reading: first.japanese?.[0]?.reading ?? "",
      pos: (first.senses?.[0]?.parts_of_speech ?? []).slice(0, 2).join(", "),
    };
  } catch {
    return null;
  }
}

async function askGemini(
  apiKey: string,
  payload: { japanese: string; reading: string; meaning: string; category: string; memo: string; question: string },
): Promise<string | null> {
  const prompt = `일본어 초보 학습자가 단어장 카드를 보며 질문했습니다.
항목: ${payload.japanese} (읽기: ${payload.reading || "없음"}, 뜻: ${payload.meaning}, 분류: ${payload.category}${payload.memo ? `, 기존 메모: ${payload.memo}` : ""})
질문: ${payload.question}

규칙:
- 어려운 문법 용어 대신 초보자도 바로 이해할 수 있는 쉬운 한국어로 답하세요.
- 3~5줄 이내로 핵심만 간결하게 설명하고, 짧은 일본어 예문 1~2개(한국어 뜻 포함)를 넣어 주세요.
- 절대로 **, *, # 같은 마크다운 기호를 쓰지 말고 순수 일반 텍스트로만 답하세요.`;

  for (const model of MODEL_CANDIDATES) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 1000 },
          }),
        },
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text.replace(/\*\*/g, "");
    } catch {
      continue;
    }
  }
  return null;
}

async function buildFallbackAnswer(payload: {
  japanese: string;
  reading: string;
  meaning: string;
  category: string;
  memo: string;
  question: string;
}): Promise<string> {
  const jp = payload.japanese.trim();
  if (PARTICLE_HINTS[jp]) {
    return PARTICLE_HINTS[jp];
  }

  const lines: string[] = [];
  lines.push(`'${jp}'${payload.reading ? `(${payload.reading})` : ""}의 뜻은 '${payload.meaning}'이에요.`);
  if (payload.memo) {
    lines.push(`• 기존 메모: ${payload.memo}`);
  }

  const jisho = await lookupJisho(jp);
  if (jisho && jisho.word && jisho.word !== jp) {
    lines.push(`• 한자 표기: ${jisho.word}${jisho.reading ? ` (${jisho.reading})` : ""}`);
  }

  const qLower = payload.question.toLowerCase();
  if (qLower.includes("발음") || qLower.includes("읽")) {
    if (payload.reading) lines.push(`• 발음: '${payload.reading}'로 읽으면 돼요.`);
  } else if (qLower.includes("다르") || qLower.includes("차이") || qLower.includes("비교")) {
    lines.push("• 구분 팁: 문장에서 어떤 자리(주어/목적어/동작)에 쓰이는지 하나만 고정해서 외우면 덜 헷갈려요.");
  } else if (qLower.includes("예문") || qLower.includes("언제") || qLower.includes("어떻게")) {
    lines.push(`• 활용 팁: 짧은 문장에 '${jp}'를 그대로 넣어 소리 내어 읽어 보세요.`);
  }

  if (payload.question && payload.question !== "이 단어 쉽게 설명해 주세요") {
    lines.push(`• 질문 내용: "${payload.question}"`);
  }
  return lines.join("\n");
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "요청 형식이 올바르지 않아요." }, { status: 400 });
  }

  const japanese = String(body.japanese ?? "").trim();
  const reading = String(body.reading ?? "").trim();
  const meaning = String(body.meaning ?? "").trim();
  const category = String(body.category ?? "단어").trim();
  const memo = String(body.memo ?? "").trim();
  const question = String(body.question ?? "").trim() || "이 단어 쉽게 설명해 주세요";

  if (!japanese) {
    return NextResponse.json({ ok: false, error: "단어 정보가 비어 있어요." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let answer: string | null = null;
  if (apiKey) {
    answer = await askGemini(apiKey, { japanese, reading, meaning, category, memo, question });
  }
  if (!answer) {
    answer = await buildFallbackAnswer({ japanese, reading, meaning, category, memo, question });
  }

  return NextResponse.json({ ok: true, answer });
}
