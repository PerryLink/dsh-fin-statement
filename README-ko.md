<div align="center">

# dsh-fin-statement

**DSH 0.4.x용 재무 3표 결정론적 산술 대사 및 조서 생성 플러그인**

DSH 0.4.x · v0.2.7 · Pure JS · 설정 불필요

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement`(Cordis ID: `perrylink-fin-statement`)는 순수 JS·무의존성 재무 3표 산술 대사 플러그인입니다. 호스트 도구 `fin_statement_check`, 독립 CLI(`dsh-fin-statement`), 라이브러리 API(`lib/statement.mjs`, `lib/evidence.mjs`)를 제공하며 재무상태표·손익계산서·현금흐름표 15개 항목 검증, Markdown 조서, SHA-256 증거 매니페스트를 지원합니다.

## 핵심 기능

- **15개 결정론적 3표 대사**: 재무상태표(5개, `BS_CASH_EXCEEDS_CURRENT` 경고 포함), 손익계산서(3개), 현금흐름표(3개), 기간 간 현금 연속성(`CF_LINK`), 선택적 이익잉여금 롤포워드(3개)를 점검합니다.
- **부동소수점 안전 허용 오차**: `64 × Number.EPSILON × max(1, |expected|, |actual|)` 반올림 흡수를 적용해 `tolerance = 0` 정밀 비교에서도 오탐을 방지합니다.
- **구조화된 조서 출력**: 엔티티 메타데이터, 기간별 3표 수치, 불일치 목록이 담긴 Markdown 조서를 기본 생성하며 `format: "json"`도 지원합니다.
- **독립 CLI 및 SHA-256 증거 매니페스트**: `validate` / `check` 명령(종료 코드 `0` / `2` / `1`)과 `--out` + `--evidence-out`으로 바이트 재현 가능한 증거 매니페스트를 생성합니다.

## 진입점

| 구분 | 이름 | 설명 |
| --- | --- | --- |
| DSH 도구 | `fin_statement_check` | `statements`, `tolerance`, `format`을 받아 대사 결과와 Markdown 조서를 반환합니다(디스크 쓰기 없음). |
| 독립 CLI | `dsh-fin-statement` | `validate` / `check` 하위 명령과 조서·SHA-256 매니페스트 내보내기를 제공합니다. |
| 라이브러리 API | `lib/statement.mjs` / `lib/evidence.mjs` | `checkStatements`, `validateStatements`, `renderWorkpaper`, `buildEvidenceManifest` 순수 함수를 제공합니다. |

## 설치

요구 사항: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (순수 ESM, 런타임 의존성 없음).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## 설정

이 플러그인은 제로 컨피그(`config: {}`)이며 환경 변수나 로컬 저장소를 사용하지 않습니다. 15개 점검 코드와 스키마는 [docs/configuration.md](docs/configuration.md)를 참고하세요.

## 보안 및 개인정보

- **100% 오프라인·무네트워크·무모델 호출**: 도구 실행은 디스크 쓰기가 없으며 CLI는 명시적 `--out` / `--evidence-out` 지정 시에만 파일에 쓰고 입력 덮어쓰기를 거부합니다.
- **산술 대사 전용**: 회계기준 해석, 감사 의견 또는 세무 자문을 대체하지 않습니다.
- **범위 및 세션 안내**: SHA-256 매니페스트는 바이트 무결성만 증명합니다. 불필요한 민감 정보는 세션 입력에 포함하지 마세요.

## 문서 및 라이선스

- 중국어 마켓 안내: [docs/MARKET-zh.md](docs/MARKET-zh.md)
- 영문 마켓 안내: [docs/MARKET-en.md](docs/MARKET-en.md)
- 스크린샷 스토리보드: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 상세 설정 및 생태계: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- 라이선스: Apache-2.0, [LICENSE](LICENSE) 참조
