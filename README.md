# goorm-260601-auto-eda

교육용 **자동 EDA(탐색적 데이터 분석) AI 애플리케이션** 프로젝트입니다.

## 프로젝트 구성

| 경로 | 설명 |
|------|------|
| [`data-explorer-ai/`](data-explorer-ai/) | **Data Explorer AI** — CSV 업로드 → Pandas EDA → GPT 보고서 |
| [`RFF/`](RFF/) | 참고 자료 (Mercedes EDA Notebook, 샘플 CSV) |

앱 실행 및 상세 문서는 [`data-explorer-ai/README.md`](data-explorer-ai/README.md)를 참고하세요.

## 빠른 시작

```bash
cd data-explorer-ai
npm install
pip install -r requirements.txt
cp .env.example .env   # API 키 설정 후
npm run dev
```

브라우저: **http://localhost:5176**

## 참고

- [바이브코딩 실습: 데이터 분석 자동화 에이전트](https://nextplatform.net/vibecoding-handson-auto-eda-automated-data-analysis-agent/)
