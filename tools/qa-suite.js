/* Bubbloon Blast — automated QA suite. Run: node tools/qa-suite.js (server on :8000) */
const { chromium } = require('playwright-core');
let pass = 0, fail = 0;
const check = (n, ok) => { console.log((ok ? '✅' : '❌ FAIL'), n); ok ? pass++ : fail++; };

(async () => {
  const browser = await chromium.launch();

  // ===== fresh-start mobile flow =====
  const ctx = await browser.newContext({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGE: '+e.message));
  page.on('console', m => { if (m.type()==='error') errors.push('CON: '+m.text()); });
  await page.goto('http://localhost:8000', { waitUntil:'networkidle' });
  await page.waitForTimeout(2600);
  const vis = id => page.evaluate(id => document.getElementById(id).classList.contains('active'), id);

  check('Home loads', await vis('screen-home'));
  check('Coins 100', '100' === await page.evaluate(()=>document.getElementById('home-coins').textContent));
  await page.tap('#btn-play'); await page.waitForTimeout(300);
  check('Stages open', await vis('screen-stages'));
  await page.evaluate(()=>document.querySelectorAll('.stage-card')[1].click()); await page.waitForTimeout(200);
  check('Locked stage rejected', await vis('screen-stages'));
  await page.evaluate(()=>document.querySelectorAll('.stage-card')[0].click()); await page.waitForTimeout(300);
  check('Levels open, 100 buttons', 100 === await page.evaluate(()=>document.querySelectorAll('.lvl-btn').length));
  check('99 locked', 99 === await page.evaluate(()=>document.querySelectorAll('.lvl-btn.locked').length));
  await page.evaluate(()=>document.querySelectorAll('.lvl-btn')[0].click()); await page.waitForTimeout(700);
  check('Game starts', await vis('screen-game'));

  // input stress
  const s0 = await page.evaluate(()=>Game.bubbles);
  for (let i=0;i<6;i++) await page.tap('#btn-swap');
  await page.waitForTimeout(500);
  const s1 = await page.evaluate(()=>Game.bubbles);
  check('Rapid swap x6 state valid', s1.current>=0 && s1.current<8 && s1.next>=0 && s1.next<8);
  for (let i=0;i<8;i++){ await page.touchscreen.tap(80+i*28, 380); await page.waitForTimeout(120); }
  await page.waitForTimeout(1500);
  const hudShots = +(await page.evaluate(()=>document.getElementById('hud-shots').textContent));
  check('Rapid fire sane', hudShots > 0 && hudShots < 38);

  await page.tap('#btn-pause'); await page.waitForTimeout(250);
  check('Pause', await page.evaluate(()=>document.getElementById('overlay-pause').classList.contains('active')));
  await page.tap('#btn-resume'); await page.waitForTimeout(250);
  check('Resume', !(await page.evaluate(()=>document.getElementById('overlay-pause').classList.contains('active'))));

  // play to completion
  let result = null;
  for (let i=0;i<80;i++){
    await page.touchscreen.tap(60+Math.random()*270, 380+Math.random()*80);
    await page.waitForTimeout(350);
    result = await page.evaluate(()=>document.getElementById('overlay-win').classList.contains('active')?'win':(document.getElementById('overlay-lose').classList.contains('active')?'lose':null));
    if (result) break;
  }
  check('Level ends ('+result+')', !!result);
  await page.tap(result==='win' ? '#btn-win-map' : '#btn-lose-map'); await page.waitForTimeout(400);
  check('Back on map', await vis('screen-levels'));

  // persistence
  const coinsBefore = await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).coins);
  await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(2600);
  check('Coins persist', coinsBefore === await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).coins));

  // settings & toggles
  await page.tap('#btn-settings'); await page.waitForTimeout(300);
  for (const t of ['tgl-music','tgl-sfx','tgl-vibe','tgl-fx']){
    const b = await page.evaluate(id=>document.getElementById(id).classList.contains('on'), t);
    await page.tap('#'+t); await page.waitForTimeout(80);
    check('Toggle '+t, b !== await page.evaluate(id=>document.getElementById(id).classList.contains('on'), t));
    await page.tap('#'+t); await page.waitForTimeout(60);
  }

  // about / support / privacy
  await page.tap('#btn-about'); await page.waitForTimeout(250);
  check('About + email', await page.evaluate(()=>document.getElementById('about-body').textContent.includes('engsahil13@gmail.com')));
  await page.tap('#btn-about-support'); await page.waitForTimeout(250);
  check('Support + mailto', 'mailto:engsahil13@gmail.com' === await page.evaluate(()=>document.getElementById('btn-mailto').getAttribute('href')));
  await page.evaluate(()=>document.querySelector('#screen-support [data-back]').click()); await page.waitForTimeout(200);
  await page.tap('#btn-privacy'); await page.waitForTimeout(250);
  check('Privacy screen', await page.evaluate(()=>document.getElementById('privacy-body').textContent.includes('does not collect')));
  await page.evaluate(()=>document.querySelector('#screen-privacy [data-back]').click()); await page.waitForTimeout(200);

  // activation
  await page.tap('#btn-activation'); await page.waitForTimeout(250);
  await page.fill('#modal-input','sahil2026'); await page.tap('#modal-ok'); await page.waitForTimeout(250);
  check('Lowercase rejected', !(await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).pro)));
  await page.tap('#btn-activation'); await page.waitForTimeout(200);
  await page.fill('#modal-input','SAHIL2026'); await page.tap('#modal-ok'); await page.waitForTimeout(400);
  check('SAHIL2026 activates', await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).pro));
  await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(2600);
  check('Activation persists', await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).pro));
  await page.tap('#btn-play'); await page.waitForTimeout(300);
  await page.evaluate(()=>document.querySelectorAll('.stage-card')[9].click()); await page.waitForTimeout(300);
  check('Stage 10 all unlocked', 0 === await page.evaluate(()=>document.querySelectorAll('.lvl-btn.locked').length));

  // daily reward
  await page.evaluate(()=>document.querySelector('#screen-levels [data-back]').click()); await page.waitForTimeout(200);
  await page.evaluate(()=>document.querySelector('#screen-stages [data-back]').click()); await page.waitForTimeout(200);
  await page.tap('#btn-daily'); await page.waitForTimeout(300);
  const claimable = await page.evaluate(()=>!document.getElementById('btn-claim').disabled);
  if (claimable){
    const c0 = await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).coins);
    await page.tap('#btn-claim'); await page.waitForTimeout(400);
    check('Daily claim works', await page.evaluate(()=>document.getElementById('btn-claim').disabled));
    // duplicate attempt: force-click the (correctly) disabled button via JS
    await page.evaluate(()=>document.getElementById('btn-claim').click());
    await page.waitForTimeout(300);
    const c1 = await page.evaluate(()=>JSON.parse(localStorage.getItem('bubbloonBlastSave_v1')).coins);
    check('No duplicate claim', c1 === c0 + 50);
  } else check('Daily already claimed state OK', true);

  check('Zero console errors (main flow)', errors.length === 0);
  if (errors.length) console.log(errors.slice(0,5));
  await ctx.close();

  // ===== save corruption =====
  const corr = ['{{{bad', 'null', '[1,2]',
    JSON.stringify({coins:'x',bombs:-9,stars:{99999:9},highestUnlocked:1e12,settings:'s',daily:[0],pro:'y'}),
    JSON.stringify({coins:1e308*10===Infinity?'Infinity':'x',highestUnlocked:-2,stars:[1],bestScore:null})];
  for (let i=0;i<corr.length;i++){
    const c = await browser.newContext({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
    await c.addInitScript(v=>localStorage.setItem('bubbloonBlastSave_v1', v), corr[i]);
    const p = await c.newPage();
    const ce=[]; p.on('pageerror',e=>ce.push(e.message));
    await p.goto('http://localhost:8000',{waitUntil:'networkidle'}); await p.waitForTimeout(2600);
    const ok = await p.evaluate(()=>document.getElementById('screen-home').classList.contains('active'));
    check('Corruption['+i+'] recovers', ok && ce.length===0);
    await c.close();
  }

  // ===== viewports =====
  for (const vp of [[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[768,1024],[1024,1366]]){
    const c = await browser.newContext({ viewport:{width:vp[0],height:vp[1]}, hasTouch:true, isMobile:vp[0]<700 });
    const p = await c.newPage();
    const ve=[]; p.on('pageerror',e=>ve.push(e.message));
    await p.goto('http://localhost:8000',{waitUntil:'networkidle'}); await p.waitForTimeout(2600);
    const ov = await p.evaluate(()=>{
      if (document.documentElement.scrollWidth > window.innerWidth+1) return 'hscroll';
      for (const el of document.querySelectorAll('#screen-home *:not(.subtle-bubbles):not(.subtle-bubbles *)')){
        const r = el.getBoundingClientRect();
        if (r.right > window.innerWidth+2 || r.left < -2) return el.id||el.className;
      } return null;
    });
    await p.tap('#btn-play'); await p.waitForTimeout(250);
    await p.evaluate(()=>document.querySelectorAll('.stage-card')[0].click()); await p.waitForTimeout(250);
    await p.evaluate(()=>document.querySelectorAll('.lvl-btn')[0].click()); await p.waitForTimeout(600);
    await p.touchscreen.tap(vp[0]/2, vp[1]*0.45); await p.waitForTimeout(800);
    const shot = +(await p.evaluate(()=>document.getElementById('hud-shots').textContent));
    check(vp.join('x')+' clean+playable', ov===null && shot===37 && ve.length===0);
    await c.close();
  }

  // ===== desktop mouse =====
  const d = await browser.newContext({ viewport:{width:1280,height:800} });
  const dp = await d.newPage();
  await dp.goto('http://localhost:8000',{waitUntil:'networkidle'}); await dp.waitForTimeout(2600);
  await dp.click('#btn-play'); await dp.waitForTimeout(250);
  await dp.evaluate(()=>document.querySelectorAll('.stage-card')[0].click()); await dp.waitForTimeout(250);
  await dp.evaluate(()=>document.querySelectorAll('.lvl-btn')[0].click()); await dp.waitForTimeout(600);
  const box = await dp.evaluate(()=>{const r=document.getElementById('game-canvas').getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};});
  await dp.mouse.move(box.x+box.w/2, box.y+box.h*0.45);
  await dp.mouse.down(); await dp.mouse.move(box.x+box.w*0.4, box.y+box.h*0.4); await dp.mouse.up();
  await dp.waitForTimeout(900);
  check('Desktop mouse shoot', 37 === +(await dp.evaluate(()=>document.getElementById('hud-shots').textContent)));
  await d.close();

  // ===== long-session memory =====
  const m = await browser.newContext({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  await m.addInitScript(()=>localStorage.setItem('bubbloonBlastSave_v1', JSON.stringify({coins:100,bombs:0,stars:{},bestScore:{},highestUnlocked:1000,settings:{music:false,sfx:false,vibe:false,fx:true},daily:{day:0,lastClaim:0},pro:true})));
  const mp = await m.newPage();
  await mp.goto('http://localhost:8000',{waitUntil:'networkidle'}); await mp.waitForTimeout(2600);
  await mp.tap('#btn-play'); await mp.waitForTimeout(250);
  await mp.evaluate(()=>document.querySelectorAll('.stage-card')[4].click()); await mp.waitForTimeout(250);
  await mp.evaluate(()=>document.querySelectorAll('.lvl-btn')[49].click()); await mp.waitForTimeout(600);
  const heap0 = await mp.evaluate(()=>performance.memory ? performance.memory.usedJSHeapSize : 0);
  for (let i=0;i<40;i++){
    await mp.touchscreen.tap(40+Math.random()*310, 300+Math.random()*200);
    await mp.waitForTimeout(150);
    if (await mp.evaluate(()=>Game.isOver)){
      await mp.waitForTimeout(1200);
      const retry = await mp.evaluate(()=>document.getElementById('overlay-lose').classList.contains('active'));
      await mp.tap(retry?'#btn-retry':'#btn-next-level'); await mp.waitForTimeout(600);
    }
  }
  await mp.evaluate(()=>{ if (window.gc) gc(); });
  await mp.waitForTimeout(800);
  const heap1 = await mp.evaluate(()=>performance.memory ? performance.memory.usedJSHeapSize : 0);
  const growth = heap0 ? ((heap1-heap0)/1048576).toFixed(1) : 'n/a';
  check('Long session heap growth < 30MB (grew '+growth+'MB)', !heap0 || (heap1-heap0) < 30*1048576);
  const dom0 = await mp.evaluate(()=>document.querySelectorAll('*').length);
  check('DOM node count sane ('+dom0+')', dom0 < 800);
  await m.close();

  console.log('\n==== RESULT:', pass, 'passed,', fail, 'failed ====');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('SUITE ERROR', e.message); process.exit(1); });
