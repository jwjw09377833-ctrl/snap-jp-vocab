// 히라가나/가타카나 -> 한국어 발음 100% 규칙 변환기

const CHO = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"] as const;
const JUNG = ["ㅏ","ㅐ","ㅑ","ㅒ","ㅓ","ㅔ","ㅕ","ㅖ","ㅗ","ㅘ","ㅙ","ㅚ","ㅛ","ㅜ","ㅝ","ㅞ","ㅟ","ㅠ","ㅡ","ㅢ","ㅣ"] as const;
const JONG = ["","ㄱ","ㄲ","ㄳ","ㄴ","ㄵ","ㄶ","ㄷ","ㄹ","ㄺ","ㄻ","ㄼ","ㄽ","ㄾ","ㄿ","ㅀ","ㅁ","ㅂ","ㅄ","ㅅ","ㅆ","ㅇ","ㅈ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"] as const;

function composeHangul(cho: string, jung: string, jong = ""): string | null {
  const ci = CHO.indexOf(cho as (typeof CHO)[number]);
  const ji = JUNG.indexOf(jung as (typeof JUNG)[number]);
  const ki = JONG.indexOf(jong as (typeof JONG)[number]);
  if (ci === -1 || ji === -1 || ki === -1) return null;
  return String.fromCharCode(0xac00 + ci * 21 * 28 + ji * 28 + ki);
}

function addBatchim(char: string, batchim: string): string {
  const code = char.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return char;
  const offset = code - 0xac00;
  const jong = offset % 28;
  if (jong !== 0) return char;
  const ki = JONG.indexOf(batchim as (typeof JONG)[number]);
  if (ki <= 0) return char;
  return String.fromCharCode(code + ki);
}

function toHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

const DIGRAPHS: Record<string, [string, string]> = {
  きゃ: ["ㅋ", "ㅑ"], きゅ: ["ㅋ", "ㅠ"], きょ: ["ㅋ", "ㅛ"],
  しゃ: ["ㅅ", "ㅑ"], しゅ: ["ㅅ", "ㅠ"], しょ: ["ㅅ", "ㅛ"],
  ちゃ: ["ㅊ", "ㅑ"], ちゅ: ["ㅊ", "ㅠ"], ちょ: ["ㅊ", "ㅛ"],
  にゃ: ["ㄴ", "ㅑ"], にゅ: ["ㄴ", "ㅠ"], にょ: ["ㄴ", "ㅛ"],
  ひゃ: ["ㅎ", "ㅑ"], ひゅ: ["ㅎ", "ㅠ"], ひょ: ["ㅎ", "ㅛ"],
  みゃ: ["ㅁ", "ㅑ"], みゅ: ["ㅁ", "ㅠ"], みょ: ["ㅁ", "ㅛ"],
  りゃ: ["ㄹ", "ㅑ"], りゅ: ["ㄹ", "ㅠ"], りょ: ["ㄹ", "ㅛ"],
  ぎゃ: ["ㄱ", "ㅑ"], ぎゅ: ["ㄱ", "ㅠ"], ぎょ: ["ㄱ", "ㅛ"],
  じゃ: ["ㅈ", "ㅑ"], じゅ: ["ㅈ", "ㅠ"], じょ: ["ㅈ", "ㅛ"],
  ぢゃ: ["ㅈ", "ㅑ"], ぢゅ: ["ㅈ", "ㅠ"], ぢょ: ["ㅈ", "ㅛ"],
  びゃ: ["ㅂ", "ㅑ"], びゅ: ["ㅂ", "ㅠ"], びょ: ["ㅂ", "ㅛ"],
  ぴゃ: ["ㅍ", "ㅑ"], ぴゅ: ["ㅍ", "ㅠ"], ぴょ: ["ㅍ", "ㅛ"],
  ふぁ: ["ㅎ", "ㅘ"], ふぃ: ["ㅎ", "ㅟ"], ふぇ: ["ㅎ", "ㅞ"], ふぉ: ["ㅎ", "ㅝ"],
  てぃ: ["ㅌ", "ㅣ"], でぃ: ["ㄷ", "ㅣ"], ちぇ: ["ㅊ", "ㅔ"], しぇ: ["ㅅ", "ㅔ"], じぇ: ["ㅈ", "ㅔ"],
};

const MONOGRAPHS: Record<string, [string, string]> = {
  あ: ["ㅇ", "ㅏ"], い: ["ㅇ", "ㅣ"], う: ["ㅇ", "ㅜ"], え: ["ㅇ", "ㅔ"], お: ["ㅇ", "ㅗ"],
  か: ["ㅋ", "ㅏ"], き: ["ㅋ", "ㅣ"], く: ["ㅋ", "ㅜ"], け: ["ㅋ", "ㅔ"], こ: ["ㅋ", "ㅗ"],
  さ: ["ㅅ", "ㅏ"], し: ["ㅅ", "ㅣ"], す: ["ㅅ", "ㅜ"], せ: ["ㅅ", "ㅔ"], そ: ["ㅅ", "ㅗ"],
  た: ["ㅌ", "ㅏ"], ち: ["ㅊ", "ㅣ"], つ: ["ㅊ", "ㅡ"], て: ["ㅌ", "ㅔ"], と: ["ㅌ", "ㅗ"],
  な: ["ㄴ", "ㅏ"], に: ["ㄴ", "ㅣ"], ぬ: ["ㄴ", "ㅜ"], ね: ["ㄴ", "ㅔ"], の: ["ㄴ", "ㅗ"],
  は: ["ㅎ", "ㅏ"], ひ: ["ㅎ", "ㅣ"], ふ: ["ㅎ", "ㅜ"], へ: ["ㅎ", "ㅔ"], ほ: ["ㅎ", "ㅗ"],
  ま: ["ㅁ", "ㅏ"], み: ["ㅁ", "ㅣ"], む: ["ㅁ", "ㅜ"], め: ["ㅁ", "ㅔ"], も: ["ㅁ", "ㅗ"],
  や: ["ㅇ", "ㅑ"], ゆ: ["ㅇ", "ㅠ"], よ: ["ㅇ", "ㅛ"],
  ら: ["ㄹ", "ㅏ"], り: ["ㄹ", "ㅣ"], る: ["ㄹ", "ㅜ"], れ: ["ㄹ", "ㅔ"], 로: ["ㄹ", "ㅗ"],
  ろ: ["ㄹ", "ㅗ"],
  わ: ["ㅇ", "ㅘ"], を: ["ㅇ", "ㅗ"],
  が: ["ㄱ", "ㅏ"], ぎ: ["ㄱ", "ㅣ"], ぐ: ["ㄱ", "ㅜ"], げ: ["ㄱ", "ㅔ"], ご: ["ㄱ", "ㅗ"],
  ざ: ["ㅈ", "ㅏ"], じ: ["ㅈ", "ㅣ"], ず: ["ㅈ", "ㅜ"], ぜ: ["ㅈ", "ㅔ"], ぞ: ["ㅈ", "ㅗ"],
  だ: ["ㄷ", "ㅏ"], ぢ: ["ㅈ", "ㅣ"], づ: ["ㅈ", "ㅜ"], で: ["ㄷ", "ㅔ"], ど: ["ㄷ", "ㅗ"],
  ば: ["ㅂ", "ㅏ"], び: ["ㅂ", "ㅣ"], ぶ: ["ㅂ", "ㅜ"], べ: ["ㅂ", "ㅔ"], ぼ: ["ㅂ", "ㅗ"],
  ぱ: ["ㅍ", "ㅏ"], ぴ: ["ㅍ", "ㅣ"], ぷ: ["ㅍ", "ㅜ"], ぺ: ["ㅍ", "ㅔ"], ぽ: ["ㅍ", "ㅗ"],
  ぁ: ["ㅇ", "ㅏ"], ぃ: ["ㅇ", "ㅣ"], ぅ: ["ㅇ", "ㅜ"], ぇ: ["ㅇ", "ㅔ"], ぉ: ["ㅇ", "ㅗ"],
};

export function kanaToKorean(raw: string): string {
  const hira = toHiragana(raw.trim());
  const out: string[] = [];
  let i = 0;

  while (i < hira.length) {
    const ch = hira[i];
    if (ch === " " || ch === "　") {
      out.push(" ");
      i += 1;
      continue;
    }
    if (ch === "〜" || ch === "~") {
      out.push("~");
      i += 1;
      continue;
    }
    if (ch === "ー") {
      out.push("-");
      i += 1;
      continue;
    }
    if (ch === "っ") {
      if (out.length > 0) {
        const last = out[out.length - 1];
        const next = hira[i + 1] ?? "";
        const batchim = "かきくけこがぎぐげご".includes(next) ? "ㄱ" : "ㅅ";
        out[out.length - 1] = addBatchim(last, batchim);
      }
      i += 1;
      continue;
    }
    if (ch === "ん") {
      if (out.length > 0 && /[가-힣]/.test(out[out.length - 1])) {
        const next = hira[i + 1] ?? "";
        const batchim = next && "まみむめもばびぶべぼぱぴぷぺぽ".includes(next)
          ? "ㅁ"
          : next && "かきくけこがぎぐげご".includes(next)
            ? "ㅇ"
            : "ㄴ";
        const updated = addBatchim(out[out.length - 1], batchim);
        if (updated !== out[out.length - 1]) {
          out[out.length - 1] = updated;
        } else {
          out.push("응");
        }
      } else {
        out.push("응");
      }
      i += 1;
      continue;
    }

    const pair = hira.slice(i, i + 2);
    if (DIGRAPHS[pair]) {
      const [c, j] = DIGRAPHS[pair];
      out.push(composeHangul(c, j) ?? pair);
      i += 2;
      continue;
    }
    if (MONOGRAPHS[ch]) {
      const [c, j] = MONOGRAPHS[ch];
      out.push(composeHangul(c, j) ?? ch);
      i += 1;
      continue;
    }
    out.push(ch);
    i += 1;
  }

  return out.join("");
}

export function hasKanji(text: string): boolean {
  return /[\u4e00-\u9faf\u3400-\u4dbf]/.test(text);
}
