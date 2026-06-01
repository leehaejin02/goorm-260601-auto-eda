# Data Explorer AI

CSV 업로드 → **Pandas EDA** → **GPT/OpenRouter 인사이트** → **Markdown 보고서**를 자동 생성하는 AI 기반 EDA 애플리케이션입니다.

Mercedes-Benz Greener Manufacturing 샘플 데이터와 [SRK EDA Notebook](../RFF/simple-exploration-notebook-mercedes.ipynb) 분석 흐름을 기반으로 구현했습니다.

---

## 프로젝트 개요

### 목표

일반 사용자가 Python/Pandas 없이도 아래 흐름으로 데이터 분석을 수행할 수 있도록 합니다.

```text
CSV 업로드 → AI 분석 → 보고서 확인
```

### 주요 기능

| 기능 | 설명 |
|------|------|
| CSV 업로드 | Drag & Drop, 최대 10MB, Mercedes 샘플 원클릭 |
| 자동 EDA | 구조·결측치·이상치(IQR)·통계·상관관계 |
| 시각화 | Recharts 히스토그램, 상관 히트맵, 박스플롯, 범주형 bar |
| AI 보고서 | GPT/OpenRouter 기반 Markdown + 인사이트 10개 |
| Fallback 보고서 | API 실패 시 로컬 템플릿 보고서 자동 생성 |

### 분석 흐름 (SRK Notebook 반영)

1. 데이터 구조 (`shape`, `dtypes`, `head`)
2. 타겟 변수 `y` 분포·이상치
3. 결측치·중복 검사
4. 범주형(X0–X8) / 수치형(binary flags) 분석
5. 상관관계 히트맵
6. GPT 인사이트 및 Markdown 보고서

---

## 기술 스택

| 레이어 | 기술 |
|--------|------|
| Frontend | React 18, TypeScript, Vite, TailwindCSS, Recharts |
| Local API | Express + tsx (`server/dev-api.ts`) |
| Deploy API | Vercel Serverless (TypeScript + Python) |
| EDA Engine | Python, Pandas, NumPy |
| AI | OpenAI SDK + **OpenRouter** 지원 |

---

## 아키텍처

```text
[React UI :5176]
      ↓ /api/*
[Express Dev API :3000]  ←→  [Python EDA Engine]
      ↓
[OpenRouter / OpenAI]  →  Markdown Report
```

### API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| POST | `/api/upload` | CSV 업로드 → `sessionId` |
| POST | `/api/analyze` | Pandas EDA → JSON |
| POST | `/api/report` | GPT 보고서 → `{ source, insights, reportMarkdown }` |

---

## 로컬 실행

### 사전 요구사항

- Node.js 18+
- Python 3.9+
- OpenRouter 또는 OpenAI API Key

### 설치 및 실행

```bash
cd data-explorer-ai
npm install
pip install -r requirements.txt

cp .env.example .env
# .env 편집 (아래 환경변수 참고)

npm run dev
```

| 서비스 | URL |
|--------|-----|
| **앱 (프론트)** | http://localhost:5176 |
| **API (백엔드)** | http://localhost:3000 |

### 환경변수 (`.env`)

```env
# OpenRouter 사용 (권장)
OPENAI_API_KEY=sk-or-v1-your-openrouter-key
OPENAI_MODEL=openai/gpt-4o-mini

# OpenAI 직접 사용 시
# OPENAI_API_KEY=sk-...
# OPENAI_MODEL=gpt-4o-mini
```

- `sk-or-` 로 시작하는 키는 **OpenRouter** 엔드포인트(`https://openrouter.ai/api/v1`)로 자동 연결됩니다.
- 모델명은 OpenRouter 형식(`openai/gpt-4o-mini`, `anthropic/claude-3.5-sonnet` 등)을 사용하세요.

---

## GPT / API 연결 확인

### 화면

| 배너 | 의미 |
|------|------|
| **초록색** | GPT API 연결 성공 (`source: gpt`) |
| **노란색** | API 실패, 로컬 템플릿 보고서 (`source: fallback`) |

### F12 개발자 도구

1. **Console** — 분석 완료 후 `[Data Explorer AI] GPT API 연결 성공` (초록) 또는 경고 로그
2. **Network → report → Response** — `"source": "gpt"` 확인

---

## 오류 수정 이력

### 1. Report 500 / OpenAI 429 Quota

**증상:** `429 You exceeded your current quota`, Report 탭 500 에러

**원인:** OpenAI 계정 크레딧 부족(Usage $0, 결제/크레딧 미등록). API 키 미설정 문제가 아님.

**조치:**
- GPT 실패 시 **로컬 템플릿 보고서** 자동 생성 (200 응답)
- 오류 메시지를 quota/API 키 구분하여 표시
- 노란색 fallback 배너 추가

### 2. OpenRouter API 연동

**증상:** OpenRouter 키(`sk-or-`)만 `.env`에 넣으면 OpenAI 서버로 요청되어 실패

**조치:**
- `server/llm-client.ts` — `sk-or-` 감지 시 OpenRouter base URL 자동 설정
- 모델명 `openai/gpt-4o-mini` 형식 지원
- OpenRouter HTTP 헤더(`HTTP-Referer`, `X-Title`) 설정

### 3. 잘못된 오류 안내 문구

**증상:** quota 초과인데 "OPENAI_API_KEY 환경변수를 설정해 주세요" 표시

**조치:** 실제 오류 유형별 메시지 분리 (quota / invalid key / 미설정)

### 4. 로컬 개발 포트

- Vite 프론트: **5176** (vite.config.ts)
- Express API: **3000**, Vite proxy로 `/api` 연결

---

## 프로젝트 구조

```text
data-explorer-ai/
├── api/                    # Vercel Serverless (upload, analyze, report)
├── python/
│   ├── eda_engine.py       # Layer 1–3: 구조·품질·통계
│   └── chart_generator.py  # Layer 4: Recharts용 JSON
├── server/
│   ├── dev-api.ts          # 로컬 Express API
│   ├── llm-client.ts         # OpenAI / OpenRouter 클라이언트
│   └── fallback-report.ts    # 로컬 템플릿 보고서
├── src/
│   ├── pages/              # UploadPage, AnalysisPage
│   ├── components/         # FileUploader, Charts, SummaryCard
│   └── types/eda.ts
├── public/sample/          # benz-train-s.csv
├── requirements.txt
├── vercel.json
└── .env.example
```

---

## Vercel 배포

```bash
npm i -g vercel
vercel
```

Vercel Dashboard 환경변수:

- `OPENAI_API_KEY`
- `OPENAI_MODEL` (예: `openai/gpt-4o-mini`)

로컬 Vercel 통합 테스트:

```bash
npm run dev:vercel
```

---

## 샘플 데이터

- 앱 내 **「Mercedes 샘플 데이터 사용」** 버튼
- 파일: `public/sample/benz-train-s.csv` (Kaggle Mercedes-Benz, SRK notebook 기반)

---

## 참고 자료

- [바이브코딩 실습: 데이터 분석 자동화 에이전트](https://nextplatform.net/vibecoding-handson-auto-eda-automated-data-analysis-agent/)
- [OpenRouter Models](https://openrouter.ai/models)
- [OpenAI Error Codes](https://platform.openai.com/docs/guides/error-codes/api-errors)
