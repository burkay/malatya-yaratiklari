"use strict";
/* ============================================================
   audio — WebAudio synth: buses, SFX, the melodies (TRACKS) and the
   original 8-bit music voices, ambience, creature cries, footsteps.
   Since v2.5.1 the music is played by the instruments in music.js
   (SONGS); the 8-bit voices here remain for SET.chip.
   Everything is generated in code; nothing is sampled or
   transcribed (see the IP rule in CLAUDE.md).
   Graph:  music voices → BUS.xf (crossfade) → BUS.music ┐
           SFX, cries, footsteps → BUS.sfx ──────────────┼→ BUS.master → limiter → out
           ambience (river, rain, wind, crickets…) → BUS.amb ┘
   ============================================================ */
let AC=null, BUS=null;
const volCurve = (v,ref)=>{ const x=Math.max(0,Math.min(1,v))/ref; return x*x; };  // ref = default slider → gain 1
function ramp(node,val,tc){ const t=AC.currentTime; node.gain.cancelScheduledValues(t); node.gain.setTargetAtTime(val,t,tc); }
function applyVolume(){
  if(!BUS) return;
  ramp(BUS.master, SET.muted?0:1, 0.015);
  ramp(BUS.music, volCurve(SET.music,0.7), 0.03);
  ramp(BUS.sfx,   volCurve(SET.sfx,0.8),   0.03);
  ramp(BUS.amb,   volCurve(SET.sfx,0.8),   0.03);
}
function ensureAudio(){
  if(AC){ if(AC.state==="suspended" && !document.hidden) AC.resume(); return; }
  try{                                             // create once, on a user gesture
    AC=new (window.AudioContext||window.webkitAudioContext)();
    BUS=buildBuses(AC);
    applyVolume();
    ambInit();
    if(AC.resume) AC.resume();
    startSched();                                  // begin background music
  }catch(e){ AC=null; BUS=null; }
}
function buildBuses(ac){
  const lim=ac.createDynamicsCompressor();         // gentle limiter: no clipping when voices stack
  lim.threshold.value=-12; lim.knee.value=8; lim.ratio.value=8;
  lim.attack.value=0.003; lim.release.value=0.2;
  const mk=()=>ac.createGain();
  const b={ master:mk(), music:mk(), sfx:mk(), amb:mk(), xf:mk() };
  b.xf.connect(b.music);
  b.music.connect(b.master); b.sfx.connect(b.master); b.amb.connect(b.master);
  b.master.connect(lim); lim.connect(ac.destination);
  return b;
}
// a background tab should be silent and stop burning the scheduler
document.addEventListener("visibilitychange",()=>{
  if(!AC) return;
  if(document.hidden) AC.suspend(); else AC.resume();
});

/* ---------- one-shot voices ---------- */
// A GainNode sits at 1.0 until its first scheduled event. A source that starts on
// that same instant can leak a sample at full level — a click. Every envelope
// therefore starts from a gain that is already 0.
function quietGain(){ const g=AC.createGain(); g.gain.value=0; return g; }
// delay (s) lets a call place several notes in a row without setTimeout
function tone(freq,dur,type,vol,slideTo,delay,bus){
  if(!AC||SET.muted) return;
  const t=AC.currentTime+(delay||0), o=AC.createOscillator(), g=quietGain();
  o.type=type||"square"; o.frequency.setValueAtTime(freq,t);
  if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo,t+dur);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol||0.05,t+0.012);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(bus||BUS.sfx);
  o.start(t); o.stop(t+dur+0.03);
}
let NOISE=null;
function noiseBuf(){
  if(!NOISE){
    NOISE=AC.createBuffer(1,Math.floor(AC.sampleRate*0.5),AC.sampleRate);
    const d=NOISE.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  return NOISE;
}
// filtered noise burst; f1 (optional) sweeps the filter from fFreq to f1
function noiseHit(start,dur,vol,fType,fFreq,q,f1,bus){
  if(!AC) return;
  const s=AC.createBufferSource(), g=quietGain(), f=AC.createBiquadFilter();
  s.buffer=noiseBuf(); s.loop=dur>0.45;
  f.type=fType; f.frequency.setValueAtTime(fFreq,start); if(q) f.Q.value=q;
  if(f1) f.frequency.exponentialRampToValueAtTime(f1,start+dur);
  g.gain.setValueAtTime(0.0001,start);
  g.gain.exponentialRampToValueAtTime(vol,start+Math.min(0.02,dur*0.3));
  g.gain.exponentialRampToValueAtTime(0.0001,start+dur);
  s.connect(f).connect(g).connect(bus||BUS.sfx);
  s.start(start); s.stop(start+dur+0.02);
}

/* ---------- SFX ---------- */
function sfx(name){
  if(!AC||SET.muted) return;
  const now=AC.currentTime;
  switch(name){
    // menus
    case "select": tone(620,0.07,"square",0.045); break;
    case "confirm":tone(620,0.06,"square",0.045); tone(930,0.09,"square",0.045,0,0.06); break;
    case "cancel": tone(420,0.07,"square",0.04,300); break;
    case "error":  tone(150,0.11,"sawtooth",0.04); tone(128,0.14,"sawtooth",0.04,0,0.1); break;
    case "blip":   tone(900,0.022,"square",0.014); break;        // dialogue typewriter tick
    case "buy":    tone(880,0.05,"square",0.05); tone(1175,0.08,"square",0.05,0,0.06); break;
    // battle
    case "hit":    tone(170,0.10,"square",0.055,90); break;
    case "super":  tone(150,0.17,"sawtooth",0.065,70); noiseHit(now,0.12,0.03,"lowpass",900); break;
    case "weak":   tone(300,0.10,"sine",0.04,250); break;
    case "heal":   tone(520,0.10,"sine",0.05); tone(720,0.13,"sine",0.05,0,0.095); break;
    case "buff":   [392,494,587].forEach((f,i)=>tone(f,0.09,"triangle",0.045,0,i*0.06)); break;
    case "debuff": [587,466,370].forEach((f,i)=>tone(f,0.10,"triangle",0.04,0,i*0.07)); break;
    case "status": tone(440,0.22,"sine",0.04,300); tone(466,0.22,"sine",0.03,318); break;   // an uneasy wobble
    case "faint":  tone(430,0.45,"sawtooth",0.055,70); break;
    case "encounter":
      tone(660,0.09,"square",0.055); tone(440,0.09,"square",0.055,0,0.1); tone(880,0.18,"square",0.06,0,0.21); break;
    case "throw":  tone(680,0.20,"sine",0.05,150); break;       // jar arc
    case "wobble": tone(330,0.06,"square",0.04,260); break;     // jar rattle
    case "caught": [660,880,1175,1320].forEach((f,i)=>tone(f,0.13,"triangle",0.06,0,i*0.1)); break;
    case "level":  [523,659,784,1046].forEach((f,i)=>tone(f,0.13,"triangle",0.055,0,i*0.095)); break;
    case "win":    [523,659,784].forEach((f,i)=>tone(f,0.16,"triangle",0.055,0,i*0.12)); break;
    case "lose":   [400,330,260].forEach((f,i)=>tone(f,0.22,"sawtooth",0.05,0,i*0.15)); break;
  }
}
// what a move sounds like as it is cast (the impact adds hit/super/weak)
function moveSound(move){
  if(!AC||SET.muted) return;
  const now=AC.currentTime, k=move.kind==="damage" ? move.type : move.kind;
  switch(k){
    case "Meyve": for(let i=0;i<3;i++) tone(520+i*90,0.07,"triangle",0.045,760+i*90,i*0.07); break;       // seeds: pop pop pop
    case "Su":    noiseHit(now,0.42,0.05,"bandpass",500,1.2,2600); tone(300,0.3,"sine",0.02,620); break;  // a rising rush
    case "Ateş":  noiseHit(now,0.4,0.05,"lowpass",2200,0.5,300); tone(220,0.36,"sawtooth",0.035,80); break;  // whoosh
    case "Taş":   for(let i=0;i<3;i++){ tone(110-i*8,0.13,"sine",0.07,55,0.18+i*0.09); noiseHit(now+0.18+i*0.09,0.08,0.03,"lowpass",600); } break;
    case "Ruh":   tone(880,0.34,"sine",0.04,400); tone(893,0.34,"sine",0.03,412); break;                     // two voices beating
    case "Yalın": tone(240,0.06,"square",0.03,180); break;
    case "buff":  sfx("buff"); break;
    case "debuff":sfx("debuff"); break;
    case "status":sfx("status"); break;
  }
}
/* A creature's voice, built from what it is: heavier and tougher → lower;
   the type picks the waveform; its name seeds a three-note shape. */
function cry(id, faint){
  if(!AC||SET.muted) return;
  const sp=SPECIES[id]; if(!sp) return;
  let h=0; for(const ch of id) h=(h*31+ch.charCodeAt(0))>>>0;
  const wave={Meyve:"triangle",Su:"sine","Ateş":"sawtooth","Taş":"square",Ruh:"sine"}[sp.types[0]]||"square";
  const base=Math.max(150, 980-(sp.base.hp+sp.base.def)*4.2)/Math.pow(sp.size||1,1.6);
  const R=[1,1.19,1.33,1.5,0.84,0.75], vol=wave==="sine"||wave==="triangle" ? 0.06 : 0.04;
  let t=0;
  for(let i=0;i<3;i++){
    const r=R[(h>>>(i*5))%R.length], f=base*r*(faint?0.72:1), d=(0.07+((h>>>(i*3+2))%5)*0.012)*(faint?1.7:1);
    tone(f, d, wave, vol, faint ? f*0.6 : f*(i===2?1.12:1), t);
    if(sp.types.includes("Ruh")) tone(f*1.012, d, "sine", vol*0.6, 0, t);    // ghostly beating
    t+=d*0.92;
  }
}
// short tunes that step in front of the music for a moment
function jingle(name){
  if(!AC||SET.muted) return;
  const seq = name==="heal" ? [[523,.11],[659,.11],[784,.11],[659,.11],[784,.11],[1046,.3]]
            : name==="evo"  ? [[523,.1],[659,.1],[784,.1],[1046,.14],[988,.1],[1046,.1],[1319,.42]]
            : [];
  let t=0, total=seq.reduce((s,n)=>s+n[1],0);
  ramp(BUS.xf, 0.25, 0.05);                         // duck the music under it
  setTimeout(()=>{ if(AC && !MUS.pending) ramp(BUS.xf, 1, 0.25); }, total*1000+150);
  if(!SET.chip){ jingleNew(seq); return; }           // music.js: saz and zil
  for(const [f,d] of seq){ tone(f,d*1.5,"triangle",0.06,0,t); tone(f*2,d,"square",0.016,0,t); t+=d; }
}
function setMuted(m){
  SET.muted=!!m; applyVolume(); saveSettings();
  if(typeof syncSettingsUi==="function") syncSettingsUi();
}

/* ============================================================
   MUSIC — ORIGINAL chiptune (composed here, never transcribed)
   A track: { bpm, lead, bass } in eighth-note steps (0 = rest).
     B:[[bassRoot,"M"|"m"],…] chords for a contrasting section; the engine
        builds its melody from chord tones, so it is always consonant.
     The loop is A A B A. A third voice (octave/fifth pulses) and a drum
     kit are added by the engine.
     bar: steps per bar (8; the 9/8 track uses 9) · drums: {kick,snare,hat}
     pluck: bağlama-like plucked lead · nodrum / plain: keep it bare.
   ============================================================ */
const MV=0.038;                                    // music voice volume (under SFX)
let MUS={timer:null,next:0,step:0,track:"world",pending:null,xfTimer:null}, HAT=null;
const midi = m => 440*Math.pow(2,(m-69)/12);       // fractions are fine: 70.5 = a quarter-tone
function mnote(freq,start,dur,type,vol){
  const o=AC.createOscillator(), g=quietGain();
  o.type=type; o.frequency.setValueAtTime(freq,start);
  g.gain.setValueAtTime(0.0001,start);
  g.gain.exponentialRampToValueAtTime(vol,start+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,start+dur);
  o.connect(g).connect(BUS.xf);
  o.start(start); o.stop(start+dur+0.02);
}
// plucked double string: two slightly detuned saws through a closing filter
function pluck(freq,start,dur,vol){
  const g=quietGain(), f=AC.createBiquadFilter();
  f.type="lowpass"; f.Q.value=2.5;
  f.frequency.setValueAtTime(Math.min(6000,freq*7),start);
  f.frequency.exponentialRampToValueAtTime(Math.max(300,freq*1.3),start+dur*0.7);
  g.gain.setValueAtTime(0.0001,start);
  g.gain.exponentialRampToValueAtTime(vol,start+0.004);
  g.gain.exponentialRampToValueAtTime(0.0001,start+dur);
  for(const det of [0,9]){ const o=AC.createOscillator(); o.type="sawtooth";
    o.frequency.setValueAtTime(freq,start); o.detune.value=det; o.connect(f); o.start(start); o.stop(start+dur+0.02); }
  f.connect(g).connect(BUS.xf);
}
// blown reed (ney / kaval colour): a soft-attack triangle with a little vibrato and a breath of noise
function flute(freq,start,dur,vol){
  const g=quietGain(), o=AC.createOscillator(), l=AC.createOscillator(), lg=AC.createGain();
  o.type="triangle"; o.frequency.setValueAtTime(freq,start);
  l.frequency.value=5.5; lg.gain.value=freq*0.006; l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0.0001,start);
  g.gain.exponentialRampToValueAtTime(vol,start+0.045);
  g.gain.setValueAtTime(vol,start+dur*0.65);
  g.gain.exponentialRampToValueAtTime(0.0001,start+dur);
  o.connect(g).connect(BUS.xf);
  o.start(start); o.stop(start+dur+0.02); l.start(start); l.stop(start+dur+0.02);
  const s=AC.createBufferSource(), f=AC.createBiquadFilter(), bg=quietGain();   // the breath at the start of the note
  s.buffer=noiseBuf(); f.type="bandpass"; f.frequency.value=Math.min(8000,freq*2); f.Q.value=3;
  bg.gain.setValueAtTime(0.0001,start); bg.gain.exponentialRampToValueAtTime(vol*0.5,start+0.02);
  bg.gain.exponentialRampToValueAtTime(0.0001,start+Math.min(dur,0.16));
  s.connect(f).connect(bg).connect(BUS.xf); s.start(start); s.stop(start+Math.min(dur,0.16)+0.02);
}
function hat(start,vol){
  if(!HAT || HAT.sampleRate!==AC.sampleRate){
    HAT=AC.createBuffer(1,Math.floor(AC.sampleRate*0.2),AC.sampleRate);
    const d=HAT.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  const s=AC.createBufferSource(), g=quietGain(), f=AC.createBiquadFilter();
  s.buffer=HAT; f.type="highpass"; f.frequency.value=7000;
  g.gain.setValueAtTime(vol,start); g.gain.exponentialRampToValueAtTime(0.0001,start+0.05);
  s.connect(f).connect(g).connect(BUS.xf);
  s.start(start); s.stop(start+0.07);
}
function kick(start,vol){                           // "düm"
  const o=AC.createOscillator(), g=quietGain();
  o.type="sine"; o.frequency.setValueAtTime(150,start); o.frequency.exponentialRampToValueAtTime(46,start+0.11);
  g.gain.setValueAtTime(vol,start); g.gain.exponentialRampToValueAtTime(0.0001,start+0.16);
  o.connect(g).connect(BUS.xf); o.start(start); o.stop(start+0.18);
}
function snare(start,vol){                          // "tek"
  if(!HAT) hat(start,0.0001);
  const s=AC.createBufferSource(), g=quietGain(), f=AC.createBiquadFilter();
  s.buffer=HAT; f.type="bandpass"; f.frequency.value=1900; f.Q.value=0.8;
  g.gain.setValueAtTime(vol,start); g.gain.exponentialRampToValueAtTime(0.0001,start+0.1);
  s.connect(f).connect(g).connect(BUS.xf); s.start(start); s.stop(start+0.12);
}

/* Overworld/village themes: upbeat, bouncy, major-key chiptune — fast,
   syncopated, bright square lead + oom-pah triangle bass. The A sections
   below are the original v1.4 melodies, untouched. */
const TRACKS={
  // main village — perky town march
  world:{ bpm:168, lead:[
    72,72, 0,76,  0,79, 0,76, 74,74, 0,77,  0,79, 0,77,
    81, 0,79,77, 76, 0,74, 0, 72,76,79,76, 74,72, 0, 0],
    bass:[
    48,52,55,52, 48,52,55,52, 43,47,50,47, 43,47,50,47,
    41,45,48,45, 41,45,48,45, 43,50,43,50, 48, 0, 0, 0],
    B:[[45,"m"],[41,"M"],[48,"M"],[43,"M"]] },
  battle:{ bpm:154, lead:[
    69,76,81,79, 76,77,76,74, 72,74,76,72, 69, 0,69,71,
    72,76,81,80, 81,76,72,69, 71,74,77,76, 74,72,71, 0],
    bass:[
    45,45,45,45, 41,41,41,41, 43,43,43,43, 40,40,40,40,
    45,45,45,45, 41,41,41,41, 40,40,40,40, 45,45,45,45],
    B:[[41,"M"],[43,"M"],[45,"m"],[40,"M"]], drive:true },
  // bright, rising — plays on the result screen after a win
  victory:{ bpm:132, plain:true, drums:{kick:[0,4],snare:[],hat:"even"}, lead:[
    72,76,79,84, 83,84, 0, 0, 81,84,79,81, 76,72, 0, 0],
    bass:[
    48,48,53,53, 55,55,55,55, 57,57,52,52, 55,55,48,48] },
  // short, descending, minor — plays on the result screen after a loss
  defeat:{ bpm:74, plain:true, nodrum:true, lead:[
    69, 0,67, 0, 65, 0,64, 0, 62, 0,60, 0, 64,62,60, 0],
    bass:[
    45, 0, 0, 0, 41, 0, 0, 0, 40, 0, 0, 0, 45, 0, 0, 0] },
  // ---- per-area themes ----
  // Tohma Kanyonu (classic): lively flowing G-major runs
  kanyon:{ bpm:155, lead:[
    67, 0,71,74,  0,74,71, 0, 69, 0,72,74,  0,74,72, 0,
    71, 0,74,79,  0,77,76, 0, 74,72,71,69, 67, 0, 0, 0],
    bass:[
    43, 0,50, 0, 43, 0,50, 0, 47, 0,54, 0, 47, 0,54, 0,
    45, 0,52, 0, 45, 0,52, 0, 43, 0,50, 0, 43, 0, 0, 0],
    B:[[40,"m"],[48,"M"],[43,"M"],[50,"M"]] },
  /* Tohma Kanyonu, Anatolian-tint arrangement — the first one, tried on its own and
     approved; the other villages' versions follow below. 9/8 aksak (2+2+2+3),
     Hüseyni colour on A — the B is a quarter-tone flat (70.5) — plucked lead
     over an A–E drone, düm on 1 and the long beat, tek between. Original. */
  kanyon_a:{ bpm:150, bar:9, pluck:true, plain:true,
    drums:{kick:[0,6],snare:[2,4,8],hat:"none"},
    form:["A","A","B","A"],
    lead:[
    76,76, 74,76, 78,76, 74,72,70.5,
    72,74, 76,74, 72,70.5, 69, 0,69,
    81,79, 78,76, 79,78, 76,74,72,
    74,72, 70.5,72, 74,72, 70.5,69, 0],
    bass:[
    45, 0,52, 0, 45, 0,52, 0,52,
    45, 0,52, 0, 45, 0,52, 0,45,
    43, 0,50, 0, 43, 0,50, 0,50,
    45, 0,52, 0, 45, 0,52, 0,45],
    leadB:[
    76,76, 79,78, 76,74, 76, 0,76,
    78,76, 74,72, 74,76, 74,72,70.5,
    72,70.5, 69,70.5, 72,74, 76,74,72,
    70.5,72, 70.5,69, 67,69, 69, 0, 0],
    bassB:[
    45, 0,52, 0, 45, 0,52, 0,52,
    50, 0,57, 0, 50, 0,57, 0,50,
    45, 0,52, 0, 45, 0,52, 0,52,
    43, 0,50, 0, 45, 0,52, 0,45] },
  // Nemrut Tepeleri: punchy, driving
  nemrut:{ bpm:165, lead:[
    69, 0,69,72,  0,71,69, 0, 67, 0,69,71, 69, 0, 0, 0],
    bass:[
    45, 0,45, 0, 41, 0,41, 0, 40, 0,40, 0, 45, 0, 0, 0],
    B:[[50,"m"],[45,"m"],[40,"M"],[45,"m"]] },
  // Aslantepe Höyüğü: bouncy modal
  aslantepe:{ bpm:158, lead:[
    72, 0,76,72, 74, 0,71, 0, 72,76,79,76, 74,72, 0, 0],
    bass:[
    45, 0,52, 0, 41, 0,48, 0, 45, 0,52, 0, 43, 0, 0, 0],
    B:[[41,"M"],[43,"M"],[45,"m"],[45,"m"]] },
  // ---- per-weather themes ----
  // Beydağı (kar): playful icy bounce
  kar:{ bpm:162, lead:[
    84, 0,79, 0, 81,79,76, 0, 77, 0,79, 0, 76, 0, 0, 0],
    bass:[
    48, 0,55, 0, 48, 0,55, 0, 43, 0,50, 0, 48, 0, 0, 0],
    B:[[41,"M"],[48,"M"],[43,"M"],[48,"M"]] },
  // Sürgü (yağmur): splashy, lively
  yagmur:{ bpm:158, lead:[
    71, 0,74,76,  0,76,74, 0, 72, 0,74,76,  0,77,76, 0,
    79, 0,76,74,  0,72,71, 0, 72,74,76,79, 76, 0, 0, 0],
    bass:[
    43, 0,50, 0, 43, 0,50, 0, 45, 0,52, 0, 45, 0,52, 0,
    41, 0,48, 0, 41, 0,48, 0, 43, 0,50, 0, 43, 0, 0, 0],
    B:[[48,"M"],[50,"M"],[40,"m"],[43,"M"]] },
  // Günova (güneş): sunny happy bounce
  gunes:{ bpm:166, lead:[
    72, 0,77,76,  0,77,79, 0, 81, 0,79,77,  0,76,77, 0,
    79, 0,81,84,  0,81,79, 0, 77,76,74,72, 72, 0, 0, 0],
    bass:[
    41, 0,48, 0, 41, 0,48, 0, 48, 0,55, 0, 48, 0,55, 0,
    43, 0,50, 0, 43, 0,50, 0, 41, 0,48, 0, 41, 0, 0, 0],
    B:[[46,"M"],[41,"M"],[48,"M"],[41,"M"]] },
  // Rüzgârtepe (rüzgâr): quick airy hop
  ruzgar:{ bpm:170, lead:[
    76, 0,81,79,  0,79,76, 0, 77, 0,79,81, 79, 0, 0, 0],
    bass:[
    45, 0,52, 0, 41, 0,48, 0, 43, 0,50, 0, 45, 0, 0, 0],
    B:[[41,"M"],[48,"M"],[43,"M"],[45,"m"]] },
};
// variants of an existing theme: transposed and re-paced, so each kind of
// fight is recognisable without a new melody
function variant(base,tr,o){
  const t=TRACKS[base], sh=a=>a.map(n=>n?n+tr:0);
  return Object.assign({ lead:sh(t.lead), bass:sh(t.bass), B:t.B && t.B.map(([r,q])=>[r+tr,q]) }, o);
}
TRACKS.title  = variant("world",  0, {bpm:126, soft:true, drums:{kick:[0,4],snare:[],hat:"even"}});
TRACKS.trainer= variant("battle", 2, {bpm:162, drive:true});
TRACKS.rival  = variant("battle", 5, {bpm:170, drive:true});
TRACKS.boss   = variant("battle",-3, {bpm:146, drive:true, heavy:true});
TRACKS.final  = variant("battle", 3, {bpm:176, drive:true, heavy:true});     // the Defineci leader
TRACKS.legend = variant("battle",-5, {bpm:134, drive:true, heavy:true});     // Battalruh
TRACKS.saray  = variant("aslantepe",-5, {bpm:116, soft:true, drums:{kick:[0],snare:[],hat:"none"}});   // the palace under the mound

/* ============================================================
   ANATOLIAN-TINT ARRANGEMENTS (SET.anadolu) — one per village.
   The player approved the Tohma trial (kanyon_a above), so every
   village has an "<id>_a" theme: an aksak metre, a makam colour
   (quarter-tones where the makam has them), a plucked or blown
   lead over a tonic–fifth drone, düm/tek drums. All original.
   Melodies are written in scale degrees so the makam stays visible:
     1..7 degrees, 8 = the octave, ' = an octave up, , = an octave
     down, - = the note before rings on (silence in the 8-bit voices),
     . = a real rest (-1; only the instrument engine in music.js reads
     it); | only separates the beat groups for the eye.
   ============================================================ */
function mel(sc, s){
  return s.split(/\s+/).filter(x=>x && x!=="|").map(tok=>{
    if(tok==="-") return 0;
    if(tok===".") return -1;
    const d=+tok[0];
    let n = d===8 ? sc[0]+12 : sc[d-1];
    for(const ch of tok.slice(1)) n += ch==="'" ? 12 : ch==="," ? -12 : 0;
    return n;
  });
}
const low = sc=>sc.map(n=>n-24);                    // the same makam two octaves down, for the drone
const bars = (...b)=>b.join(" ");
(()=>{
  const A="A", B="B", form=[A,A,B,A];
  // ---- Battalgazi: Rast on G, 7/8 (3+2+2) — bright, a little festive ----
  let sc=[67,69,70.5,72,74,76,78], dr=low(sc);
  TRACKS.world_a={ bpm:160, bar:7, pluck:true, plain:true, form, drums:{kick:[0],snare:[3,5],hat:"none"},
    lead:mel(sc, bars("1 2 3 | 4 3 | 2 1", "2 3 4 | 5 5 | 4 3", "5 6 5 | 4 3 | 4 5", "4 3 2 | 1 - | 1 -")),
    bass:mel(dr, bars("1 - - | 5 - | 1 -", "1 - - | 5 - | 1 -", "5 - - | 5 - | 5 -", "1 - - | 5 - | 1 -")),
    leadB:mel(sc, bars("5 5 6 | 7 8 | 7 6", "5 6 7 | 8 - | 8 7", "6 5 4 | 5 4 | 3 2", "3 2 1 | 2 1 | 1 -")),
    bassB:mel(dr, bars("5 - - | 5 - | 5 -", "1 - - | 5 - | 1 -", "4 - - | 8 - | 4 -", "1 - - | 5 - | 1 -")) };
  // ---- Köz: Hicaz on A, 5/8 (2+3) — the augmented second gives it heat ----
  sc=[69,70,73,74,76,77,79]; dr=low(sc);
  TRACKS.nemrut_a={ bpm:170, bar:5, pluck:true, plain:true, form, drums:{kick:[0],snare:[2,4],hat:"none"},
    lead:mel(sc, bars("1 1 | 2 3 2", "1 - | 1 2 3", "4 4 | 3 2 3", "2 1 | 1 - -",
                      "5 5 | 6 5 4", "5 - | 4 3 2", "3 4 | 3 2 1", "2 1 | 1 - -")),
    bass:mel(dr, bars("1 - | 5 - -", "1 - | 5 - -", "4 - | 4 - -", "1 - | 5 - -",
                      "5 - | 5 - -", "5 - | 5 - -", "1 - | 5 - -", "1 - | 1 - -")),
    leadB:mel(sc, bars("5 5 | 6 7 8", "8 - | 7 6 5", "6 6 | 5 4 5", "5 - | 5 - -",
                       "8 7 | 6 5 6", "5 4 | 3 4 3", "2 3 | 2 1 2", "1 - | 1 - -")),
    bassB:mel(dr, bars("5 - | 5 - -", "5 - | 5 - -", "4 - | 4 - -", "5 - | 5 - -",
                       "1 - | 5 - -", "4 - | 4 - -", "1 - | 5 - -", "1 - | 1 - -")) };
  // ---- Höyük: Uşşak on A, 10/8 curcuna (3+2+2+3) — the region's own limp ----
  sc=[69,70.5,72,74,76,77,79]; dr=low(sc);
  TRACKS.aslantepe_a={ bpm:150, bar:10, pluck:true, plain:true, form, drums:{kick:[0,5],snare:[3,7,9],hat:"none"},
    lead:mel(sc, bars("1 2 3 | 4 4 | 3 2 | 3 2 1", "3 4 5 | 4 3 | 4 3 | 2 1 -",
                      "4 5 6 | 5 4 | 5 4 | 3 4 3", "2 3 2 | 1 7, | 1 2 | 1 - -")),
    bass:mel(dr, bars("1 - - | 5 - | 1 - | 5 - -", "1 - - | 5 - | 1 - | 5 - -",
                      "4 - - | 8 - | 4 - | 8 - -", "1 - - | 5 - | 1 - | 1 - -")),
    leadB:mel(sc, bars("5 5 6 | 7 8 | 7 6 | 5 6 5", "4 5 6 | 5 4 | 3 4 | 5 - 5",
                       "6 5 4 | 5 4 | 3 2 | 3 4 3", "2 3 2 | 1 7, | 1 2 | 1 - -")),
    bassB:mel(dr, bars("5 - - | 5 - | 5 - | 5 - -", "4 - - | 8 - | 4 - | 5 - -",
                       "4 - - | 8 - | 1 - | 5 - -", "1 - - | 5 - | 1 - | 1 - -")) };
  // ---- Beydağı: Hüseyni on B, 7/8 (2+2+3) — high and glinting ----
  sc=[71,72.5,74,76,78,80,81]; dr=low(sc);
  TRACKS.kar_a={ bpm:156, bar:7, pluck:true, plain:true, form, drums:{kick:[0],snare:[2,4],hat:"none"},
    lead:mel(sc, bars("5 5 | 4 5 | 6 5 4", "3 4 | 5 4 | 3 2 1", "2 3 | 4 3 | 2 3 2", "1 - | 1 2 | 1 - -",
                      "5 6 | 7 8 | 7 6 5", "6 5 | 4 5 | 4 3 2", "3 2 | 1 2 | 3 4 3", "2 1 | 1 - | 1 - -")),
    bass:mel(dr, bars("1 - | 5 - | 1 - -", "1 - | 5 - | 1 - -", "4 - | 8 - | 4 - -", "1 - | 5 - | 1 - -",
                      "5 - | 5 - | 5 - -", "5 - | 5 - | 5 - -", "1 - | 5 - | 1 - -", "1 - | 5 - | 1 - -")),
    leadB:mel(sc, bars("8 8 | 7 8 | 7 6 5", "6 7 | 8 7 | 6 5 4", "5 4 | 3 4 | 5 6 5", "4 3 | 2 3 | 2 - -",
                       "3 3 | 4 5 | 4 3 2", "3 4 | 5 4 | 3 2 1", "2 1 | 7, 1 | 2 3 2", "1 - | 1 - | 1 - -")),
    bassB:mel(dr, bars("1 - | 5 - | 1 - -", "4 - | 8 - | 4 - -", "1 - | 5 - | 1 - -", "5 - | 5 - | 5 - -",
                       "1 - | 5 - | 1 - -", "4 - | 8 - | 4 - -", "5 - | 5 - | 5 - -", "1 - | 5 - | 1 - -")) };
  // ---- Sürgü: Kürdi on D, 6/8 (3+3) — it falls like the rain it lives under ----
  sc=[74,75,77,79,81,82,84]; dr=low(sc);
  TRACKS.yagmur_a={ bpm:150, bar:6, pluck:true, plain:true, form, drums:{kick:[0],snare:[3],hat:"even"},
    lead:mel(sc, bars("5 4 3 | 4 3 2", "3 2 1 | 2 1 -", "1 2 3 | 4 5 4", "3 2 3 | 1 - -",
                      "5 5 6 | 5 4 3", "4 4 5 | 4 3 2", "3 2 1 | 7, 1 2", "1 - - | 1 - -")),
    bass:mel(dr, bars("1 - - | 5 - -", "1 - - | 5 - -", "4 - - | 8 - -", "1 - - | 5 - -",
                      "4 - - | 8 - -", "7, - - | 4 - -", "1 - - | 5 - -", "1 - - | 1 - -")),
    leadB:mel(sc, bars("8 7 6 | 5 6 5", "4 5 6 | 5 - 5", "6 5 4 | 3 4 3", "2 3 4 | 3 - -",
                       "5 4 3 | 2 3 2", "1 2 3 | 2 1 7,", "1 2 1 | 7, 6, 7,", "1 - - | 1 - -")),
    bassB:mel(dr, bars("1 - - | 5 - -", "4 - - | 8 - -", "4 - - | 8 - -", "7, - - | 4 - -",
                       "1 - - | 5 - -", "1 - - | 5 - -", "5 - - | 5 - -", "1 - - | 1 - -")) };
  // ---- Günova: Mahur on G, a quick halay — the sunniest of them ----
  sc=[67,69,71,72,74,76,78]; dr=low(sc);
  TRACKS.gunes_a={ bpm:172, bar:8, pluck:true, plain:true, form, drums:{kick:[0,4,5],snare:[2,6,7],hat:"none"},
    lead:mel(sc, bars("1 1 3 5 | 5 6 5 3", "4 4 6 5 | 4 3 2 -", "3 3 5 8 | 8 7 6 5", "6 5 4 3 | 2 1 1 -")),
    bass:mel(dr, bars("1 - 5 - | 1 - 5 -", "4 - 8 - | 4 - 8 -", "1 - 5 - | 1 - 5 -", "5 - 5 - | 1 - 1 -")),
    leadB:mel(sc, bars("8 8 7 6 | 5 6 7 8", "8 2' 8 7 | 6 5 6 -", "5 5 6 7 | 8 7 6 5", "4 3 2 3 | 1 - 1 -")),
    bassB:mel(dr, bars("1 - 5 - | 1 - 5 -", "5 - 2' - | 5 - 2' -", "4 - 8 - | 1 - 5 -", "5 - 5 - | 1 - 1 -")) };
  // ---- Rüzgârtepe: Hüseyni on A, 5/8 (3+2), a blown reed instead of strings ----
  sc=[69,70.5,72,74,76,78,79]; dr=low(sc);
  TRACKS.ruzgar_a={ bpm:160, bar:5, flute:true, plain:true, form, drums:{kick:[0],snare:[3],hat:"none"},
    lead:mel(sc, bars("5 6 5 | 4 5", "6 5 4 | 3 4", "5 4 3 | 2 3", "2 1 - | 1 -",
                      "3 4 5 | 6 7", "8 7 6 | 5 6", "5 4 3 | 2 1", "2 1 - | 1 -")),
    bass:mel(dr, bars("1 - - | 5 -", "1 - - | 5 -", "4 - - | 8 -", "1 - - | 5 -",
                      "1 - - | 5 -", "5 - - | 5 -", "1 - - | 5 -", "1 - - | 1 -")),
    leadB:mel(sc, bars("8 8 7 | 8 2'", "8 7 6 | 7 6", "5 6 7 | 6 5", "4 5 - | 5 -",
                       "6 5 4 | 5 4", "3 4 5 | 4 3", "2 3 2 | 1 7,", "1 - - | 1 -")),
    bassB:mel(dr, bars("1 - - | 5 -", "5 - - | 5 -", "5 - - | 5 -", "4 - - | 8 -",
                       "4 - - | 8 -", "1 - - | 5 -", "5 - - | 5 -", "1 - - | 1 -")) };
})();

const B_TPL=[[5,0,3,1, 0,3,5,0],[1,3,5,8, 5,3,1,0],[8,0,5,3, 5,0,3,1],[5,5,0,8, 5,0,3,0]];
// Flatten a track into the steps of its whole form (cached): lead, bass and
// the bar's root (for the third voice).
function fullTrack(tk){
  if(tk._f) return tk._f;
  const bar=tk.bar||8;
  let A={lead:tk.lead, bass:tk.bass};
  if(!tk.form && A.lead.length===16) A={lead:A.lead.concat(A.lead), bass:A.bass.concat(A.bass)};   // 2-bar tunes repeat
  let Bs=null;
  if(tk.leadB) Bs={lead:tk.leadB, bass:tk.bassB};
  else if(tk.B){                                    // build B from chord tones
    Bs={lead:[], bass:[]};
    tk.B.forEach(([r,q],i)=>{
      const tones={1:0, 3:q==="m"?3:4, 5:7, 8:12}, top=r+24+(r+24<66?12:0);
      for(const d of B_TPL[i%B_TPL.length]) Bs.lead.push(d ? top+tones[d] : 0);
      Bs.bass.push(r,0,r+7,0, r,0,r+7,0);
    });
  }
  const form = Bs ? (tk.form||["A","A","B","A"]) : ["A"];
  const lead=[], bass=[];
  for(const s of form){ const sec=s==="B"?Bs:A; lead.push(...sec.lead); bass.push(...sec.bass); }
  const root=bass.map((_,i)=>{ const b0=i-(i%bar); for(let j=b0;j<b0+bar && j<bass.length;j++) if(bass[j]) return bass[j]; return 0; });
  return tk._f={lead, bass, root, bar};
}
const DRUM8={kick:[0,4], snare:[2,6], hat:"even"};
/* One step of music at time t. env.night softens a village theme (triangle
   lead, no snare, no third voice); env.tense tightens a fight when the
   player's creature is nearly down (busier hats, a ping on each bar). */
function schedStep(tk,i,t,sd,env){
  const F=fullTrack(tk), k=i%F.lead.length, L=F.lead[k], B=F.bass[k], pos=k%F.bar;
  const soft=env.night||tk.soft, lv=MV*(soft?0.72:1);
  if(L){
    if(tk.pluck){ pluck(midi(L),t,sd*1.9,lv*0.85); mnote(midi(L+12),t,sd*0.45,"square",lv*0.18); }   // string + a chip sparkle
    else if(tk.flute){ flute(midi(L),t,sd*1.75,lv*0.6); mnote(midi(L+12),t,sd*0.4,"square",lv*0.12); }   // sustained, so much quieter per note
    else mnote(midi(L),t,sd*0.92, soft?"triangle":(tk.wave||"square"), lv);
  }
  if(B) mnote(midi(B),t,sd*0.95,"triangle",MV*1.15);
  if(!tk.plain && !soft && pos%2===1 && F.root[k])                       // third voice: octave / fifth pulses
    mnote(midi(F.root[k]+(pos%4===1?12:19)),t,sd*0.5,"square",MV*0.3);
  if(tk.nodrum) return;
  const D=tk.drums||DRUM8;
  if(D.kick.includes(pos) || (tk.heavy && pos%2===0)) kick(t, MV*(tk.heavy?2.6:2.1));
  if(!env.night && D.snare.includes(pos)) snare(t, MV*0.85);
  if(D.hat!=="none" && (D.hat==="all" || pos%2===0 || tk.drive || env.tense)) hat(t, env.night?0.006:0.011);
  if(env.tense && pos===0) mnote(1318,t,sd*0.6,"sine",MV*0.55);          // low-health ping
}
const VILLAGE=new Set(["world","kanyon","nemrut","aslantepe","kar","yagmur","gunes","ruzgar"]);
// the arrangement actually played: a village's Anatolian version when the setting is on
function playingTrack(){ const a=MUS.track+"_a"; return SET.anadolu && TRACKS[a] ? a : MUS.track; }
// what is played for a track name: the arranged song (music.js) unless the 8-bit voices are chosen
const songFor = name => (!SET.chip && SONGS[name]) || null;
function musicEnv(name){
  const p=G.player, T=songFor(name)||TRACKS[name];
  return { night: VILLAGE.has(name.replace(/_a$/,"")) && NIGHT>0.6,
           tense: G.screen==="battle" && !!T.drive && !!p && p.hp>0 && p.hp/p.maxHp<0.25 };
}
function startSched(){
  if(MUS.timer || !AC) return;
  MUS.next=AC.currentTime+0.06; MUS.step=0;
  MUS.timer=setInterval(()=>{
    if(!AC) return;
    const name=playingTrack(), song=songFor(name), tk=song||TRACKS[name]; if(!tk) return;
    if(SET.muted){ MUS.next=AC.currentTime+0.06; return; }  // silent but stay in sync
    const key=name+(song?"+":"");
    if(MUS.playing!==key){ MUS.playing=key; MUS.step=0; }    // e.g. a music setting was flipped
    const env=musicEnv(name);
    const sd=60/tk.bpm/2/(env.tense?1.1:1)/(env.night?0.88:1);   // eighth-note duration
    while(MUS.next < AC.currentTime+0.14){
      if(song) songStep(song, MUS.step, MUS.next, sd, env);      // music.js
      else schedStep(tk, MUS.step, MUS.next, sd, env);
      MUS.step++; MUS.next+=sd;
    }
  },25);
}
// Track change = short crossfade: duck BUS.xf, swap the track, bring it back.
function setMusic(name){
  if(!name || !TRACKS[name]) return;
  if((MUS.pending||MUS.track)===name){ if(AC) startSched(); return; }
  if(!AC){ MUS.track=name; return; }
  startSched();
  clearTimeout(MUS.xfTimer);
  if(name===MUS.track){ MUS.pending=null; ramp(BUS.xf,1,0.08); return; }  // flipped back before the swap
  MUS.pending=name;
  ramp(BUS.xf,0,0.05);
  MUS.xfTimer=setTimeout(()=>{
    MUS.track=MUS.pending||MUS.track; MUS.pending=null;
    MUS.step=0; MUS.next=AC.currentTime+0.05;
    ramp(BUS.xf,1,0.08);
  },200);
}

/* ============================================================
   AMBIENCE — the sound of where you are. Three looping beds of
   filtered noise (water, rain, wind) whose levels follow the
   village's climate, plus one-shot life: crickets at night,
   birds by day, embers crackling in Köz.
   ============================================================ */
const AMB={ on:false, bed:{}, t:0, cricket:1, bird:3, crack:0.4 };
function ambInit(){
  const len=Math.floor(AC.sampleRate*2), buf=AC.createBuffer(1,len,AC.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
  const mk=(type,freq,q)=>{ const s=AC.createBufferSource(); s.buffer=buf; s.loop=true;
    const f=AC.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q;
    const g=AC.createGain(); g.gain.value=0;
    s.connect(f).connect(g).connect(BUS.amb); s.start();
    return {f,g}; };
  AMB.bed.water=mk("bandpass",520,0.6);
  AMB.bed.rain =mk("highpass",2600,0.3);
  AMB.bed.wind =mk("bandpass",380,1.4);
  const lfo=AC.createOscillator(), lg=AC.createGain();            // gusts: the wind's pitch wanders
  lfo.frequency.value=0.11; lg.gain.value=170; lfo.connect(lg).connect(AMB.bed.wind.f.frequency); lfo.start();
  AMB.on=true;
}
function ambTargets(){
  const z={water:0,rain:0,wind:0}, a=AREAS[AREA];
  if(!a || !(G.screen==="world"||G.screen==="battle")) return z;
  const c=AREAS[a.parent||AREA].climate;
  // levels measured with an offline render: music ≈ 0.02 RMS, these beds ≈ 0.003–0.007
  const T={ kanyon:{water:.026}, yagmurli:{rain:.0075,water:.008}, ruzgarli:{wind:.04}, karli:{wind:.028},
            bozkir:{wind:.018}, sicak:{wind:.008}, iliman:{water:.012}, volkanik:{wind:.01} }[c]||{};
  const k=a.interior ? 0.2 : G.screen==="battle" ? 0.5 : 1;         // muffled indoors, lower in a fight
  for(const n in z) z[n]=(T[n]||0)*k;
  return z;
}
// called every frame from the main loop
function updateAmbience(dt){
  if(!AC || !AMB.on) return;
  AMB.t-=dt;
  if(AMB.t<=0){ AMB.t=0.4; const T=ambTargets();
    for(const n in T) AMB.bed[n].g.gain.setTargetAtTime(T[n], AC.currentTime, 0.5); }
  const a=AREAS[AREA];
  if(SET.muted || G.screen!=="world" || !a || a.interior) return;
  const c=a.climate, now=AC.currentTime;
  if(NIGHT>0.6 && c!=="karli"){                                     // crickets
    AMB.cricket-=dt;
    if(AMB.cricket<=0){ AMB.cricket=1.1+Math.random()*2.6;
      const f=3900+Math.random()*500;
      for(let i=0;i<3;i++) tone(f,0.035,"sine",0.012,0,i*0.07,BUS.amb); }
  }
  if(NIGHT<0.2 && (c==="iliman"||c==="kanyon"||c==="ruzgarli"||c==="sicak")){   // birds
    AMB.bird-=dt;
    if(AMB.bird<=0){ AMB.bird=3.5+Math.random()*6.5;
      const f=1900+Math.random()*900, n=2+Math.floor(Math.random()*3);
      for(let i=0;i<n;i++) tone(f*(1+i*0.06),0.07,"sine",0.014,f*1.35,i*0.11,BUS.amb); }
  }
  if(c==="volkanik"){                                               // embers
    AMB.crack-=dt;
    if(AMB.crack<=0){ AMB.crack=0.12+Math.random()*0.55;
      noiseHit(now+0.02,0.03,0.012+Math.random()*0.012,"bandpass",1800+Math.random()*2200,2,0,BUS.amb); }
  }
}

/* ---- footsteps: synthesized, different per terrain ---- */
// each walkable tile gets its own footstep voice
function footstep(tile){
  if(!AC||SET.muted) return;
  // schedule a hair ahead — starting an envelope/source exactly at
  // currentTime gets clamped into the past → audible click/crackle
  const t=AC.currentTime+0.03, r=0.9+Math.random()*0.2;  // slight natural variation
  switch(tile){
    case T_TALL:                                         // bushy swish through grass
      noiseHit(t,      0.090, 0.030, "highpass", 1700*r);
      noiseHit(t+0.03, 0.060, 0.020, "highpass", 2600*r);
      break;
    case T_PATH: case T_GATE:                            // firm packed-dirt tap
      noiseHit(t, 0.035, 0.060, "lowpass", 1100*r);
      tone(104*r, 0.045, "sine", 0.035);
      break;
    case T_BRIDGE: case T_FLOOR: case T_RUG: case T_MAT: // hollow wooden clop (softer on a rug)
      tone(150*r, 0.075, "triangle", tile===T_RUG?0.025:0.05, 92*r);
      noiseHit(t, 0.045, 0.030, "lowpass", 850*r);
      break;
    case T_SNOW:                                         // soft packed-snow crunch
      noiseHit(t,      0.045, 0.050, "lowpass",  900*r);
      noiseHit(t+0.02, 0.030, 0.026, "highpass", 3000*r);
      break;
    case T_FLOW:                                         // grass + tiny petal tick
      noiseHit(t, 0.050, 0.048, "bandpass", 1400*r, 1.2);
      tone(1500*r, 0.02, "sine", 0.014);
      break;
    default:                                             // soft grass rustle
      noiseHit(t, 0.055, 0.055, "bandpass", 1300*r, 1.1);
  }
}
