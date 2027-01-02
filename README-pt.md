<div align="center">

# dsh-fin-statement

**Plugin determinístico de conciliação aritmética de três demonstrações financeiras e papel de trabalho para DSH 0.4.x**

DSH 0.4.x · v0.2.8 · Pure JS · Zero configuração

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement` (Cordis ID: `perrylink-fin-statement`) é um plugin determinístico em JS puro e sem dependências. Registra a ferramenta `fin_statement_check`, um CLI offline (`dsh-fin-statement`) e API de biblioteca (`lib/statement.mjs`, `lib/evidence.mjs`), executando 15 verificações em balanço, DRE e fluxo de caixa com papel de trabalho Markdown e manifesto SHA-256.

## Recursos principais

- **15 verificações determinísticas**: Balanço patrimonial (5, incluindo aviso `BS_CASH_EXCEEDS_CURRENT`), DRE (3), fluxo de caixa (3), continuidade de caixa multiperíodo (`CF_LINK`) e rolagem opcional de lucros acumulados (3).
- **Tolerância segura em ponto flutuante**: Absorve `64 × Number.EPSILON × max(1, |expected|, |actual|)` permitindo comparações exatas com `tolerance = 0`.
- **Papel de trabalho estruturado**: Gera Markdown estruturado por padrão ou JSON com `format: "json"`.
- **CLI independente e manifesto SHA-256**: Subcomandos `validate` / `check` (saída `0` / `2` / `1`) e manifesto reproduzível `dsh-fin-statement/evidence/v1`.

## Pontos de entrada

| Entrada | Nome | Descrição |
| --- | --- | --- |
| Ferramenta DSH | `fin_statement_check` | Recebe `statements`, `tolerance` e `format`; retorna resultados e papel de trabalho Markdown sem gravar em disco. |
| CLI independente | `dsh-fin-statement` | Subcomandos `validate` / `check` com exportação de papel de trabalho e manifesto SHA-256. |
| API de biblioteca | `lib/statement.mjs` / `lib/evidence.mjs` | Exporta funções puras `checkStatements`, `validateStatements`, `renderWorkpaper` e `buildEvidenceManifest`. |

## Instalação

Requisitos: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (ESM puro, zero dependências em runtime).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## Configuração

Este plugin é zero-config (`config: {}`), sem variáveis de ambiente ou armazenamento local. Veja os 15 códigos e o esquema em [docs/configuration.md](docs/configuration.md).

## Segurança e privacidade

- **100% offline, sem rede e sem chamadas de modelo**: A ferramenta não grava em disco; o CLI grava apenas com `--out` / `--evidence-out` explícitos sem sobrescrever a entrada.
- **Somente aritmética**: Não gera números, não interpreta normas contábeis nem substitui auditoria ou parecer fiscal.
- **Escopo**: O manifesto SHA-256 comprova integridade de bytes, não assinatura digital; evite dados sensíveis desnecessários na sessão.

## Documentação e licença

- Resumo de mercado (chinês): [docs/MARKET-zh.md](docs/MARKET-zh.md)
- Resumo de mercado (inglês): [docs/MARKET-en.md](docs/MARKET-en.md)
- Roteiro de capturas: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Configuração e ecossistema: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- Licença: Apache-2.0, consulte [LICENSE](LICENSE)
