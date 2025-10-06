/**
 * Survey automation logic
 */

import type { Page } from '@playwright/test';
import type { SchoolConfig } from './config.js';
import { normalize, calculateCount, randomMultiplier, yearFormat, log } from './utils.js';

// Use &loadall=reload to force showing all questions
const SURVEY_URL = 'https://evaluace.opjak.cz/index.php/262621';

/**
 * Click "Další" button and wait for page load
 */
async function clickNext(page: Page): Promise<void> {
  await page.click('button:has-text("Další"), input[value="Další"]');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500); // Small delay for stability
}

/**
 * Login to survey
 */
export async function login(page: Page, code: string): Promise<void> {
  log('🔐', `Logging in with code: ${code}`);

  await page.goto(SURVEY_URL);

  // Wait for page load
  await page.waitForLoadState('networkidle');

  // Clear localStorage and sessionStorage to force fresh start
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    console.log('🗑️ Cleared localStorage and sessionStorage');
  });

  // Reload page after clearing storage
  await page.reload();
  await page.waitForLoadState('networkidle');

  // Fill the access code field (type="password")
  await page.fill('input[type="password"]', code);

  // Click the submit button
  await page.click('button:has-text("Pokračovat")');
  await page.waitForLoadState('networkidle');

  log('✅', 'Logged in - storage cleared for fresh start');
}

/**
 * Fill checkboxes using JavaScript (reusing pattern from fill_dvpp_ms.js)
 */
async function fillCheckboxes(page: Page, requiredTopics: string[]): Promise<void> {
  // Wait for page to load
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Check if there are any topic checkboxes on the page (not the confirm-clearall)
  const checkboxCount = await page.evaluate(() => {
    const allCheckboxes = document.querySelectorAll('input[type="checkbox"]');
    // Count only checkboxes that have visible labels (actual topic checkboxes)
    let count = 0;
    allCheckboxes.forEach(cb => {
      const label = cb.nextElementSibling?.textContent?.trim();
      if (label && label.length > 5 && cb.name !== 'confirm-clearall') {
        count++;
      }
    });
    return count;
  });

  if (checkboxCount === 0) {
    log('⚠️', 'No topic checkboxes found on this page - skipping');
    return;
  }

  log('📋', `Found ${checkboxCount} topic checkboxes on page`);

  // Inject JavaScript as string to avoid TSX transformation issues
  const script = `
    (function() {
      const topics = ${JSON.stringify(requiredTopics)};

      function normalize(text) {
        return text.toLowerCase().trim().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/\\s+/g, " ");
      }

      const checkboxes = document.querySelectorAll('input[type="checkbox"]:not([name="confirm-clearall"])');
      const edits = [];

      console.log('📋 Found ' + checkboxes.length + ' checkboxes total');

      // Uncheck ALL
      console.log('🧹 Unchecking all...');
      for (let i = 0; i < checkboxes.length; i++) {
        const cb = checkboxes[i];
        const labelText = cb.nextElementSibling ? cb.nextElementSibling.textContent.trim() : '';
        if (cb.checked) {
          edits.push({ label: labelText, action: 'unchecked', before: true, after: false });
          cb.checked = false;
          cb.removeAttribute('checked');
          console.log('  ☐ Unchecked: ' + labelText);
        }
      }

      // Check required
      console.log('✅ Checking required...');
      let checkedCount = 0;
      for (let i = 0; i < checkboxes.length; i++) {
        const cb = checkboxes[i];
        const labelText = cb.nextElementSibling ? cb.nextElementSibling.textContent.trim() : '';
        const normalizedLabel = normalize(labelText);

        let shouldBeChecked = false;
        for (let j = 0; j < topics.length; j++) {
          if (normalizedLabel.includes(normalize(topics[j]))) {
            shouldBeChecked = true;
            break;
          }
        }

        if (shouldBeChecked) {
          edits.push({ label: labelText, action: 'checked', before: false, after: true });
          cb.checked = true;
          cb.setAttribute('checked', '');
          console.log('  ☑ Checked: ' + labelText);
          checkedCount++;
        }
      }

      console.log('🎯 Checked ' + checkedCount + ' checkboxes');
      return edits;
    })();
  `;

  const results = await page.evaluate(script);

  // Log to main console
  log('📝', 'Checkbox changes:');
  for (const edit of results as any[]) {
    const symbol = edit.action === 'checked' ? '☑' : '☐';
    log('  ', `${symbol} ${edit.label}: ${edit.before} → ${edit.after}`);
  }
}

/**
 * Fill form fields with counts for school years using JavaScript injection
 * Each year gets a different random count
 */
async function fillYearlyCounts(page: Page, baseCount: number, years: string[]): Promise<void> {
  // Wait for page to fully load
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Debug: check current page URL and content
  const url = page.url();
  const pageContent = await page.evaluate(() => {
    return {
      url: window.location.href,
      groupTitle: document.querySelector('.group-title, .group-name, h3.space-col')?.textContent?.trim(),
      questionTitle: document.querySelector('.question-text, .questiontext')?.textContent?.trim(),
      inputCount: document.querySelectorAll('input[type="text"]').length
    };
  });
  log('🔍', `Current page: ${pageContent.groupTitle || 'NO GROUP'} - ${pageContent.questionTitle?.substring(0, 50) || 'NO QUESTION'} - ${pageContent.inputCount} inputs`);

  // Try to wait for any input field to appear
  try {
    await page.waitForSelector('input[type="text"]', { timeout: 5000 });
  } catch (e) {
    log('⚠️', 'No text inputs found - trying to click Předchozí to go back');

    // Try to click "Předchozí" button to go back and reveal the page
    try {
      const prevButton = await page.$('button:has-text("Předchozí"), input[value="Předchozí"]');
      if (prevButton) {
        await prevButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        // Try again to find inputs
        const inputs = await page.$$('input[type="text"]');
        if (inputs.length > 0) {
          log('✅', `Found ${inputs.length} inputs after going back!`);
        } else {
          log('⚠️', 'Still no inputs after going back - page truly skipped');
          return;
        }
      } else {
        log('⚠️', 'No Předchozí button found - page likely skipped by conditions');
        return;
      }
    } catch (err) {
      log('⚠️', 'Could not go back - page likely skipped by conditions');
      return;
    }
  }

  // Generate counts for each year
  const yearCounts: { [year: string]: number } = {};
  for (const year of years) {
    const count = calculateCount(baseCount, randomMultiplier());
    yearCounts[yearFormat(year)] = count;
  }

  const results = await page.evaluate((yearCounts) => {
    // First, find ALL text inputs on the page
    const allInputs = document.querySelectorAll('input[type="text"]');
    console.log(`🔍 Total text inputs on page: ${allInputs.length}`);

    // Filter to only numeric ones
    const inputs = Array.from(allInputs).filter(input => {
      const className = (input as HTMLInputElement).className || '';
      const dataNumber = (input as HTMLInputElement).getAttribute('data-number');
      return className.includes('numeric') || dataNumber !== null;
    });

    const results: any[] = [];

    console.log(`🔍 Found ${inputs.length} numeric input fields`);
    console.log(`🔍 Looking for years: ${Object.keys(yearCounts).join(', ')}`);

    // Debug: show first 5 inputs with their context
    if (inputs.length > 0) {
      console.log('🔍 First 5 inputs with context:');
      for (let i = 0; i < Math.min(5, inputs.length); i++) {
        const input = inputs[i];
        const parentLi = (input as HTMLInputElement).closest('li');
        const label = parentLi?.querySelector('label');
        const labelText = label?.textContent?.trim() || 'NO_LI_LABEL';
        const prevSibling = (input as HTMLInputElement).previousElementSibling?.textContent?.trim() || 'NO_PREV_SIBLING';
        const inputClass = (input as HTMLInputElement).className;
        console.log(`  [${i}] Class: "${inputClass}", Li-Label: "${labelText}", PrevSibling: "${prevSibling}", Value: "${(input as HTMLInputElement).value}"`);
      }
    }

    inputs.forEach(function(input) {
      // Try both methods: label in parent <li> OR previous sibling
      const parentLi = (input as HTMLInputElement).closest('li');
      const label = parentLi?.querySelector('label');
      const labelTextLi = label?.textContent?.trim() || '';
      const labelTextPrev = (input as HTMLInputElement).previousElementSibling?.textContent?.trim() || '';

      // Use whichever label contains year info
      const labelText = labelTextLi || labelTextPrev;

      // Check if this input is for one of our years
      for (const [year, count] of Object.entries(yearCounts)) {
        if (labelText.includes(year)) {
          const oldValue = (input as HTMLInputElement).value;
          // Clear and fill
          (input as HTMLInputElement).value = '';
          (input as HTMLInputElement).value = String(count);
          const newValue = (input as HTMLInputElement).value;

          results.push({
            label: labelText,
            year: year,
            oldValue: oldValue,
            newValue: newValue
          });

          console.log(`📝 ${labelText} | ${year}: "${oldValue}" → "${newValue}"`);
          break;
        }
      }
    });

    console.log(`📊 Total edits: ${results.length}`);
    return results;
  }, yearCounts);

  // Log to main console
  log('📝', `Filling yearly counts (baseCount: ${baseCount}):`);
  if (results && results.length > 0) {
    for (const result of results as any[]) {
      const multiplier = (parseInt(result.newValue) / baseCount).toFixed(2);
      log('  ', `${result.label} | ${result.year}: "${result.oldValue}" → "${result.newValue}" (×${multiplier})`);
    }
  } else {
    log('⚠️', 'No fields were filled (result array is empty)');
  }
}

/**
 * Fill DVPP counts table - topics in rows, years in columns, random values
 */
async function fillDvppCountsTable(
  page: Page,
  baseCount: number,
  topics: string[],
  years: string[]
): Promise<void> {
  log('📊', 'Filling DVPP counts table...');

  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  const script = `
    (function() {
      const topics = ${JSON.stringify(topics)};
      const years = ${JSON.stringify(years.map(y => y.replace('-', '/')))};
      const baseCount = ${baseCount};

      function normalize(text) {
        return text.toLowerCase().trim().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/\\s+/g, " ");
      }

      function randomMultiplier() {
        return Math.random() * 0.2 + 0.3; // 0.30 to 0.50
      }

      const rows = document.querySelectorAll('table tr');
      const edits = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const th = row.querySelector('th');
        if (!th) continue;

        const topicText = th.textContent.trim();
        const normalizedTopic = normalize(topicText);

        // Check if this row matches one of our topics
        let matchesTopic = false;
        for (let j = 0; j < topics.length; j++) {
          if (normalizedTopic.includes(normalize(topics[j]))) {
            matchesTopic = true;
            break;
          }
        }

        if (matchesTopic) {
          const inputs = row.querySelectorAll('input[type="text"], input[class*="numeric"]');

          for (let k = 0; k < inputs.length; k++) {
            const input = inputs[k];
            const prevText = input.previousElementSibling ? input.previousElementSibling.textContent.trim() : '';

            // Match year
            for (let y = 0; y < years.length; y++) {
              if (prevText.includes(years[y])) {
                const oldValue = input.value;
                const count = Math.round(baseCount * randomMultiplier());
                input.value = String(count);
                const newValue = input.value;

                edits.push({
                  topic: topicText,
                  year: years[y],
                  oldValue: oldValue,
                  newValue: newValue
                });

                console.log('  📝 ' + topicText + ' | ' + years[y] + ': "' + oldValue + '" → "' + newValue + '"');
              }
            }
          }
        }
      }

      return edits;
    })();
  `;

  const results = await page.evaluate(script);

  // Log to main console
  for (const edit of results as any[]) {
    const multiplier = (parseInt(edit.newValue) / baseCount).toFixed(2);
    log('  ', `${edit.topic} | ${edit.year}: "${edit.oldValue}" → "${edit.newValue}" (×${multiplier})`);
  }
}

/**
 * Fill SDP/ŽZOR table with counts per topic and year
 */
async function fillSdpZzorTable(
  page: Page,
  activities: { [literacyArea: string]: { [year: string]: number } }
): Promise<void> {
  log('📊', 'Filling SDP/ŽZOR table...');

  const results = await page.evaluate((activitiesData) => {
    const rows = document.querySelectorAll('table tr');
    const edits: any[] = [];

    rows.forEach((row) => {
      const th = row.querySelector('th');
      if (!th) return;

      const topicText = th.textContent?.trim() || '';

      // Find matching literacy area
      for (const [literacyArea, yearData] of Object.entries(activitiesData)) {
        const normalizedArea = literacyArea
          .toLowerCase()
          .trim()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");

        const normalizedTopic = topicText
          .toLowerCase()
          .trim()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");

        if (normalizedTopic.includes(normalizedArea)) {
          // Fill year fields in this row
          const inputs = row.querySelectorAll('input[type="text"], input[type="number"]');

          inputs.forEach((input) => {
            const prevText = (input as HTMLInputElement).previousElementSibling?.textContent?.trim();

            if (prevText) {
              // Match year
              for (const [jsonYear, count] of Object.entries(yearData)) {
                const uiYear = jsonYear.replace('-', '/');

                if (prevText.includes(uiYear)) {
                  const oldValue = (input as HTMLInputElement).value;
                  (input as HTMLInputElement).value = String(count);
                  const newValue = (input as HTMLInputElement).value;

                  edits.push({
                    topic: topicText,
                    year: uiYear,
                    oldValue: oldValue,
                    newValue: newValue
                  });

                  console.log(`  📝 ${topicText} | ${uiYear}: "${oldValue}" → "${newValue}"`);
                }
              }
            }
          });
        }
      }
    });

    return edits;
  }, activities);

  // Log to main console
  for (const edit of results) {
    log('  ', `${edit.topic} | ${edit.year}: "${edit.oldValue}" → "${edit.newValue}"`);
  }
}

/**
 * Fill MŠ section
 */
export async function fillMsSection(page: Page, config: SchoolConfig): Promise<void> {
  if (!config.MS) return;

  log('🏫', '=== Starting MŠ section ===');
  const baseCount = config.MS;
  const years = ['2022-2023', '2023-2024', '2024-2025'];

  // Page 1: Školní asistent MŠ - počty dětí
  log('📄', 'Page: Školní asistent MŠ');
  await fillYearlyCounts(page, baseCount, years);
  await clickNext(page);

  // Page 2: DVPP témata
  log('📄', 'Page: DVPP témata MŠ');
  const dvppTopics = config.dvpp_topics['vzdělávání_MŠ_1_I_4'] || [];
  await fillCheckboxes(page, dvppTopics);
  await clickNext(page);

  // Page 3: DVPP počty dětí - TABLE with topics in rows, years in columns
  log('📄', 'Page: DVPP počty dětí');
  if (dvppTopics.length > 0) {
    await fillDvppCountsTable(page, baseCount, dvppTopics, years);
  }
  await clickNext(page);

  // Page 4: SDP/ŽZOR témata
  log('📄', 'Page: SDP/ŽZOR témata MŠ');
  const sdpActivity = config.sdp_zzor['1.I/6 Inovativní vzdělávání dětí v MŠ'];
  if (sdpActivity) {
    const topics = Object.keys(sdpActivity);
    await fillCheckboxes(page, topics);
  }
  await clickNext(page);

  // Page 5: SDP/ŽZOR počty
  log('📄', 'Page: SDP/ŽZOR počty');
  if (sdpActivity) {
    await fillSdpZzorTable(page, sdpActivity);
  }
  await clickNext(page);

  // Page 6: Odborně zaměřená tematická setkávání
  log('📄', 'Page: Tematická setkávání');
  await fillYearlyCounts(page, baseCount, years);
  await clickNext(page);

  // Page 7: OMJ národnosti - SKIP
  log('📄', 'Page: OMJ (skipping)');
  await clickNext(page);

  // Page 8: Vedoucí pracovníci - Already filled with 0, just skip
  log('📄', 'Page: Vedoucí pracovníci (already filled, skipping)');
  await clickNext(page);

  // Page 9: Ukrajinští pracovníci - Already filled with 0, just skip
  log('📄', 'Page: Ukrajinští pracovníci (already filled, skipping)');
  await clickNext(page);

  log('✅', 'MŠ section completed');
}

/**
 * Fill ZŠ section
 */
export async function fillZsSection(page: Page, config: SchoolConfig): Promise<void> {
  if (!config.ZS) return;

  log('🏫', '=== Starting ZŠ section ===');
  const baseCount = config.ZS;
  const years = ['2022-2023', '2023-2024', '2024-2025'];

  // Page 1: DVPP témata
  log('📄', 'Page: DVPP témata ZŠ');
  const dvppTopics = config.dvpp_topics['vzdělávání_ZŠ_1_II_7'] || [];
  await fillCheckboxes(page, dvppTopics);
  await clickNext(page);

  // Page 2: DVPP počty žáků - TABLE
  log('📄', 'Page: DVPP počty žáků');
  if (dvppTopics.length > 0) {
    await fillDvppCountsTable(page, baseCount, dvppTopics, years);
  }
  await clickNext(page);

  // Page 3: SDP/ŽZOR témata
  log('📄', 'Page: SDP/ŽZOR témata ZŠ');
  const sdpActivity = config.sdp_zzor['1.II/9 Inovativní vzdělávání žáků v ZŠ'];
  if (sdpActivity) {
    const topics = Object.keys(sdpActivity);
    await fillCheckboxes(page, topics);
  }
  await clickNext(page);

  // Page 4: SDP/ŽZOR počty
  log('📄', 'Page: SDP/ŽZOR počty');
  if (sdpActivity) {
    await fillSdpZzorTable(page, sdpActivity);
  }
  await clickNext(page);

  // Page 5: OMJ - SKIP
  log('📄', 'Page: OMJ (skipping)');
  await clickNext(page);

  // Page 6: Vedoucí pracovníci - Already filled with 0, just skip
  log('📄', 'Page: Vedoucí pracovníci (already filled, skipping)');
  await clickNext(page);

  log('✅', 'ZŠ section completed');
}

/**
 * Fill ŠD section
 */
export async function fillSdSection(page: Page, config: SchoolConfig): Promise<void> {
  if (!config.SD) return;

  log('🏫', '=== Starting ŠD section ===');
  const baseCount = config.SD;
  const years = ['2022-2023', '2023-2024', '2024-2025'];

  // Page 1: DVPP témata
  log('📄', 'Page: DVPP témata ŠD');
  const dvppTopics = config.dvpp_topics['vzdělávání_ŠD_ŠK_1_V_1'] || [];
  await fillCheckboxes(page, dvppTopics);
  await clickNext(page);

  // Page 2: DVPP počty účastníků - TABLE
  log('📄', 'Page: DVPP počty účastníků');
  if (dvppTopics.length > 0) {
    await fillDvppCountsTable(page, baseCount, dvppTopics, years);
  }
  await clickNext(page);

  // Page 3: SDP/ŽZOR témata
  log('📄', 'Page: SDP/ŽZOR témata ŠD');
  const sdpActivity = config.sdp_zzor['1.V/3 Inovativní vzdělávání účastníků zájmového vzdělávání v ŠD/ŠK'];
  if (sdpActivity) {
    const topics = Object.keys(sdpActivity);
    await fillCheckboxes(page, topics);
  }
  await clickNext(page);

  // Page 4: SDP/ŽZOR počty
  log('📄', 'Page: SDP/ŽZOR počty');
  if (sdpActivity) {
    await fillSdpZzorTable(page, sdpActivity);
  }
  await clickNext(page);

  // Page 5: OMJ - SKIP
  log('📄', 'Page: OMJ (skipping)');
  await clickNext(page);

  // Page 6: Vedoucí pracovníci - Already filled with 0, just skip
  log('📄', 'Page: Vedoucí pracovníci (already filled, skipping)');
  await clickNext(page);

  log('✅', 'ŠD section completed');
}

/**
 * Verify completion
 */
export async function verifyCompletion(page: Page): Promise<void> {
  // Check if we're on completion page
  let completionText = await page.textContent('body');

  // If not on completion page yet, try clicking "Další" one more time
  if (!completionText?.includes('Děkujeme Vám')) {
    log('⏭️', 'Not on completion page yet - clicking Další one more time...');
    try {
      await clickNext(page);
      await page.waitForTimeout(2000);
      completionText = await page.textContent('body');
    } catch (e) {
      // Ignore if button not found
    }
  }

  if (completionText?.includes('Děkujeme Vám') && completionText?.includes('Vaše odpovědi byly uloženy')) {
    log('🎉', 'Survey completed successfully!');
  } else {
    log('⚠️', 'Could not verify completion - checking current page...');
    // Take screenshot for debugging
    await page.screenshot({ path: `completion-check-${Date.now()}.png`, fullPage: true });
    throw new Error('Survey completion not confirmed');
  }
}
