// Direct BMC Test - Access existing workspace and navigate to BMC
const { chromium } = require('playwright');

async function testBMCDirectly() {
  console.log('🧪 Testing BMC Typing Behavior Directly...');

  const browser = await chromium.launch({
    headless: false,
    slowMo: 100
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  // Capture console messages
  const consoleMessages = [];
  page.on('console', msg => {
    const text = msg.text();
    const timestamp = new Date().toISOString();
    consoleMessages.push({
      type: msg.type(),
      text: text,
      timestamp: timestamp
    });

    // Log save-related messages immediately
    if (text.toLowerCase().includes('save') ||
        text.toLowerCase().includes('workspace') ||
        text.toLowerCase().includes('canvas')) {
      console.log(`[${timestamp}] [${msg.type()}] ${text}`);
    }
  });

  try {
    // Navigate directly to homepage
    console.log('📍 Navigating to Buffalo Projects homepage...');
    await page.goto('http://localhost:5180');
    await page.waitForLoadState('networkidle');

    // Use existing workspace code from the console output
    console.log('🔑 Entering existing workspace code...');
    const codeLink = page.locator('text=Have a project code already?').first();
    if (await codeLink.isVisible({ timeout: 5000 })) {
      await codeLink.click();
      await page.waitForTimeout(1000);
    }

    const codeInput = page.locator('input[placeholder*="BUF-"]').first();
    if (await codeInput.isVisible({ timeout: 5000 })) {
      await codeInput.fill('BUF-3VRW'); // From console output
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: '.playwright-mcp/direct-01-workspace.png' });

    console.log(`📍 Current URL: ${page.url()}`);

    // Try to navigate to Business Model Canvas
    console.log('🎯 Looking for Business Model Canvas...');

    // Wait for workspace to load and look for BMC
    await page.waitForTimeout(2000);

    // Multiple strategies to find BMC
    const bmcSelectors = [
      'a[href*="business-model-canvas"]',
      'a[href*="bmc"]',
      'a[href*="canvas"]',
      'a:has-text("Business Model Canvas")',
      'button:has-text("Business Model Canvas")',
      '.tool-card:has-text("Business Model")',
      '.workspace-tool:has-text("Business Model")'
    ];

    let found = false;
    for (const selector of bmcSelectors) {
      const element = page.locator(selector).first();
      if (await element.isVisible({ timeout: 3000 })) {
        console.log(`✅ Found BMC: ${selector}`);
        await element.click();
        found = true;
        await page.waitForTimeout(3000);
        break;
      }
    }

    if (!found) {
      // Try to manually navigate to BMC URL
      console.log('🔗 Attempting direct BMC URL navigation...');
      const currentUrl = page.url();
      const baseUrl = currentUrl.split('/workspace')[0];
      const bmcUrl = `${baseUrl}/workspace/${currentUrl.split('/').pop()}/business-model-canvas`;

      console.log(`Trying URL: ${bmcUrl}`);
      await page.goto(bmcUrl);
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: '.playwright-mcp/direct-02-bmc-page.png' });
    console.log(`📍 Final URL: ${page.url()}`);

    // Look for textareas
    console.log('🔍 Looking for BMC textareas...');

    const textareas = await page.locator('textarea').all();
    console.log(`Found ${textareas.length} textareas`);

    if (textareas.length === 0) {
      console.log('⚠️ No textareas found, checking for other input elements...');

      const editableElements = await page.locator('[contenteditable], input[type="text"], textarea').all();
      console.log(`Found ${editableElements.length} editable elements`);

      if (editableElements.length === 0) {
        console.log('❌ No editable elements found');
        await page.screenshot({ path: '.playwright-mcp/direct-03-no-inputs.png' });

        // Keep browser open for manual inspection
        console.log('🔍 Browser open for manual inspection. Check the page and manually navigate to BMC if needed.');
        console.log('Press Ctrl+C to close when done.');
        await new Promise(() => {});
        return;
      }
    }

    // Test typing behavior
    console.log('🧪 Starting typing test...');

    // Clear previous console messages
    consoleMessages.length = 0;

    const targetElement = textareas.length > 0 ? textareas[0] :
                         await page.locator('[contenteditable], input[type="text"]').first();

    await targetElement.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');

    const testText = 'Testing typing behavior to check for unwanted saves';

    console.log('⌨️ Typing test text...');

    let savesDuringTyping = 0;
    for (let i = 0; i < testText.length; i++) {
      const beforeCount = consoleMessages.filter(m => m.text.toLowerCase().includes('save')).length;

      await page.keyboard.type(testText[i]);
      await page.waitForTimeout(100);

      const afterCount = consoleMessages.filter(m => m.text.toLowerCase().includes('save')).length;

      if (afterCount > beforeCount) {
        savesDuringTyping++;
        console.log(`⚠️ Save detected at character ${i + 1}: "${testText[i]}"`);
      }
    }

    console.log('✅ Typing completed');
    await page.screenshot({ path: '.playwright-mcp/direct-04-typing-done.png' });

    // Wait for any delayed saves
    await page.waitForTimeout(2000);

    const typingSaves = consoleMessages.filter(m => m.text.toLowerCase().includes('save'));

    // Test save-on-exit
    console.log('🔄 Testing save-on-exit...');
    const beforeExit = consoleMessages.filter(m => m.text.toLowerCase().includes('save')).length;

    await page.click('body'); // Click outside
    await page.waitForTimeout(2000);

    const afterExit = consoleMessages.filter(m => m.text.toLowerCase().includes('save')).length;
    const exitSaves = afterExit - beforeExit;

    // Results
    console.log('\n📊 TEST RESULTS:');
    console.log(`Characters typed: ${testText.length}`);
    console.log(`Save events during typing: ${savesDuringTyping}`);
    console.log(`Total save messages during typing: ${typingSaves.length}`);
    console.log(`Save events on exit: ${exitSaves}`);

    console.log('\n🎯 ASSESSMENT:');
    if (savesDuringTyping === 0 && exitSaves > 0) {
      console.log('✅ PERFECT: No saves during typing, saves on exit');
    } else if (savesDuringTyping === 0 && exitSaves === 0) {
      console.log('⚠️ PARTIAL: No saves during typing, no saves on exit');
    } else {
      console.log('❌ ISSUE: Unwanted saves during typing');
    }

    console.log('\n📝 Save messages captured:');
    typingSaves.forEach((msg, i) => {
      console.log(`${i + 1}. [${msg.type}] ${msg.text}`);
    });

    await page.screenshot({ path: '.playwright-mcp/direct-05-final.png' });

    console.log('\n🔍 Test complete. Browser open for manual inspection.');
    console.log('Press Ctrl+C to close when done.');

    // Keep browser open
    await new Promise(() => {});

  } catch (error) {
    console.error('❌ Error:', error);
    await page.screenshot({ path: '.playwright-mcp/direct-error.png' });
  }
}

testBMCDirectly().catch(console.error);