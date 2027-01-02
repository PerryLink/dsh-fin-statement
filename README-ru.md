<div align="center">

# dsh-fin-statement

**Детерминированный плагин арифметической сверки трёх форм финансовой отчётности и рабочих бумаг для DSH 0.4.x**

DSH 0.4.x · v0.2.7 · Pure JS · Без настройки

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · **Русский**

</div>

`dsh-fin-statement` (Cordis ID: `perrylink-fin-statement`) — детерминированный плагин на чистом JS без зависимостей. Регистрирует инструмент `fin_statement_check`, автономный CLI (`dsh-fin-statement`) и библиотечный API (`lib/statement.mjs`, `lib/evidence.mjs`), выполняя 15 проверок баланса, ОПиУ и ОДДС с формированием Markdown-рабочих бумаг и SHA-256 манифеста.

## Ключевые возможности

- **15 детерминированных проверок**: баланс (5, включая предупреждение `BS_CASH_EXCEEDS_CURRENT`), ОПиУ (3), ОДДС (3), межпериодная преемственность денежных средств (`CF_LINK`) и опциональное движение нераспределённой прибыли (3).
- **Безопасный допуск с плавающей точкой**: поглощает `64 × Number.EPSILON × max(1, |expected|, |actual|)` для точных проверок даже при `tolerance = 0`.
- **Структурированные рабочие бумаги**: по умолчанию формирует Markdown-отчёт или JSON (`format: "json"`).
- **Автономный CLI и SHA-256 манифест**: команды `validate` / `check` (коды выхода `0` / `2` / `1`) и побайтово воспроизводимый манифест `dsh-fin-statement/evidence/v1`.

## Точки входа

| Вход | Имя | Описание |
| --- | --- | --- |
| Инструмент DSH | `fin_statement_check` | Принимает `statements`, `tolerance`, `format` и возвращает результаты + Markdown без записи на диск. |
| Автономный CLI | `dsh-fin-statement` | Подкоманды `validate` / `check` с экспортом рабочих бумаг и SHA-256 манифеста. |
| Библиотечный API | `lib/statement.mjs` / `lib/evidence.mjs` | Экспортирует чистые функции `checkStatements`, `validateStatements`, `renderWorkpaper`, `buildEvidenceManifest`. |

## Установка

Требования: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (чистый ESM, без зависимостей).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## Конфигурация

Плагин работает без настройки (`config: {}`), без переменных окружения и локального хранилища. Все 15 кодов проверок и схема описаны в [docs/configuration.md](docs/configuration.md).

## Безопасность и конфиденциальность

- **100% офлайн, без сети и вызовов моделей**: инструмент не пишет на диск; CLI записывает файлы только при явных `--out` / `--evidence-out`, не перезаписывая входные файлы.
- **Только арифметическая сверка**: не заменяет аудит, толкование стандартов учёта или налоговое заключение.
- **Границы**: SHA-256 манифест подтверждает побайтовую целостность, а не цифровую подпись; избегайте лишних чувствительных данных в сессии.

## Документация и лицензия

- Описание для маркета (кит.): [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Описание для маркета (англ.): [docs/MARKET-en.md](docs/MARKET-en.md)
- План скриншотов: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Настройка и экосистема: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- Лицензия: Apache-2.0, см. [LICENSE](LICENSE)
