"use strict";
/* ============================================================
   audio — WebAudio synth: buses, SFX, the melodies as data (TRACKS),
   the music scheduler, ambience, creature cries, footsteps.
   The music itself is played by the instruments in music.js (SONGS);
   the 8-bit voices that used to live here were retired in v2.6.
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
  ramp(BUS.ui,    volCurve(SET.sfx,0.8),   0.03);    // menu blips follow the effects volume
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
  const b={ master:mk(), music:mk(), sfx:mk(), amb:mk(), xf:mk(), ui:mk() };
  b.xf.connect(b.music);
  const soft=ac.createBiquadFilter();              // the effects are square and saw waves: take the edge off (v3.0)
  soft.type="lowpass"; soft.frequency.value=3200; soft.Q.value=0;      // (a lowpass's Q is in dB: 0 = no peak at the corner)
  b.music.connect(b.master); b.sfx.connect(soft); soft.connect(b.master); b.amb.connect(b.master);
  b.ui.connect(b.master);                          // menu blips skip the lowpass: they are meant to be bright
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
/* The effects speak with the voices of an old handheld (the user asked for the menu sounds to be "more
   Nintendo-like" in v3.9.9, then for every other sound to follow: v3.9.10): pulse waves a quarter or an
   eighth wide, a triangle for what is low or soft, filtered noise for knocks and rushes — all on their own
   unfiltered bus (BUS.ui; the old effects bus keeps its lowpass for footsteps and ambience). A style, not a
   copy: every figure here is our own, none is taken from a game.
     chip(freq,dur,vol,delay,o)   o.duty 0.25 (default) | 0.125 (thin, nasal) | 0.5 (hollow, square)
                                  o.tri: a triangle instead · o.to: slide to this pitch · o.vib/o.vr: vibrato (Hz, rate)
     nz(dur,vol,freq,delay,to,type)   a burst of noise through a filter that can sweep (bandpass unless said)
     chipSeq(freqs,step,dur,vol,o,last) notes in a row, the last one held `last` seconds                        */
const PULSES={};
function pulseWave(d){
  if(!PULSES[d]){ const N=24, re=new Float32Array(N+1), im=new Float32Array(N+1);
    for(let n=1;n<=N;n++) re[n]=2/(n*Math.PI)*Math.sin(n*Math.PI*d);          // the Fourier series of a pulse d wide
    PULSES[d]=AC.createPeriodicWave(re,im); }
  return PULSES[d];
}
function chip(freq,dur,vol,delay,o){
  if(!AC||SET.muted) return;
  o=o||{};
  const t=AC.currentTime+0.004+(delay||0), osc=AC.createOscillator(), g=quietGain();
  if(o.tri) osc.type="triangle"; else osc.setPeriodicWave(pulseWave(o.duty||0.25));
  osc.frequency.setValueAtTime(freq,t);
  if(o.to) osc.frequency.exponentialRampToValueAtTime(o.to,t+dur);
  if(o.vib){ const l=AC.createOscillator(), lg=AC.createGain(); l.frequency.value=o.vr||16; lg.gain.value=o.vib;
    l.connect(lg).connect(osc.frequency); l.start(t); l.stop(t+dur+0.03); }
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol,t+0.006);
  g.gain.setValueAtTime(vol,t+dur*0.45);                                       // held, then cut short
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  osc.connect(g).connect(BUS.ui);
  osc.start(t); osc.stop(t+dur+0.03);
}
function nz(dur,vol,freq,delay,to,type){ if(AC && !SET.muted) noiseHit(AC.currentTime+0.004+(delay||0),dur,vol,type||"bandpass",freq,0.8,to,BUS.ui); }
function chipSeq(freqs,step,dur,vol,o,last){ freqs.forEach((f,i)=>chip(f, i===freqs.length-1 && last ? last : dur, vol, i*step, o)); }
const midiHz=m=>440*Math.pow(2,(m-69)/12);
function sfx(name){
  if(!AC||SET.muted) return;
  switch(name){
    // menus and talk
    case "select": chip(1318.5,0.045,0.026); break;                                        // one bright tick
    case "confirm":chip(1046.5,0.045,0.028); chip(1568,0.09,0.03,0.05); break;             // up a fifth: yes
    case "cancel": chip(659.3,0.05,0.026); chip(440,0.09,0.026,0.055); break;              // down a fifth: no
    case "open":   chipSeq([784,1174.7,1568],0.05,0.05,0.03,null,0.13); break;                 // a menu opens: three quick rising notes (G–D–G)
    case "close":  chip(1568,0.045,0.027); chip(1046.5,0.10,0.027,0.05); break;            // … and shuts: two falling ones
    case "error":  chip(196,0.09,0.03,0,{duty:0.5}); chip(155.6,0.14,0.03,0.1,{duty:0.5}); break;   // a low double buzz
    case "blip":   chip(1568,0.014,0.011,0,{duty:0.125}); break;                           // the typewriter tick of the dialogue: tiny
    case "buy":    chipSeq([1046.5,1318.5,1568,2093],0.045,0.045,0.027,null,0.11); break;      // coins counted out
    // battle
    case "hit":    nz(0.07,0.04,1200,0,300); chip(220,0.09,0.034,0,{duty:0.5,to:110}); break;
    case "super":  nz(0.14,0.05,1900,0,260); chip(330,0.17,0.04,0,{duty:0.5,to:82}); chip(660,0.05,0.022,0.02,{duty:0.125,to:330}); break;
    case "weak":   chip(330,0.10,0.05,0,{tri:true,to:262}); break;
    case "heal":   chipSeq([659.3,784,1046.5,1318.5],0.06,0.07,0.055,{tri:true},0.16); break;  // a soft climb
    case "buff":   chipSeq([523.3,659.3,784,1046.5],0.05,0.05,0.028,null,0.09); break;
    case "debuff": chipSeq([784,622.3,523.3,415.3],0.06,0.06,0.028,{duty:0.5},0.1); break;
    case "status": chipSeq([466.2,440,466.2,440,466.2],0.05,0.05,0.022,{duty:0.125},0.1); break;   // an uneasy trill
    case "faint":  chip(880,0.5,0.034,0,{duty:0.5,to:70}); break;                          // all the way down
    case "thud":   nz(0.12,0.05,420,0,120,"lowpass"); chip(110,0.14,0.08,0,{tri:true,to:55}); break;   // a fainted creature lands
    case "encounter": chipSeq([523.3,784,523.3,784,1046.5],0.06,0.06,0.032,null,0.16); break;  // something in the grass!
    case "throw":  chip(520,0.10,0.03,0,{to:1150}); chip(1150,0.12,0.03,0.10,{to:420}); break;   // the jar's arc: up, and over
    case "wobble": chip(262,0.05,0.03,0,{duty:0.5,to:196}); nz(0.04,0.02,700,0.01); break;      // the jar rattles
    case "caught": chipSeq([784,987.8,1174.7,1568],0.09,0.09,0.032,null,0.24); break;
    case "level":  chipSeq([523.3,659.3,784,1046.5,1318.5],0.07,0.07,0.03,null,0.2); break;
    case "win":    chipSeq([523.3,659.3,784],0.11,0.11,0.03,null,0.22); break;
    case "lose":   chipSeq([392,329.6,261.6],0.15,0.15,0.03,{duty:0.5},0.26); break;
    // garden and fishing (yan.js)
    case "plant":  nz(0.09,0.035,700,0,0,"lowpass"); chip(196,0.09,0.06,0,{tri:true,to:131}); break;
    case "water":  nz(0.36,0.035,1800,0,700); break;
    case "splash": nz(0.2,0.04,900,0,2400); chip(330,0.11,0.05,0,{tri:true,to:165}); break;
    case "bite":   chip(1174.7,0.05,0.034); chip(1568,0.09,0.034,0.06); break;             // the float goes under: now!
  }
}
/* Going through a door or a gate has a tone of its own, by where it leads (they all had the menu's
   tick: user, v3.9.7): a healer's soft bell, a shop's doorbell, a guardian's hall like a low gong,
   a plain house door, the palace, the arena; stepping back outside; and every village's gate its
   own three notes. */
const GATE_NOTE={ bahce:62, kanyon:64, nemrut:57, aslantepe:59, kar:66, yagmur:55, gunes:69, ruzgar:71 };
function doorSound(to, from){
  if(!AC||SET.muted) return;
  const A=AREAS[to]||{}, F=AREAS[from]||{};
  if(to==="saray"){ chip(110,0.75,0.075,0,{tri:true,to:104}); chip(155.6,0.6,0.02,0.12,{duty:0.125}); chip(233,0.45,0.015,0.3,{duty:0.125}); return; }   // the palace under the mound: hollow, uneasy
  if(to==="arena"){ nz(0.09,0.05,500,0,0,"lowpass"); nz(0.09,0.05,500,0.13,0,"lowpass");                                       // the courtyard: two drum beats, a flourish
    chip(midiHz(62),0.07,0.03,0.26); chip(midiHz(69),0.14,0.032,0.36); return; }
  if(!A.interior && F.interior){                      // back out into the open: the door falls shut behind you
    chip(midiHz(67),0.05,0.026); chip(midiHz(62),0.08,0.026,0.07); nz(0.07,0.035,420,0.16,0,"lowpass"); return; }
  if(!A.interior){                                    // a village gate: that village's own call, over a heavy leaf swinging
    const m=GATE_NOTE[to]||62;
    nz(0.2,0.03,300,0,0,"lowpass"); chip(midiHz(m-12),0.08,0.03,0,{duty:0.5}); chip(midiHz(m),0.08,0.03,0.1); chip(midiHz(m+7),0.16,0.032,0.2); return; }
  if(to.startsWith("sifa")){ chip(784,0.18,0.05,0,{tri:true}); chip(1046.5,0.3,0.05,0.14,{tri:true}); return; }                 // a healer: a soft bell
  if(to.startsWith("dukkan")){ chipSeq([1318.5,1568,1318.5,1568],0.07,0.06,0.024,{duty:0.125}); return; }                           // a shop: the doorbell jingles
  if(to.startsWith("bekci")){ chip(98,0.65,0.085,0,{tri:true,to:92}); chip(147,0.5,0.02,0.02,{duty:0.125}); nz(0.18,0.03,260,0,0,"lowpass"); return; }   // a guardian's hall: a low gong
  nz(0.06,0.04,520,0,0,"lowpass"); chip(midiHz(57),0.07,0.03,0.05,{duty:0.5}); chip(midiHz(60),0.1,0.03,0.14,{duty:0.5});      // a house: a knock of wood, two warm notes
}
// what a move sounds like as it is cast (the impact adds hit/super/weak)
function moveSound(move){
  if(!AC||SET.muted) return;
  const k=move.kind==="damage" ? move.type : move.kind;
  switch(k){
    case "Meyve": for(let i=0;i<3;i++) chip(520+i*90,0.07,0.032,i*0.07,{to:760+i*90}); break;                   // seeds: pop pop pop
    case "Su":    nz(0.42,0.05,500,0,2600); chip(300,0.3,0.035,0,{tri:true,to:620}); break;                     // a rising rush
    case "Ateş":  nz(0.4,0.05,2200,0,300,"lowpass"); chip(220,0.36,0.03,0,{duty:0.5,to:80}); break;             // whoosh
    case "Taş":   for(let i=0;i<3;i++){ chip(110-i*8,0.13,0.08,0.18+i*0.09,{tri:true,to:55}); nz(0.08,0.03,600,0.18+i*0.09,0,"lowpass"); } break;
    case "Ruh":   chip(880,0.34,0.02,0,{duty:0.125,to:400,vib:12,vr:9}); chip(660,0.34,0.014,0.02,{duty:0.125,to:300}); break;   // two thin voices sinking
    case "Yalın": chip(262,0.06,0.03,0,{duty:0.5,to:196}); break;
    case "buff":  sfx("buff"); break;
    case "debuff":sfx("debuff"); break;
    case "status":sfx("status"); break;
  }
}
/* A creature's voice, built from what it is: heavier and tougher → lower;
   the type picks the chip voice; its name seeds a three-note shape. */
const CRY_VOICE={ "Meyve":{duty:0.25}, "Su":{tri:true}, "Ateş":{duty:0.125}, "Taş":{duty:0.5}, "Ruh":{duty:0.125,vib:10,vr:11} };
function cry(id, faint){
  if(!AC||SET.muted) return;
  const sp=SPECIES[id]; if(!sp) return;
  let h=0; for(const ch of id) h=(h*31+ch.charCodeAt(0))>>>0;
  const voice=CRY_VOICE[sp.types[0]]||{duty:0.5};
  const base=Math.max(150, 980-(sp.base.hp+sp.base.def)*4.2)/Math.pow(sp.size||1,1.6);
  const R=[1,1.19,1.33,1.5,0.84,0.75], vol=voice.tri ? 0.07 : 0.032;
  let t=0;
  for(let i=0;i<3;i++){
    const r=R[(h>>>(i*5))%R.length], f=base*r*(faint?0.72:1), d=(0.07+((h>>>(i*3+2))%5)*0.012)*(faint?1.7:1);
    chip(f, d, vol, t, Object.assign({}, voice, {to: faint ? f*0.6 : f*(i===2?1.12:1)}));
    if(sp.types.includes("Ruh")) chip(f*1.5, d, vol*0.45, t, {duty:0.125});   // a thin fifth above: ghostly
    t+=d*0.92;
  }
}
// short tunes that step in front of the music for a moment
function jingle(name){
  if(!AC||SET.muted) return;
  const seq = name==="heal" ? [[523,.11],[659,.11],[784,.11],[659,.11],[784,.11],[1046,.3]]
            : name==="evo"  ? [[523,.1],[659,.1],[784,.1],[1046,.14],[988,.1],[1046,.1],[1319,.42]]
            : [];
  const total=seq.reduce((s,n)=>s+n[1],0);
  ramp(BUS.xf, 0.25, 0.05);                         // duck the music under it
  setTimeout(()=>{ if(AC && !MUS.pending) ramp(BUS.xf, 1, 0.25); }, total*1000+150);
  jingleNew(seq);                                    // music.js: saz and zil
}
function setMuted(m){
  SET.muted=!!m; applyVolume(); saveSettings();
  if(typeof syncSettingsUi==="function") syncSettingsUi();
}

/* ============================================================
   MELODIES — ORIGINAL (composed here, never transcribed)
   A track is a tune as data: { bpm, lead, bass } in eighth-note steps
   (0 = the note before rings on). music.js turns each into a SONGS
   entry: it arranges the passes and plays them on its instruments.
     B:[[bassRoot,"M"|"m"],…] chords for a contrasting section; its
        melody is built from chord tones (sectionsOf in music.js)
     leadB / bassB: a B section written out instead
     bar: steps per bar (8; the aksak themes use 5–10)
     drums: {kick,snare} positions in the bar → the kit in music.js
     flute: the ney carries this tune
   Some entries still carry fields only the retired 8-bit voices read
   (pluck, plain, form, hat); they are harmless.
   ============================================================ */
let MUS={timer:null,next:0,step:0,track:"world",pending:null,xfTimer:null};
const midi = m => 440*Math.pow(2,(m-69)/12);       // fractions are fine: 70.5 = a quarter-tone

/* Overworld/village themes: upbeat, bouncy, major-key. The A sections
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

// chord-tone shapes for a B section built from chords, and the default kit (both read by music.js)
const B_TPL=[[5,0,3,1, 0,3,5,0],[1,3,5,8, 5,3,1,0],[8,0,5,3, 5,0,3,1],[5,5,0,8, 5,0,3,0]];
const DRUM8={kick:[0,4], snare:[2,6], hat:"even"};
const VILLAGE=new Set(["world","kanyon","nemrut","aslantepe","kar","yagmur","gunes","ruzgar"]);
// the arrangement actually played: a village's Anatolian version when the setting is on
function playingTrack(){ const a=MUS.track+"_a"; return SET.anadolu && SONGS[a] ? a : MUS.track; }
// env.night softens a village theme; env.tense tightens a fight when the player's creature is nearly down
function musicEnv(name){
  const p=G.player, T=SONGS[name];
  return { night: VILLAGE.has(name.replace(/_a$/,"")) && NIGHT>0.6,
           tense: G.screen==="battle" && !!T.drive && !!p && p.hp>0 && p.hp/p.maxHp<0.25 };
}
function startSched(){
  if(MUS.timer || !AC) return;
  MUS.next=AC.currentTime+0.06; MUS.step=0;
  MUS.timer=setInterval(()=>{
    if(!AC) return;
    const name=playingTrack(), song=SONGS[name]; if(!song) return;
    if(SET.muted){ MUS.next=AC.currentTime+0.06; return; }  // silent but stay in sync
    if(MUS.playing!==name){ MUS.playing=name; MUS.step=0; }  // e.g. the Anatolian setting was flipped
    const env=musicEnv(name);
    const sd=60/song.bpm/2/(env.tense?1.1:1)/(env.night?0.88:1);   // eighth-note duration
    while(MUS.next < AC.currentTime+0.14){
      songStep(song, MUS.step, MUS.next, sd, env);               // music.js
      MUS.step++; MUS.next+=sd;
    }
  },25);
}
// Track change = short crossfade: duck BUS.xf, swap the track, bring it back.
function setMusic(name){
  if(!name || !SONGS[name]) return;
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
