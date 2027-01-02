<div align="center">

# dsh-fin-statement

**Plugin déterministe de contrôle arithmétique des trois états financiers et feuille de travail pour DSH 0.4.x**

DSH 0.4.x · v0.2.7 · Pure JS · Zéro configuration

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement` (Cordis ID : `perrylink-fin-statement`) est un plugin déterministe en JS pur sans dépendance. Il enregistre l'outil `fin_statement_check`, une CLI autonome (`dsh-fin-statement`) et une API bibliothèque (`lib/statement.mjs`, `lib/evidence.mjs`), exécutant 15 contrôles sur bilan, compte de résultat et flux de trésorerie avec feuille de travail Markdown et manifeste SHA-256.

## Fonctionnalités clés

- **15 contrôles déterministes** : Bilan (5, dont l'alerte `BS_CASH_EXCEEDS_CURRENT`), compte de résultat (3), flux de trésorerie (3), continuité de trésorerie multi-périodes (`CF_LINK`) et report à nouveau optionnel (3).
- **Tolérance flottante sûre** : Absorbe `64 × Number.EPSILON × max(1, |expected|, |actual|)` pour des comparaisons exactes même à `tolerance = 0`.
- **Feuille de travail structurée** : Génère par défaut une feuille Markdown complète ou du JSON structuré via `format: "json"`.
- **CLI autonome et manifeste SHA-256** : Sous-commandes `validate` / `check` (codes `0` / `2` / `1`) avec manifeste reproductible `dsh-fin-statement/evidence/v1`.

## Points d'entrée

| Entrée | Nom | Description |
| --- | --- | --- |
| Outil DSH | `fin_statement_check` | Prend `statements`, `tolerance`, `format` et retourne les résultats + feuille Markdown sans écriture disque. |
| CLI autonome | `dsh-fin-statement` | Sous-commandes `validate` / `check` avec export feuille de travail et manifeste SHA-256. |
| API bibliothèque | `lib/statement.mjs` / `lib/evidence.mjs` | Exporte `checkStatements`, `validateStatements`, `renderWorkpaper` et `buildEvidenceManifest`. |

## Installation

Prérequis : DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (ESM pur, zéro dépendance runtime).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## Configuration

Ce plugin est sans configuration (`config: {}`), sans variable d'environnement ni stockage local. Voir [docs/configuration.md](docs/configuration.md) pour les 15 codes et schémas.

## Sécurité et confidentialité

- **100 % hors ligne, zéro réseau, zéro appel modèle** : L'outil n'écrit rien sur disque ; la CLI n'écrit qu'avec `--out` / `--evidence-out` explicites sans écraser l'entrée.
- **Arithmétique uniquement** : Ne produit pas de chiffres, n'interprète pas les normes comptables et ne constitue ni audit ni avis fiscal.
- **Portée** : Le manifeste SHA-256 atteste l'intégrité binaire, pas une signature numérique ; évitez les données sensibles superflues en session.

## Documentation et licence

- Présentation marché (chinois) : [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Présentation marché (anglais) : [docs/MARKET-en.md](docs/MARKET-en.md)
- Scénario de captures : [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Configuration et écosystème : [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- Licence : Apache-2.0, voir [LICENSE](LICENSE)
