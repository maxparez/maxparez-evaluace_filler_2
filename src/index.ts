/**
 * LimeSurvey Filler - Main entry point
 */

import { chromium } from '@playwright/test';
import { loadConfig } from './config.js';
import { login, fillMsSection, fillZsSection, fillSdSection, verifyCompletion } from './survey.js';
import { log } from './utils.js';

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: npm run fill <path-to-json-config>');
    console.error('Example: npm run fill test_data/Otice_ZS_MS_733_consolidated.json');
    process.exit(1);
  }

  const configPath = args[0];

  try {
    // Load configuration
    log('📂', `Loading configuration from: ${configPath}`);
    const config = loadConfig(configPath);
    log('🏫', `School: ${config.school_name}`);
    log('🔑', `Code: ${config.code}`);

    if (config.MS) log('👶', `MŠ: ${config.MS} children`);
    if (config.ZS) log('📚', `ZŠ: ${config.ZS} students`);
    if (config.SD) log('🎨', `ŠD: ${config.SD} participants`);

    // Launch browser
    log('🌐', 'Launching browser...');
    const browser = await chromium.launch({
      headless: false,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // Create new context with no storage to force fresh survey
    const context = await browser.newContext({
      storageState: undefined
    });
    const page = await context.newPage();

    // Clear all storage before starting
    await page.goto('about:blank');
    await context.clearCookies();

    // Enable console logging from page
    page.on('console', (msg) => {
      if (msg.type() === 'log') {
        console.log(`  [Browser] ${msg.text()}`);
      }
    });

    try {
      // Login
      await login(page, config.code);

      // Skip intro page with instructions
      log('📄', 'Skipping intro page...');
      await page.click('button:has-text("Další"), input[value="Další"]');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);

      // Fill sections
      await fillMsSection(page, config);
      await fillZsSection(page, config);
      await fillSdSection(page, config);

      // Wait a bit before checking completion
      await page.waitForTimeout(2000);

      // Verify completion
      await verifyCompletion(page);

      log('✅', 'All done!');

      // Keep browser open for 30 seconds to verify results
      log('⏳', 'Browser will stay open for 30 seconds so you can verify the results...');
      await page.waitForTimeout(30000);

    } catch (error) {
      // Take screenshot on error
      const screenshotPath = `error-${Date.now()}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: true });
      log('❌', `Error occurred! Screenshot saved to: ${screenshotPath}`);
      throw error;
    } finally {
      await browser.close();
    }

  } catch (error) {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  }
}

main();
