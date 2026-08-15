/* ============================================================
   BUBBLOON BLAST — Gameplay engine (canvas)
   Hex-offset grid, dotted aim guide with wall reflection that
   exactly matches shot physics, flood-fill matching, floating
   bubble drops, particles, combos, bombs & special bubbles.
   ============================================================ */
'use strict';

const Game = (() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // ---- layout ----
  let W = 0, H = 0, DPR = 1;
  let R = 20;            // bubble radius (px)
  let gridLeft = 0, gridTop = 0, baseGridTop = 0, ceilingDrop = 0;
  let COLS = 10;
  const MAX_ROWS = 14;   // lose line depth
  let shooterX = 0, shooterY = 0;
  let loseLineY = 0;

  // ---- state ----
  let def = null;             // level definition
  let grid = [];              // grid[r][c] = colorId | SP_* | null
  let running = false, paused = false, over = false;
  let aimAngle = -Math.PI/2;
  let aiming = false;
  let flying = null;          // { x,y,vx,vy,color }
  let curColor = 0, nextColor = 0;
  let shotsLeft = 0;
  let score = 0, popped = 0, shotsUsed = 0;
  let bombArmed = false;
  let swapAnim = 0;           // 0 = idle, else countdown of swap animation (seconds)
  const SWAP_DUR = 0.22;
  let recoil = 0;             // cannon recoil (0..1, decays)
  let loadAnim = 0;           // next-bubble load-in animation (0..1, decays)
  let comboChain = 0;
  let rowsAdded = 0;          // ceiling pressure counter
  let shotsSinceDrop = 0;

  // FX
  const particles = [];       // pooled
  const fallers = [];         // falling detached bubbles
  const floatTexts = [];
  let shakeT = 0;

  // sprite cache: pre-rendered glossy bubbles per color per radius
  let sprites = {};
  let bgCanvas = null;

  let animId = 0, lastT = 0;
  let endTimer = 0;           // pending endLevel timeout (must die on restart/stop)
  let onEnd = null;           // callback(win, results)
  let hiQualityFX = true;
  let showHint = false;       // first-time aim/shoot tutorial hint
  let hintPulse = 0;

  const MIN_ANGLE = 0.20;     // radians from horizontal

  /* ================= sprites ================= */
  function makeBubbleSprite(colorDef, radius){
    const d = Math.ceil(radius*2 + 4);
    const c = document.createElement('canvas');
    c.width = c.height = d * DPR;
    const g = c.getContext('2d');
    g.scale(DPR, DPR);
    const cx = d/2, cy = d/2, r = radius;
    // base
    const grad = g.createRadialGradient(cx - r*0.35, cy - r*0.4, r*0.1, cx, cy, r);
    grad.addColorStop(0, colorDef.light);
    grad.addColorStop(0.45, colorDef.base);
    grad.addColorStop(1, colorDef.dark);
    g.fillStyle = grad;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI*2); g.fill();
    // rim light bottom
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = r*0.12;
    g.beginPath(); g.arc(cx, cy, r*0.9, Math.PI*0.15, Math.PI*0.85); g.stroke();
    // main highlight
    const hg = g.createRadialGradient(cx - r*0.38, cy - r*0.45, 0, cx - r*0.38, cy - r*0.45, r*0.55);
    hg.addColorStop(0, 'rgba(255,255,255,0.95)');
    hg.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hg;
    g.beginPath(); g.ellipse(cx - r*0.35, cy - r*0.42, r*0.42, r*0.32, -0.5, 0, Math.PI*2); g.fill();
    // small secondary sparkle
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath(); g.ellipse(cx + r*0.3, cy + r*0.35, r*0.1, r*0.06, 0.6, 0, Math.PI*2); g.fill();
    return c;
  }

  function makeSpecialSprite(type, radius){
    const d = Math.ceil(radius*2 + 4);
    const c = document.createElement('canvas');
    c.width = c.height = d*DPR;
    const g = c.getContext('2d'); g.scale(DPR,DPR);
    const cx=d/2, cy=d/2, r=radius;
    if (type === SP_BOMB){
      const grad = g.createRadialGradient(cx-r*.35, cy-r*.4, r*.1, cx, cy, r);
      grad.addColorStop(0,'#777f8f'); grad.addColorStop(.5,'#2b3140'); grad.addColorStop(1,'#0c0f17');
      g.fillStyle=grad; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.fill();
      g.fillStyle='rgba(255,255,255,.5)';
      g.beginPath(); g.ellipse(cx-r*.35,cy-r*.42,r*.3,r*.2,-.5,0,Math.PI*2); g.fill();
      g.font = `${Math.round(r*1.1)}px sans-serif`; g.textAlign='center'; g.textBaseline='middle';
      g.fillText('💥', cx, cy+1);
    } else if (type === SP_RAINBOW){
      const hues=[0,45,90,160,220,280,330];
      for (let i=hues.length-1;i>=0;i--){
        g.fillStyle=`hsl(${hues[i]},85%,58%)`;
        g.beginPath(); g.arc(cx,cy,r*(i+1)/hues.length,0,Math.PI*2); g.fill();
      }
      const hg=g.createRadialGradient(cx-r*.35,cy-r*.45,0,cx-r*.35,cy-r*.45,r*.6);
      hg.addColorStop(0,'rgba(255,255,255,.95)'); hg.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=hg; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.fill();
    } else { // stone
      const grad=g.createRadialGradient(cx-r*.3,cy-r*.35,r*.1,cx,cy,r);
      grad.addColorStop(0,'#b8bfcc'); grad.addColorStop(.6,'#7d8698'); grad.addColorStop(1,'#4a5163');
      g.fillStyle=grad; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.fill();
      g.strokeStyle='rgba(0,0,0,.25)'; g.lineWidth=1.5;
      g.beginPath(); g.moveTo(cx-r*.5,cy-r*.1); g.lineTo(cx-r*.1,cy+r*.15); g.lineTo(cx+r*.35,cy-r*.3); g.stroke();
      g.fillStyle='rgba(255,255,255,.35)';
      g.beginPath(); g.ellipse(cx-r*.35,cy-r*.42,r*.28,r*.18,-.5,0,Math.PI*2); g.fill();
    }
    return c;
  }

  function buildSprites(){
    sprites = {};
    BB_COLORS.forEach((cd,i)=> sprites[i] = makeBubbleSprite(cd, R));
    sprites[SP_BOMB] = makeSpecialSprite(SP_BOMB, R);
    sprites[SP_RAINBOW] = makeSpecialSprite(SP_RAINBOW, R);
    sprites[SP_STONE] = makeSpecialSprite(SP_STONE, R);
    sprites.small = {};
    BB_COLORS.forEach((cd,i)=> sprites.small[i] = makeBubbleSprite(cd, R*0.62));
  }

  /* ================= themed background ================= */
  function buildBackground(){
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = W*DPR; bgCanvas.height = H*DPR;
    const g = bgCanvas.getContext('2d'); g.scale(DPR,DPR);
    const sky = def.stage.sky;
    const grad = g.createLinearGradient(0,0,0,H);
    grad.addColorStop(0, sky[0]); grad.addColorStop(0.55, sky[1]); grad.addColorStop(1, sky[2]);
    g.fillStyle = grad; g.fillRect(0,0,W,H);
    const rng = bbRng(def.stage.id * 991);
    // soft decorative circles (theme-tinted, very subtle)
    for (let i=0;i<14;i++){
      const x = rng()*W, y = rng()*H, rr = 20+rng()*70;
      g.fillStyle = `rgba(255,255,255,${0.03 + rng()*0.05})`;
      g.beginPath(); g.arc(x,y,rr,0,Math.PI*2); g.fill();
    }
    // theme silhouettes at the bottom
    g.fillStyle = 'rgba(0,0,0,0.16)';
    const base = H;
    g.beginPath(); g.moveTo(0, base);
    const bumps = 5 + Math.floor(rng()*3);
    for (let i=0;i<=bumps;i++){
      const x = (i/bumps)*W;
      const hgt = 30 + rng()*70;
      g.quadraticCurveTo(x - W/bumps/2, base - hgt, x, base - (i===bumps?0:10+rng()*24));
    }
    g.lineTo(W, base); g.closePath(); g.fill();
    if (def.stage.id === 9){ // galaxy stars
      for (let i=0;i<70;i++){
        g.fillStyle = `rgba(255,255,255,${0.25+rng()*0.6})`;
        g.fillRect(rng()*W, rng()*H, 1.6, 1.6);
      }
    }
    // gentle vignette so bubbles pop
    const v = g.createRadialGradient(W/2,H*0.4,H*0.25,W/2,H*0.5,H*0.85);
    v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,10,0.28)');
    g.fillStyle = v; g.fillRect(0,0,W,H);
  }

  /* ================= grid geometry ================= */
  function rowLen(r){ return COLS - (r % 2); }
  function cellX(r,c){ return gridLeft + R + c*R*2 + (r%2)*R; }
  function cellY(r){ return gridTop + R + r * R * 1.732; }

  function resize(){
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W*DPR); canvas.height = Math.round(H*DPR);
    canvas.style.width = W+'px'; canvas.style.height = H+'px';
    ctx.setTransform(DPR,0,0,DPR,0,0);
    R = Math.min(W / (COLS*2 + 0.5), 26);
    gridLeft = (W - (COLS*2*R)) / 2;
    baseGridTop = Math.max(58, H*0.075);
    gridTop = baseGridTop + ceilingDrop;
    shooterX = W/2;
    shooterY = H - Math.max(96, H*0.13);
    // Comfortable modern bubble-shooter composition: a generous open zone between
    // the bubble field and the cannon (target gap ≈ R*6.5, previously R*5.2).
    // Safety: never place the lose line above the level's initial layout (keeps every
    // level playable on short screens), and never closer to the cannon than R*3.
    let ll = Math.min(baseGridTop + R + MAX_ROWS*R*1.732 - R*0.4, shooterY - R*6.5);
    if (def){
      const initialBottom = baseGridTop + R + (def.rows + 0.5) * R * 1.732;
      ll = Math.max(ll, initialBottom);
    }
    loseLineY = Math.min(ll, shooterY - R*3);
    buildSprites();
    if (def) buildBackground();
  }

  /* ================= level lifecycle ================= */
  function start(levelNum, opts){
    def = bbGetLevelDef(levelNum);
    onEnd = opts.onEnd;
    hiQualityFX = opts.fx !== false;
    showHint = !!opts.hint;
    hintPulse = 0;
    COLS = def.cols;
    grid = def.grid.map(row => row.slice());
    while (grid.length < MAX_ROWS + 2) grid.push(new Array(rowLen(grid.length)).fill(null));
    running = true; paused = false; over = false;
    clearTimeout(endTimer);   // kill any stale end-of-level timer from a previous run
    flying = null; aiming = false; bombArmed = false; swapAnim = 0;
    recoil = 0; loadAnim = 0;
    ceilingDrop = 0;
    score = 0; popped = 0; shotsUsed = 0; comboChain = 0; rowsAdded = 0; shotsSinceDrop = 0;
    shotsLeft = def.shots;
    particles.length = 0; fallers.length = 0; floatTexts.length = 0;
    aimAngle = -Math.PI/2;
    resize();
    curColor = pickColor(); nextColor = pickColor();
    lastT = performance.now();
    cancelAnimationFrame(animId);
    animId = requestAnimationFrame(loop);
    updateHud();
  }

  function stop(){ running = false; cancelAnimationFrame(animId); clearTimeout(endTimer); }
  function pause(){ paused = true; }
  function resume(){ if (running && !over){ paused = false; lastT = performance.now(); } }

  function colorsInGrid(){
    const s = new Set();
    for (const row of grid) for (const cell of row) if (cell !== null && cell < 100) s.add(cell);
    return [...s];
  }
  function pickColor(){
    const live = colorsInGrid();
    if (live.length === 0) return def.pool[0];
    return live[Math.floor(Math.random()*live.length)];
  }

  /* ================= input ================= */
  function ptFromEvent(e){
    const rect = canvas.getBoundingClientRect();
    const t = e.touches ? e.touches[0] : (e.changedTouches ? e.changedTouches[0] : e);
    return { x: t.clientX - rect.left, y: t.clientY - rect.top };
  }
  function setAim(p){
    const dx = p.x - shooterX, dy = p.y - shooterY;
    if (dy > -8) return; // don't aim downward
    let a = Math.atan2(dy, dx);
    a = Math.min(-MIN_ANGLE, Math.max(-Math.PI + MIN_ANGLE, a));
    aimAngle = a;
  }
  function onDown(e){
    if (!running || paused || over) return;
    e.preventDefault();
    BBAudio.unlock();
    const p = ptFromEvent(e);
    aiming = true; setAim(p);
  }
  function onMove(e){
    if (!aiming || paused || over) return;
    e.preventDefault();
    setAim(ptFromEvent(e));
  }
  function onUp(e){
    if (!aiming || paused || over) { aiming = false; return; }
    e.preventDefault();
    aiming = false;
    shoot();
  }
  canvas.addEventListener('touchstart', onDown, {passive:false});
  canvas.addEventListener('touchmove', onMove, {passive:false});
  canvas.addEventListener('touchend', onUp, {passive:false});
  canvas.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', (e)=>{ if (aiming) onUp(e); });

  /* ================= shooting ================= */
  const SHOT_SPEED = 1300; // px/s
  function shoot(){
    if (flying || shotsLeft <= 0 || over || swapAnim > 0) return;
    flying = {
      x: shooterX, y: shooterY,
      vx: Math.cos(aimAngle)*SHOT_SPEED,
      vy: Math.sin(aimAngle)*SHOT_SPEED,
      color: bombArmed ? SP_BOMB : curColor,
      isBomb: bombArmed,
    };
    if (bombArmed){ bombArmed = false; UI.consumeBomb(); }
    else { curColor = nextColor; nextColor = pickColor(); }
    shotsLeft--; shotsUsed++; shotsSinceDrop++;
    recoil = 1; loadAnim = 1; showHint = false;
    // muzzle flash
    if (hiQualityFX){
      const mx = shooterX + Math.cos(aimAngle)*R*2.2, my = shooterY + Math.sin(aimAngle)*R*2.2;
      for (let i = 0; i < 5; i++){
        const a = aimAngle + (Math.random()-0.5)*0.8, sp = 120+Math.random()*160;
        particles.push({ x:mx, y:my, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life:0.22, t:0.22, r:2+Math.random()*2.5, col: i%2 ? '#ffd54a' : '#ffffff' });
      }
    }
    BBAudio.sfx.shoot();
    UI.vibrate(8);
    updateHud();
  }

  /* swap the cannon bubble with the next/side bubble (no bubbles created/lost) */
  function swapBubble(){
    if (!running || paused || over || flying) return false;
    if (shotsLeft <= 1) return false;          // no side bubble to swap with
    if (swapAnim > 0) return false;            // let the current animation finish
    if (bombArmed) return false;               // bomb occupies the cannon
    const tmp = curColor; curColor = nextColor; nextColor = tmp;
    swapAnim = SWAP_DUR;
    BBAudio.sfx.swap();
    UI.vibrate(10);
    return true;
  }

  /* positions used by the shooter drawing & the swap animation */
  function cannonBubblePos(){
    return { x: shooterX + Math.cos(aimAngle)*R*1.15, y: shooterY + Math.sin(aimAngle)*R*1.15 };
  }
  function padPos(){
    return { x: shooterX + R*3.1, y: shooterY + R*1.2 };
  }

  /* simulate trajectory — shared by aim guide & physics for perfect match */
  function simulate(x, y, vx, vy, maxDist, cb){
    // step in small increments; reflect off walls; stop on grid collision or ceiling
    const step = R * 0.35;
    const norm = Math.hypot(vx, vy);
    let dx = vx/norm*step, dy = vy/norm*step;
    let dist = 0;
    while (dist < maxDist){
      x += dx; y += dy; dist += step;
      if (x < R){ x = R + (R - x); dx = -dx; if (cb) cb('wall', x, y); }
      else if (x > W - R){ x = (W-R) - (x - (W-R)); dx = -dx; if (cb) cb('wall', x, y); }
      if (y < gridTop + R){ return { hit:'ceiling', x, y, dx, dy }; }
      if (collides(x, y)){ return { hit:'bubble', x, y, dx, dy }; }
      if (cb) cb('pt', x, y);
    }
    return { hit:'none', x, y, dx, dy };
  }

  function collides(x, y){
    const rApprox = Math.round((y - gridTop - R) / (R*1.732));
    for (let r = Math.max(0, rApprox-2); r <= Math.min(grid.length-1, rApprox+2); r++){
      const row = grid[r];
      for (let c = 0; c < row.length; c++){
        if (row[c] === null) continue;
        const bx = cellX(r,c), by = cellY(r);
        const dd = (x-bx)*(x-bx) + (y-by)*(y-by);
        if (dd < (R*1.76)*(R*1.76)) return true;
      }
    }
    return false;
  }

  /* ================= attachment & matching ================= */
  function nearestCell(x, y){
    let best = null, bestD = Infinity;
    const rApprox = Math.round((y - gridTop - R) / (R*1.732));
    for (let r = Math.max(0, rApprox-2); r <= Math.min(grid.length-1, rApprox+2); r++){
      for (let c = 0; c < rowLen(r); c++){
        if (grid[r][c] !== null) continue;
        const bx = cellX(r,c), by = cellY(r);
        const dd = (x-bx)*(x-bx) + (y-by)*(y-by);
        if (dd < bestD){ bestD = dd; best = {r,c}; }
      }
    }
    return best;
  }

  function neighbors(r, c){
    const odd = r % 2;
    // even rows are longer (offset 0), odd rows shifted right by R
    const deltas = odd
      ? [[0,-1],[0,1],[-1,0],[-1,1],[1,0],[1,1]]
      : [[0,-1],[0,1],[-1,-1],[-1,0],[1,-1],[1,0]];
    const out = [];
    for (const [dr,dc] of deltas){
      const nr = r+dr, nc = c+dc;
      if (nr < 0 || nr >= grid.length) continue;
      if (nc < 0 || nc >= rowLen(nr)) continue;
      out.push([nr,nc]);
    }
    return out;
  }

  function attach(x, y, color){
    const cell = nearestCell(x, y);
    if (!cell){ endLevel(false); return; }
    const { r, c } = cell;

    if (color === SP_BOMB){
      explodeAt(r, c, 2);
      afterResolve();
      updateHud();
      return;
    }

    grid[r][c] = color;
    BBAudio.sfx.attach();

    // matching: rainbow matches via any adjacent color
    let matchColor = color;
    if (color === SP_RAINBOW){
      const counts = {};
      for (const [nr,nc] of neighbors(r,c)){
        const v = grid[nr][nc];
        if (v !== null && v < 100) counts[v] = (counts[v]||0)+1;
      }
      let best = null;
      for (const k in counts) if (best === null || counts[k] > counts[best]) best = k;
      matchColor = best !== null ? +best : -1;
    }

    const cluster = matchColor >= 0 ? floodMatch(r, c, matchColor) : [];
    if (cluster.length >= 3){
      // check embedded bombs adjacent to popping cluster
      const bombsHit = new Set();
      for (const [cr,cc] of cluster){
        for (const [nr,nc] of neighbors(cr,cc)){
          if (grid[nr][nc] === SP_BOMB) bombsHit.add(nr+','+nc);
        }
      }
      popCluster(cluster);
      bombsHit.forEach(k => {
        const [br,bc] = k.split(',').map(Number);
        if (grid[br][bc] === SP_BOMB) explodeAt(br, bc, 2);
      });
      afterResolve();
    } else {
      comboChain = 0;
      // ceiling pressure: add a row every N shots without a pop (harder later)
      const pressure = def.levelNum <= 10 ? 8 : (def.levelNum <= 100 ? 6 : 5);
      if (shotsSinceDrop >= pressure){
        shotsSinceDrop = 0;
        pushRow();
      }
      checkEnd();
    }
    updateHud();
  }

  function floodMatch(r, c, color){
    const seen = new Set([r+','+c]);
    const stack = [[r,c]], out = [[r,c]];
    while (stack.length){
      const [cr,cc] = stack.pop();
      for (const [nr,nc] of neighbors(cr,cc)){
        const key = nr+','+nc;
        if (seen.has(key)) continue;
        const v = grid[nr][nc];
        if (v === color || v === SP_RAINBOW){
          seen.add(key); stack.push([nr,nc]); out.push([nr,nc]);
        }
      }
    }
    return out;
  }

  function popCluster(cluster){
    comboChain++;
    let i = 0;
    for (const [r,c] of cluster){
      const v = grid[r][c];
      spawnPop(cellX(r,c), cellY(r), v, i);
      grid[r][c] = null;
      popped++;
      i++;
    }
    const base = cluster.length * 10;
    const bonus = Math.max(0, cluster.length - 3) * 8;
    const comboMult = 1 + (comboChain-1)*0.25;
    const gained = Math.round((base + bonus) * comboMult);
    score += gained;
    addFloatText('+'+gained, W/2, H*0.42, '#ffd23e');
    if (cluster.length >= 4 || comboChain >= 2){
      const msgs = cluster.length >= 10 ? ['MEGA POP!','INCREDIBLE!'] :
                   cluster.length >= 7  ? ['AMAZING!','SUPER SHOT!'] :
                   comboChain >= 3      ? ['COMBO x'+comboChain+'!'] :
                   cluster.length >= 5  ? ['GREAT!'] : ['NICE!'];
      addFloatText(msgs[Math.floor(Math.random()*msgs.length)], W/2, H*0.34, '#fff', 26);
      if (cluster.length >= 7) BBAudio.sfx.bigCombo(); else BBAudio.sfx.combo();
      UI.vibrate(cluster.length >= 7 ? 40 : 20);
    }
    dropFloaters();
    shotsSinceDrop = 0;
  }

  function explodeAt(r, c, radius){
    BBAudio.sfx.bomb();
    UI.vibrate(60);
    shakeT = 0.35;
    const cx = cellX(r,c), cy = cellY(r);
    spawnExplosion(cx, cy);
    let destroyed = 0;
    for (let rr = 0; rr < grid.length; rr++){
      for (let cc = 0; cc < rowLen(rr); cc++){
        if (grid[rr][cc] === null) continue;
        const dx = cellX(rr,cc)-cx, dy = cellY(rr)-cy;
        if (dx*dx + dy*dy <= (R*2*radius + R)*(R*2*radius + R)){
          spawnPop(cellX(rr,cc), cellY(rr), grid[rr][cc], destroyed);
          grid[rr][cc] = null;
          destroyed++; popped++;
        }
      }
    }
    if (destroyed){
      const gained = destroyed * 15;
      score += gained;
      addFloatText('+'+gained, cx, cy, '#ff9e1b');
      dropFloaters();
      shotsSinceDrop = 0;
    }
  }

  /* floating (disconnected) bubbles fall */
  function dropFloaters(){
    const anchored = new Set();
    const stack = [];
    if (grid.length){
      for (let c = 0; c < rowLen(0); c++){
        if (grid[0][c] !== null){ anchored.add('0,'+c); stack.push([0,c]); }
      }
    }
    while (stack.length){
      const [r,c] = stack.pop();
      for (const [nr,nc] of neighbors(r,c)){
        const key = nr+','+nc;
        if (anchored.has(key) || grid[nr][nc] === null) continue;
        anchored.add(key); stack.push([nr,nc]);
      }
    }
    let dropped = 0;
    for (let r = 1; r < grid.length; r++){
      for (let c = 0; c < rowLen(r); c++){
        if (grid[r][c] !== null && !anchored.has(r+','+c)){
          fallers.push({ x:cellX(r,c), y:cellY(r), vx:(Math.random()-0.5)*140, vy:-60-Math.random()*80, color:grid[r][c], rot:0, vr:(Math.random()-0.5)*6 });
          grid[r][c] = null;
          dropped++; popped++;
        }
      }
    }
    if (dropped){
      const gained = dropped * 20;
      score += gained;
      BBAudio.sfx.drop();
      if (dropped >= 4) addFloatText('DROP x'+dropped+'!', W/2, H*0.38, '#8aeef7', 24);
    }
  }

  /* ceiling pressure: the whole ceiling (and every bubble) descends one row */
  function pushRow(){
    rowsAdded++;
    ceilingDrop += R*1.732;
    gridTop = baseGridTop + ceilingDrop;
    shakeT = 0.25;
    addFloatText('CEILING DROPS!', W/2, H*0.3, '#ff8a80', 20);
    BBAudio.sfx.drop();
    checkEnd();
  }

  function afterResolve(){ checkEnd(); }

  function isCleared(){
    for (const row of grid) for (const cell of row) if (cell !== null && cell !== SP_STONE) return false;
    return true;
  }

  function lowestRowY(){
    for (let r = grid.length-1; r >= 0; r--){
      for (let c = 0; c < grid[r].length; c++){
        if (grid[r][c] !== null) return cellY(r);
      }
    }
    return -1;
  }

  let loseReason = 'shots';
  function checkEnd(){
    if (over) return;
    if (isCleared()){ endLevel(true); return; }
    if (lowestRowY() + R >= loseLineY){ loseReason = 'line'; endLevel(false); return; }
    if (shotsLeft <= 0 && !flying){ loseReason = 'shots'; endLevel(false); }
  }

  function endLevel(win){
    if (over) return;
    over = true;
    // shot bonus
    if (win){
      const bonus = shotsLeft * 25;
      score += bonus;
      if (bonus) addFloatText('SHOT BONUS +'+bonus, W/2, H*0.4, '#7fe256', 20);
    }
    // celebration confetti on win
    if (win && hiQualityFX){
      for (let b = 0; b < 3; b++){
        const bx = W*(0.25 + b*0.25), by = H*0.35;
        for (let i = 0; i < 14; i++){
          if (particles.length > 240) break;
          const a = -Math.PI/2 + (Math.random()-0.5)*1.8, sp = 180+Math.random()*320;
          particles.push({ x:bx, y:by, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life:0.9+Math.random()*0.4, t:1.2, r:2.5+Math.random()*3.5,
            col:['#ffd23e','#ff4b57','#4cd137','#2f9bff','#c88bff','#fff'][i%6] });
        }
      }
    }
    const stars = win ? (score >= def.stars.three ? 3 : score >= def.stars.two ? 2 : 1) : 0;
    let left = 0;
    for (const row of grid) for (const cell of row) if (cell !== null) left++;
    clearTimeout(endTimer);
    endTimer = setTimeout(() => {
      // only deliver if this run is still the one that ended (not restarted/stopped)
      if (over && running && onEnd) onEnd(win, { score, stars, popped, left, levelNum: def.levelNum, loseReason });
    }, win ? 900 : 500);
    if (win) BBAudio.sfx.win(); else BBAudio.sfx.lose();
  }

  /* ================= FX ================= */
  function spawnPop(x, y, colorId, idx){
    BBAudio.sfx.pop(idx || 0);
    const cd = colorId < 100 ? BB_COLORS[colorId] : { base: colorId===SP_BOMB ? '#3a3f4d' : '#9aa4b8', light:'#fff' };
    // shrinking bubble sprite for a satisfying "burst" (staggered by idx for cascades)
    particles.push({ x, y, vx:0, vy:0, life:0.16, t:0.16, r:R, col:'sprite:'+colorId, delay:(idx||0)*0.02 });
    const n = hiQualityFX ? 7 : 4;
    for (let i = 0; i < n; i++){
      if (particles.length > 220) break;
      const a = Math.random()*Math.PI*2, sp = 90+Math.random()*220;
      particles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 60, life:0.55, t:0.55, r:2.5+Math.random()*3.5, col: Math.random()<0.35 ? '#ffffff' : cd.base });
    }
    particles.push({ x, y, vx:0, vy:0, life:0.22, t:0.22, r:R*0.9, col:'ring:'+cd.light });
  }

  function spawnExplosion(x, y){
    const n = hiQualityFX ? 26 : 12;
    for (let i = 0; i < n; i++){
      if (particles.length > 260) break;
      const a = Math.random()*Math.PI*2, sp = 140+Math.random()*380;
      particles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life:0.7, t:0.7, r:3+Math.random()*5, col:['#ffd23e','#ff9e1b','#ff5722','#fff'][i%4] });
    }
    particles.push({ x, y, vx:0, vy:0, life:0.35, t:0.35, r:R*2.6, col:'ring:#ffd23e' });
  }

  function addFloatText(text, x, y, col, size){
    floatTexts.push({ text, x, y, col: col||'#fff', size: size||18, life:1.1, t:1.1 });
    if (floatTexts.length > 6) floatTexts.shift();
  }

  /* ================= main loop ================= */
  function loop(now){
    if (!running) return;
    animId = requestAnimationFrame(loop);
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (dt > 0.05) dt = 0.05;
    if (!paused) update(dt);
    render();
  }

  function update(dt){
    // flying bubble
    if (flying){
      const step = R*0.35;
      let remaining = Math.hypot(flying.vx, flying.vy) * dt;
      const nvx = flying.vx, nvy = flying.vy;
      const norm = Math.hypot(nvx, nvy);
      let dx = nvx/norm*step, dy = nvy/norm*step;
      let cx = flying.x, cy = flying.y;
      let done = false;
      while (remaining > 0 && !done){
        const s = Math.min(step, remaining);
        cx += dx/step*s; cy += dy/step*s; remaining -= s;
        if (cx < R){ cx = R + (R-cx); dx = -dx; flying.vx = -flying.vx; BBAudio.sfx.bounce(); }
        else if (cx > W-R){ cx = (W-R)-(cx-(W-R)); dx = -dx; flying.vx = -flying.vx; BBAudio.sfx.bounce(); }
        if (cy < gridTop + R || collides(cx, cy)){
          done = true;
          const color = flying.color;
          flying = null;
          attach(cx, cy, color);
          break;
        }
      }
      if (flying){ flying.x = cx; flying.y = cy; }
    }

    // particles
    for (let i = particles.length-1; i >= 0; i--){
      const p = particles[i];
      if (p.delay && p.delay > 0){ p.delay -= dt; continue; }
      p.life -= dt;
      if (p.life <= 0){ particles.splice(i,1); continue; }
      p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 500*dt;
    }
    // fallers
    for (let i = fallers.length-1; i >= 0; i--){
      const f = fallers[i];
      f.vy += 1500*dt; f.x += f.vx*dt; f.y += f.vy*dt; f.rot += f.vr*dt;
      if (f.y > H + R*2) fallers.splice(i,1);
    }
    // float texts
    for (let i = floatTexts.length-1; i >= 0; i--){
      const t = floatTexts[i];
      t.life -= dt; t.y -= 34*dt;
      if (t.life <= 0) floatTexts.splice(i,1);
    }
    if (shakeT > 0) shakeT -= dt;
    if (showHint) hintPulse += dt;
    if (swapAnim > 0) swapAnim = Math.max(0, swapAnim - dt);
    if (recoil > 0) recoil = Math.max(0, recoil - dt*6);      // ~0.17s recoil
    if (loadAnim > 0) loadAnim = Math.max(0, loadAnim - dt*5); // ~0.2s load-in
  }

  /* ================= render ================= */
  function render(){
    ctx.clearRect(0,0,W,H);
    if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0, W, H);

    ctx.save();
    if (shakeT > 0){
      ctx.translate((Math.random()-0.5)*6*shakeT*3, (Math.random()-0.5)*6*shakeT*3);
    }

    // ceiling bar
    ctx.fillStyle = 'rgba(0,0,20,0.35)';
    ctx.fillRect(0, 0, W, gridTop);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, gridTop-3, W, 3);

    // grid bubbles — drawn at 96% for a clean, readable arrangement
    // (visual only: grid geometry, collision & matching are untouched)
    const d = (R*2 + 4) * 0.96;
    for (let r = 0; r < grid.length; r++){
      for (let c = 0; c < grid[r].length; c++){
        const v = grid[r][c];
        if (v === null) continue;
        const s = sprites[v];
        if (s) ctx.drawImage(s, cellX(r,c) - d/2, cellY(r) - d/2, d, d);
      }
    }

    // lose line (only when danger is near)
    const lry = lowestRowY();
    if (lry > 0 && lry > loseLineY - R*6){
      ctx.strokeStyle = 'rgba(255,80,80,0.7)';
      ctx.setLineDash([10,8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, loseLineY); ctx.lineTo(W, loseLineY); ctx.stroke();
      ctx.setLineDash([]);
    }

    // aim guide
    if (aiming && !flying && shotsLeft > 0 && !over){
      const pts = [];
      let count = 0;
      simulate(shooterX, shooterY, Math.cos(aimAngle), Math.sin(aimAngle), H*1.8, (kind,x,y)=>{
        count++;
        if (count % 3 === 0) pts.push([x,y]);
      });
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < pts.length; i++){
        const a = 1 - i/pts.length*0.6;
        ctx.globalAlpha = a * 0.9;
        ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 3.4, 0, Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // landing preview ring
      const end = simulate(shooterX, shooterY, Math.cos(aimAngle), Math.sin(aimAngle), H*1.8, null);
      if (end.hit !== 'none'){
        const cell = nearestCell(end.x, end.y);
        if (cell){
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6,6]);
          ctx.beginPath(); ctx.arc(cellX(cell.r,cell.c), cellY(cell.r), R*0.92, 0, Math.PI*2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // first-time tutorial hint: pulsing text + finger dot above the cannon
    if (showHint && !aiming && !flying){
      const pulse = 0.6 + Math.sin(hintPulse*3.2)*0.4;
      ctx.globalAlpha = pulse;
      ctx.font = `900 ${Math.round(R*0.95)}px 'Baloo 2','Nunito',sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,30,0.65)';
      const hy = (loseLineY + shooterY) / 2 - R;
      ctx.strokeText('Drag to aim, release to shoot!', W/2, hy);
      ctx.fillStyle = '#fff';
      ctx.fillText('Drag to aim, release to shoot!', W/2, hy);
      // animated finger dot sweeping an arc
      const fa = -Math.PI/2 + Math.sin(hintPulse*1.6)*0.55;
      const fx = shooterX + Math.cos(fa)*R*4.4, fy = shooterY + Math.sin(fa)*R*4.4;
      ctx.beginPath(); ctx.arc(fx, fy, R*0.42, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
      ctx.beginPath(); ctx.arc(fx, fy, R*0.62, 0, Math.PI*2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // fallers
    for (const f of fallers){
      const s = sprites[f.color];
      if (!s) continue;
      ctx.save();
      ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      ctx.drawImage(s, -d/2, -d/2, d, d);
      ctx.restore();
    }

    // flying bubble
    if (flying){
      const s = sprites[flying.color];
      if (s) ctx.drawImage(s, flying.x - d/2, flying.y - d/2, d, d);
    }

    // shooter
    drawShooter();

    // particles
    for (const p of particles){
      const isSprite = typeof p.col === 'string' && p.col.startsWith('sprite:');
      if (p.delay && p.delay > 0){
        // staggered pop not started yet — keep the bubble visible at full size
        if (isSprite){
          const sp = sprites[+p.col.slice(7)];
          if (sp){ const dd = R*2+4; ctx.drawImage(sp, p.x - dd/2, p.y - dd/2, dd, dd); }
        }
        continue;
      }
      const a = p.life / p.t;
      if (isSprite){
        // shrinking + slightly growing-then-bursting bubble sprite
        const sid = +p.col.slice(7);
        const sp = sprites[sid];
        if (sp){
          const sc = a > 0.6 ? 1 + (1-a)*0.5 : a/0.6; // brief inflate then shrink
          const dd = (R*2+4) * sc;
          ctx.globalAlpha = Math.min(1, a*1.6);
          ctx.drawImage(sp, p.x - dd/2, p.y - dd/2, dd, dd);
          ctx.globalAlpha = 1;
        }
      } else if (typeof p.col === 'string' && p.col.startsWith('ring:')){
        ctx.strokeStyle = p.col.slice(5);
        ctx.globalAlpha = a;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + (1-a)*1.4), 0, Math.PI*2); ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r*a + 1, 0, Math.PI*2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // float texts
    for (const t of floatTexts){
      const a = Math.min(1, t.life / 0.3);
      ctx.globalAlpha = a;
      ctx.font = `900 ${t.size}px 'Baloo 2','Nunito',sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,30,0.6)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.col;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawShooter(){
    const d = R*2+4;
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,25,0.3)';
    ctx.beginPath(); ctx.ellipse(shooterX, shooterY + R*1.9, R*2.9, R*0.85, 0, 0, Math.PI*2); ctx.fill();

    // cannon barrel (behind bubble) — recoil pulls it back along the aim axis
    ctx.save();
    const rk = recoil * recoil * R * 0.55; // eased recoil offset
    ctx.translate(shooterX - Math.cos(aimAngle)*rk, shooterY - Math.sin(aimAngle)*rk);
    ctx.rotate(aimAngle + Math.PI/2);
    const bw = R*1.5, bl = R*3.2;
    // barrel body
    const grad = ctx.createLinearGradient(-bw/2,0,bw/2,0);
    grad.addColorStop(0,'#16307a'); grad.addColorStop(0.35,'#5c8cf0'); grad.addColorStop(0.6,'#3a63c4'); grad.addColorStop(1,'#101f52');
    ctx.fillStyle = grad;
    roundRect(ctx, -bw/2, -bl, bw, bl + R*0.6, bw*0.28);
    ctx.fill();
    // golden muzzle ring
    const mg = ctx.createLinearGradient(-bw/2,0,bw/2,0);
    mg.addColorStop(0,'#a86e00'); mg.addColorStop(0.4,'#ffd54a'); mg.addColorStop(1,'#c78500');
    ctx.fillStyle = mg;
    roundRect(ctx, -bw/2 - 3, -bl, bw + 6, R*0.7, 6);
    ctx.fill();
    // mid ring
    ctx.fillStyle = 'rgba(255,213,74,0.85)';
    roundRect(ctx, -bw/2 - 1.5, -bl*0.5, bw + 3, R*0.4, 5);
    ctx.fill();
    // barrel gloss stripe
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, -bw*0.32, -bl + R*0.8, bw*0.2, bl - R*0.9, bw*0.1);
    ctx.fill();
    ctx.restore();

    // pedestal base
    const pg = ctx.createLinearGradient(shooterX - R*1.6, 0, shooterX + R*1.6, 0);
    pg.addColorStop(0,'#1d3f8f'); pg.addColorStop(0.5,'#4a7de0'); pg.addColorStop(1,'#132c66');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(shooterX, shooterY + R*1.35, R*1.7, R*0.85, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(shooterX, shooterY + R*1.15, R*1.45, R*0.55, 0, 0, Math.PI*2); ctx.fill();

    // current & next bubbles (with swap animation)
    if (!over){
      const cPos = cannonBubblePos();
      const pPos = padPos();
      const sd = R*1.24 + 4;

      // pad shadow (always under the side bubble spot)
      if (shotsLeft > 1 && !bombArmed){
        ctx.fillStyle = 'rgba(0,0,25,0.3)';
        ctx.beginPath(); ctx.ellipse(pPos.x, pPos.y + R*0.55, R*0.95, R*0.35, 0, 0, Math.PI*2); ctx.fill();
      }

      if (swapAnim > 0 && !bombArmed && shotsLeft > 1){
        // animate: curColor flies pad -> cannon, nextColor flies cannon -> pad (arced)
        const t = 1 - (swapAnim / SWAP_DUR);            // 0..1
        const e = t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2; // easeInOutQuad
        const arc = Math.sin(Math.PI * e) * R * 1.3;
        // incoming (new cannon bubble)
        const ix = pPos.x + (cPos.x - pPos.x)*e, iy = pPos.y + (cPos.y - pPos.y)*e - arc;
        // outgoing (new side bubble)
        const ox = cPos.x + (pPos.x - cPos.x)*e, oy = cPos.y + (pPos.y - cPos.y)*e + arc*0.6;
        const inSize = sd + (d - sd)*e;                 // grows into cannon size
        const outSize = d + (sd - d)*e;                 // shrinks into pad size
        const sIn = sprites[curColor], sOut = sprites[nextColor];
        if (sOut) ctx.drawImage(sOut, ox - outSize/2, oy - outSize/2, outSize, outSize);
        if (sIn)  ctx.drawImage(sIn, ix - inSize/2, iy - inSize/2, inSize, inSize);
      } else {
        // static: bubble in the cannon mouth (scales up briefly as it loads in)
        const cur = bombArmed ? SP_BOMB : curColor;
        const s = sprites[cur];
        if (s && shotsLeft > 0 && !flying){
          const ld = d * (1 - loadAnim*0.45); // pops from 55% -> 100%
          ctx.drawImage(s, cPos.x - ld/2, cPos.y - ld/2, ld, ld);
        }
        // next bubble preview on the pad
        const ns = sprites.small ? sprites.small[nextColor] : null;
        if (ns && shotsLeft > 1 && !bombArmed){
          ctx.drawImage(ns, pPos.x - sd/2, pPos.y - sd/2, sd, sd);
        }
      }
    }
  }

  function roundRect(g, x, y, w, h, r){
    g.beginPath();
    g.moveTo(x+r, y);
    g.arcTo(x+w, y, x+w, y+h, r);
    g.arcTo(x+w, y+h, x, y+h, r);
    g.arcTo(x, y+h, x, y, r);
    g.arcTo(x, y, x+w, y, r);
    g.closePath();
  }

  /* ================= HUD & bombs ================= */
  function updateHud(){
    UI.setHud({ level: def ? def.levelNum : 1, score, shots: shotsLeft });
  }

  function armBomb(){
    if (over || flying) return false;
    bombArmed = !bombArmed;
    return bombArmed;
  }
  function disarmBomb(){ bombArmed = false; }

  window.addEventListener('resize', () => { if (running) resize(); });

  return {
    start, stop, pause, resume, armBomb, disarmBomb, swapBubble,
    get isOver(){ return over; },
    /* read-only snapshot used by tests & future features (not a debug UI) */
    get bubbles(){ return { current: curColor, next: nextColor, flying: !!flying, shotsLeft }; },
  };
})();
