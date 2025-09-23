const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function runValidationTests() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  // Enable console logging
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));

  const results = {
    touchTargets: { passed: 0, failed: 0, issues: [] },
    buttons: { passed: 0, failed: 0, issues: [] },
    bmcInteractivity: { passed: 0, failed: 0, issues: [] },
    spacing: { passed: 0, failed: 0, issues: [] },
    typography: { passed: 0, failed: 0, issues: [] },
    mobile: { passed: 0, failed: 0, issues: [] },
    screenshots: []
  };

  console.log('🚀 Starting Buffalo Projects Validation Tests...');

  try {
    // Navigate to homepage
    await page.goto('http://localhost:5178');
    await page.waitForLoadState('networkidle');

    console.log('📱 Testing Homepage...');

    // Screenshot: Homepage initial state
    await page.screenshot({
      path: '.playwright-mcp/validation-01-homepage.png',
      fullPage: true
    });
    results.screenshots.push('Homepage loaded');

    // 1. TOUCH TARGET COMPLIANCE TEST
    console.log('✋ Testing Touch Target Compliance...');

    const touchTargets = await page.evaluate(() => {
      const elements = document.querySelectorAll('button, a, input, [role="button"], [onclick]');
      const results = [];

      elements.forEach((el, index) => {
        const rect = el.getBoundingClientRect();
        const isVisible = rect.width > 0 && rect.height > 0;

        if (isVisible) {
          const meetsTarget = rect.width >= 44 && rect.height >= 44;
          results.push({
            index,
            tag: el.tagName,
            text: el.textContent?.trim().substring(0, 30) || '',
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            meetsTarget,
            classes: el.className
          });
        }
      });

      return results;
    });

    touchTargets.forEach(target => {
      if (target.meetsTarget) {
        results.touchTargets.passed++;
      } else {
        results.touchTargets.failed++;
        results.touchTargets.issues.push(
          `${target.tag} "${target.text}" - ${target.width}x${target.height}px (needs ≥44px)`
        );
      }
    });

    // 2. BUTTON SYSTEM STANDARDIZATION TEST
    console.log('🎨 Testing Button System...');

    const buttonStyles = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button, .btn, [role="button"]');
      const styles = [];

      buttons.forEach((btn, index) => {
        const computed = window.getComputedStyle(btn);
        const rect = btn.getBoundingClientRect();

        if (rect.width > 0 && rect.height > 0) {
          styles.push({
            index,
            text: btn.textContent?.trim().substring(0, 20) || '',
            padding: computed.padding,
            borderRadius: computed.borderRadius,
            fontSize: computed.fontSize,
            fontWeight: computed.fontWeight,
            backgroundColor: computed.backgroundColor,
            classes: btn.className
          });
        }
      });

      return styles;
    });

    // Check for consistent button styles
    const hasConsistentButtons = buttonStyles.every(btn =>
      btn.classes.includes('btn-') || btn.classes.includes('button')
    );

    if (hasConsistentButtons) {
      results.buttons.passed++;
    } else {
      results.buttons.failed++;
      results.buttons.issues.push('Inconsistent button styling detected');
    }

    // 3. NAVIGATION TO WORKSPACE AND BMC TEST
    console.log('🏗️ Testing Workspace Creation and BMC...');

    // Click "Start New Project"
    const startButton = page.locator('text="Start New Project"').first();
    if (await startButton.isVisible()) {
      await startButton.click();
      await page.waitForTimeout(1000);

      // Screenshot: Create project form
      await page.screenshot({
        path: '.playwright-mcp/validation-02-create-project.png',
        fullPage: true
      });
      results.screenshots.push('Create project form');

      // Fill out project form
      await page.fill('input[name="projectName"]', 'Validation Test Project');
      await page.fill('textarea[name="description"]', 'Testing the validation of our UX fixes');

      // Submit form
      await page.click('button[type="submit"]');
      await page.waitForLoadState('networkidle');

      // Screenshot: Workspace loaded
      await page.screenshot({
        path: '.playwright-mcp/validation-03-workspace.png',
        fullPage: true
      });
      results.screenshots.push('Workspace loaded');

      // Navigate to BMC
      const bmcButton = page.locator('text="Business Model Canvas"').first();
      if (await bmcButton.isVisible()) {
        await bmcButton.click();
        await page.waitForTimeout(2000);

        // Screenshot: BMC page
        await page.screenshot({
          path: '.playwright-mcp/validation-04-bmc.png',
          fullPage: true
        });
        results.screenshots.push('Business Model Canvas');

        // Test BMC interactivity
        const textareas = await page.locator('textarea').count();
        console.log(`Found ${textareas} textareas in BMC`);

        if (textareas > 0) {
          results.bmcInteractivity.passed++;

          // Test typing in first textarea
          const firstTextarea = page.locator('textarea').first();
          await firstTextarea.click();
          await firstTextarea.fill('Testing BMC interactivity - this should work!');

          // Screenshot: BMC with content
          await page.screenshot({
            path: '.playwright-mcp/validation-05-bmc-interactive.png',
            fullPage: true
          });
          results.screenshots.push('BMC interactivity test');

        } else {
          results.bmcInteractivity.failed++;
          results.bmcInteractivity.issues.push('No textareas found in BMC');
        }
      }
    }

    // 4. TYPOGRAPHY HIERARCHY TEST
    console.log('📝 Testing Typography Hierarchy...');

    const typographyData = await page.evaluate(() => {
      const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
      const results = [];

      headings.forEach(heading => {
        const computed = window.getComputedStyle(heading);
        const fontSize = parseFloat(computed.fontSize);

        results.push({
          tag: heading.tagName,
          text: heading.textContent?.trim().substring(0, 30) || '',
          fontSize: Math.round(fontSize),
          fontWeight: computed.fontWeight,
          lineHeight: computed.lineHeight
        });
      });

      return results;
    });

    typographyData.forEach(heading => {
      if (heading.tag === 'H3' && heading.fontSize >= 24) {
        results.typography.passed++;
      } else if (heading.tag === 'H3' && heading.fontSize < 24) {
        results.typography.failed++;
        results.typography.issues.push(
          `H3 "${heading.text}" is ${heading.fontSize}px (should be ≥24px)`
        );
      }
    });

    // 5. MOBILE RESPONSIVENESS TEST
    console.log('📱 Testing Mobile Responsiveness...');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(1000);

    // Screenshot: Mobile homepage
    await page.screenshot({
      path: '.playwright-mcp/validation-06-mobile-homepage.png',
      fullPage: true
    });
    results.screenshots.push('Mobile homepage');

    // Test mobile navigation
    const mobileMenuButton = page.locator('[aria-label="Menu"], .mobile-menu-button, button:has-text("☰")');
    if (await mobileMenuButton.isVisible()) {
      await mobileMenuButton.click();
      await page.waitForTimeout(500);

      // Screenshot: Mobile menu open
      await page.screenshot({
        path: '.playwright-mcp/validation-07-mobile-menu.png',
        fullPage: true
      });
      results.screenshots.push('Mobile menu');

      results.mobile.passed++;
    } else {
      results.mobile.failed++;
      results.mobile.issues.push('Mobile menu button not found or not accessible');
    }

    // Test mobile touch targets
    const mobileTouchTargets = await page.evaluate(() => {
      const elements = document.querySelectorAll('button, a, input, [role="button"]');
      let adequateTargets = 0;
      let inadequateTargets = 0;

      elements.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          if (rect.width >= 44 && rect.height >= 44) {
            adequateTargets++;
          } else {
            inadequateTargets++;
          }
        }
      });

      return { adequate: adequateTargets, inadequate: inadequateTargets };
    });

    if (mobileTouchTargets.inadequate === 0) {
      results.mobile.passed++;
    } else {
      results.mobile.failed++;
      results.mobile.issues.push(`${mobileTouchTargets.inadequate} touch targets too small on mobile`);
    }

    // 6. SPACING SYSTEM TEST
    console.log('📐 Testing Spacing System...');

    const spacingData = await page.evaluate(() => {
      const sections = document.querySelectorAll('section, .section-sm, .section-md, .section-lg');
      const results = [];

      sections.forEach(section => {
        const computed = window.getComputedStyle(section);
        results.push({
          classes: section.className,
          paddingTop: computed.paddingTop,
          paddingBottom: computed.paddingBottom,
          marginTop: computed.marginTop,
          marginBottom: computed.marginBottom
        });
      });

      return results;
    });

    const hasConsistentSpacing = spacingData.some(section =>
      section.classes.includes('section-')
    );

    if (hasConsistentSpacing) {
      results.spacing.passed++;
    } else {
      results.spacing.failed++;
      results.spacing.issues.push('Inconsistent spacing system detected');
    }

    // Go back to desktop view for final screenshot
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:5178');
    await page.waitForLoadState('networkidle');

    // Final screenshot: Homepage validation complete
    await page.screenshot({
      path: '.playwright-mcp/validation-08-final.png',
      fullPage: true
    });
    results.screenshots.push('Validation complete');

  } catch (error) {
    console.error('❌ Test error:', error);
    results.error = error.message;
  }

  await browser.close();

  // Generate comprehensive report
  const report = generateReport(results);
  console.log('\n' + report);

  // Save report to file
  fs.writeFileSync('.playwright-mcp/validation-report.md', report);
  console.log('\n📋 Full report saved to .playwright-mcp/validation-report.md');

  return results;
}

function generateReport(results) {
  const totalTests = Object.values(results).reduce((sum, category) => {
    if (category.passed !== undefined) {
      return sum + category.passed + category.failed;
    }
    return sum;
  }, 0);

  const totalPassed = Object.values(results).reduce((sum, category) => {
    return sum + (category.passed || 0);
  }, 0);

  const successRate = Math.round((totalPassed / totalTests) * 100);

  return `# Buffalo Projects Validation Report

## Overall Results
- **Success Rate**: ${successRate}% (${totalPassed}/${totalTests} tests passed)
- **Screenshots Captured**: ${results.screenshots.length}

## Detailed Results

### 1. Touch Target Compliance ✋
- **Passed**: ${results.touchTargets.passed}
- **Failed**: ${results.touchTargets.failed}
- **Issues**:
${results.touchTargets.issues.map(issue => `  - ${issue}`).join('\n')}

### 2. Button System Standardization 🎨
- **Passed**: ${results.buttons.passed}
- **Failed**: ${results.buttons.failed}
- **Issues**:
${results.buttons.issues.map(issue => `  - ${issue}`).join('\n')}

### 3. BMC Interactivity 🏗️
- **Passed**: ${results.bmcInteractivity.passed}
- **Failed**: ${results.bmcInteractivity.failed}
- **Issues**:
${results.bmcInteractivity.issues.map(issue => `  - ${issue}`).join('\n')}

### 4. Typography Hierarchy 📝
- **Passed**: ${results.typography.passed}
- **Failed**: ${results.typography.failed}
- **Issues**:
${results.typography.issues.map(issue => `  - ${issue}`).join('\n')}

### 5. Spacing System 📐
- **Passed**: ${results.spacing.passed}
- **Failed**: ${results.spacing.failed}
- **Issues**:
${results.spacing.issues.map(issue => `  - ${issue}`).join('\n')}

### 6. Mobile Responsiveness 📱
- **Passed**: ${results.mobile.passed}
- **Failed**: ${results.mobile.failed}
- **Issues**:
${results.mobile.issues.map(issue => `  - ${issue}`).join('\n')}

## Screenshots Captured
${results.screenshots.map((desc, i) => `${i + 1}. ${desc}`).join('\n')}

## Recommendations
${generateRecommendations(results)}

---
*Generated on ${new Date().toISOString()}*
`;
}

function generateRecommendations(results) {
  const recommendations = [];

  if (results.touchTargets.failed > 0) {
    recommendations.push('- Increase size of touch targets that are smaller than 44px');
  }

  if (results.buttons.failed > 0) {
    recommendations.push('- Standardize button styling using design system classes');
  }

  if (results.bmcInteractivity.failed > 0) {
    recommendations.push('- Fix Business Model Canvas interactivity issues');
  }

  if (results.typography.failed > 0) {
    recommendations.push('- Adjust H3 font sizes to meet 24px minimum');
  }

  if (results.spacing.failed > 0) {
    recommendations.push('- Implement consistent spacing system using section-* classes');
  }

  if (results.mobile.failed > 0) {
    recommendations.push('- Improve mobile responsiveness and touch targets');
  }

  if (recommendations.length === 0) {
    recommendations.push('- All UX/UI fixes have been successfully implemented! 🎉');
  }

  return recommendations.join('\n');
}

// Run the tests
runValidationTests().catch(console.error);