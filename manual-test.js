import { chromium } from 'playwright';

async function manualTest() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }
  });
  const page = await context.newPage();

  try {
    console.log('=== MANUAL DATA TRANSFER TEST ===\n');

    await page.goto('http://localhost:5174/');
    await page.waitForLoadState('networkidle');

    console.log('1. Fill demo manually without sample animations...');

    // Navigate to demo
    const demoSection = page.locator('text=Try the Business Model Canvas').first();
    await demoSection.scrollIntoViewIfNeeded();

    // Fill key sections manually (no sample loading)
    const testData = [
      'Revolutionary SaaS platform for remote teams',
      'Remote workers and distributed companies',
      'Direct sales and online marketing',
      'Monthly subscriptions and enterprise licensing'
    ];

    for (let i = 0; i < 4; i++) {
      const textarea = page.locator('textarea').nth(i);
      await textarea.click();
      await textarea.fill(testData[i]);
      await page.waitForTimeout(100);
    }

    await page.screenshot({
      path: '.playwright-mcp/manual-01-filled-demo.png',
      fullPage: true
    });

    console.log('2. Check localStorage data...');
    const demoDataBefore = await page.evaluate(() => {
      const data = localStorage.getItem('buffalo-demo-data');
      return data ? JSON.parse(data) : null;
    });

    console.log('Demo data before upgrade:', demoDataBefore || 'NONE');

    console.log('3. Using direct navigation to test data transfer...');

    // Instead of clicking the button (which has overlay issues),
    // simulate the data saving and navigate directly
    await page.evaluate((data) => {
      if (data) {
        localStorage.setItem('buffalo-demo-data', JSON.stringify(data));
      }
    }, {
      valuePropositions: testData[0],
      customerSegments: testData[1],
      channels: testData[2],
      revenueStreams: testData[3],
      keyPartners: '',
      keyActivities: '',
      keyResources: '',
      customerRelationships: '',
      costStructure: ''
    });

    // Navigate directly to workspace creation
    await page.goto('http://localhost:5174/workspace/new');
    await page.waitForLoadState('networkidle');

    await page.screenshot({
      path: '.playwright-mcp/manual-02-workspace-form.png',
      fullPage: true
    });

    console.log('4. Check if demo data is reflected in form...');

    // Check if context field has been pre-filled
    const contextField = page.locator('textarea[placeholder*="Tell us about your idea"], textarea[placeholder*="context"]').first();
    if (await contextField.count() > 0) {
      const contextValue = await contextField.inputValue();
      console.log(`Context field value: "${contextValue}"`);
    }

    // Check localStorage in new page
    const demoDataInForm = await page.evaluate(() => {
      return localStorage.getItem('buffalo-demo-data');
    });
    console.log('Demo data in workspace form:', demoDataInForm ? 'EXISTS' : 'NONE');

    console.log('5. Complete workspace creation to test final transfer...');

    // Fill required fields
    const nameField = page.locator('input[placeholder*="Buffalo Project"], input[type="text"]').first();
    if (await nameField.count() > 0) {
      await nameField.fill('Demo Transfer Test Project');
    }

    // Try to complete creation
    const createButton = page.locator('button:has-text("Create My Workspace")').last();
    if (await createButton.count() > 0) {
      await createButton.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: '.playwright-mcp/manual-03-final-workspace.png',
        fullPage: true
      });

      // Check if in final workspace and any data transferred
      const finalTextareas = page.locator('textarea');
      const finalCount = await finalTextareas.count();
      console.log(`Final workspace has ${finalCount} textareas`);

      // Look for BMC data in final workspace
      if (finalCount > 0) {
        for (let i = 0; i < Math.min(5, finalCount); i++) {
          const value = await finalTextareas.nth(i).inputValue();
          if (value.trim().length > 10) {
            console.log(`Textarea ${i + 1}: "${value.substring(0, 60)}..."`);
          }
        }
      }

      // Check if demo data was cleaned up
      const finalDemoData = await page.evaluate(() => {
        return localStorage.getItem('buffalo-demo-data');
      });
      console.log('Demo data after workspace creation:', finalDemoData ? 'EXISTS' : 'CLEANED UP');
    }

  } catch (error) {
    console.error('Manual test error:', error);
    await page.screenshot({
      path: '.playwright-mcp/manual-error.png',
      fullPage: true
    });
  } finally {
    await browser.close();
  }
}

manualTest().catch(console.error);