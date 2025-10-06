# LimeSurvey Automatické Vyplňování - Evidence Podpořenosti

Automatizační nástroj pro vyplňování dotazníků LimeSurvey pro výzvu "Šablony pro MŠ a ZŠ I".

## 🎯 Účel

Automaticky vyplňuje webový dotazník na `https://evaluace.opjak.cz/index.php/262621` na základě JSON konfigurace. Podporuje vyplňování pro tři typy škol:
- **MŠ** (Mateřská škola)
- **ZŠ** (Základní škola)
- **ŠD** (Školní družina)

## ✨ Funkce

- ✅ Automatické vyplnění všech sekcí dotazníku
- ✅ Náhodné multiplikátory (0.30-0.50) pro realistické hodnoty
- ✅ Kompletní logování všech změn (před → po)
- ✅ Vyplňování DVPP (vzdělávání pracovníků) témat a počtů
- ✅ Vyplňování SDP/ŽZOR (inovativní vzdělávání) témat a počtů
- ✅ Automatické přeskakování nepotřebných stránek
- ✅ Detekce a verifikace úspěšného dokončení

## 📋 Požadavky

- **Node.js** 18 nebo novější
- **npm** nebo **yarn**

## 🚀 Instalace

```bash
# Naklonujte repozitář
git clone <repository-url>
cd ai_evaluace_filler

# Nainstalujte závislosti
npm install

# Nainstalujte Playwright browsers
npx playwright install chromium
```

## 📁 Struktura JSON Konfigurace

Vytvořte JSON soubor s následující strukturou:

```json
{
  "school_name": "Nazev_Skoly_123",
  "code": "ABC123",
  "MS": 83,
  "ZS": 70,
  "SD": 52,
  "dvpp_topics": {
    "vzdělávání_MŠ_1_I_4": [
      "cizí jazyky/komunikace v cizím jazyce",
      "inkluze",
      "formativní hodnocení"
    ],
    "vzdělávání_ZŠ_1_II_7": [
      "formativní hodnocení"
    ],
    "vzdělávání_ŠD_ŠK_1_V_1": [
      "inkluze"
    ]
  },
  "sdp_zzor": {
    "1.I/6 Inovativní vzdělávání dětí v MŠ": {
      "čtenářská pre/gramotnost": {
        "2022-2023": 25,
        "2023-2024": 0,
        "2024-2025": 0,
        "2025-2026": 0
      },
      "matematická pre/gramotnost": {
        "2022-2023": 25,
        "2023-2024": 0,
        "2024-2025": 0,
        "2025-2026": 0
      }
    },
    "1.II/9 Inovativní vzdělávání žáků v ZŠ": {
      "čtenářská pre/gramotnost": {
        "2022-2023": 9,
        "2023-2024": 19,
        "2024-2025": 15,
        "2025-2026": 0
      }
    },
    "1.V/3 Inovativní vzdělávání účastníků zájmového vzdělávání v ŠD/ŠK": {
      "čtenářská pre/gramotnost": {
        "2022-2023": 9,
        "2023-2024": 0,
        "2024-2025": 0,
        "2025-2026": 0
      }
    }
  }
}
```

### Vysvětlení polí:

- **school_name**: Identifikátor školy
- **code**: Přístupový kód k dotazníku
- **MS/ZS/SD**: Základní počty dětí/žáků/účastníků
- **dvpp_topics**: Témata pro vzdělávání pracovníků podle aktivit
- **sdp_zzor**: Témata a počty pro inovativní vzdělávání

## 🎮 Použití

```bash
# Základní spuštění
npm run fill path/to/config.json

# Příklad
npm run fill my_school_data.json
```

### Co se stane:

1. **Login** - Přihlášení pomocí kódu z JSON
2. **Vyplnění sekcí** - Pro každý typ školy (MŠ/ZŠ/ŠD):
   - Školní asistent - počty dětí s náhodnými multiplikátory
   - DVPP témata - zaškrtnutí témat z JSON
   - DVPP počty - tabulka s náhodnými hodnotami
   - SDP/ŽZOR témata - zaškrtnutí témat
   - SDP/ŽZOR počty - přesné hodnoty z JSON
   - Tematická setkávání - náhodné hodnoty
   - OMJ - přeskočeno
   - Vedoucí pracovníci - přeskočeno (již vyplněno)
3. **Verifikace** - Kontrola dokončovací stránky
4. **Pauza** - Prohlížeč zůstane otevřený 30s pro kontrolu

## 📊 Logování

Skript loguje všechny změny v tomto formátu:

```
📝 Školní rok 2022/2023 | 2022/2023: "99" → "34" (×0.41)
☑ inkluze: false → true
  čtenářská pre/gramotnost | 2022/2023: "25" → "25"
```

- **Textová pole**: Starý → Nový (×multiplikátor)
- **Checkboxy**: false/true → false/true
- **Tabulky**: Téma | Rok: Stará → Nová

## ⚙️ Nastavení

### Náhodné multiplikátory

Každé pole dostává náhodný multiplikátor mezi **0.30 - 0.50** pro realistické rozdíly:

```javascript
// Pro MŠ = 83
Školní rok 2022/2023: round(0.36 * 83) = 30
Školní rok 2023/2024: round(0.43 * 83) = 36
Školní rok 2024/2025: round(0.41 * 83) = 34
```

### Timeouty

- **Page load**: 2-3 sekundy mezi stránkami
- **Verification**: 30 sekund otevřený prohlížeč po dokončení

## 🔧 Vývoj

### Struktura projektu

```
ai_evaluace_filler/
├── src/
│   ├── index.ts          # Hlavní entry point
│   ├── config.ts         # Načítání a typy JSON konfigurace
│   ├── survey.ts         # Logika automatizace (~600 řádků)
│   └── utils.ts          # Helper funkce
├── package.json
├── tsconfig.json
├── rules.md              # Specifikace (Czech)
└── README.md             # Tento soubor
```

### Spuštění v dev módu

```bash
# Přímé spuštění TypeScript
npx tsx src/index.ts config.json

# S debug výstupem
DEBUG=* npx tsx src/index.ts config.json
```

### Technické detaily

- **Playwright** - Browser automation
- **TypeScript** - Type safety
- **tsx** - Direct TypeScript execution
- **JavaScript injection** - Rychlé vyplňování polí pomocí `page.evaluate()`
- **NFD normalizace** - Správné zpracování české diakritiky

## 🐛 Řešení problémů

### Dotazník se nezobrazuje správně

Ujistěte se, že máte správný přístupový kód a že dotazník je aktivní.

### Pole nejsou vyplněna

Zkontrolujte console output - skript loguje všechny akce. Pokud vidíte "0 inputs found", stránka byla pravděpodobně přeskočena.

### Browser se neotevře

```bash
# Přeinstalujte Playwright browsers
npx playwright install --force chromium
```

### WSL2 problémy

```bash
# Přidejte no-sandbox flags (již obsaženo v kódu)
# Případně nainstalujte závislosti:
sudo apt-get install -y \
  libnss3 \
  libatk-bridge2.0-0 \
  libdrm2 \
  libxkbcommon0 \
  libgbm1
```

## 📝 Poznámky

- **Hodnoty 99, 88, 77**: Pokud vidíte tyto hodnoty, jsou z předchozího vyplnění - skript je přepíše
- **"No checkboxes found"**: Normální - některé stránky jsou již vyplněné a LimeSurvey je přeskakuje
- **Random values**: Každé pole dostává **různou** hodnotu - to je správné chování
- **SDP/ŽZOR vs DVPP**:
  - SDP/ŽZOR používá **přesné hodnoty z JSON**
  - DVPP používá **náhodné multiplikátory**

## 📄 Licence

MIT

## 🤝 Přispívání

Pull requesty jsou vítány. Pro větší změny nejdříve otevřete issue.

## 👤 Autor

Vytvořeno pro projekt "Šablony pro MŠ a ZŠ I"

## 🔗 Související dokumenty

- `rules.md` - Kompletní specifikace vyplňování (Czech)
- `context.md` - Projekt kontext a poznámky
- `CLAUDE.md` - Dokumentace pro Claude Code
