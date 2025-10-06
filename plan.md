# Implementační plán - Playwright script pro LimeSurvey automation

## 1. Struktura projektu (KISS)

```
/root/vyvoj_sw/ai_evaluace_filler/
├── package.json           # Playwright + TypeScript dependencies
├── tsconfig.json          # TypeScript config
├── src/
│   ├── index.ts          # Main entry point
│   ├── config.ts         # Load JSON configuration
│   ├── survey.ts         # Main survey flow logic
│   └── utils.ts          # Normalize text, calculate counts
└── test_data/
    └── *.json            # School configurations
```

## 2. Hlavní komponenty (DRY)

### `index.ts` - Entry point
```typescript
- Načti JSON ze souboru (argument)
- Spusť Playwright browser
- Zavolej survey flow
- Zavři browser
- Error handling a logging
```

### `config.ts` - Configuration loader
```typescript
- loadConfig(filePath): Config
- Typy pro JSON strukturu (MS, ZS, SD, dvpp_topics, sdp_zzor)
```

### `utils.ts` - Helper functions
```typescript
- normalize(text): string      // Již máme z fill_dvpp_ms.js
- randomMultiplier(): number   // 0.30-0.50 náhodně
- calculateCount(base, multiplier?): number  // round(base * mult)
- yearFormat(jsonYear): string // "2022-2023" → "2022/2023"
```

### `survey.ts` - Survey automation logic
```typescript
- login(page, code)
- fillMsSection(page, config)
- fillZsSection(page, config)
- fillSdSection(page, config)
- clickNext(page)
- waitForPageLoad(page)

// Pro každou sekci:
- fillDvppTopics(page, topics)          // JavaScript injection
- fillDvppCounts(page, baseCount)       // Fill form fields
- fillSdpZzorTopics(page, activities)   // JavaScript injection
- fillSdpZzorCounts(page, activities)   // Fill table fields
- skipOmjPage(page)                     // Just click Next
- fillLeadingEducators(page)            // Fill 0
- fillUkrainianEducators(page)          // Fill 0 for all years
```

## 3. Klíčové implementační detaily

### JavaScript injection patterns
- Znovupoužít funkce z `fill_dvpp_ms.js`
- `page.evaluate()` pro checkbox manipulation
- Vždy: uncheck all → check required
- Console logging pro debugging

### Robustní error handling
```typescript
try {
  await fillSection()
} catch (error) {
  await page.screenshot({ path: `error-${Date.now()}.png` })
  console.error('Error details:', error)
  throw error // Nebo pokračovat dál podle typu chyby
}
```

### Page transitions
```typescript
async function clickNext(page) {
  await page.click('button:has-text("Další"), input[value="Další"]')
  await page.waitForLoadState('networkidle')
  // Optional: verify page change
}
```

## 4. Flow podle rules.md pseudokódu

```typescript
async function runSurvey(page, config) {
  await login(page, config.code)
  await clickNext(page)

  if (config.MS > 0) {
    await fillMsSection(page, config)
  }

  if (config.ZS > 0) {
    await fillZsSection(page, config)
  }

  if (config.SD > 0) {
    await fillSdSection(page, config)
  }

  // Verify completion
  await page.waitForText('Děkujeme Vám! Vaše odpovědi byly uloženy.')
}
```

## 5. Dependencies (package.json)

```json
{
  "dependencies": {
    "@playwright/test": "^1.40.0",
    "typescript": "^5.0.0"
  },
  "scripts": {
    "fill": "tsx src/index.ts"
  }
}
```

## 6. Spuštění

```bash
npm install
npm run fill test_data/Otice_ZS_MS_733_consolidated.json
```

## 7. Co NEBUDEME dělat (YAGNI)

❌ Složitý state management
❌ Retry mechanismy (zatím)
❌ Paralelní zpracování více škol
❌ GUI/dashboard
❌ Database ukládání výsledků
❌ Pokročilé validace

## 8. Testování

- Manuální test na Otice JSON
- Headful mode pro vizuální kontrolu
- Screenshots při chybách
- Console output pro debugging

---

**Shrnutí:**
- ~4 TypeScript soubory
- Znovupoužití JavaScript patterns z `fill_dvpp_ms.js`
- Přímočarý flow podle rules.md sekce 11
- Error handling: screenshot + log + throw
- Náhodné multiplikátory pro různé hodnoty
