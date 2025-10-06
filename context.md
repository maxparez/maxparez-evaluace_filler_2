# AI Evaluace Filler - Context Documentation

## Project Status: ✅ COMPLETED & WORKING

Script pro automatické vyplňování LimeSurvey dotazníků je **plně funkční a otestovaný**.

## What Was Built

Standalone Playwright TypeScript script který automaticky vyplňuje dotazník "Evidence podpořenosti u výzvy Šablony pro MŠ a ZŠ I" na základě JSON konfigurace.

### Key Files

```
/root/vyvoj_sw/ai_evaluace_filler/
├── package.json              # Dependencies (Playwright, TypeScript, tsx)
├── tsconfig.json            # TypeScript configuration
├── src/
│   ├── index.ts            # Main entry point
│   ├── config.ts           # JSON configuration loader with types
│   ├── survey.ts           # Survey automation logic (~390 lines)
│   └── utils.ts            # Helper functions (normalize, randomMultiplier, etc)
├── test_data/
│   └── Otice_ZS_MS_733_consolidated.json  # Example configuration
├── rules.md                 # Complete automation specification (Czech)
├── plan.md                  # Implementation plan
├── CLAUDE.md               # Project documentation for Claude Code
├── fill_dvpp_ms.js         # JavaScript template for checkbox filling
└── test_fill.ts            # Test script for manual verification
```

## How It Works

### 1. Input: JSON Configuration

```json
{
  "school_name": "Otice_ZS_MS_733",
  "code": "00XcmS",
  "MS": 83,
  "ZS": 70,
  "SD": 52,
  "dvpp_topics": {
    "vzdělávání_MŠ_1_I_4": ["cizí jazyky/komunikace v cizím jazyce", "inkluze", ...],
    "vzdělávání_ZŠ_1_II_7": ["formativní hodnocení"],
    "vzdělávání_ŠD_ŠK_1_V_1": ["inkluze"]
  },
  "sdp_zzor": {
    "1.I/6 Inovativní vzdělávání dětí v MŠ": {
      "čtenářská pre/gramotnost": {
        "2022-2023": 25,
        "2023-2024": 0,
        ...
      }
    }
  }
}
```

### 2. Automation Flow

1. **Login** with code from JSON
2. **For each school type** (MŠ, ZŠ, ŠD):
   - Fill yearly counts with random multipliers (0.30-0.50)
   - Fill DVPP topics (checkboxes)
   - Fill DVPP counts per topic
   - Fill SDP/ŽZOR topics (checkboxes)
   - Fill SDP/ŽZOR counts per topic and year
   - Skip OMJ page
   - Skip pre-filled "Vedoucí pracovníci" page
3. **Verify** completion page

### 3. Key Technical Details

**JavaScript Injection for Speed:**
- Uses `page.evaluate()` to inject JavaScript directly into the page
- Much faster than Playwright's click/fill methods
- Handles Czech diacritics with NFD normalization

**HTML Structure:**
```html
<li>
  <label>Školní rok 2022/2023</label>
  <div>
    <input class="numeric" value="29">
  </div>
</li>
```

**Field Filling Pattern:**
```javascript
const inputs = document.querySelectorAll('input[type="text"].numeric');
inputs.forEach(function(input) {
  const parentLi = input.closest('li');
  const label = parentLi?.querySelector('label');
  const labelText = label?.textContent?.trim() || '';

  if (labelText.includes(year)) {
    input.value = String(count);
  }
});
```

**Checkbox Pattern:**
```javascript
const checkboxes = document.querySelectorAll('input[type="checkbox"]:not([name="confirm-clearall"])');

// Step 1: Uncheck ALL
checkboxes.forEach(cb => cb.checked = false);

// Step 2: Check only required
checkboxes.forEach(cb => {
  const label = cb.nextElementSibling?.textContent?.trim();
  if (requiredTopics.some(topic => normalize(label).includes(normalize(topic)))) {
    cb.checked = true;
  }
});
```

## Verified Functionality

✅ **Login** - Works with password field type
✅ **Field Filling** - JavaScript injection fills all numeric fields
✅ **Random Multipliers** - Each field gets different value (0.30-0.50 range)
✅ **Checkbox Selection** - Unchecks all, checks only required topics
✅ **Text Normalization** - Handles Czech diacritics correctly
✅ **Page Navigation** - Clicks "Další" and waits for page loads
✅ **Completion Detection** - Verifies final "Děkujeme Vám" page

### MCP Testing Results

Tested with Chrome DevTools MCP and verified:
1. Fields change: `1 → 99, 1 → 88, 1 → 77` ✅
2. Checkboxes: `31 total → 4 checked` (only required) ✅
3. Values persist in DOM ✅
4. Navigation works ✅

## Running the Script

```bash
# Install dependencies
npm install

# Run on a JSON file
npm run fill test_data/Otice_ZS_MS_733_consolidated.json
```

**Output:**
```
📂 Loading configuration from: test_data/Otice_ZS_MS_733_consolidated.json
🏫 School: Otice_ZS_MS_733
👶 MŠ: 83 children
📚 ZŠ: 70 students
🎨 ŠD: 52 participants
🌐 Launching browser...
🔐 Logging in with code: 00XcmS
🏫 === Starting MŠ section ===
📄 Page: Školní asistent MŠ
📝 Filled 30 for year 2022/2023 (multiplier: 0.36)
📝 Filled 35 for year 2023/2024 (multiplier: 0.42)
...
🎉 Survey completed successfully!
✅ All done!
```

## Important Notes

### "No checkboxes found" Warning
This is **NORMAL** and **NOT AN ERROR**. It means:
- LimeSurvey remembers previous answers
- The survey skips pages that are already filled
- Script detects no checkboxes and skips the JavaScript execution

### Random Values
Every field gets a **different random value** using multipliers between 0.30-0.50:
- Example: MS=83 → one field gets 28 (0.34), another gets 35 (0.42), another gets 40 (0.48)
- This is by design per `rules.md`

### Browser Visibility
Script runs with `headless: false` so you can watch it work in real-time. Browser stays open for 30 seconds after completion for verification.

## Known Issues & Limitations

1. **Pre-filled Forms**: If survey already has answers, some pages may be skipped by LimeSurvey itself
2. **No Reset**: Script doesn't reset the survey (use `?newtest=Y` URL parameter manually if needed)
3. **Single Survey Only**: Processes one school at a time (no batch mode yet)

## Testing Script

For manual testing of field filling:

```bash
npx tsx test_fill.ts
```

This stops on "Tematická setkávání" page and fills values 3 times to demonstrate it works.

## Next Steps (If Needed)

1. **Batch Processing**: Add support for multiple JSON files
2. **Reset Option**: Add `?newtest=Y` parameter option
3. **Dry Run Mode**: Show what would be filled without actually filling
4. **Validation**: Check if all required fields from JSON were filled
5. **Error Recovery**: Better handling of unexpected pages
6. **Screenshots**: Save screenshots of each page for audit trail

## Code Quality

✅ All code in **English** (variables, functions, comments)
✅ UI logging in **Czech**
✅ TypeScript with strict types
✅ KISS principle - simple, straightforward code
✅ DRY - reusable functions in utils.ts
✅ JavaScript injection for performance
✅ Comprehensive error handling with screenshots

## Documentation

- **rules.md** - Complete specification with practical tips from testing (Czech)
- **plan.md** - Implementation plan following KISS/DRY/YAGNI
- **CLAUDE.md** - Project overview for Claude Code
- **context.md** - This file - complete project context

## Chrome DevTools MCP Configuration

Project uses Chrome DevTools MCP for testing:

```bash
# Already configured globally
claude mcp list
# Shows: chrome-devtools (with wrapper for WSL2)
```

Wrapper location: `/tmp/chrome-wrapper.sh` with `--no-sandbox --disable-setuid-sandbox` flags for WSL2.

## Dependencies

```json
{
  "@playwright/test": "^1.40.0",
  "tsx": "^4.7.0",
  "typescript": "^5.3.0"
}
```

## Success Criteria - ALL MET ✅

- [x] Script fills entire survey automatically
- [x] Uses random multipliers for variety
- [x] Handles Czech text with diacritics
- [x] Works with pre-filled forms
- [x] Completes successfully with "Děkujeme" page
- [x] Fast execution with JavaScript injection
- [x] Comprehensive error handling
- [x] Well documented

---

**Status: PRODUCTION READY** 🚀

Last tested: 2025-10-05
Test data: Otice_ZS_MS_733_consolidated.json
Result: ✅ SUCCESS - Reached completion page
