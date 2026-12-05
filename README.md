# 📒 스냅 일본어 단어장 (snap-jp-vocab)

**사진 한 장이면 나만의 일본어 암기장이 만들어지는 웹사이트**입니다.

학원 프린트, 교재, 손글씨 단어장, 칠판을 사진으로 찍어 올리면 AI가 일본어 단어와 읽기(히라가나)·뜻을 뽑아 줍니다. 그다음은 앱 안에서 바로 외우면 돼요.

- 📋 **전체 목록** — 일본어/뜻 가리기, 검색, 외웠음 ✓ 체크, 단어 직접 추가·수정·삭제
- 🃏 **플래시카드** — 카드를 눌러 뒤집고, `외웠어요` / `헷갈려요`로 걸러 내기
- ⚡ **4지선다 퀴즈** — 10문제 랜덤, 정답·오답 표시, 틀린 단어는 자동으로 ‘미암기’ 유지
- 🔊 **일본어 발음 듣기** — 아이폰·안드로이드·PC 브라우저의 음성으로 읽어 줍니다
- 💾 **자동 저장 + 백업 파일** — 단어장과 외움 기록이 내 브라우저에 저장되고, JSON 파일로 다른 기기에 옮길 수 있어요
- 🌙 **다크 모드 자동** — 폰/PC 설정을 따라갑니다

> 회원가입도, 데이터베이스도 필요 없습니다. 무료로 시작할 수 있어요.  
> 사진 인식만 Google Gemini API를 쓰기 때문에 **사이트 주인(나)의 API 키 하나**가 필요합니다.

---

## 0. 준비물 (3개, 모두 무료)

| 준비물 | 어디서 | 왜 필요한가요 |
| --- | --- | --- |
| Google 계정 | 이미 쓰는 것 | 사진을 읽는 AI 키를 받으려고 |
| GitHub 계정 | [github.com](https://github.com) | 코드를 올려 두는 곳 |
| Vercel 계정 | [vercel.com](https://vercel.com) | 사이트를 인터넷에 띄우는 곳 (GitHub로 3초 가입) |

컴퓨터에 Node.js를 설치할 필요는 **없습니다**. 아래 순서대로 웹사이트에서만 하면 됩니다.  
(내 PC에서 먼저 테스트하고 싶다면 맨 아래 [부록 A](#부록-a-내-컴퓨터에서-먼저-실행해-보기)를 보세요.)

---

## 1단계. Google AI Studio에서 무료 API 키 받기 (약 2분)

1. **[aistudio.google.com/apikey](https://aistudio.google.com/apikey)** 를 엽니다.
2. 평소 쓰는 **구글 계정으로 로그인**합니다. (처음이면 이용 약관 동의 화면이 나와요.)
3. 오른쪽 위(또는 가운데) **`Create API key`** 버튼을 누릅니다.
4. 프로젝트를 고르라는 화면이 나오면:
   - 처음이라면 **`Create project`**(새 프로젝트)를 눌러 이름을 아무거나 넣어도 됩니다. (예: `snap-jp-vocab`)
   - 이미 프로젝트가 있으면 그대로 선택해도 됩니다.
5. 잠시 뒤 **`AIza...`** 로 시작하는 긴 문자열이 나옵니다. 이게 API 키예요.
6. 옆의 **복사 버튼**을 눌러 메모장에 잠깐 붙여 둡니다.

> ⚠️ **이 키는 비밀번호와 같아요.** 카톡·인스타·깃허브 코드에 그대로 올리면 안 됩니다.  
> 이 프로젝트는 키를 Vercel 환경변수에 넣어서 코드에는 남지 않게 만들어져 있어요.

### 요금은?

- Gemini API에는 **무료 사용량(무료 티어)** 이 있고, 그 범위 안에서는 0원입니다.
- 무료 한도를 넘으면 결제 설정이 되어 있을 때만 과금되고, 결제가 없으면 그냥 “한도 초과” 오류가 납니다.
- 사진 1장을 읽는 양은 아주 적어서, 친구 몇 명과 쓰는 정도로는 무료 범위에서 충분한 경우가 많아요.
- **요금이 새지 않게** 하려면 Google Cloud 콘솔에서 알림을 걸어 두세요:  
  `console.cloud.google.com` → 결제 → **예산 및 알림** → 예산 `1,000원` 정도로 만들기. (한도가 아니라 “알려 주는” 기능이에요.)

> 모델 이름은 `lib/gemini.ts`에 있고, 기본값은 `gemini-3.8-flash`입니다.  
> 나중에 Google이 모델을 바꾸면 Vercel 환경변수 `GEMINI_MODEL`에 새 모델 이름을 넣으면 됩니다. (예: `GEMINI_MODEL=gemini-3.8-flash`)

---

## 2단계. 코드를 GitHub에 올리기 (약 5분)

### 방법 A — 웹사이트에서 파일 올리기 (설치 없음, 추천)

1. [github.com](https://github.com) 로그인 → 오른쪽 위 **`+` → `New repository`**.
2. **Repository name**에 `snap-jp-vocab` 이라고 씁니다.
3. 공개 범위는 **Private**(나만 보기)를 추천합니다. (Vercel은 Private도 무료로 연결돼요.)
4. **`Create repository`** 클릭.
5. 다음 화면에서 **`uploading an existing file`** 링크를 누릅니다.
6. 이 폴더(`snap-jp-vocab`) 안의 파일들을 **전부 드래그**해서 올립니다.
   - ✅ 올릴 것: `app`, `components`, `lib`, `public`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `README.md`, `.env.example`, `.gitignore` …
   - ❌ **절대 올리지 말 것: `node_modules` 폴더, `.next` 폴더** (용량이 크고 다시 만들 수 있어요)
   - ❌ `.env.local` 파일 (내 API 키가 들어 있는 파일)
7. 아래 **Commit changes** 버튼을 누르면 끝.

> 폴더째 드래그가 잘 안 되면, 폴더 안의 파일을 하나씩 올려도 됩니다.  
> 파일이 많아 힘들면 **GitHub Desktop**([desktop.github.com](https://desktop.github.com))을 설치해 폴더를 통째로 올리는 방법도 있어요.

### 방법 B — 터미널을 쓸 수 있다면

```bash
cd projects/snap-jp-vocab
git init
git add .
git commit -m "스냅 일본어 단어장"
git branch -M main
git remote add origin https://github.com/내아이디/snap-jp-vocab.git
git push -u origin main
```

---

## 3단계. Vercel에 올려서 인터넷에 띄우기 (약 3분)

1. **[vercel.com](https://vercel.com)** → **`Sign Up`** → **`Continue with GitHub`** 로 가입/로그인.
2. 대시보드에서 **`Add New…` → `Project`**.
3. 목록에서 방금 만든 **`snap-jp-vocab`** 저장소 → **`Import`**.
4. 설정 화면에서:
   - **Framework Preset**: `Next.js` (자동으로 잡혀요. 그대로 두세요.)
   - **Root Directory**: `./` 그대로
   - **Build and Output Settings**: 그대로
5. 아래 **Environment Variables**(환경변수) 칸을 펼쳐서:
   - **Name**: `GEMINI_API_KEY`
   - **Value**: 1단계에서 복사한 `AIza...` 키 붙여 넣기
   - **Add** 클릭
6. **`Deploy`** 버튼 → 1~2분 기다리면 🎉 끝!
7. `https://snap-jp-vocab-xxxx.vercel.app` 같은 주소가 나옵니다. 이게 내 사이트예요.

### 키를 바꾸거나 나중에 넣을 때

Vercel 프로젝트 → **Settings → Environment Variables**에서 값을 고치고 **Save** →  
**Deployments** 탭 → 맨 위 배포의 **`⋯` → `Redeploy`** 를 눌러야 새 키가 적용됩니다.

### 사이트 주소를 친구에게

주소를 아는 사람은 누구나 사진을 올려 쓸 수 있고, 그 사용량은 **내 API 키**로 나갑니다.  
그래서 이 앱에는 **IP당 10분에 30번**까지로 요청을 제한해 두었어요(서버가 새로 켜지면 초기화되는 가벼운 제한).  
친구 몇 명과 쓰는 정도는 괜찮지만, 인터넷에 널리 공개할 생각이라면 1단계의 **예산 알림**을 꼭 걸어 두세요.

---

## 4단계. 사용법

### 사진으로 단어장 만들기
1. 위쪽 **`사진으로 만들기`** → **`카메라로 찍기`** 또는 **`갤러리에서 고르기`**.
   - PC에서는 사진을 점선 칸에 **끌어다 놓아도** 됩니다.
   - 사진은 올리기 전에 자동으로 줄여서(긴 변 1600px, JPEG) 빠르게 보냅니다.
   - 한 번에 **6장**까지, AI에는 **2장씩 묶어서** 보냅니다. (사진이 많으면 조금 더 걸려요.)
2. **`✨ AI로 단어 뽑기`** 를 누르고 5~15초 기다립니다.
3. **단어 확인** 화면에서 잘못 읽은 글자를 고치고, 필요 없는 줄은 `✕`로 지웁니다.
   - 단어장 이름도 여기서 정합니다. (예: `학원 프린트 5과`)
4. **`📒 단어장에 저장`** → 바로 공부 화면으로 넘어갑니다.

### 공부하기
- **전체 목록**: `일본어 가리기` / `뜻 가리기`를 켜고, 가려진 글자를 누르면 잠깐 볼 수 있어요. 검색·필터(미암기/외움)도 됩니다.
- **플래시카드**: 카드를 누르면 뒤집혀요. 기억나면 `외웠어요`, 아니면 `헷갈려요`. (PC에서는 `Space`로 뒤집기, `←`/`→`로 넘기기)
- **4지선다 퀴즈**: 10문제. 틀린 단어는 자동으로 **미암기**로 돌아가서 다시 나옵니다. 결과 화면에서 **틀린 단어만 다시** 풀 수 있어요.

### 저장·백업
- 단어장과 외움 체크는 **지금 쓰는 브라우저에 자동 저장**됩니다. 앱을 닫았다 열어도 그대로예요.
- **다른 기기(폰 → PC)로 옮기기**: 홈 화면 아래 **`⬇️ 전체 백업`** → 생긴 `.json` 파일을 카톡/드라이브로 보내기 → 다른 기기에서 사이트를 열고 **`⬆️ 백업 불러오기`** 로 그 파일 선택.
- 브라우저 방문 기록/사이트 데이터를 지우면 단어장도 사라져요. 가끔 백업해 두세요.

---

## 무엇이 어디에 저장되나요? (개인정보)

- **단어장·외움 기록**: 내 브라우저의 `localStorage`에만 저장. 서버로 보내지 않습니다.
- **올린 사진**: 압축된 이미지가 추출 요청 때 **Google Gemini API**로 전송됩니다. 이 사이트 서버에는 저장하지 않아요. (Google의 API 데이터 처리 정책이 적용됩니다.)
- **회원가입·로그인·광고·추적 없음**.

---

## 자주 막히는 곳 (문제 해결)

| 증상 | 원인 / 해결 |
| --- | --- |
| 결과 화면에 **“데모 모드”** 라고 나와요 | `GEMINI_API_KEY`가 설정되지 않았어요. Vercel → Settings → Environment Variables에 키를 넣고 **Redeploy**. |
| **“AI API 키가 올바르지 않아요”** | 키를 복사할 때 앞뒤 공백이 들어갔거나 일부가 빠졌어요. AI Studio에서 다시 복사 → 값 교체 → Redeploy. |
| **“무료 사용량을 모두 썼어요”** | 잠시 기다리거나 AI Studio에서 한도/결제 상태를 확인하세요. |
| **“사용할 수 있는 AI 모델을 찾지 못했어요”** | Vercel 환경변수에 `GEMINI_MODEL=gemini-3.8-flash`를 추가하고 Redeploy. |
| 사진에서 단어를 못 찾아요 | 글자가 크고 또렷하게, 그림자 없이, 수평으로 찍어 주세요. 사진을 4장 이하로 나눠 보세요. |
| 아이폰 HEIC 사진이 안 열려요 | 아이폰 **설정 → 카메라 → 포맷 → 높은 호환성**, 또는 사진을 한 번 캡처해서 올리세요. |
| 폰에서 만든 단어장이 PC에 없어요 | 원래 기기별로 저장돼요. **전체 백업 → 불러오기**로 옮기세요. |
| 단어장이 사라졌어요 | 시크릿 모드/방문 기록 삭제/브라우저 변경 때문일 수 있어요. 백업 파일이 있으면 불러오면 됩니다. |

---

## 만든 구조 (개발자용)

```
snap-jp-vocab/
├─ app/
│  ├─ layout.tsx          메타데이터·다크모드 테마
│  ├─ page.tsx            앱 진입점
│  ├─ globals.css         노란 노트 디자인 시스템(라이트/다크)
│  └─ api/extract/route.ts 사진 → Gemini 호출 Route Handler (데모 폴백·요청 제한 포함)
├─ components/
│  ├─ vocab-app.tsx       화면 전환·localStorage 저장·백업/복원
│  ├─ home-view.tsx       홈(단어장 목록·통계·백업)
│  ├─ upload-view.tsx     사진 업로드·압축·검토·저장
│  ├─ study-view.tsx      목록·플래시카드·4지선다 퀴즈
│  └─ ui.tsx              모달·토스트·일본어 발음
├─ lib/
│  ├─ types.ts            데이터 모델
│  ├─ deck.ts             샘플 단어장·ID·통계
│  ├─ storage.ts          localStorage·JSON 백업/복원 검증
│  ├─ image.ts            브라우저 사진 리사이즈·압축
│  ├─ gemini.ts           프롬프트·응답 스키마·모델 폴백·에러 매핑
│  └─ demo-words.ts       키가 없을 때 보여 주는 예시 결과
├─ .env.example
└─ package.json
```

- 기술 스택: **Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4**
- DB 없음: 브라우저 `localStorage` + JSON 백업
- API: `POST /api/extract` — `{ images: [{ mimeType, base64 }] }` → `{ ok, words: [{ japanese, reading, meaning, category, memo }] }`
- 검증: `npm install` → `npm run build` 성공 (타입 오류 0)

### 꾸미고 싶다면
- 노란색·글꼴·카드 모양: `app/globals.css` 맨 위 색 변수
- 샘플 단어장 내용: `lib/deck.ts`의 `SAMPLE_WORDS`
- AI에게 시키는 말(프롬프트): `lib/gemini.ts`의 `PROMPT`

---

## 부록 A. 내 컴퓨터에서 먼저 실행해 보기

1. [nodejs.org](https://nodejs.org) 에서 **LTS** 설치 (20.9 이상).
2. 이 폴더에서 터미널을 열고:
   ```bash
   npm install
   ```
3. `.env.example` 파일을 복사해 `.env.local` 로 이름을 바꾸고, 안에 키를 넣습니다.
   ```
   GEMINI_API_KEY=AIza로시작하는내키
   ```
4. 실행:
   ```bash
   npm run dev
   ```
5. 브라우저에서 **http://localhost:3000** 접속.

> `.env.local`은 `.gitignore`에 포함되어 있어 GitHub에 올라가지 않아요.

## 부록 B. 한 번에 확인하는 명령

```bash
npm install
npx tsc --noEmit     # 타입 검사
npm run build        # 배포용 빌드
npm start            # 빌드 결과 실행
```

---

## 라이선스

개인 학습용으로 자유롭게 쓰고 고쳐도 됩니다. 사진은 본인 것이나 사용 허락을 받은 것만 올려 주세요.
