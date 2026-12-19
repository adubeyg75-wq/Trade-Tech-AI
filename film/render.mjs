import { chromium } from 'playwright'; import fs from 'fs';
const only=process.argv[2]; const TOTAL=240, out='/workspace/work/ttai-film/frames'; fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:720}}); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8766/index.html'); await p.waitForFunction(()=>window.ready);
const list= only? only.split(',').map(Number) : [...Array(TOTAL).keys()];
for(const f of list){ await p.evaluate(([f,t])=>window.renderFrame(f,t),[f,TOTAL]); await p.screenshot({path:`${out}/f${String(f).padStart(4,'0')}.jpg`,type:'jpeg',quality:90}); }
await b.close();
