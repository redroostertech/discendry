const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const page=await browser.newPage();page.setDefaultTimeout(4000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const open=file=>page.goto(pathToFileURL(file).href);
 await open('demo.html');
 await page.locator('.card').first().click();
 await page.getByText('6%',{exact:true}).click();
 await page.getByText('Mark complete',{exact:false}).click();
 await page.getByText('Review the questions',{exact:false}).waitFor();
 await page.getByText('20%',{exact:true}).click();
 await page.getByText('Mark complete',{exact:false}).click();
 await page.reload();
 assert.match(await page.locator('main').innerText(),/1 \/ 1/);
 console.log('quiz retry, completion, reload OK');
 if(process.argv[2]){
 await open(process.argv[2]);
 for(const width of [1280,390]){
 await page.setViewportSize({width,height:840});
 for(const name of ['Pip Academy','CodeWithMike Academy']){
 await page.getByText(name,{exact:true}).first().click();
 await page.locator('article h1').waitFor();
 console.log(width,name,await page.locator('nav button').count()-1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByText('← All courses').click();
 }
 }
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
