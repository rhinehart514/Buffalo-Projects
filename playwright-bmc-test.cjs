// BMC Typing Test Script - Playwright Version
const { chromium } = require('playwright');

async function runBMCTypingTest() {
  console.log('🧪 Starting BMC Typing Test with Playwright...');

  const browser = await chromium.launch({
    headless: false,
    slowMo: 50 // Slower actions for better observation
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  // Capture console messages from the page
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
    // Navigate to the Buffalo Projects site
    console.log('📍 Navigating to Buffalo Projects...');
    await page.goto('http://localhost:5180');
    await page.waitForLoadState('networkidle');

    // Take initial screenshot
    await page.screenshot({ path: '.playwright-mcp/01-homepage.png' });

    // Look for code entry or workspace access
    console.log('🔍 Looking for workspace access...');

    // Try to find and use code entry
    const codeInput = page.locator('input[placeholder*="code" i], input[placeholder*="BUF" i]').first();

    if (await codeInput.isVisible({ timeout: 5000 })) {
      console.log('✅ Found code input field');
      await codeInput.fill('BUF-TEST');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(2000);
    } else {
      // Look for "Start New Project" or similar button
      const startSelectors = [
        'button:has-text("Start")',
        'button:has-text("New")',
        'button:has-text("Create")',
        'a:has-text("Start")',
        'a:has-text("New")',
        '[href*="workspace"]',
        '[href*="create"]'
      ];

      let clicked = false;
      for (const selector of startSelectors) {
        const element = page.locator(selector).first();
        if (await element.isVisible({ timeout: 2000 })) {
          console.log(`✅ Found start button: ${selector}`);
          await element.click();
          clicked = true;
          break;
        }
      }

      if (!clicked) {
        console.log('⚠️ No code input or start button found, taking screenshot...');
        await page.screenshot({ path: '.playwright-mcp/02-no-entry-found.png' });
      }
    }

    // Wait for workspace to load
    await page.waitForTimeout(3000);
    await page.screenshot({ path: '.playwright-mcp/03-workspace-loaded.png' });

    // Look for Business Model Canvas link/button
    console.log('🎯 Looking for Business Model Canvas...');

    const bmcSelectors = [
      'a:has-text("Business Model")',
      'button:has-text("Business Model")',
      'a:has-text("Canvas")',
      'button:has-text("Canvas")',
      '[href*="canvas"]',
      '[href*="bmc"]',
      '.tool-card:has-text("Business Model")',
      '.tool:has-text("Business Model")'
    ];

    let bmcFound = false;
    for (const selector of bmcSelectors) {
      const element = page.locator(selector).first();
      if (await element.isVisible({ timeout: 2000 })) {
        console.log(`✅ Found BMC element: ${selector}`);
        await element.click();
        bmcFound = true;
        await page.waitForTimeout(2000);
        break;
      }
    }

    if (!bmcFound) {
      console.log('⚠️ BMC not found, listing all links...');
      const links = await page.locator('a, button').all();
      for (let i = 0; i < Math.min(links.length, 10); i++) {
        const text = await links[i].textContent();
        console.log(`  Link ${i}: "${text}"`);
      }
      await page.screenshot({ path: '.playwright-mcp/04-bmc-not-found.png' });
    }

    // Wait for BMC to load
    await page.waitForTimeout(3000);
    console.log(`📍 Current URL: ${page.url()}`);
    await page.screenshot({ path: '.playwright-mcp/05-bmc-page.png' });

    // Find BMC textareas
    console.log('🔍 Looking for BMC textareas...');

    const textareaSelectors = [
      'textarea[placeholder*="Key Partners"]',
      'textarea[placeholder*="Value Propositions"]',
      'textarea[placeholder*="Customer Segments"]',
      '[data-section="keyPartners"] textarea',
      '[data-section="valuePropositions"] textarea',
      '.bmc-section textarea',
      '.canvas-section textarea',
      'textarea'
    ];

    let targetTextarea = null;
    let sectionName = 'Unknown';

    for (const selector of textareaSelectors) {
      const element = page.locator(selector).first();
      if (await element.isVisible({ timeout: 2000 })) {
        targetTextarea = element;
        if (selector.includes('Key Partners')) sectionName = 'Key Partners';
        else if (selector.includes('Value Propositions')) sectionName = 'Value Propositions';
        else if (selector.includes('Customer Segments')) sectionName = 'Customer Segments';
        else sectionName = 'First Available Textarea';

        console.log(`✅ Found textarea: ${sectionName} (${selector})`);
        break;
      }
    }

    if (!targetTextarea) {
      console.log('❌ No textareas found');
      await page.screenshot({ path: '.playwright-mcp/06-no-textareas.png' });
      await browser.close();
      return;
    }

    // Clear console messages and start typing test
    console.log(`🧪 Starting typing test in ${sectionName}...`);
    consoleMessages.length = 0;

    // Click and clear the textarea
    await targetTextarea.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');

    // Test text to type
    const testText = 'Testing typing behavior to verify no unwanted saves during typing. This text should not trigger save messages until we exit the field.';

    console.log('⌨️ Typing character by character...');

    // Type character by character with monitoring
    for (let i = 0; i < testText.length; i++) {
      await page.keyboard.type(testText[i]);
      await page.waitForTimeout(50); // Small delay between characters

      // Check for recent save messages
      const recentSaves = consoleMessages.filter(msg =>
        msg.text.toLowerCase().includes('save') &&
        Date.now() - new Date(msg.timestamp).getTime() < 1000
      );

      if (recentSaves.length > 0) {
        console.log(`⚠️ SAVE DETECTED at character ${i + 1}: ${recentSaves[0].text}`);
      }
    }

    console.log('✅ Typing completed');
    await page.screenshot({ path: '.playwright-mcp/07-typing-completed.png' });

    // Analyze messages during typing
    const typingSaveMessages = consoleMessages.filter(msg =>
      msg.text.toLowerCase().includes('save')
    );

    console.log('\n📊 TYPING TEST RESULTS:');
    console.log(`- Characters typed: ${testText.length}`);
    console.log(`- Total console messages: ${consoleMessages.length}`);
    console.log(`- Save messages during typing: ${typingSaveMessages.length}`);

    if (typingSaveMessages.length > 0) {
      console.log('\n⚠️ SAVE MESSAGES DETECTED DURING TYPING:');
      typingSaveMessages.forEach((msg, index) => {
        console.log(`  ${index + 1}. [${msg.type}] ${msg.timestamp}: ${msg.text}`);
      });
    } else {
      console.log('\n✅ NO SAVE MESSAGES DURING TYPING - GOOD!');
    }

    // Test save-on-exit behavior
    console.log('\n🔄 Testing save-on-exit behavior...');
    const beforeExitCount = consoleMessages.length;

    // Click outside to trigger blur/exit
    await page.click('body');
    await page.waitForTimeout(2000);

    const afterExitMessages = consoleMessages.slice(beforeExitCount);
    const exitSaveMessages = afterExitMessages.filter(msg =>
      msg.text.toLowerCase().includes('save')
    );

    console.log('\n📊 SAVE-ON-EXIT TEST RESULTS:');
    console.log(`- Messages after exit: ${afterExitMessages.length}`);
    console.log(`- Save messages after exit: ${exitSaveMessages.length}`);

    if (exitSaveMessages.length > 0) {
      console.log('\n✅ SAVE-ON-EXIT WORKING:');
      exitSaveMessages.forEach((msg, index) => {
        console.log(`  ${index + 1}. [${msg.type}] ${msg.timestamp}: ${msg.text}`);
      });
    } else {
      console.log('\n⚠️ NO SAVE MESSAGES AFTER EXIT - CHECK IF EXPECTED');
    }

    // Final screenshot
    await page.screenshot({ path: '.playwright-mcp/08-test-completed.png' });

    // Summary
    console.log('\n📈 FINAL SUMMARY:');
    console.log(`✅ Test completed successfully`);
    console.log(`📊 Total console messages captured: ${consoleMessages.length}`);
    console.log(`⌨️ Save messages during typing: ${typingSaveMessages.length}`);
    console.log(`🚪 Save messages on exit: ${exitSaveMessages.length}`);

    const hasTypingSaves = typingSaveMessages.length > 0;
    const hasExitSaves = exitSaveMessages.length > 0;

    console.log('\n🎯 TEST VERDICT:');
    if (!hasTypingSaves && hasExitSaves) {
      console.log('✅ PERFECT: No saves during typing, saves on exit');
    } else if (!hasTypingSaves && !hasExitSaves) {
      console.log('⚠️ PARTIAL: No saves during typing, but no saves on exit either');
    } else if (hasTypingSaves) {
      console.log('❌ ISSUE: Unwanted saves detected during typing');
    }

    console.log('\n🔍 Browser will remain open for manual inspection...');
    console.log('Press Ctrl+C to close when done examining.');

    // Keep browser open for manual inspection
    await new Promise(() => {}); // Keep running indefinitely

  } catch (error) {
    console.error('❌ Test error:', error);
    await page.screenshot({ path: '.playwright-mcp/error-screenshot.png' });
  }
}

// Run the test
runBMCTypingTest().catch(console.error);