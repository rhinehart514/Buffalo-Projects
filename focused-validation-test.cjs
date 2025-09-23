const { chromium } = require('playwright');

async function runFocusedValidationTest() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  console.log('🚀 Running Focused Validation Test...');

  try {
    // Navigate to homepage
    await page.goto('http://localhost:5178');
    await page.waitForLoadState('networkidle');

    console.log('✅ Homepage loaded');

    // Test 1: Touch target compliance on fixed elements
    console.log('🎯 Testing Touch Target Fixes...');

    const touchTargets = await page.evaluate(() => {
      const elements = document.querySelectorAll('button, a');
      const results = [];

      elements.forEach((el, index) => {
        const rect = el.getBoundingClientRect();
        const isVisible = rect.width > 0 && rect.height > 0;

        if (isVisible && (el.textContent?.includes('Start Project') ||
                          el.textContent?.includes('Local Food Delivery') ||
                          el.textContent?.includes('Coworking Space') ||
                          el.textContent?.includes('Online Learning Platform') ||
                          el.textContent?.includes('Skip to main content'))) {
          results.push({
            text: el.textContent?.trim(),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            meetsTarget: rect.width >= 44 && rect.height >= 44
          });
        }
      });

      return results;
    });

    console.log('📊 Touch Target Results:');
    touchTargets.forEach(target => {
      const status = target.meetsTarget ? '✅' : '❌';
      console.log(`${status} "${target.text}" - ${target.width}x${target.height}px`);
    });

    // Test 2: Button styling consistency
    console.log('🎨 Testing Button Styling...');

    const buttonStyleConsistency = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      let standardButtons = 0;
      let customButtons = 0;

      buttons.forEach(btn => {
        if (btn.className.includes('inline-flex') && btn.className.includes('items-center')) {
          standardButtons++;
        } else {
          customButtons++;
        }
      });

      return { standardButtons, customButtons };
    });

    console.log(`📈 Button System: ${buttonStyleConsistency.standardButtons} standard, ${buttonStyleConsistency.customButtons} custom`);

    // Test 3: Navigate to create project and BMC
    console.log('🏗️ Testing BMC Interactivity...');

    // Click "Start Project" button
    const startButton = page.locator('text="Start Building Your Idea"').first();
    if (await startButton.isVisible()) {
      await startButton.click();
      await page.waitForTimeout(1000);

      // Fill out project form
      await page.fill('input[name="projectName"]', 'UX Validation Test Project');
      await page.fill('textarea[name="description"]', 'Testing BMC interactivity after fixes');

      // Submit form
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');

      console.log('✅ Project created, checking workspace...');

      // Screenshot: Workspace
      await page.screenshot({
        path: '.playwright-mcp/focused-validation-workspace.png',
        fullPage: true
      });

      // Look for BMC tool
      const bmcButton = page.locator('text="Business Model Canvas"').first();
      if (await bmcButton.isVisible()) {
        await bmcButton.click();
        await page.waitForTimeout(2000);

        console.log('✅ BMC tool loaded');

        // Screenshot: BMC page
        await page.screenshot({
          path: '.playwright-mcp/focused-validation-bmc.png',
          fullPage: true
        });

        // Test textarea interactivity
        const textareas = await page.locator('textarea').count();
        console.log(`📝 Found ${textareas} textareas in BMC`);

        if (textareas > 0) {
          // Test typing in first textarea
          const firstTextarea = page.locator('textarea').first();
          await firstTextarea.click();
          await firstTextarea.fill('This validates that our BMC is fully interactive!');

          // Screenshot: BMC with content
          await page.screenshot({
            path: '.playwright-mcp/focused-validation-bmc-interactive.png',
            fullPage: true
          });

          console.log('✅ BMC interactivity confirmed - typing works!');
        } else {
          console.log('❌ No textareas found in BMC');
        }
      } else {
        console.log('❌ BMC button not found');
      }
    } else {
      console.log('❌ Start Project button not found');
    }

    // Test 4: Mobile responsiveness
    console.log('📱 Testing Mobile View...');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('http://localhost:5178');
    await page.waitForLoadState('networkidle');

    // Screenshot: Mobile view
    await page.screenshot({
      path: '.playwright-mcp/focused-validation-mobile.png',
      fullPage: true
    });

    // Test mobile touch targets
    const mobileTouchTargets = await page.evaluate(() => {
      const elements = document.querySelectorAll('button, a');
      let adequate = 0;
      let inadequate = 0;

      elements.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          if (rect.width >= 44 && rect.height >= 44) {
            adequate++;
          } else {
            inadequate++;
          }
        }
      });

      return { adequate, inadequate };
    });

    console.log(`📱 Mobile Touch Targets: ${mobileTouchTargets.adequate} adequate, ${mobileTouchTargets.inadequate} inadequate`);

    console.log('\n🎉 Focused validation complete!');

  } catch (error) {
    console.error('❌ Test error:', error);
  }

  await browser.close();
}

runFocusedValidationTest().catch(console.error);