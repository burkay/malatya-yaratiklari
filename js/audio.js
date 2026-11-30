"use strict";
/* ============================================================
   audio — WebAudio synth: buses, SFX, original chiptune music,
   per-terrain footsteps. Everything is generated in code.
   Graph:  voices → BUS.xf (music crossfade) → BUS.music ┐
           voices → BUS.sfx ─────────────────────────────┼→ BUS.master → limiter → out
           (v2.4) → BUS.amb ─────────────────────────────┘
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
    const lim=AC.createDynamicsCompressor();       // gentle limiter: no clipping when voices stack
    lim.threshold.value=-12; lim.knee.value=8; lim.ratio.value=8;
    lim.attack.value=0.003; lim.release.value=0.2;
    const mk=()=>AC.createGain();
    BUS={ master:mk(), music:mk(), sfx:mk(), amb:mk(), xf:mk() };
    BUS.xf.connect(BUS.music);
    BUS.music.connect(BUS.master); BUS.sfx.connect(BUS.master); BUS.amb.connect(BUS.master);
    BUS.master.connect(lim); lim.connect(AC.destination);
    applyVolume();
    if(AC.resume) AC.resume();
    startSched();                                  // begin background music
  }catch(e){ AC=null; BUS=null; }
}
// a background tab should be silent and stop burning the scheduler
document.addEventListener("visibilitychange",()=>{
  if(!AC) return;
  if(document.hidden) AC.suspend(); else AC.resume();
});
function tone(freq,dur,type,vol,slideTo){
  if(!AC||SET.muted) return;
  const t=AC.currentTime, o=AC.createOscillator(), g=AC.createGain();
  o.type=type||"square"; o.frequency.setValueAtTime(freq,t);
  if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo,t+dur);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol||0.05,t+0.012);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(BUS.sfx);
  o.start(t); o.stop(t+dur+0.03);
}
function sfx(name){
  if(!AC||SET.muted) return;
  switch(name){
    case "select": tone(620,0.07,"square",0.045); break;
    case "cancel": tone(420,0.07,"square",0.04,300); break;
    case "blip":   tone(900,0.022,"square",0.014); break;        // dialogue typewriter tick
    case "hit":    tone(170,0.10,"square",0.055,90); break;
    case "super":  tone(150,0.17,"sawtooth",0.065,70); break;
    case "weak":   tone(300,0.10,"sine",0.04,250); break;
    case "heal":   tone(520,0.10,"sine",0.05);
                   setTimeout(()=>tone(720,0.13,"sine",0.05),95); break;
    case "faint":  tone(430,0.45,"sawtooth",0.055,70); break;
    case "encounter":
      tone(660,0.09,"square",0.055);
      setTimeout(()=>tone(440,0.09,"square",0.055),100);
      setTimeout(()=>tone(880,0.18,"square",0.06),210); break;
    case "throw":  tone(680,0.20,"sine",0.05,150); break;       // jar arc
    case "wobble": tone(330,0.06,"square",0.04,260); break;     // jar rattle
    case "caught":
      [660,880,1175,1320].forEach((f,i)=>setTimeout(()=>tone(f,0.13,"triangle",0.06),i*100)); break;
    case "buy":
      tone(880,0.05,"square",0.05); setTimeout(()=>tone(1175,0.08,"square",0.05),60); break;
    case "level":
      [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.13,"triangle",0.055),i*95)); break;
    case "win":
      [523,659,784].forEach((f,i)=>setTimeout(()=>tone(f,0.16,"triangle",0.055),i*120)); break;
    case "lose":
      [400,330,260].forEach((f,i)=>setTimeout(()=>tone(f,0.22,"sawtooth",0.05),i*150)); break;
  }
}
function setMuted(m){
  SET.muted=!!m; applyVolume(); saveSettings();
  if(typeof syncSettingsUi==="function") syncSettingsUi();
}

/* ---- background music: ORIGINAL chiptune (composed here, not sampled) ----
   Two looping themes built from oscillators. The note sequences below are
   our own composition with an Anatolian modal colour for the Malatya theme. */
const MV=0.038;                                    // music volume (under SFX)
let MUS={timer:null,next:0,step:0,track:"world",pending:null,xfTimer:null}, HAT=null;
const midi = m => 440*Math.pow(2,(m-69)/12);
function mnote(freq,start,dur,type,vol){
  const o=AC.createOscillator(), g=AC.createGain();
  o.type=type; o.frequency.setValueAtTime(freq,start);
  g.gain.setValueAtTime(0.0001,start);
  g.gain.exponentialRampToValueAtTime(vol,start+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,start+dur);
  o.connect(g).connect(BUS.xf);
  o.start(start); o.stop(start+dur+0.02);
}
function hat(start,vol){
  if(!HAT){
    HAT=AC.createBuffer(1,Math.floor(AC.sampleRate*0.2),AC.sampleRate);
    const d=HAT.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  const s=AC.createBufferSource(), g=AC.createGain(), f=AC.createBiquadFilter();
  s.buffer=HAT; f.type="highpass"; f.frequency.value=7000;
  g.gain.setValueAtTime(vol,start); g.gain.exponentialRampToValueAtTime(0.0001,start+0.05);
  s.connect(f).connect(g).connect(BUS.xf);
  s.start(start); s.stop(start+0.07);
}
// original phrases as MIDI numbers (0 = rest), 8 steps per bar, 4-bar loops
/* Overworld/village themes: upbeat, bouncy, major-key chiptune in the
   spirit of classic platformer music — fast, syncopated, bright square
   lead + oom-pah triangle bass. Original compositions in that mood,
   never transcribed from any work (IP rule). */
const TRACKS={
  // main village/overworld — perky town march: repeated-note + triad pops,
  // busy walking bass, faster — deliberately distinct from kanyon (Tohma)
  world:{ bpm:168, lead:[
    72,72, 0,76,  0,79, 0,76, 74,74, 0,77,  0,79, 0,77,
    81, 0,79,77, 76, 0,74, 0, 72,76,79,76, 74,72, 0, 0],
    bass:[
    48,52,55,52, 48,52,55,52, 43,47,50,47, 43,47,50,47,
    41,45,48,45, 41,45,48,45, 43,50,43,50, 48, 0, 0, 0] },
  battle:{ bpm:154, lead:[
    69,76,81,79, 76,77,76,74, 72,74,76,72, 69, 0,69,71,
    72,76,81,80, 81,76,72,69, 71,74,77,76, 74,72,71, 0],
    bass:[
    45,45,45,45, 41,41,41,41, 43,43,43,43, 40,40,40,40,
    45,45,45,45, 41,41,41,41, 40,40,40,40, 45,45,45,45] },
  // bright, rising — plays on the result screen after a win
  victory:{ bpm:132, lead:[
    72,76,79,84, 83,84, 0, 0, 81,84,79,81, 76,72, 0, 0],
    bass:[
    48,48,53,53, 55,55,55,55, 57,57,52,52, 55,55,48,48] },
  // short, descending, minor — plays on the result screen after a loss
  defeat:{ bpm:74, lead:[
    69, 0,67, 0, 65, 0,64, 0, 62, 0,60, 0, 64,62,60, 0],
    bass:[
    45, 0, 0, 0, 41, 0, 0, 0, 40, 0, 0, 0, 45, 0, 0, 0] },
  // ---- per-area themes (original, upbeat platformer mood) ----
  // Tohma Kanyonu: lively flowing G-major runs
  kanyon:{ bpm:155, lead:[
    67, 0,71,74,  0,74,71, 0, 69, 0,72,74,  0,74,72, 0,
    71, 0,74,79,  0,77,76, 0, 74,72,71,69, 67, 0, 0, 0],
    bass:[
    43, 0,50, 0, 43, 0,50, 0, 47, 0,54, 0, 47, 0,54, 0,
    45, 0,52, 0, 45, 0,52, 0, 43, 0,50, 0, 43, 0, 0, 0] },
  // Nemrut Tepeleri: punchy, driving
  nemrut:{ bpm:165, lead:[
    69, 0,69,72,  0,71,69, 0, 67, 0,69,71, 69, 0, 0, 0],
    bass:[
    45, 0,45, 0, 41, 0,41, 0, 40, 0,40, 0, 45, 0, 0, 0] },
  // Aslantepe Höyüğü: bouncy modal
  aslantepe:{ bpm:158, lead:[
    72, 0,76,72, 74, 0,71, 0, 72,76,79,76, 74,72, 0, 0],
    bass:[
    45, 0,52, 0, 41, 0,48, 0, 45, 0,52, 0, 43, 0, 0, 0] },
  // ---- per-weather themes (original, upbeat platformer mood) ----
  // Beydağı (kar): playful icy bounce
  kar:{ bpm:162, lead:[
    84, 0,79, 0, 81,79,76, 0, 77, 0,79, 0, 76, 0, 0, 0],
    bass:[
    48, 0,55, 0, 48, 0,55, 0, 43, 0,50, 0, 48, 0, 0, 0] },
  // Sürgü (yağmur): splashy, lively
  yagmur:{ bpm:158, lead:[
    71, 0,74,76,  0,76,74, 0, 72, 0,74,76,  0,77,76, 0,
    79, 0,76,74,  0,72,71, 0, 72,74,76,79, 76, 0, 0, 0],
    bass:[
    43, 0,50, 0, 43, 0,50, 0, 45, 0,52, 0, 45, 0,52, 0,
    41, 0,48, 0, 41, 0,48, 0, 43, 0,50, 0, 43, 0, 0, 0] },
  // Günova (güneş): sunny happy bounce
  gunes:{ bpm:166, lead:[
    72, 0,77,76,  0,77,79, 0, 81, 0,79,77,  0,76,77, 0,
    79, 0,81,84,  0,81,79, 0, 77,76,74,72, 72, 0, 0, 0],
    bass:[
    41, 0,48, 0, 41, 0,48, 0, 48, 0,55, 0, 48, 0,55, 0,
    43, 0,50, 0, 43, 0,50, 0, 41, 0,48, 0, 41, 0, 0, 0] },
  // Rüzgârtepe (rüzgâr): quick airy hop
  ruzgar:{ bpm:170, lead:[
    76, 0,81,79,  0,79,76, 0, 77, 0,79,81, 79, 0, 0, 0],
    bass:[
    45, 0,52, 0, 41, 0,48, 0, 43, 0,50, 0, 45, 0, 0, 0] },
};
function startSched(){
  if(MUS.timer || !AC) return;
  MUS.next=AC.currentTime+0.06; MUS.step=0;
  MUS.timer=setInterval(()=>{
    if(!AC) return;
    const tk=TRACKS[MUS.track]; if(!tk) return;
    const sd=60/tk.bpm/2;                           // eighth-note duration
    if(SET.muted){ MUS.next=AC.currentTime+0.06; return; }  // silent but stay in sync
    while(MUS.next < AC.currentTime+0.14){
      const i=MUS.step % tk.lead.length;
      const L=tk.lead[i], B=tk.bass[i];
      if(L) mnote(midi(L), MUS.next, sd*0.92, tk.wave||"square", MV);
      if(B) mnote(midi(B), MUS.next, sd*0.95, "triangle", MV*1.15);
      // upbeat mood: steady hat drives every theme except the loss cue
      const wantHat = MUS.track==="defeat" ? false : (i%2===0);
      if(wantHat) hat(MUS.next, 0.011);
      MUS.step++; MUS.next+=sd;
    }
  },25);
}
// Track change = short crossfade: duck BUS.xf, swap the track, bring it back.
function setMusic(name){
  if(!name) return;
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

/* ---- footsteps: synthesized, different per terrain ---- */
let NOISE=null;
function noiseHit(start,dur,vol,fType,fFreq,q){
  if(!AC) return;
  if(!NOISE){
    NOISE=AC.createBuffer(1,Math.floor(AC.sampleRate*0.3),AC.sampleRate);
    const d=NOISE.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  const s=AC.createBufferSource(), g=AC.createGain(), f=AC.createBiquadFilter();
  s.buffer=NOISE; f.type=fType; f.frequency.value=fFreq; if(q) f.Q.value=q;
  g.gain.setValueAtTime(0.0001,start);
  g.gain.exponentialRampToValueAtTime(vol,start+0.005);
  g.gain.exponentialRampToValueAtTime(0.0001,start+dur);
  s.connect(f).connect(g).connect(BUS.sfx);
  s.start(start); s.stop(start+dur+0.02);
}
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
    case T_PATH:                                         // firm packed-dirt tap
      noiseHit(t, 0.035, 0.024, "lowpass", 1100*r);
      tone(104*r, 0.045, "sine", 0.018);
      break;
    case T_BRIDGE:                                       // hollow wooden clop
      tone(150*r, 0.075, "triangle", 0.05, 92*r);
      noiseHit(t, 0.045, 0.014, "lowpass", 850*r);
      break;
    case T_SNOW:                                         // soft packed-snow crunch
      noiseHit(t,      0.045, 0.022, "lowpass",  900*r);
      noiseHit(t+0.02, 0.030, 0.012, "highpass", 3000*r);
      break;
    case T_FLOW:                                         // grass + tiny petal tick
      noiseHit(t, 0.050, 0.018, "bandpass", 1400*r, 1.2);
      tone(1500*r, 0.02, "sine", 0.010);
      break;
    default:                                             // soft grass rustle
      noiseHit(t, 0.055, 0.020, "bandpass", 1300*r, 1.1);
  }
}
