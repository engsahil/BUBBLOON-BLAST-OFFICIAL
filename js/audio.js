/* ============================================================
   BUBBLOON BLAST — Audio engine
   All audio is generated procedurally with WebAudio (zero
   downloads, zero copyright issues, tiny footprint).
   Music: soft, soothing, generative ambient loop.
   ============================================================ */
'use strict';

const BBAudio = (() => {
  let ctx = null;
  let masterGain, musicGain, sfxGain;
  let musicOn = true, sfxOn = true;
  let musicTimer = null, musicStep = 0;
  let started = false;

  function ensureCtx(){
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      masterGain = ctx.createGain(); masterGain.gain.value = 0.9; masterGain.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.30 : 0; musicGain.connect(masterGain);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxOn ? 0.85 : 0; sfxGain.connect(masterGain);
      return true;
    } catch(e){ return false; }
  }

  function unlock(){
    if (!ensureCtx()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
    if (!started){ started = true; startMusic(); }
  }

  /* ---------------- SFX synthesis helpers ---------------- */
  function tone(freq, dur, { type='sine', vol=0.5, attack=0.005, sweep=0, delay=0 } = {}){
    if (!ctx || !sfxOn) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + sweep), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, { vol=0.3, freq=1000, q=1, delay=0 } = {}){
    if (!ctx || !sfxOn) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random()*2-1) * (1 - i/len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq; f.Q.value=q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0+dur);
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t0); src.stop(t0+dur);
  }

  /* ---------------- Public SFX ---------------- */
  const sfx = {
    button(){ tone(520, .08, {type:'triangle', vol:.35}); tone(780, .1, {type:'sine', vol:.22, delay:.03}); },
    shoot(){ tone(300, .16, {type:'triangle', vol:.4, sweep:340}); noise(.08, {vol:.12, freq:2400}); },
    bounce(){ tone(220, .07, {type:'sine', vol:.25, sweep:60}); },
    attach(){ tone(190, .09, {type:'sine', vol:.3}); noise(.05, {vol:.1, freq:900}); },
    swap(){ tone(600, .09, {type:'triangle', vol:.28, sweep:-260}); tone(340, .1, {type:'triangle', vol:.24, sweep:260, delay:.05}); },
    pop(n){ // n = index within a burst for pitch-up cascades
      const f = 420 + Math.min(n||0, 8) * 55;
      tone(f, .12, {type:'sine', vol:.42, sweep:f*0.7});
      noise(.06, {vol:.15, freq:f*3.2, q:2});
    },
    drop(){ tone(320, .3, {type:'sine', vol:.28, sweep:-220}); },
    combo(){ [523,659,784].forEach((f,i)=>tone(f,.16,{type:'triangle',vol:.3,delay:i*.06})); },
    bigCombo(){ [523,659,784,1047].forEach((f,i)=>tone(f,.2,{type:'triangle',vol:.32,delay:i*.07})); },
    bomb(){ noise(.5,{vol:.55,freq:180,q:.6}); tone(90,.5,{type:'sine',vol:.5,sweep:-50}); noise(.25,{vol:.3,freq:900,delay:.03}); },
    win(){ [523,659,784,1047,1319].forEach((f,i)=>tone(f,.3,{type:'triangle',vol:.3,delay:i*.1})); },
    lose(){ [392,330,262].forEach((f,i)=>tone(f,.35,{type:'sine',vol:.3,delay:i*.16})); },
    star(){ tone(1047,.25,{type:'sine',vol:.3}); tone(1319,.3,{type:'sine',vol:.22,delay:.08}); },
    unlock(){ [440,554,659,880].forEach((f,i)=>tone(f,.18,{type:'triangle',vol:.28,delay:i*.06})); },
    reward(){ [659,784,988,1319].forEach((f,i)=>tone(f,.22,{type:'sine',vol:.28,delay:i*.07})); },
    invalid(){ tone(200,.2,{type:'square',vol:.15}); tone(160,.25,{type:'square',vol:.15,delay:.12}); },
  };

  /* ---------------- Generative soothing music ----------------
     Slow ambient pad + gentle pentatonic pluck melody.
     C-major pentatonic-ish, ~64 BPM feel, seamless (it never ends). */
  const PAD_CHORDS = [
    [130.81,196.00,246.94,329.63],  // Cmaj7-ish
    [110.00,164.81,220.00,329.63],  // Am-ish
    [87.31,174.61,220.00,293.66],   // F-ish
    [98.00,146.83,196.00,293.66],   // G-ish
  ];
  const MELODY = [523.25,587.33,659.25,783.99,880.00,1046.50];

  function padChord(freqs, dur){
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    freqs.forEach((f) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      const fl = ctx.createBiquadFilter(); fl.type='lowpass'; fl.frequency.value = 900;
      o.type = 'sine'; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type='triangle'; o2.frequency.value = f * 2.001;
      const g2 = ctx.createGain(); g2.gain.value = 0.12;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.05, t0 + dur*0.35);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      o.connect(fl); o2.connect(g2); g2.connect(fl); fl.connect(g); g.connect(musicGain);
      o.start(t0); o.stop(t0+dur+0.1); o2.start(t0); o2.stop(t0+dur+0.1);
    });
  }

  function pluck(f, delay){
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.075, t0+0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+1.4);
    o.connect(g); g.connect(musicGain);
    o.start(t0); o.stop(t0+1.5);
  }

  function musicTick(){
    if (!ctx || !musicOn) return;
    const chord = PAD_CHORDS[musicStep % PAD_CHORDS.length];
    padChord(chord, 7.6);
    // 2-4 gentle melody notes per bar, sparse & random but calm
    const notes = 2 + Math.floor(Math.random()*3);
    for (let i = 0; i < notes; i++){
      pluck(MELODY[Math.floor(Math.random()*MELODY.length)], 0.5 + Math.random()*6.2);
    }
    musicStep++;
  }

  function startMusic(){
    if (musicTimer) return;
    musicTick();
    musicTimer = setInterval(musicTick, 7500);
  }

  /* Battery & background: fully suspend audio when the app is not visible.
     No timers schedule work and the AudioContext is suspended while hidden. */
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden){
      if (musicTimer){ clearInterval(musicTimer); musicTimer = null; }
      ctx.suspend().catch(()=>{});
    } else {
      ctx.resume().catch(()=>{});
      if (started && !musicTimer) startMusic();
    }
  });

  /* ---------------- Toggles ---------------- */
  function setMusic(on){
    musicOn = on;
    if (musicGain) musicGain.gain.linearRampToValueAtTime(on ? 0.30 : 0.0, ctx.currentTime + 0.4);
  }
  function setSfx(on){
    sfxOn = on;
    if (sfxGain) sfxGain.gain.value = on ? 0.85 : 0;
  }

  return { unlock, sfx, setMusic, setSfx, get sfxOn(){ return sfxOn; } };
})();
