<div align="center">

# dsh-fin-statement

**Deterministisches Plugin für Drei-Abschlüsse-Rechenprüfung & Arbeitspapier für DSH 0.4.x**

DSH 0.4.x · v0.2.7 · Pure JS · Konfigurationsfrei

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

`dsh-fin-statement` (Cordis ID: `perrylink-fin-statement`) ist ein reines JS-Plugin ohne Abhängigkeiten für die deterministische Abstimmung von Bilanz, GuV und Kapitalflussrechnung. Es bietet das Tool `fin_statement_check`, eine eigenständige CLI (`dsh-fin-statement`) und die Bibliotheks-API (`lib/statement.mjs`, `lib/evidence.mjs`) mit 15 Prüfungen, Markdown-Arbeitspapier und SHA-256-Nachweismanifest.

## Kernfunktionen

- **15 deterministische Prüfungen**: Bilanz (5, inkl. `BS_CASH_EXCEEDS_CURRENT`), GuV (3), Kapitalflussrechnung (3), periodenübergreifende Liquiditätskontinuität (`CF_LINK`) und optionale Gewinnrücklagen-Überleitung (3).
- **Gleitkommasichere Toleranz**: Absorbiert `64 × Number.EPSILON × max(1, |expected|, |actual|)` für exakte Vergleiche bis `tolerance = 0`.
- **Strukturierte Arbeitspapiere**: Liefert standardmäßig ein Markdown-Arbeitspapier oder strukturiertes JSON (`format: "json"`).
- **Eigenständige CLI & SHA-256-Manifest**: Unterbefehle `validate` / `check` (Exit-Codes `0` / `2` / `1`) und byte-reproduzierbares `dsh-fin-statement/evidence/v1`-Manifest.

## Einstiegspunkte

| Zugang | Name | Beschreibung |
| --- | --- | --- |
| DSH-Tool | `fin_statement_check` | Nimmt `statements`, `tolerance`, `format` entgegen und liefert Prüfergebnisse + Markdown-Arbeitspapier ohne Dateischreibzugriff. |
| Eigenständige CLI | `dsh-fin-statement` | Bietet `validate` / `check` mit Export von Arbeitspapier und SHA-256-Manifest. |
| Bibliotheks-API | `lib/statement.mjs` / `lib/evidence.mjs` | Exportiert reine Funktionen `checkStatements`, `validateStatements`, `renderWorkpaper` und `buildEvidenceManifest`. |

## Installation

Voraussetzungen: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (reines ESM, keine Laufzeitabhängigkeiten).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## Konfiguration

Dieses Plugin ist konfigurationsfrei (`config: {}`), ohne Umgebungsvariablen oder lokalen Speicher. Alle 15 Prüfcodes und Schemata stehen in [docs/configuration.md](docs/configuration.md).

## Sicherheit und Datenschutz

- **100 % offline, kein Netzwerk, keine Modellaufrufe**: Das Tool schreibt nichts auf die Festplatte; die CLI schreibt nur bei explizitem `--out` / `--evidence-out` und überschreibt keine Eingaben.
- **Nur Rechenprüfung**: Ersetzt weder Abschlussprüfung noch Rechnungslegungs- oder Steuerberatung.
- **Geltungsbereich**: Das SHA-256-Manifest belegt Byte-Integrität, keine digitale Signatur; unnötige sensible Daten nicht in Sitzungen eingeben.

## Dokumentation und Lizenz

- Marktübersicht (Chinesisch): [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Marktübersicht (Englisch): [docs/MARKET-en.md](docs/MARKET-en.md)
- Screenshot-Storyboard: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Konfiguration & Ökosystem: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- Lizenz: Apache-2.0, siehe [LICENSE](LICENSE)
