<div align="center">

# dsh-fin-statement

**DSH 0.4.x के लिए निश्चित तीन-विवरण अंकगणितीय मिलान और वर्कपेपर प्लगइन**

DSH 0.4.x · v0.2.8 · Pure JS · शून्य-कॉन्फ़िगरेशन

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement` (Cordis ID: `perrylink-fin-statement`) एक शुद्ध-JS, शून्य-निर्भरता वित्तीय विवरण मिलान प्लगइन है। यह `fin_statement_check` टूल, स्वतंत्र ऑफ़लाइन CLI (`dsh-fin-statement`) और लाइब्रेरी API (`lib/statement.mjs`, `lib/evidence.mjs`) प्रदान करता है, जो बैलेंस शीट, आय विवरण और नकदी प्रवाह में 15 जाँचें, Markdown वर्कपेपर और SHA-256 साक्ष्य मैनिफ़ेस्ट देता है।

## मुख्य क्षमताएँ

- **15 निश्चित जाँचें**: बैलेंस शीट (5), आय विवरण (3), नकदी प्रवाह (3), बहु-अवधि नकदी निरंतरता (`CF_LINK`) और वैकल्पिक रिटेन्ड-अर्निंग्स रोलफ़ॉरवर्ड (3) को सत्यापित करता है।
- **फ़्लोट-सुरक्षित सहिष्णुता**: `64 × Number.EPSILON × max(1, |expected|, |actual|)` राउंडिंग अवशोषण के साथ `tolerance = 0` सटीक दशमलव तुलना समर्थित करता है।
- **संरचित वर्कपेपर**: डिफ़ॉल्ट रूप से Markdown वर्कपेपर या `format: "json"` संरचनात्मक आउटपुट देता है।
- **स्वतंत्र CLI और SHA-256 मैनिफ़ेस्ट**: `validate` / `check` कमांड (`0` स्वच्छ / `2` अंतर / `1` त्रुटि) और `--out` + `--evidence-out` से पुनरुत्पादनीय SHA-256 मैनिफ़ेस्ट तैयार करता है।

## प्रवेश बिंदु

| प्रवेश | नाम | विवरण |
| --- | --- | --- |
| DSH टूल | `fin_statement_check` | `statements`, `tolerance`, `format` लेकर मिलान परिणाम व Markdown वर्कपेपर देता है (कोई डिस्क लेखन नहीं)। |
| स्वतंत्र CLI | `dsh-fin-statement` | `validate` / `check` उपकमांड और वर्कपेपर/SHA-256 मैनिफ़ेस्ट निर्यात प्रदान करता है। |
| लाइब्रेरी API | `lib/statement.mjs` / `lib/evidence.mjs` | `checkStatements`, `validateStatements`, `renderWorkpaper`, `buildEvidenceManifest` शुद्ध फ़ंक्शन देता है। |

## इंस्टॉलेशन

आवश्यकताएँ: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (शुद्ध ESM, कोई रनटाइम निर्भरता नहीं)।

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## कॉन्फ़िगरेशन

यह प्लगइन शून्य-कॉन्फ़िगरेशन (`config: {}`) है और इसमें कोई पर्यावरण चर या स्थानीय स्टोरेज नहीं है। सभी 15 जाँच कोड और स्कीमा [docs/configuration.md](docs/configuration.md) में देखें।

## सुरक्षा और गोपनीयता

- **100% ऑफ़लाइन, शून्य नेटवर्क, शून्य मॉडल कॉल**: टूल डिस्क पर कुछ नहीं लिखता; CLI केवल स्पष्ट `--out` / `--evidence-out` पर लिखता है और इनपुट ओवरराइट नहीं करता।
- **केवल अंकगणितीय जाँच**: यह ऑडिट राय, लेखांकन मानक व्याख्या या कर सलाह नहीं है।
- **सीमा सूचना**: SHA-256 मैनिफ़ेस्ट केवल बाइट अखंडता सिद्ध करता है, डिजिटल हस्ताक्षर नहीं।

## दस्तावेज़ और लाइसेंस

- चीनी मार्केट विवरण: [docs/MARKET-zh.md](docs/MARKET-zh.md)
- अंग्रेज़ी मार्केट विवरण: [docs/MARKET-en.md](docs/MARKET-en.md)
- स्क्रीनशॉट स्टोरीबोर्ड: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- विस्तृत कॉन्फ़िगरेशन और परिवार: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- लाइसेंस: Apache-2.0, [LICENSE](LICENSE) देखें
