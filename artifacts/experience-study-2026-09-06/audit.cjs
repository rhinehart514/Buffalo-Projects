const { createRequire } = require('node:module');
const fs = require('node:fs');
const path = require('node:path');
const req = createRequire(path.resolve(__dirname, '../../apps/web/package.json'));
const { chromium, expect } = req('@playwright/test');
const { injectAxe, getViolations } = req('axe-playwright');
const out = __dirname;
fs.mkdirSync(out, {recursive:true});
(async()=>{
 const browser = await chromium.launch({headless:true});
 const page = await browser.newPage();
 const report = [];
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const [id,label] of [['records','A · Connected records'],['guided','B · Guided decisions'],['document','C · Working document']]){
   await page.goto('http://localhost:3000/design/experience-study');await page.locator('[data-study-ready=true]').waitFor();
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.getByRole('button',{name:label,exact:true}).click();
   for(const [scenario,scenarioLabel] of [['discover','1. Find a place'],['work','2. Continue your work'],['publish','3. Publish as an operator']]){
    await page.getByRole('button',{name:scenarioLabel,exact:true}).click();
    const root=page.locator('[data-direction]');await expect(root).toHaveAttribute('data-direction',id);console.log('Checking',id,scenario,width);
    if(scenario==='discover'){
     if(id==='guided')await root.getByRole('button',{name:'Continue',exact:true}).click();
     await root.getByRole('button',{name:/469 Franklin/}).click();
     await expect(root.getByText(/No active Space or confirmed visit/)).toBeVisible();
     await root.getByRole('button',{name:/The Foundry/}).click();
     if(id==='guided')await root.getByRole('button',{name:'Continue',exact:true}).click();
     await root.locator('summary').filter({hasText:'Sources and one unresolved conflict'}).click();
     await root.getByRole('button',{name:/Keep (this|updated) next step/}).click();
     await expect(root.getByText(/Kept on this browser. Nothing was sent/)).toBeVisible();
     await expect(root.getByRole('link',{name:/Check access with The Foundry/})).toHaveAttribute('href','https://www.thefoundrybuffalo.org/techlab');
    }
    if(scenario==='work'){
     if(id==='guided')await root.getByRole('button',{name:'Continue',exact:true}).click();
     await root.getByRole('textbox',{name:'Private working note',exact:true}).fill('Private battery dimensions: 42 × 28 mm. Retain this draft through recovery.');
     await root.getByRole('button',{name:'Save private example',exact:true}).click();
     await expect(root.getByText(/Saved on this browser/)).toBeVisible();
     if(id==='guided')await root.getByRole('button',{name:'Continue',exact:true}).click();
     await root.getByRole('button',{name:'Preview summary',exact:true}).click();
     const share=root.getByRole('heading',{name:'Only this summary can be shared'}).locator('..');
     await expect(share).not.toContainText('42 × 28');
     await root.getByRole('button',{name:'Create example share link',exact:true}).click();
     await root.getByRole('button',{name:'Withdraw example link',exact:true}).click();
    }
    if(scenario==='publish'){
     await root.getByRole('textbox',{name:'Access instructions',exact:true}).fill('Orientation required. Bring a cardboard prototype before choosing materials.');
     await root.getByRole('button',{name:'Simulate conflicting edit',exact:true}).click();
     await root.getByRole('button',{name:id==='guided'?'Continue to review':'Preview public version',exact:true}).click();
     await root.getByRole('button',{name:'Publish this example',exact:true}).click();
     await expect(root.getByText(/A newer operator revision exists/)).toBeVisible();
     await root.getByRole('button',{name:'Include closure in my draft',exact:true}).click();
     if(id==='guided')await root.getByRole('button',{name:'Back to editing',exact:true}).click();
     await root.getByRole('button',{name:id==='guided'?'Continue to review':'Preview public version',exact:true}).click();
     await root.getByRole('button',{name:'Publish this example',exact:true}).click();
     await expect(root.getByText(/Example publication complete/)).toBeVisible();
     await root.getByRole('button',{name:'Withdraw example publication',exact:true}).click();
     await expect(root.getByText(/Example withdrawn/)).toBeVisible();
    }
    await page.evaluate(()=>document.fonts.ready);
    await injectAxe(page);
    const violations=await getViolations(page,'[data-direction]',{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']});
    const geometry=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({fullPage:true,path:path.join(out,`${id}-${scenario}-${width}.png`)});
    report.push({id,scenario,width,geometry,violations:violations.map(v=>({id:v.id,help:v.help,nodes:v.nodes.map(n=>({target:n.target,failure:n.failureSummary}))}))});
    fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));
   }
  }
 }
 await browser.close();
 console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exit(1)});
