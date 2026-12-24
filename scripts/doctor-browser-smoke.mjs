// Use a disposable local database and the fictional doctor seed only.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH}:{})});
const ctx=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,timezoneId:'Asia/Kolkata'});
const page=await ctx.newPage(),errors=[];
page.on('pageerror',err=>errors.push(err.message));
const path=fileURLToPath(new URL('../docs/screenshots/',import.meta.url));
try{
 await page.goto('http://localhost:5173',{waitUntil:'networkidle'});
 await page.getByLabel('Email address').fill('demo-doctor@example.test');
 await page.getByLabel('Password',{exact:true}).fill('demo-only-12345');
 await page.getByRole('button',{name:'Sign in'}).click();
 await page.getByRole('heading',{name:'Assigned patients'}).waitFor();
 await page.getByRole('heading',{name:'Patient daily readings'}).waitFor();
 const select=page.getByLabel('Select assigned patient');assert.equal(await select.locator('option').count(),1);
 assert.match(await select.locator('option').textContent(),/demo@example.test/);
 assert.equal(await page.getByRole('button',{name:'Add reading'}).count(),0);
 await page.screenshot({path:path+'/doctor-desktop.png',fullPage:true});
 await page.getByRole('button',{name:'Month to date'}).click();
 await page.getByRole('button',{name:'Previous month'}).click();
 await page.getByRole('button',{name:'Daily',exact:true}).click();
 await page.goto('http://localhost:5173/readings');
 await page.getByRole('heading',{name:'Assigned patients'}).waitFor();assert.match(page.url(),/\/doctor$/);
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('heading',{name:'Patient daily readings'}).waitFor();
 await page.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth);
 await page.screenshot({path:path+'/doctor-mobile.png',fullPage:true});
 for(const width of [320,375,768,1024]){await page.setViewportSize({width,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth);}
 await page.getByRole('button',{name:'Sign out'}).click();
 await page.getByRole('heading',{name:'Welcome back.'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS doctor browser: assigned-only view, three tabs, route protection, mobile, sign-out');
}finally{await browser.close();}
