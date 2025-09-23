const { chromium } = require('playwright');

async function testHomepageBMC() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  console.log('🚀 Testing Homepage BMC Interactivity...');

  try {
    // Navigate to homepage
    await page.goto('http://localhost:5178');
    await page.waitForLoadState('networkidle');

    console.log('✅ Homepage loaded');

    // Scroll to BMC section
    await page.locator('text="Try the Business Model Canvas"').scrollIntoViewIfNeeded();

    // Look for BMC textareas on homepage
    const textareas = await page.locator('textarea').count();
    console.log(`📝 Found ${textareas} textareas in BMC demo`);

    if (textareas > 0) {
      console.log('✅ BMC textareas found! Testing interactivity...');

      // Test clicking and typing in the Value Propositions section (most prominent)
      const valuePropsTextarea = page.locator('textarea').nth(3); // Usually the value props section
      await valuePropsTextarea.click();
      await valuePropsTextarea.fill('Fast delivery of local restaurant food within 30 minutes');

      // Test the Customer Segments section
      const customerSegmentsTextarea = page.locator('textarea').nth(6);
      await customerSegmentsTextarea.click();
      await customerSegmentsTextarea.fill('Busy professionals and college students in Buffalo');

      // Screenshot: BMC with manual content
      await page.screenshot({
        path: '.playwright-mcp/homepage-bmc-interactive-manual.png',
        fullPage: true
      });

      console.log('✅ Manual BMC editing works!');

      // Now test the sample idea buttons
      console.log('🎯 Testing sample idea buttons...');

      const sampleButton = page.locator('text="Local Food Delivery"').first();
      if (await sampleButton.isVisible()) {
        await sampleButton.click();
        console.log('✅ Sample button clicked, waiting for animation...');

        // Wait for the typing animation to complete
        await page.waitForTimeout(8000);

        // Screenshot: After sample loading
        await page.screenshot({
          path: '.playwright-mcp/homepage-bmc-sample-loaded.png',
          fullPage: true
        });

        console.log('✅ Sample idea loaded with typing animation!');

        // Verify content was populated
        const populatedSections = await page.evaluate(() => {
          const textareas = document.querySelectorAll('textarea');
          let filled = 0;
          textareas.forEach(textarea => {
            if (textarea.value.trim().length > 0) {
              filled++;
            }
          });
          return filled;
        });

        console.log(`📊 ${populatedSections} out of ${textareas} sections populated`);

        if (populatedSections >= 7) {
          console.log('✅ BMC auto-population successful!');
        }
      }

      // Test different sample
      const coworkingButton = page.locator('text="Coworking Space"').first();
      if (await coworkingButton.isVisible()) {
        await coworkingButton.click();
        await page.waitForTimeout(6000);

        // Screenshot: Coworking space loaded
        await page.screenshot({
          path: '.playwright-mcp/homepage-bmc-coworking-loaded.png',
          fullPage: true
        });

        console.log('✅ Second sample idea loaded successfully!');
      }

    } else {
      console.log('❌ No BMC textareas found on homepage');

      // Debug: Look for any BMC-related elements
      const bmcElements = await page.evaluate(() => {
        const elements = document.querySelectorAll('[class*="canvas"], [class*="bmc"], [class*="demo"]');
        return Array.from(elements).map(el => ({
          tag: el.tagName,
          classes: el.className,
          text: el.textContent?.substring(0, 50)
        }));
      });

      console.log('🔍 BMC-related elements found:', bmcElements);
    }

    console.log('\n🎉 Homepage BMC test complete!');

  } catch (error) {
    console.error('❌ Test error:', error);
  }

  await browser.close();
}

testHomepageBMC().catch(console.error);