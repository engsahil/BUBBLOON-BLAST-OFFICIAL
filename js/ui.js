/* ============================================================
   BUBBLOON BLAST — UI controller, save system, progression,
   daily rewards, events, PRO activation.
   ============================================================ */
'use strict';

const UI = (() => {
  const SAVE_KEY = 'bubbloonBlastSave_v1';

  /* ---------------- save ---------------- */
  const defaultSave = () => ({
    coins: 100,
    bombs: 3,
    stars: {},           // levelNum -> 0..3
    bestScore: {},       // levelNum -> score
    highestUnlocked: 1,  // level number unlocked
    settings: { music:true, sfx:true, vibe:true, fx:true },
    daily: { day:0, lastClaim:0 }, // day = next day to claim (0-indexed), lastClaim = date stamp
    pro: false,
  });

  let save = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw){
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)){
        save = Object.assign(defaultSave(), parsed);
        save.settings = Object.assign(defaultSave().settings, (parsed.settings && typeof parsed.settings==='object') ? parsed.settings : {});
        save.daily = Object.assign(defaultSave().daily, (parsed.daily && typeof parsed.daily==='object') ? parsed.daily : {});
        // deep validation — a corrupted save must never crash or soft-lock the game
        if (typeof save.coins !== 'number' || !isFinite(save.coins) || save.coins < 0) save.coins = 0;
        if (typeof save.bombs !== 'number' || !isFinite(save.bombs) || save.bombs < 0) save.bombs = 0;
        save.coins = Math.floor(save.coins); save.bombs = Math.floor(save.bombs);
        if (typeof save.highestUnlocked !== 'number' || !isFinite(save.highestUnlocked)) save.highestUnlocked = 1;
        save.highestUnlocked = Math.min(Math.max(1, Math.floor(save.highestUnlocked)), BB_TOTAL_LEVELS);
        if (!save.stars || typeof save.stars !== 'object' || Array.isArray(save.stars)) save.stars = {};
        for (const k in save.stars){
          const lv = +k, st = save.stars[k];
          if (!(lv >= 1 && lv <= BB_TOTAL_LEVELS) || !(st >= 0 && st <= 3)) delete save.stars[k];
        }
        if (!save.bestScore || typeof save.bestScore !== 'object' || Array.isArray(save.bestScore)) save.bestScore = {};
        save.pro = save.pro === true;
        for (const k of ['music','sfx','vibe','fx']) save.settings[k] = save.settings[k] !== false;
        if (typeof save.daily.day !== 'number' || !isFinite(save.daily.day) || save.daily.day < 0) save.daily.day = 0;
        if (typeof save.daily.lastClaim !== 'number' || !isFinite(save.daily.lastClaim)) save.daily.lastClaim = 0;
      }
    }
  } catch(e){ save = defaultSave(); /* corrupted save -> fresh, never crash */ }

  let persistT = null;
  function persist(){
    clearTimeout(persistT);
    persistT = setTimeout(() => {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch(e){}
    }, 120);
  }
  window.addEventListener('beforeunload', () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch(e){}
  });

  /* ---------------- helpers ---------------- */
  const $ = (id) => document.getElementById(id);
  function show(id){
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $(id).classList.add('active');
    if (id !== 'screen-game'){ Game.stop(); hideOverlays(); }
  }
  function hideOverlays(){
    document.querySelectorAll('.overlay').forEach(o => o.classList.remove('active'));
  }
  /* ---------------- in-game modal (replaces prompt/confirm) ---------------- */
  let modalCb = null;
  function modal({ title, text, input, okLabel, danger }, cb){
    modalCb = cb;
    $('modal-title').textContent = title;
    $('modal-text').textContent = text || '';
    const inp = $('modal-input');
    inp.style.display = input ? 'block' : 'none';
    inp.value = '';
    $('modal-ok').textContent = okLabel || 'OK';
    $('modal-ok').className = 'btn wide ' + (danger ? 'red' : 'green');
    $('overlay-modal').classList.add('active');
    if (input) setTimeout(() => inp.focus(), 120);
  }
  $('modal-ok').addEventListener('click', () => {
    sfxBtn();
    $('overlay-modal').classList.remove('active');
    const cb = modalCb; modalCb = null;
    if (cb) cb($('modal-input').style.display !== 'none' ? $('modal-input').value : true);
  });
  $('modal-cancel').addEventListener('click', () => {
    sfxBtn();
    $('overlay-modal').classList.remove('active');
    modalCb = null;
  });
  $('modal-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('modal-ok').click(); });

  let toastT = null;
  function toast(msg, ms){
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), ms || 1800);
  }
  function vibrate(ms){
    if (save.settings.vibe && navigator.vibrate) { try { navigator.vibrate(ms); } catch(e){} }
  }
  function sfxBtn(){ BBAudio.unlock(); BBAudio.sfx.button(); }

  /* ---------------- ambient bubbles decoration ---------------- */
  document.querySelectorAll('[data-bubbles]').forEach(host => {
    for (let i = 0; i < 12; i++){
      const b = document.createElement('i');
      const s = 12 + Math.random()*46;
      b.style.width = b.style.height = s+'px';
      b.style.left = Math.random()*100 + '%';
      b.style.animationDuration = (9 + Math.random()*14) + 's';
      b.style.animationDelay = (-Math.random()*20) + 's';
      host.appendChild(b);
    }
  });

  /* ---------------- splash ---------------- */
  (function splash(){
    let p = 0;
    const bar = $('splash-bar');
    const iv = setInterval(() => {
      p = Math.min(100, p + 9 + Math.random()*16);
      bar.style.width = p + '%';
      if (p >= 100){
        clearInterval(iv);
        setTimeout(() => { show('screen-home'); refreshHome(); }, 320);
      }
    }, 120);
  })();

  /* ---------------- home ---------------- */
  function refreshHome(){
    $('home-coins').textContent = save.coins;
    $('home-pro-badge').style.display = save.pro ? 'block' : 'none';
    const done = Object.keys(save.stars).length;
    let totalStars = 0;
    for (const k in save.stars) totalStars += save.stars[k];
    $('home-progress-text').textContent = done > 0
      ? `${done} level${done===1?'':'s'} · ⭐ ${totalStars}`
      : 'Start your adventure!';
  }
  $('btn-play').addEventListener('click', () => { sfxBtn(); buildStages(); show('screen-stages'); });
  $('btn-settings').addEventListener('click', () => { sfxBtn(); refreshSettings(); show('screen-settings'); });
  $('btn-daily').addEventListener('click', () => { sfxBtn(); buildDaily(); show('screen-daily'); });
  $('btn-events').addEventListener('click', () => { sfxBtn(); buildEvents(); show('screen-events'); });
  $('btn-quit').addEventListener('click', () => {
    sfxBtn();
    toast('Thanks for playing Bubbloon Blast! ♥');
    setTimeout(() => { try { window.close(); } catch(e){} }, 600);
  });

  document.querySelectorAll('[data-back]').forEach(b => {
    b.addEventListener('click', () => { sfxBtn(); const target = b.dataset.back; if (target === 'screen-home') refreshHome(); show(target); });
  });

  /* ---------------- stages ---------------- */
  function stageUnlocked(stageId){
    if (save.pro) return true;
    if (stageId === 1) return true;
    // stage unlocks when previous stage's last level is beaten
    return save.highestUnlocked > (stageId - 1) * BB_LEVELS_PER_STAGE;
  }
  function stageProgress(stageId){
    const start = (stageId-1)*BB_LEVELS_PER_STAGE + 1;
    let done = 0;
    for (let l = start; l < start + BB_LEVELS_PER_STAGE; l++) if ((save.stars[l]||0) > 0) done++;
    return done;
  }

  function buildStages(){
    const list = $('stage-list');
    list.innerHTML = '';
    BB_STAGES.forEach(st => {
      const unlocked = stageUnlocked(st.id);
      const prog = stageProgress(st.id);
      const card = document.createElement('div');
      card.className = 'stage-card' + (unlocked ? '' : ' locked');
      card.style.background = `linear-gradient(135deg, ${st.colors[0]}, ${st.colors[1]})`;
      card.innerHTML = `
        <h3>${st.icon} ${st.name}</h3>
        <div class="stage-sub">Levels ${(st.id-1)*100+1}–${st.id*100} · ${prog}/100 complete</div>
        <div class="stage-progress"><div style="width:${prog}%"></div></div>
        ${unlocked ? '' : '<div class="lock-badge">🔒</div>'}
        <div class="stage-num">${st.id}</div>`;
      card.addEventListener('click', () => {
        if (!unlocked){ BBAudio.sfx.invalid(); toast('Complete Stage '+(st.id-1)+' to unlock!'); vibrate(30); return; }
        sfxBtn();
        currentStage = st.id;
        buildLevels(st.id);
        show('screen-levels');
      });
      list.appendChild(card);
    });
    // "more levels" teaser
    const more = document.createElement('div');
    more.className = 'stage-card locked';
    more.style.background = 'linear-gradient(135deg,#39456e,#232c4d)';
    more.innerHTML = `<h3>✨ More Levels</h3><div class="stage-sub">MORE LEVELS COMING SOON…</div>`;
    more.addEventListener('click', () => { toast('More level packs coming soon!'); });
    list.appendChild(more);
  }

  /* ---------------- levels ---------------- */
  let currentStage = 1;
  let currentLevel = 1;

  function levelUnlocked(l){ return save.pro || l <= save.highestUnlocked; }

  function buildLevels(stageId){
    const st = BB_STAGES[stageId-1];
    $('levels-title').textContent = `${st.icon} ${st.name}`;
    const grid = $('level-grid');
    grid.innerHTML = '';
    const start = (stageId-1)*BB_LEVELS_PER_STAGE + 1;
    const frag = document.createDocumentFragment();
    for (let l = start; l < start + BB_LEVELS_PER_STAGE; l++){
      const btn = document.createElement('button');
      const stars = save.stars[l] || 0;
      const unlocked = levelUnlocked(l);
      btn.className = 'lvl-btn' + (!unlocked ? ' locked' : stars > 0 ? ' done' : '');
      if (unlocked){
        btn.innerHTML = `<span>${l - start + 1}</span>` + (stars > 0 ? `<span class="lvl-stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</span>` : '');
        btn.addEventListener('click', () => { sfxBtn(); startLevel(l); });
      } else {
        btn.textContent = '🔒';
        btn.addEventListener('click', () => { BBAudio.sfx.invalid(); toast('Beat the previous level first!'); vibrate(25); });
      }
      frag.appendChild(btn);
    }
    grid.appendChild(frag);
  }

  /* ---------------- gameplay flow ---------------- */
  function startLevel(levelNum){
    currentLevel = levelNum;
    currentStage = Math.floor((levelNum-1)/BB_LEVELS_PER_STAGE) + 1;
    hideOverlays();
    show('screen-game');
    refreshBombHud();
    // first-time tutorial hint: only on level 1 with zero completions
    const firstTime = levelNum === 1 && Object.keys(save.stars).length === 0;
    Game.start(levelNum, { fx: save.settings.fx, hint: firstTime, onEnd: onLevelEnd });
  }

  function onLevelEnd(win, res){
    if (win){
      const prevStars = save.stars[res.levelNum] || 0;
      if (res.stars > prevStars) save.stars[res.levelNum] = res.stars;
      const prevBest = save.bestScore[res.levelNum] || 0;
      const isNewBest = res.score > prevBest;
      if (isNewBest) save.bestScore[res.levelNum] = res.score;

      const coinsEarned = 10 + res.stars * 10;
      save.coins += coinsEarned;

      const wasHighest = res.levelNum === save.highestUnlocked;
      if (wasHighest && save.highestUnlocked < BB_TOTAL_LEVELS){
        save.highestUnlocked++;
        // stage unlock celebration
        if ((res.levelNum) % BB_LEVELS_PER_STAGE === 0 && res.levelNum < BB_TOTAL_LEVELS){
          setTimeout(() => {
            BBAudio.sfx.unlock();
            const nextStage = BB_STAGES[Math.floor(res.levelNum / BB_LEVELS_PER_STAGE)];
            toast(`🎉 ${nextStage.icon} ${nextStage.name} UNLOCKED!`, 2600);
          }, 1200);
        }
      }
      persist();

      $('win-score').textContent = res.score + (isNewBest && prevBest > 0 ? ' 🏆 NEW BEST!' : '');
      $('win-best').textContent = Math.max(res.score, prevBest);
      $('win-popped').textContent = res.popped;
      $('win-coins').textContent = '+' + coinsEarned + ' 🪙';
      const starsEl = $('win-stars').children;
      for (let i = 0; i < 3; i++){
        starsEl[i].classList.remove('earned');
        if (i < res.stars){
          setTimeout(() => { starsEl[i].classList.add('earned'); BBAudio.sfx.star(); }, 250 + i*220);
        }
      }
      $('btn-next-level').style.display = res.levelNum >= BB_TOTAL_LEVELS ? 'none' : '';
      if (res.levelNum >= BB_TOTAL_LEVELS) toast('🏆 You finished all 1000 levels! MORE LEVELS COMING SOON!', 3200);
      $('overlay-win').classList.add('active');
    } else {
      $('lose-title').textContent = res.loseReason === 'line' ? 'Bubbles Reached the Line!' : 'Out of Shots!';
      $('lose-score').textContent = res.score;
      $('lose-popped').textContent = res.popped;
      $('lose-left').textContent = res.left;
      $('overlay-lose').classList.add('active');
      persist();
    }
  }

  // pause
  $('btn-pause').addEventListener('click', () => { sfxBtn(); Game.pause(); $('overlay-pause').classList.add('active'); });
  $('btn-resume').addEventListener('click', () => { sfxBtn(); $('overlay-pause').classList.remove('active'); Game.resume(); });
  $('btn-restart').addEventListener('click', () => { sfxBtn(); startLevel(currentLevel); });
  $('btn-exit-level').addEventListener('click', () => { sfxBtn(); buildLevels(currentStage); show('screen-levels'); });
  $('btn-retry').addEventListener('click', () => { sfxBtn(); startLevel(currentLevel); });
  $('btn-lose-map').addEventListener('click', () => { sfxBtn(); buildLevels(currentStage); show('screen-levels'); });
  $('btn-win-map').addEventListener('click', () => { sfxBtn(); buildLevels(currentStage); show('screen-levels'); });
  $('btn-next-level').addEventListener('click', () => {
    sfxBtn();
    const next = Math.min(currentLevel + 1, BB_TOTAL_LEVELS);
    if (!levelUnlocked(next)){ toast('Level locked!'); return; }
    startLevel(next);
  });

  // auto-pause when app backgrounds
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && $('screen-game').classList.contains('active') && !Game.isOver){
      Game.pause();
      $('overlay-pause').classList.add('active');
    }
  });

  /* ---------------- bombs ---------------- */
  function refreshBombHud(){
    $('bomb-count').textContent = save.bombs;
    $('btn-bomb').classList.remove('armed');
  }
  $('btn-bomb').addEventListener('click', () => {
    BBAudio.unlock();
    if (save.bombs <= 0 && !$('btn-bomb').classList.contains('armed')){
      BBAudio.sfx.invalid();
      toast('No bombs! Earn them from Daily Rewards 🎁');
      vibrate(25);
      return;
    }
    const armed = Game.armBomb();
    $('btn-bomb').classList.toggle('armed', armed);
    BBAudio.sfx.button();
    if (armed) toast('💣 Bomb armed — shoot to blast!', 1400);
  });
  /* ---------------- bubble swap ---------------- */
  $('btn-swap').addEventListener('click', () => {
    BBAudio.unlock();
    const ok = Game.swapBubble();
    if (ok){
      const b = $('btn-swap');
      b.classList.remove('spin');
      void b.offsetWidth; // restart CSS animation
      b.classList.add('spin');
    }
  });

  function consumeBomb(){
    save.bombs = Math.max(0, save.bombs - 1);
    refreshBombHud();
    persist();
  }

  /* ---------------- HUD bridge ---------------- */
  function setHud(h){
    $('hud-level').textContent = 'Level ' + h.level;
    $('hud-score').textContent = h.score;
    $('hud-shots').textContent = h.shots;
    $('hud-shots-pill').classList.toggle('low', h.shots > 0 && h.shots <= 5);
  }

  /* ---------------- settings ---------------- */
  function bindToggle(id, key, cb){
    const el = $(id);
    el.classList.toggle('on', save.settings[key]);
    el.addEventListener('click', () => {
      save.settings[key] = !save.settings[key];
      el.classList.toggle('on', save.settings[key]);
      persist();
      BBAudio.sfx.button();
      if (cb) cb(save.settings[key]);
    });
  }
  bindToggle('tgl-music', 'music', on => BBAudio.setMusic(on));
  bindToggle('tgl-sfx', 'sfx', on => BBAudio.setSfx(on));
  bindToggle('tgl-vibe', 'vibe');
  bindToggle('tgl-fx', 'fx');
  BBAudio.setMusic(save.settings.music);
  BBAudio.setSfx(save.settings.sfx);

  function refreshSettings(){
    $('pro-row').style.display = save.pro ? 'flex' : 'none';
    $('btn-activation').style.display = save.pro ? 'none' : 'flex';
  }

  $('btn-reset-progress').addEventListener('click', () => {
    sfxBtn();
    modal({ title:'Reset Progress?', text:'All stars, coins, bombs and unlocks will be erased. This cannot be undone.', okLabel:'Reset', danger:true }, () => {
      save = defaultSave();
      persist();
      BBAudio.setMusic(save.settings.music);
      BBAudio.setSfx(save.settings.sfx);
      refreshSettings();
      refreshHome();
      document.querySelectorAll('.toggle').forEach(t => t.classList.add('on'));
      toast('Progress reset.');
    });
  });

  /* ---------------- Activation (unlock all levels) ---------------- */
  function openActivation(){
    if (save.pro){ toast('★ Already activated — all levels unlocked.'); return; }
    modal({ title:'Activation', text:'Enter activation code:', input:true, okLabel:'Activate' }, (key) => {
      if (typeof key !== 'string') return;
      // exact match only — uppercase, no spaces, no extra characters
      if (key === 'SAHIL2026'){
        save.pro = true;
        save.bombs += 20;
        persist();
        BBAudio.sfx.reward();
        vibrate([40,60,40]);
        refreshSettings();
        refreshHome();
        toast('Activation Successful — All Levels Unlocked!', 3000);
      } else {
        BBAudio.sfx.invalid();
        toast('Invalid Activation Code.');
      }
    });
  }
  $('btn-activation').addEventListener('click', () => { sfxBtn(); openActivation(); });

  /* ---------------- privacy / support / about ---------------- */
  $('btn-privacy').addEventListener('click', () => { sfxBtn(); show('screen-privacy'); });
  $('btn-support').addEventListener('click', () => { sfxBtn(); show('screen-support'); });
  $('btn-about').addEventListener('click', () => { sfxBtn(); show('screen-about'); });
  $('btn-about-privacy').addEventListener('click', () => { sfxBtn(); show('screen-privacy'); });
  $('btn-about-support').addEventListener('click', () => { sfxBtn(); show('screen-support'); });
  $('btn-mailto').addEventListener('click', () => { BBAudio.unlock(); BBAudio.sfx.button(); });
  $('support-email').addEventListener('click', async () => {
    sfxBtn();
    const email = 'engsahil13@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
      toast('📋 Email address copied!');
    } catch(e) {
      toast('Email: ' + email, 3000);
    }
  });

  /* ---------------- daily rewards ---------------- */
  const DAILY = [
    { icon:'🪙', label:'50 Coins',   apply:()=>{ save.coins += 50;  return '50 coins'; } },
    { icon:'💣', label:'1 Bomb',     apply:()=>{ save.bombs += 1;   return 'a bomb'; } },
    { icon:'❤️', label:'Extra Life', apply:()=>{ save.coins += 30;  return 'an extra life (30 coins)'; } },
    { icon:'⚡', label:'Power-Up',   apply:()=>{ save.bombs += 1; save.coins += 20; return 'a power-up pack'; } },
    { icon:'🪙', label:'100 Coins',  apply:()=>{ save.coins += 100; return '100 coins'; } },
    { icon:'🌈', label:'Special',    apply:()=>{ save.bombs += 2;   return '2 special bombs'; } },
    { icon:'🎁', label:'MEGA',       apply:()=>{ save.coins += 250; save.bombs += 3; return 'the MEGA reward: 250 coins + 3 bombs'; } },
  ];
  const dayStamp = () => Math.floor(Date.now() / 86400000);

  function canClaimToday(){ return save.daily.lastClaim !== dayStamp(); }

  function buildDaily(){
    const grid = $('daily-grid');
    grid.innerHTML = '';
    const today = save.daily.day % 7;
    DAILY.forEach((d, i) => {
      const card = document.createElement('div');
      const claimed = i < today || (i === today && !canClaimToday());
      card.className = 'daily-card' + (claimed ? ' claimed' : (i === today && canClaimToday()) ? ' today' : '');
      card.innerHTML = `<div class="d-day">DAY ${i+1}</div><div class="d-icon">${d.icon}</div><div class="d-amt">${d.label}</div>`;
      grid.appendChild(card);
    });
    const btn = $('btn-claim');
    if (canClaimToday()){
      btn.disabled = false;
      btn.textContent = `Claim Day ${today+1} Reward`;
      $('daily-info').textContent = 'Come back every day to keep your streak going!';
    } else {
      btn.disabled = true;
      btn.textContent = 'Claimed ✔';
      const msLeft = (dayStamp()+1)*86400000 - Date.now();
      const h = Math.floor(msLeft/3600000), m = Math.floor((msLeft%3600000)/60000);
      $('daily-info').textContent = `Next reward in ${h}h ${m}m — Day ${ (save.daily.day % 7) + 1 } of 7`;
    }
  }

  $('btn-claim').addEventListener('click', () => {
    if (!canClaimToday()) return;
    BBAudio.unlock();
    const today = save.daily.day % 7;
    const msg = DAILY[today].apply();
    save.daily.day++;
    save.daily.lastClaim = dayStamp();
    persist();
    BBAudio.sfx.reward();
    vibrate([30,50,30]);
    toast(`🎁 You received ${msg}!`, 2400);
    buildDaily();
    refreshHome();
  });

  /* ---------------- events ---------------- */
  function buildEvents(){
    const list = $('events-list');
    list.innerHTML = '';
    BB_EVENTS.forEach(ev => {
      const card = document.createElement('div');
      card.className = 'event-card' + (ev.active ? '' : ' inactive');
      card.style.background = `linear-gradient(135deg, ${ev.color[0]}, ${ev.color[1]})`;
      card.innerHTML = `<h3>${ev.icon} ${ev.name}</h3><p>${ev.desc}</p>`;
      if (ev.active){
        const btn = document.createElement('button');
        btn.className = 'btn small';
        btn.textContent = 'Play ▶';
        btn.addEventListener('click', () => {
          sfxBtn();
          // Daily challenge: deterministic level from today's date within unlocked range
          const seedLvl = 1 + (dayStamp() % Math.max(1, Math.min(save.highestUnlocked, 60)));
          startLevel(ev.id === 'daily' ? seedLvl : Math.max(1, Math.min(save.highestUnlocked, seedLvl + 3)));
          toast(ev.icon + ' ' + ev.name + ' started!');
        });
        card.appendChild(btn);
      } else {
        const tag = document.createElement('div');
        tag.style.cssText = 'font-size:12px;font-weight:900;opacity:.85';
        tag.textContent = '🔒 COMING SOON';
        card.appendChild(tag);
      }
      list.appendChild(card);
    });
  }

  /* Double-tap zoom is prevented via CSS `touch-action: manipulation`
     (a JS preventDefault approach would swallow rapid legitimate taps). */

  return { setHud, consumeBomb, vibrate, toast };
})();
