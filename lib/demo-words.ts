import type { RawExtractWord } from "./gemini";

/** GEMINI_API_KEY 없이도 화면을 체험할 수 있게 보여 주는 예시 추출 결과 */
export const DEMO_WORDS: RawExtractWord[] = [
  { japanese: "約束", reading: "やくそく", meaning: "약속", category: "단어", memo: "約束を守る = 약속을 지키다" },
  { japanese: "準備", reading: "じゅんび", meaning: "준비", category: "단어", memo: "準備する = 준비하다" },
  { japanese: "遅刻", reading: "ちこく", meaning: "지각", category: "단어", memo: "遅刻する = 지각하다" },
  { japanese: "経験", reading: "けいけん", meaning: "경험", category: "단어", memo: "" },
  { japanese: "相談", reading: "そうだん", meaning: "상담, 의논", category: "단어", memo: "相談に乗る = 상담에 응하다" },
  { japanese: "増える", reading: "ふえる", meaning: "늘다, 증가하다", category: "단어", memo: "2그룹 동사" },
  { japanese: "減る", reading: "へる", meaning: "줄다, 감소하다", category: "단어", memo: "1그룹 동사" },
  { japanese: "確かめる", reading: "たしかめる", meaning: "확인하다", category: "단어", memo: "2그룹 동사" },
  { japanese: "急に", reading: "きゅうに", meaning: "갑자기", category: "단어", memo: "부사" },
  { japanese: "～ながら", reading: "ながら", meaning: "~하면서", category: "문법", memo: "동사 ます형 줄임 + ながら" },
  { japanese: "～たことがある", reading: "たことがある", meaning: "~한 적이 있다", category: "문법", memo: "경험을 나타내요." },
  { japanese: "お疲れ様です", reading: "おつかれさまです", meaning: "수고하셨습니다", category: "표현", memo: "직장·학교에서 인사로 자주 써요." },
];

export const DEMO_DECK_NAME = "데모 · 학원 프린트 5과";

export const DEMO_NOTICE =
  "지금은 데모 모드예요. GEMINI_API_KEY가 설정되지 않아 진짜 사진 인식 대신 예시 결과를 보여 드립니다. " +
  "README의 '1단계: 무료 API 키 발급'을 따라 키를 넣으면, 올린 사진에서 실제 단어를 뽑아 줍니다.";
