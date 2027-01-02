<div align="center">

# dsh-fin-statement

**Plugin determinista de cuadre aritmético de tres estados financieros y papel de trabajo para DSH 0.4.x**

DSH 0.4.x · v0.2.8 · Pure JS · Sin configuración

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement` (Cordis ID: `perrylink-fin-statement`) es un plugin determinista en JS puro y sin dependencias. Registra la herramienta `fin_statement_check` junto con un CLI independiente (`dsh-fin-statement`) y API de librería (`lib/statement.mjs`, `lib/evidence.mjs`), ejecutando 15 comprobaciones en balance, resultados y flujo de efectivo con papel de trabajo Markdown y manifiesto SHA-256.

## Capacidades principales

- **15 comprobaciones deterministas**: Balance (5, incluida alerta `BS_CASH_EXCEEDS_CURRENT`), estado de resultados (3), flujo de efectivo (3), continuidad de efectivo multiperiodo (`CF_LINK`) y evolución opcional de utilidades retenidas (3).
- **Tolerancia segura en punto flotante**: Absorbe `64 × Number.EPSILON × max(1, |expected|, |actual|)` permitiendo comparaciones exactas con `tolerance = 0`.
- **Papel de trabajo estructurado**: Genera Markdown con metadatos, estados por periodo y hallazgos, o JSON estructurado con `format: "json"`.
- **CLI independiente y manifiesto SHA-256**: Subcomandos `validate` y `check` (códigos `0` / `2` / `1`) con manifiesto reproducible `dsh-fin-statement/evidence/v1`.

## Puntos de entrada

| Entrada | Nombre | Descripción |
| --- | --- | --- |
| Herramienta DSH | `fin_statement_check` | Recibe `statements`, `tolerance` y `format`; devuelve resultados y papel de trabajo Markdown sin escribir en disco. |
| CLI independiente | `dsh-fin-statement` | Comandos `validate` / `check` con exportación de papel de trabajo y manifiesto SHA-256. |
| API de librería | `lib/statement.mjs` / `lib/evidence.mjs` | Exporta funciones puras `checkStatements`, `validateStatements`, `renderWorkpaper` y `buildEvidenceManifest`. |

## Instalación

Requisitos: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (ESM puro, sin dependencias en ejecución).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## Configuración

Este plugin no requiere configuración (`config: {}`) ni usa variables de entorno o almacenamiento local. Consulte los 15 códigos y esquema en [docs/configuration.md](docs/configuration.md).

## Seguridad y privacidad

- **100% sin conexión, sin red y sin llamadas a modelos**: La herramienta no escribe en disco; el CLI solo escribe con `--out` / `--evidence-out` explícitos y rechaza sobrescribir la entrada.
- **Solo aritmética**: No genera cifras, no interpreta NIIF/normas locales ni sustituye auditoría o asesoría fiscal.
- **Alcance**: El manifiesto SHA-256 prueba integridad de bytes, no firma digital; evite incluir datos sensibles innecesarios en la sesión.

## Documentación y licencia

- Resumen de mercado (chino): [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Resumen de mercado (inglés): [docs/MARKET-en.md](docs/MARKET-en.md)
- Guion de capturas: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Configuración y ecosistema: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- Licencia: Apache-2.0, ver [LICENSE](LICENSE)
