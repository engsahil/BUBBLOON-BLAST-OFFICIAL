/* ============================================================
   BUBBLOON BLAST — Data-driven level system
   1000 levels across 10 stages, generated deterministically
   from seeded parameters. Only the requested level is ever
   built in memory (lazy, lightweight).
   ============================================================ */
'use strict';

const BB_STAGES = [
  { id:1,  name:'Desert Oasis',      icon:'🏜️', colors:['#e8a34b','#c97b2d'], sky:['#ffe3ae','#f7b96b','#c97b2d'], accent:'#8a4d12' },
  { id:2,  name:'Enchanted Forest',  icon:'🌲', colors:['#3f9e4d','#1e6b2f'], sky:['#bdeec4','#5cb56a','#1e6b2f'], accent:'#0e4a1d' },
  { id:3,  name:'Ocean Kingdom',     icon:'🌊', colors:['#2f9bff','#125fae'], sky:['#aee4ff','#3fa4e8','#125fae'], accent:'#083d75' },
  { id:4,  name:'Frozen Wonderland', icon:'❄️', colors:['#9fd8f2','#4a90c2'], sky:['#eaf8ff','#a8d8ef','#4a90c2'], accent:'#22608c' },
  { id:5,  name:'Candy Kingdom',     icon:'🍬', colors:['#ff7fb0','#d3407c'], sky:['#ffd9e8','#ff9cc0','#d3407c'], accent:'#8f1d4e' },
  { id:6,  name:'Volcano Valley',    icon:'🌋', colors:['#ff7a45','#b33111'], sky:['#ffc49a','#f07040','#8f2508'], accent:'#5c1503' },
  { id:7,  name:'Tropical Paradise', icon:'🏝️', colors:['#38d1a4','#0f8f6b'], sky:['#c9f7e6','#5fd8b3','#0f8f6b'], accent:'#075c44' },
  { id:8,  name:'Mystic Mountains',  icon:'⛰️', colors:['#8f7fd8','#4d3f96'], sky:['#d9d1f7','#8f7fd8','#3a2e7a'], accent:'#241b52' },
  { id:9,  name:'Cosmic Galaxy',     icon:'🌌', colors:['#5b4fd1','#241b6b'], sky:['#3b2f8f','#1d1655','#0a0729'], accent:'#c99cff' },
  { id:10, name:'Sky Kingdom',       icon:'☁️', colors:['#ffd23e','#e89b17'], sky:['#bfe3ff','#8ec9f7','#5c9fd8'], accent:'#8a5c00' },
];

const BB_LEVELS_PER_STAGE = 100;
const BB_TOTAL_LEVELS = BB_STAGES.length * BB_LEVELS_PER_STAGE; // 1000

// Bubble palette (index = color id)
const BB_COLORS = [
  { name:'red',    base:'#e8322f', dark:'#8f1210', light:'#ff8a80' },
  { name:'blue',   base:'#2f7fe8', dark:'#0f3f8f', light:'#8ec2ff' },
  { name:'green',  base:'#3ec02e', dark:'#1a6b10', light:'#a0f08a' },
  { name:'yellow', base:'#f5c11a', dark:'#9a7208', light:'#ffe98a' },
  { name:'purple', base:'#9b3fd8', dark:'#54187f', light:'#d59aff' },
  { name:'cyan',   base:'#19c3d8', dark:'#0a6c78', light:'#8aeef7' },
  { name:'orange', base:'#f57f17', dark:'#8f4708', light:'#ffc178' },
  { name:'pink',   base:'#f14fa0', dark:'#8f1d57', light:'#ffa8d2' },
];

// Special bubble type ids (stored as negative-ish markers in grid cells)
const SP_BOMB = 100, SP_RAINBOW = 101, SP_STONE = 102;

/* ------ deterministic PRNG (mulberry32) ------ */
function bbRng(seed){
  let a = seed >>> 0;
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Level number (1-based) -> full level definition. */
function bbGetLevelDef(levelNum){
  const stageIdx = Math.floor((levelNum - 1) / BB_LEVELS_PER_STAGE); // 0..9
  const inStage  = ((levelNum - 1) % BB_LEVELS_PER_STAGE) + 1;       // 1..100
  const stage    = BB_STAGES[Math.min(stageIdx, BB_STAGES.length - 1)];
  const rng      = bbRng(levelNum * 7919 + 13);

  // ---- difficulty knobs ----
  const globalT = (levelNum - 1) / (BB_TOTAL_LEVELS - 1); // 0..1 whole game
  const stageT  = (inStage - 1) / (BB_LEVELS_PER_STAGE - 1); // 0..1 in stage

  // colors: 3 at the very start up to 6-7 late game
  let numColors = 3;
  if (levelNum > 5)   numColors = 4;
  if (levelNum > 25)  numColors = 5;
  if (levelNum > 150) numColors = 5 + (inStage > 40 ? 1 : 0);
  if (levelNum > 400) numColors = 6;
  if (levelNum > 800) numColors = 6 + (inStage > 50 ? 1 : 0);
  numColors = Math.min(numColors, BB_COLORS.length);

  // rows of initial bubbles
  let rows = 4 + Math.floor(globalT * 4) + Math.floor(stageT * 3); // 4..11
  rows = Math.min(rows, 11);
  if (levelNum <= 3) rows = 4;

  const cols = 10;

  // pattern selection
  const patterns = ['full','checker','columns','pyramid','arch','diamond','zigzag','islands'];
  let patPool;
  if (levelNum <= 10)      patPool = ['full'];
  else if (levelNum <= 25) patPool = ['full','checker'];
  else if (levelNum <= 50) patPool = ['full','checker','columns','arch'];
  else                     patPool = patterns;
  const pattern = patPool[Math.floor(rng() * patPool.length)];

  // color pool for this level (stable subset)
  const pool = [];
  {
    const idx = [0,1,2,3,4,5,6,7];
    for (let i = idx.length - 1; i > 0; i--){ const j = Math.floor(rng()*(i+1)); [idx[i],idx[j]] = [idx[j],idx[i]]; }
    for (let i = 0; i < numColors; i++) pool.push(idx[i]);
  }

  // ---- build grid ----
  const grid = [];
  const clusterBias = 0.55 + rng()*0.2; // chance to copy a neighbor color = clusters
  for (let r = 0; r < rows; r++){
    const rowLen = cols - (r % 2); // offset rows one shorter
    const row = new Array(rowLen).fill(null);
    for (let c = 0; c < rowLen; c++){
      if (!bbPatternHas(pattern, r, c, rows, rowLen, rng)) continue;
      let color;
      const left = c > 0 ? row[c-1] : null;
      const up   = r > 0 ? (grid[r-1][Math.min(c, grid[r-1].length-1)]) : null;
      const nb   = rng() < 0.5 ? left : up;
      if (nb !== null && nb !== undefined && nb < 100 && rng() < clusterBias) color = nb;
      else color = pool[Math.floor(rng() * pool.length)];
      row[c] = color;
    }
    grid.push(row);
  }

  // ---- special bubbles (introduced progressively) ----
  const specials = [];
  if (levelNum >= 51){
    // stone obstacles (cannot pop by color; removed by bombs / drops)
    const stoneChance = Math.min(0.06, 0.015 + globalT * 0.05);
    if (levelNum >= 76){
      for (let r = 1; r < rows; r++) for (let c = 0; c < grid[r].length; c++){
        if (grid[r][c] !== null && rng() < stoneChance) grid[r][c] = SP_STONE;
      }
    }
    // embedded bomb bubble
    if (inStage % 7 === 0 || rng() < 0.18){
      const rr = 1 + Math.floor(rng()*(rows-1));
      const cc = Math.floor(rng()*grid[rr].length);
      if (grid[rr][cc] !== null) grid[rr][cc] = SP_BOMB;
    }
    // embedded rainbow bubble
    if (levelNum >= 120 && rng() < 0.15){
      const rr = 1 + Math.floor(rng()*(rows-1));
      const cc = Math.floor(rng()*grid[rr].length);
      if (grid[rr][cc] !== null && grid[rr][cc] !== SP_BOMB) grid[rr][cc] = SP_RAINBOW;
    }
  }

  // count bubbles for shot budget
  let count = 0;
  for (const row of grid) for (const cell of row) if (cell !== null) count++;

  // shots: generous early, tighter later
  const generosity = 1.55 - globalT * 0.5 - stageT * 0.12; // ~1.55 .. ~0.93
  let shots = Math.max(12, Math.round(count * generosity * 0.62));
  if (levelNum <= 5) shots = Math.max(shots, count); // very forgiving start

  // star thresholds relative to a base score estimate
  const baseScore = count * 14;
  return {
    levelNum, stage, inStage, grid, cols, rows, pool, shots,
    specialsAllowed: levelNum >= 51,
    stars: { one: Math.round(baseScore*0.55), two: Math.round(baseScore*1.0), three: Math.round(baseScore*1.6) },
  };
}

function bbPatternHas(pattern, r, c, rows, rowLen, rng){
  const mid = (rowLen-1)/2;
  switch(pattern){
    case 'full':     return true;
    case 'checker':  return (r + c) % 3 !== 2;
    case 'columns':  return c % 4 !== 3;
    case 'pyramid':  return Math.abs(c - mid) <= (rows - r) * (rowLen / (rows*1.6));
    case 'arch':     return !(r > rows*0.45 && Math.abs(c - mid) < rowLen*0.22);
    case 'diamond':  return Math.abs(c - mid) <= (r < rows/2 ? r+1.2 : rows - r + 1.2) * (rowLen/(rows*1.3));
    case 'zigzag':   return ((r % 4 < 2) ? c < rowLen*0.75 : c > rowLen*0.25);
    case 'islands':  return (Math.floor(c/3) + Math.floor(r/2)) % 2 === 0 || rng() < 0.25;
    default:         return true;
  }
}

/* Events framework — data driven, expandable */
const BB_EVENTS = [
  { id:'daily',    name:'Daily Challenge',  desc:'One special level every day. Beat it for 50 coins!', icon:'📅', color:['#2f9bff','#125fae'], active:true },
  { id:'rush',     name:'Bubble Rush',      desc:'Pop 300 bubbles today to earn a bomb.',              icon:'🌀', color:['#38d1a4','#0f8f6b'], active:true },
  { id:'frenzy',   name:'Bomb Frenzy',      desc:'Weekend event — bombs recharge twice as fast!',      icon:'💣', color:['#ff7a45','#b33111'], active:false },
  { id:'treasure', name:'Treasure Hunt',    desc:'Find hidden gems in special levels. Coming soon!',   icon:'💎', color:['#9b3fd8','#54187f'], active:false },
  { id:'weekend',  name:'Weekend Challenge',desc:'Extra-hard levels with double rewards. Coming soon!',icon:'🏆', color:['#ffd23e','#e89b17'], active:false },
];
