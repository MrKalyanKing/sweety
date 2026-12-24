// Render a readable screenshot of the recorded execution evidence, not a simulated app or terminal.
import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('../docs/',import.meta.url));
const log=await readFile(dir+'/integration-test-results.txt','utf8');
const lines=log.split('\n').filter(s=>/^PASS real Redis cache|^PASS transactional cache|^PASS patient-specific cache|^PASS real Redis \+ BullMQ|real BullMQ scheduler, worker, retry|doctor login, role guard/.test(s));
if(lines.length<6)throw Error('Expected recorded results missing');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:1200,height:900},deviceScaleFactor:1});
 await page.setContent(`<!doctype html><html><head><style>
 body{font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:44px}
 h1{font-weight:650;font-size:36px;margin:0 0 6px}p{color:#475569;margin-top:0}.badge{color:#115e59;font-weight:700;letter-spacing:2px;font-size:13px;margin-bottom:12px}
 .box{border:1px solid #e2e8f0;background:white;padding:26px;border-radius:18px;margin-top:24px}h2{font-size:21px;margin:0 0 15px}li{margin:12px 0;line-height:1.5;font-family:ui-monospace,monospace;font-size:14px;overflow-wrap:anywhere}li::marker{color:#0f766e}
 footer{margin-top:25px;color:#475569;font-size:14px}
 </style></head><body><div class="badge">SWEETY · RECORDED VERIFICATION</div><h1>Redis & BullMQ test evidence</h1><p>Actual execution output from the disposable local test stack · 23 December 2026</p>
 <div class="box"><h2>Redis report cache · real API</h2><ul>${lines.filter(s=>/^PASS real Redis cache|^PASS transactional cache|^PASS patient-specific cache/.test(s)).map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></div>
 <div class="box"><h2>BullMQ reminder worker · real Redis / PostgreSQL</h2><ul>${lines.filter(s=>/^PASS real Redis \+ BullMQ|real BullMQ scheduler, worker, retry/.test(s)).map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></div>
 <div class="box"><h2>Doctor role authorisation</h2><ul>${lines.filter(s=>/doctor login, role guard/.test(s)).map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></div>
 <footer>Source: docs/integration-test-results.txt. Fictional data only. This is a rendered test-results excerpt, not a fabricated terminal screenshot.</footer></body></html>`);
 await page.screenshot({path:dir+'/screenshots/backend-test-evidence.png',fullPage:true});
}finally{await browser.close();}
