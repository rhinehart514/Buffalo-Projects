const {createRequire}=require('node:module');const fs=require('node:fs');
const req=createRequire(require('node:path').resolve(__dirname, '../../apps/web/package.json'));
const {chromium,expect}=req('@playwright/test');
const {injectAxe,getViolations}=req('axe-playwright');
const out=__dirname;
(async()=>{
 const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844}});const report=[];
 async function condition(value){const details=page.locator('details').filter({has:page.locator('summary',{hasText:'Task and test conditions'})});if((await details.getAttribute('open'))===null)await details.locator('summary').click();await details.getByRole('button',{name:value,exact:true}).click();}
 for(const [id,name] of [['records','A · Connected records'],['guided','B · Guided decisions'],['document','C · Working document']]){
  await page.goto('http://localhost:3000/design/experience-study');await page.locator('[data-study-ready=true]').waitFor();await page.getByRole('button',{name,exact:true}).click();
  await page.getByRole('button',{name:'2. Continue your work',exact:true}).click();let root=page.locator('[data-direction]');
  if(id==='guided')await root.getByRole('button',{name:'Continue',exact:true}).click();
  const long='Private prototype requirement: preserve the battery, weather seal, fastening tolerances, and accessible assembly instructions. '.repeat(15);
  await root.getByRole('textbox',{name:'Private working note',exact:true}).fill(long);
  await condition('offline');await root.getByRole('button',{name:'Save private example',exact:true}).click();await expect(root.getByText(/Not saved. Your draft/)).toBeVisible();await expect(root.getByRole('textbox',{name:'Private working note',exact:true})).toHaveValue(long);
  await condition('slow');const start=Date.now();await root.getByRole('button',{name:'Save private example',exact:true}).click();await expect(root.getByRole('button',{name:'Save private example',exact:true})).toBeDisabled();await expect(root.getByText(/Saved on this browser/)).toBeVisible();const elapsed=Date.now()-start;
  await page.reload();await page.getByRole('button',{name,exact:true}).click();await page.getByRole('button',{name:'2. Continue your work',exact:true}).click();if(id==='guided')await root.getByRole('button',{name:'Continue',exact:true}).click();await expect(root.getByRole('textbox',{name:'Private working note',exact:true})).toHaveValue(long);
  await page.getByRole('button',{name:'3. Publish as an operator',exact:true}).click();await condition('restricted');await root.getByRole('button',{name:id==='guided'?'Continue to review':'Preview public version',exact:true}).click();await root.getByRole('button',{name:'Publish this example',exact:true}).click();await expect(root.getByText(/grant cannot publish/)).toBeVisible();
  await condition('normal');await page.getByRole('button',{name:'1. Find a place',exact:true}).click();await condition('empty');await expect(root.getByRole('heading',{name:'No supported match yet.'})).toBeVisible();await condition('normal');
  if(id==='guided'){await root.getByRole('button',{name:'Continue',exact:true}).focus();await page.keyboard.press('Enter');await expect(root.getByRole('heading',{name:'Compare the constraints.'})).toBeFocused();}
  await page.setViewportSize({width:320,height:900});await page.emulateMedia({reducedMotion:'reduce'});await injectAxe(page);const violations=await getViolations(page,'[data-direction]',{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);report.push({id,privateRecovery:true,reloadRestored:true,restrictedPublication:true,emptyRecovery:true,longCharacters:long.length,slowFixtureObservedMs:elapsed,width:320,overflow,violations:violations.map(v=>v.id)});
  await page.setViewportSize({width:390,height:844});
 }
 fs.writeFileSync(out+'/failure-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
