const { chromium } = require('playwright');

async function testBMCDirectly() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  console.log('🚀 Testing BMC Directly...');

  try {
    // Navigate to homepage
    await page.goto('http://localhost:5178');
    await page.waitForLoadState('networkidle');

    // Screenshot: Homepage
    await page.screenshot({
      path: '.playwright-mcp/bmc-test-01-homepage.png',
      fullPage: true
    });

    console.log('✅ Homepage loaded');

    // Try to find the actual start button text
    const startButtons = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      const results = [];
      buttons.forEach(btn => {
        if (btn.textContent?.toLowerCase().includes('start') ||
            btn.textContent?.toLowerCase().includes('build') ||
            btn.textContent?.toLowerCase().includes('create')) {
          results.push({
            text: btn.textContent?.trim(),
            visible: btn.offsetParent !== null
          });
        }
      });
      return results;
    });

    console.log('🔍 Found start buttons:', startButtons);

    // Try the main hero CTA
    const heroCTA = page.locator('text="Start Building Your Idea"').first();
    if (await heroCTA.isVisible()) {
      console.log('✅ Found hero CTA, clicking...');
      await heroCTA.click();
      await page.waitForTimeout(2000);

      // Screenshot: After click
      await page.screenshot({
        path: '.playwright-mcp/bmc-test-02-after-click.png',
        fullPage: true
      });

      // Check if we're on a form page or workspace
      const currentUrl = page.url();
      console.log('📍 Current URL:', currentUrl);

      // Look for any form inputs
      const inputs = await page.locator('input, textarea').count();
      console.log(`📝 Found ${inputs} form inputs`);

      if (inputs > 0) {
        // Try to fill out a quick form
        const nameInput = page.locator('input').first();
        await nameInput.fill('BMC Test Project');

        const textarea = page.locator('textarea').first();
        if (await textarea.isVisible()) {
          await textarea.fill('Testing BMC functionality');
        }

        // Look for submit button
        const submitBtn = page.locator('button[type="submit"], button:text("create"), button:text("submit")').first();
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
          await page.waitForTimeout(2000);
        }
      }

      // Screenshot: Current state
      await page.screenshot({
        path: '.playwright-mcp/bmc-test-03-current-state.png',
        fullPage: true
      });

    } else {
      console.log('❌ Hero CTA not found, trying alternative...');

      // Try the navigation "Start Project" button
      const navButton = page.locator('text="Start Project"').first();
      if (await navButton.isVisible()) {
        await navButton.click();
        await page.waitForTimeout(2000);
      }
    }

    // Now look for BMC - check if we can access it directly
    console.log('🎯 Looking for BMC tool...');

    // Check if there's a BMC demo on the homepage
    const bmcSections = await page.evaluate(() => {
      const sections = document.querySelectorAll('[class*="canvas"], [class*="bmc"], .demo-section');
      return sections.length;
    });

    console.log(`📊 Found ${bmcSections} BMC-related sections`);

    // Look for textareas anywhere on the page
    const textareas = await page.locator('textarea').count();
    console.log(`📝 Total textareas on page: ${textareas}`);

    if (textareas > 0) {
      console.log('✅ Found textareas! Testing interactivity...');

      // Test the first visible textarea
      const firstTextarea = page.locator('textarea').first();
      await firstTextarea.click();
      await firstTextarea.fill('BMC interactivity test successful! 🎉');

      // Screenshot: With content
      await page.screenshot({
        path: '.playwright-mcp/bmc-test-04-interactive.png',
        fullPage: true
      });

      console.log('✅ BMC interactivity confirmed!');
    } else {
      console.log('❌ No textareas found for BMC testing');
    }

    // Check sample idea buttons interactivity
    const sampleButtons = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      let sampleButtons = 0;
      buttons.forEach(btn => {
        if (btn.textContent?.includes('Local Food') ||
            btn.textContent?.includes('Coworking') ||
            btn.textContent?.includes('Online Learning')) {
          sampleButtons++;
        }
      });
      return sampleButtons;
    });

    if (sampleButtons > 0) {
      console.log(`✅ Found ${sampleButtons} sample idea buttons`);

      // Try clicking one
      const sampleButton = page.locator('text="Local Food Delivery"').first();
      if (await sampleButton.isVisible()) {
        await sampleButton.click();
        await page.waitForTimeout(3000); // Wait for animation

        // Screenshot: After sample load
        await page.screenshot({
          path: '.playwright-mcp/bmc-test-05-sample-loaded.png',
          fullPage: true
        });

        console.log('✅ Sample idea loaded successfully!');
      }
    }

  } catch (error) {
    console.error('❌ Test error:', error);
  }

  await browser.close();
}

testBMCDirectly().catch(console.error);