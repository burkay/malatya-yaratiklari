"use strict";
/* ============================================================
   music — the instrument engine (v2.5.1).
   audio.js keeps the buses, the SFX and the original 8-bit voices;
   this file decides what a tune is played ON and how it is arranged
   over a long loop, and holds the themes written since.
   Everything is still synthesised in code — nothing is sampled:
     saz / cura / bass   plucked strings (Karplus–Strong, baked into buffers)
     ney                 blown: soft harmonics, breath, a scoop, late vibrato
     düm · tek · ka      davul and darbuka strokes; zil (finger cymbals), def (shaker)
     drone               a quiet tonic–fifth bed under each bar
   with a small room (convolution reverb) around all of it.
   SONGS[id] is what plays; SET.chip switches back to the old 8-bit
   voices (schedStep in audio.js), kept so the two can be compared.
   ============================================================ */

/* ---------- the room and the instrument channels ---------- */
let MX=null;
// impulse response of a small stone room: decaying noise that gets darker as it dies
const SYN_SR=44100;                                    // everything baked into buffers is computed at this rate,
                                                       // so it sounds the same on a 44.1, 48 or 96 kHz device
function roomIR(ac){
  const sr=SYN_SR, len=Math.floor(sr*1.6), pre=Math.floor(sr*0.012);
  const out=ac.sampleRate, olen=Math.floor(len*out/sr), buf=ac.createBuffer(2,olen,out), d=new Float32Array(len+1);
  for(let c=0;c<2;c++){
    let lp=0, seed=(c+1)*9973; d.fill(0);
    for(let i=pre;i<len;i++){
      seed=(seed*1664525+1013904223)>>>0;
      const tt=(i-pre)/sr, a=0.55-0.42*Math.min(1,tt/1.2);
      lp+=a*((seed/2147483648-1)-lp);
      d[i]=lp*Math.exp(-tt/0.24);
    }
    const o=buf.getChannelData(c);                     // a ConvolverNode wants the context's own rate
    for(let i=0;i<olen;i++){ const x=i*sr/out, k=Math.floor(x); o[i]=d[k]+(d[k+1]-d[k])*(x-k); }
  }
  return buf;
}
// Channels are built once per AudioContext: input gain → EQ → pan → out (+ a send to the room).
function mixFor(){
  if(MX && MX.ac===AC) return MX;
  const ac=AC, top=ac.createBiquadFilter();
  top.type="highshelf"; top.frequency.value=4500; top.gain.value=-5;    // nothing here needs a sharp top end
  top.connect(BUS.xf);
  let rev=null;
  try{ rev=ac.createConvolver(); rev.buffer=roomIR(ac); rev.connect(top); }catch(e){ rev=null; }
  const ch=(pan,send,eq)=>{
    const inp=ac.createGain(); let n=inp;
    for(const [type,f,g,q] of eq){ const b=ac.createBiquadFilter(); b.type=type; b.frequency.value=f;
      if(g!=null) b.gain.value=g; if(q!=null) b.Q.value=q; n.connect(b); n=b; }
    if(pan && ac.createStereoPanner){ const p=ac.createStereoPanner(); p.pan.value=pan; n.connect(p); n=p; }
    n.connect(top);
    if(rev && send){ const s=ac.createGain(); s.gain.value=send; n.connect(s); s.connect(rev); }
    return inp;
  };
  return MX={ ac,
    saz: ch(-0.16, 0.20, [["peaking",330,3,1],["lowpass",2600,null,0.5]]),   // the body of the instrument
    cura:ch( 0.30, 0.22, [["highpass",420,null,0.5],["lowpass",4200,null,0.5]]),
    ney: ch( 0.18, 0.34, [["lowpass",3600,null,0.6]]),
    bass:ch( 0,    0.06, [["lowpass",500,null,0.6]]),
    pad: ch( 0,    0.30, []),
    drum:ch( 0.08, 0.14, []) };
}

/* ---------- plucked strings: Karplus–Strong, one buffer per pitch ----------
   A burst of noise the length of one period goes round a delay line through a
   two-tap filter; what comes out is a plucked string. The burst is shaped by
   where the string is plucked (a comb), the filter by how bright the string
   is. The buffer is tuned to a whole number of samples, so the exact pitch —
   quarter-tones included — comes from the playback rate. */
const STRKIND={ //  len s · S: loop filter (lower = brighter) · t60 at 220 Hz · bright: the pick · pick: position
  saz:  {len:0.85, S:0.5,  t60:1.2, bright:0.18, pick:0.28},
  bass: {len:1.2,  S:0.5,  t60:2.0, bright:0.09, pick:0.3} };
const STR=new Map();                                   // "kind|period" → {buf,f0}; the oldest go first
function stringBuf(freq,kind){
  const sr=SYN_SR, K=STRKIND[kind], N=Math.max(6,Math.round(sr/freq-K.S)), key=kind+"|"+N;
  let e=STR.get(key);
  if(e){ STR.delete(key); STR.set(key,e); return e; }
  const f0=sr/(N+K.S), len=Math.floor(sr*K.len), d=new Float32Array(len);
  let seed=N*7919+17, lp=0, mean=0;
  for(let i=0;i<N;i++){ seed=(seed*1664525+1013904223)>>>0; lp+=K.bright*((seed/2147483648-1)-lp); d[i]=lp; }
  const pk=Math.max(1,Math.round(N*K.pick));
  for(let i=N-1;i>=pk;i--) d[i]-=d[i-pk];              // plucked off-centre
  for(let i=0;i<N;i++) mean+=d[i];
  mean/=N; for(let i=0;i<N;i++) d[i]-=mean;
  const rho=Math.pow(10,-3/(f0*K.t60*Math.pow(220/f0,0.45))), a=1-K.S, b=K.S;
  d[N]=rho*(a*d[0]+b*d[N-1]);
  for(let i=N+1;i<len;i++) d[i]=rho*(a*d[i-N]+b*d[i-N-1]);
  let peak=0; for(let i=0;i<len;i++){ const v=Math.abs(d[i]); if(v>peak) peak=v; }
  const fade=Math.floor(sr*0.04), g=1/(peak||1);
  for(let i=0;i<len;i++) d[i]*=g*(i>len-fade ? (len-i)/fade : 1);
  const buf=AC.createBuffer(1,len,sr); buf.getChannelData(0).set(d);
  e={buf,f0}; STR.set(key,e);
  if(STR.size>64) STR.delete(STR.keys().next().value);
  return e;
}
// one pluck; `courses` = detunings in cents (a saz course is two strings a hair apart)
function pluckStr(ch,m,t,dur,vol,kind,courses){
  const f=midi(m), e=stringBuf(f,kind), g=quietGain();
  dur=Math.min(dur, e.buf.duration-0.02);
  const rel=Math.min(0.07,dur*0.4);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+0.003);
  g.gain.setValueAtTime(vol,t+dur-rel); g.gain.linearRampToValueAtTime(0,t+dur);      // the hand (or the next note) damps it
  for(const c of courses){ const s=AC.createBufferSource(); s.buffer=e.buf;
    s.playbackRate.value=f/e.f0*Math.pow(2,c/1200); s.connect(g); s.start(t); s.stop(t+dur+0.02); }
  g.connect(ch);
}

/* ---------- ney / kaval ---------- */
let NEYW=null;
function neyWave(){
  if(!NEYW || NEYW.ac!==AC)
    NEYW={ac:AC, w:AC.createPeriodicWave(new Float32Array(7), new Float32Array([0,1,0.4,0.15,0.06,0.03,0.015]))};
  return NEYW.w;
}
function ney(ch,m,t,dur,vol){
  const f=midi(m), o=AC.createOscillator(), g=quietGain(), e=t+dur;
  const a=Math.min(0.06,dur*0.3), r=Math.min(0.14,dur*0.4);
  o.setPeriodicWave(neyWave());
  o.frequency.setValueAtTime(f*0.985,t); o.frequency.exponentialRampToValueAtTime(f,t+Math.min(0.07,dur*0.4));   // it scoops up into the note
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+a);
  g.gain.linearRampToValueAtTime(vol*0.82,e-r); g.gain.linearRampToValueAtTime(0,e);
  o.connect(g).connect(ch); o.start(t); o.stop(e+0.03);
  if(dur>0.34){                                        // vibrato only once the note has settled
    const l=AC.createOscillator(), lg=AC.createGain();
    lg.gain.value=0; lg.gain.setValueAtTime(0,t+0.16); lg.gain.linearRampToValueAtTime(f*0.007,t+0.42);
    l.frequency.value=5.2; l.connect(lg).connect(o.frequency); l.start(t); l.stop(e+0.03);
  }
  const s=AC.createBufferSource(), bf=AC.createBiquadFilter(), bg=quietGain();          // the player's breath
  s.buffer=noiseBuf(); s.loop=true; bf.type="bandpass"; bf.frequency.value=Math.min(5500,f*2.1); bf.Q.value=1.6;
  bg.gain.setValueAtTime(0,t); bg.gain.linearRampToValueAtTime(vol*0.35,t+Math.min(0.025,a));
  bg.gain.linearRampToValueAtTime(vol*0.09,t+a+0.05>e-r ? e-r : t+a+0.05);
  bg.gain.linearRampToValueAtTime(vol*0.09,e-r); bg.gain.linearRampToValueAtTime(0,e);
  s.connect(bf).connect(bg).connect(ch); s.start(t); s.stop(e+0.03);
}

/* ---------- drone and percussion ---------- */
function drone(ch,notes,t,dur,vol){
  const g=quietGain(), f=AC.createBiquadFilter();
  f.type="lowpass"; f.frequency.value=600; f.Q.value=0.7;
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+Math.min(0.4,dur*0.35));
  g.gain.linearRampToValueAtTime(vol,t+dur); g.gain.linearRampToValueAtTime(0,t+dur+0.35);
  for(const m of notes) for(const det of [-6,6]){ const o=AC.createOscillator(); o.type="sawtooth";
    o.frequency.value=midi(m); o.detune.value=det; o.connect(f); o.start(t); o.stop(t+dur+0.4); }
  f.connect(g).connect(ch);
}
function dum(ch,t,vol,deep){                           // the low stroke
  const o=AC.createOscillator(), g=quietGain(), f0=deep?80:104;
  o.type="sine"; o.frequency.setValueAtTime(f0*1.9,t);
  o.frequency.exponentialRampToValueAtTime(f0,t+0.045); o.frequency.exponentialRampToValueAtTime(f0*0.8,t+0.3);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+0.004);
  g.gain.exponentialRampToValueAtTime(0.0001,t+(deep?0.5:0.34));
  o.connect(g).connect(ch); o.start(t); o.stop(t+0.55);
  noiseHit(t,0.035,vol*0.35,"lowpass",900,0.5,0,ch);  // the beater on the skin
}
function tek(ch,t,vol){                                // the sharp stroke at the rim
  noiseHit(t,0.05,vol,"bandpass",2500,1.4,0,ch);
  const o=AC.createOscillator(), g=quietGain();
  o.type="triangle"; o.frequency.setValueAtTime(760,t); o.frequency.exponentialRampToValueAtTime(560,t+0.06);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol*0.55,t+0.002); g.gain.exponentialRampToValueAtTime(0.0001,t+0.07);
  o.connect(g).connect(ch); o.start(t); o.stop(t+0.09);
}
function ka(ch,t,vol){ noiseHit(t,0.03,vol,"bandpass",1500,1.2,0,ch); }                 // a ghost stroke between the two
function def(ch,t,vol){ noiseHit(t,0.04,vol,"highpass",5200,0.5,0,ch); }                // shaker
function zil(ch,t,vol){
  for(const [f,a] of [[3830,1],[5440,0.7],[7260,0.45]]){ const o=AC.createOscillator(), g=quietGain();
    o.type="sine"; o.frequency.value=f;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol*a,t+0.002); g.gain.exponentialRampToValueAtTime(0.0001,t+0.32);
    o.connect(g).connect(ch); o.start(t); o.stop(t+0.34); }
}
// levels, balanced by offline renders (music ≈ 0.02 RMS in all, like the 8-bit engine)
const LV={ saz:0.036, cura:0.022, ney:0.028, bass:0.04, pad:0.003, dum:0.1, tek:0.06, ka:0.03, zil:0.009, def:0.01 };

/* ============================================================
   SONGS — a tune and its arrangement.
     sec:   {A:{lead,bass}, B:…, C:…}   eighth-note steps, 0 = the previous note rings on
     arr:   the passes of one loop; each says who plays that section:
              saz / cura / ney: 0..1 · neyAll: the ney plays every note (otherwise
              it holds the note at the head of each beat group, under the saz)
              orn: 0 plain · 1 grace notes and tremolo on held notes · 2 + passing notes
              drums: "full" | "light" | "none" · fill: a roll into the next section
     kit:   {dum:[…], tek:[…]} positions in the bar; the beat groups come from it
     scale: the makam's notes, for ornaments
   ============================================================ */
const SONGS={};
const ARR={
  saz:[ {sec:"A",saz:1,drums:"light"}, {sec:"A",saz:.9,ney:.7,orn:1}, {sec:"B",saz:.45,ney:1},
        {sec:"A",saz:1,cura:.5,orn:2,fill:1}, {sec:"C",ney:1,neyAll:1,drums:"light",pad:1.5},
        {sec:"B",saz:.9,ney:.6,orn:1}, {sec:"A",saz:1,orn:1,fill:1} ],
  ney:[ {sec:"A",ney:1,neyAll:1,drums:"light"}, {sec:"A",ney:.9,neyAll:1,saz:.55,orn:1}, {sec:"B",saz:1,ney:.6,orn:1},
        {sec:"A",ney:1,neyAll:1,cura:.35,fill:1}, {sec:"C",saz:1,orn:1,drums:"light",pad:1.4},
        {sec:"B",ney:1,neyAll:1,saz:.5}, {sec:"A",ney:.9,neyAll:1,saz:.6,orn:1,fill:1} ],
  battle:[ {sec:"A",saz:1}, {sec:"A",saz:1,cura:.45,orn:1}, {sec:"B",saz:.6,ney:1},
           {sec:"A",saz:1,ney:.6,orn:2,fill:1}, {sec:"B",saz:1,cura:.4,orn:1}, {sec:"A",saz:1,ney:.5,cura:.4,orn:2,fill:1} ],
};
function kitOf(tk){ const D=tk.drums||DRUM8; return {dum:D.kick.slice(), tek:D.snare.slice()}; }
// an audio.js TRACKS entry → its sections (B either written out or built from its chords, as fullTrack does)
function sectionsOf(tk){
  let A={lead:tk.lead, bass:tk.bass};
  if(!tk.form && A.lead.length===16) A={lead:A.lead.concat(A.lead), bass:A.bass.concat(A.bass)};
  const sec={A};
  if(tk.leadB) sec.B={lead:tk.leadB, bass:tk.bassB};
  else if(tk.B){
    const B={lead:[], bass:[]};
    tk.B.forEach(([r,q],i)=>{ const tones={1:0, 3:q==="m"?3:4, 5:7, 8:12}, top=r+24+(r+24<66?12:0);
      for(const d of B_TPL[i%B_TPL.length]) B.lead.push(d ? top+tones[d] : 0);
      B.bass.push(r,0,r+7,0, r,0,r+7,0); });
    sec.B=B;
  }
  return sec;
}
function mkSong(o){
  o.bar=o.bar||8; o.kit=o.kit||{dum:[0,4], tek:[2,6]};
  o.groups=[...new Set([0,...o.kit.dum,...o.kit.tek])].sort((a,b)=>a-b);
  const pcs=new Set();
  if(o.scale) for(const n of o.scale) pcs.add(((n%12)+12)%12);
  else for(const k in o.sec) for(const n of o.sec[k].lead) if(n) pcs.add(((n%12)+12)%12);
  o.scale=[...pcs];
  o.arr=(o.arr||ARR[o.main==="ney"?"ney":"saz"]).filter(p=>o.sec[p.sec]);
  return o;
}
// a theme written in scale degrees (mel() notation, audio.js); bass on `bsc` (default: two octaves down)
function compose(id,o){
  const bsc=o.bsc||low(o.sc), sec={};
  for(const k of ["A","B","C"]) if(o[k]) sec[k]={lead:mel(o.sc,o[k][0]), bass:mel(bsc,o[k][1])};
  SONGS[id]=mkSong(Object.assign({sec, scale:o.sc}, o.set));
}

/* ---- the villages, classic melodies (Ayarlar → Köy müzikleri → Klasik) ---- */
for(const id of ["world","kanyon","nemrut","aslantepe","kar","yagmur","gunes","ruzgar"])
  SONGS[id]=mkSong({ bpm:TRACKS[id].bpm, sec:sectionsOf(TRACKS[id]), zil:true });

/* ---- the villages, Anatolian arrangements: A and B are the v2.4.1 tunes; each gets a
        new C — a calmer answer with longer notes, played by the other instrument ---- */
function villageC(id,sc,lead,bass){
  const tk=TRACKS[id], sec=sectionsOf(tk);
  sec.C={lead:mel(sc,lead), bass:mel(low(sc),bass)};
  SONGS[id]=mkSong({ bpm:tk.bpm, bar:tk.bar, sec, kit:kitOf(tk), scale:sc, main:tk.flute?"ney":"saz", zil:true });
}
villageC("world_a",[67,69,70.5,72,74,76,78],                                    // Battalgazi — Rast, 7/8
  bars("5 - - | 6 - | 5 -", "4 - 3 | 4 - | 5 -", "6 - 5 | 4 - | 3 2", "3 - - | 2 - | 1 -"),
  bars("1 - - | - - | 5 -", "4 - - | - - | 1 -", "4 - - | - - | 5 -", "1 - - | 5 - | 1 -"));
villageC("kanyon_a",[69,70.5,72,74,76,78,79],                                   // Tohma — Hüseyni, 9/8
  bars("5 - | 6 - | 5 - | 4 - -", "5 - | 4 - | 3 - | 2 - 3", "4 - | 5 - | 4 - | 3 - 2", "2 - | 3 - | 2 - | 1 - -"),
  bars("1 - | - - | 5 - | - - -", "1 - | - - | 5 - | - - -", "4 - | - - | 1 - | - - -", "5 - | - - | 1 - | - - 1"));
villageC("nemrut_a",[69,70,73,74,76,77,79],                                     // Köz — Hicaz, 5/8
  bars("5 - | 6 - 5", "4 - | 3 - -", "3 - | 4 - 3", "2 - | 1 - -", "1 - | 2 - 3", "4 - | 5 - -", "4 - | 3 2 3", "2 - | 1 - -"),
  bars("1 - | - - -", "4 - | - - -", "1 - | - - -", "1 - | 5 - -", "1 - | - - -", "4 - | - - -", "5 - | - - -", "1 - | 1 - -"));
villageC("aslantepe_a",[69,70.5,72,74,76,77,79],                                // Höyük — Uşşak, 10/8
  bars("4 - - | 5 - | 4 - | 3 - -", "3 - - | 4 - | 3 - | 2 - -", "2 - 3 | 4 - | 3 - | 2 - 1", "2 - - | 1 - | 7, - | 1 - -"),
  bars("4 - - | - - | 1 - | - - -", "1 - - | - - | 5 - | - - -", "4 - - | - - | 1 - | - - -", "5 - - | - - | 1 - | 1 - -"));
villageC("kar_a",[71,72.5,74,76,78,80,81],                                      // Beydağı — Hüseyni (high), 7/8
  bars("8 - | - - | 7 - 6", "5 - | - - | 6 - 5", "4 - | 5 - | 4 - 3", "2 - | - - | 3 - -",
       "5 - | 4 - | 3 - 2", "3 - | - - | 4 - 3", "2 - | 3 - | 2 - 1", "1 - | - - | 1 - -"),
  bars("1 - | - - | 5 - -", "4 - | - - | 1 - -", "4 - | - - | 1 - -", "5 - | - - | 5 - -",
       "1 - | - - | 5 - -", "4 - | - - | 1 - -", "5 - | - - | 5 - -", "1 - | - - | 1 - -"));
villageC("yagmur_a",[74,75,77,79,81,82,84],                                     // Sürgü — Kürdi, 6/8
  bars("1 - - | 2 - 3", "4 - - | 3 - -", "5 - - | 4 - 3", "2 - - | - - -", "3 - - | 4 - 5", "6 - - | 5 - -", "4 - 3 | 2 - 3", "1 - - | - - -"),
  bars("1 - - | - - -", "4 - - | - - -", "1 - - | 5 - -", "5 - - | - - -", "1 - - | - - -", "4 - - | - - -", "5 - - | - - -", "1 - - | 1 - -"));
villageC("gunes_a",[67,69,71,72,74,76,78],                                      // Günova — Mahur, halay
  bars("5 - - 6 | 5 - 3 -", "4 - - 5 | 4 - 2 -", "3 - 5 - | 8 - 7 6", "5 - 4 2 | 1 - - -"),
  bars("1 - - - | 5 - - -", "4 - - - | 5 - - -", "1 - - - | 4 - - -", "5 - - - | 1 - 1 -"));
villageC("ruzgar_a",[69,70.5,72,74,76,78,79],                                   // Rüzgârtepe — Hüseyni, 5/8; the ney leads, the saz answers
  bars("1 - - | 2 -", "3 - - | 4 -", "5 - - | 4 -", "3 - 2 | 3 -", "4 - - | 5 -", "6 - 5 | 4 -", "3 - 2 | 1 -", "2 - - | 1 -"),
  bars("1 - - | - -", "1 - - | 5 -", "4 - - | - -", "1 - - | 5 -", "4 - - | - -", "5 - - | - -", "1 - - | 5 -", "1 - - | 1 -"));

/* ---- fights. The wild-battle tune is the old one; every other kind of fight now has a
        theme of its own (they used to be transpositions of that one tune). All original. ---- */
SONGS.battle=mkSong({ bpm:154, sec:sectionsOf(TRACKS.battle), arr:ARR.battle, drive:true });
compose("trainer",{ sc:[62,63,66,67,69,70,72],                                  // D Hicaz, a 3+3+2 drive
  A:[bars("1 - 1 2 | 3 - 2 1", "2 - 3 4 | 5 - - -", "5 - 5 6 | 5 4 3 2", "3 - 2 1 | 1 - - -",
          "5 - 5 6 | 7 - 8 -", "8 7 6 5 | 6 - 5 -", "4 5 4 3 | 2 3 2 1", "2 - 1 - | 1 - - -"),
     bars("1 - - 1 | - - 5 -", "1 - - 1 | - - 5 -", "4 - - 4 | - - 1 -", "1 - - 1 | - - 1 -",
          "5 - - 5 | - - 5 -", "4 - - 4 | - - 5 -", "4 - - 4 | - - 5 -", "1 - - 5 | - - 1 -")],
  B:[bars("8 - 8 7 | 8 - 2' -", "8 7 6 5 | 6 - - -", "5 - 6 7 | 8 7 6 5", "4 - 3 2 | 3 - - -",
          "4 - 4 5 | 4 3 2 1", "2 - 3 4 | 3 - 2 -", "1 2 3 4 | 5 4 3 2", "1 - - - | 1 - - -"),
     bars("1 - - 1 | - - 5 -", "4 - - 4 | - - 1 -", "5 - - 5 | - - 5 -", "1 - - 1 | - - 5 -",
          "4 - - 4 | - - 1 -", "5 - - 5 | - - 1 -", "4 - - 4 | - - 5 -", "1 - - 5 | - - 1 -")],
  set:{ bpm:152, kit:{dum:[0,3],tek:[6]}, arr:ARR.battle, drive:true } });
compose("rival",{ sc:[67,69,71,72,74,76,78],                                    // G Mahur: Poyraz, cheeky and quick
  A:[bars("5 - 5 3 | 5 - 8 -", "7 - 6 5 | 6 - - -", "4 - 4 2 | 4 - 6 -", "6 - 5 4 | 5 - - -",
          "5 - 5 3 | 5 - 8 -", "2' - 8 7 | 8 - 6 -", "5 6 5 4 | 3 4 3 2", "1 - 3 - | 1 - - -"),
     bars("1 - 5 - | 1 - 5 -", "5 - 2 - | 5 - 2 -", "4 - 8 - | 4 - 8 -", "5 - 2 - | 5 - 5 -",
          "1 - 5 - | 1 - 5 -", "5 - 2 - | 1 - 5 -", "4 - 8 - | 5 - 2 -", "1 - 5 - | 1 - - -")],
  B:[bars("3 - 3 4 | 5 - 3 -", "2 - 2 3 | 4 - 2 -", "3 - 3 4 | 5 6 7 8", "7 - 6 - | 5 - - -",
          "8 - 8 7 | 6 - 5 -", "6 - 6 5 | 4 - 3 -", "2 3 4 5 | 6 5 4 3", "2 - 1 - | 1 - - -"),
     bars("1 - 5 - | 1 - 5 -", "5 - 2 - | 5 - 2 -", "1 - 5 - | 1 - 5 -", "5 - 2 - | 5 - 5 -",
          "4 - 8 - | 4 - 8 -", "4 - 8 - | 1 - 5 -", "5 - 2 - | 5 - 2 -", "1 - 5 - | 1 - - -")],
  set:{ bpm:164, arr:ARR.battle, drive:true, zil:true } });
compose("boss",{ sc:[62,63,65,67,69,70,72],                                     // D Kürdi: the guardians, weighty
  A:[bars("1 - - 1 | 2 - 1 -", "3 - - 3 | 4 - 3 -", "5 - 4 3 | 4 - 3 2", "3 - 2 - | 1 - - -",
          "5 - - 5 | 6 - 5 -", "4 - - 4 | 5 - 4 -", "3 4 5 4 | 3 2 1 2", "2 - 1 - | 1 - - -"),
     bars("1 - - 1 | - - 5 -", "1 - - 1 | - - 5 -", "4 - - 4 | - - 1 -", "1 - - 5 | 1 - - -",
          "5 - - 5 | - - 5 -", "4 - - 4 | - - 4 -", "1 - - 1 | - - 5 -", "1 - - 5 | 1 - - -")],
  B:[bars("8 - - 7 | 8 - - -", "7 - 6 5 | 6 - - -", "5 - 6 7 | 8 - 7 6", "5 - 4 - | 5 - - -",
          "4 - - 3 | 4 - 5 -", "3 - - 2 | 3 - 4 -", "2 3 4 3 | 2 1 7, 1", "2 - 1 - | 1 - - -"),
     bars("1 - - 1 | - - 5 -", "4 - - 4 | - - 4 -", "1 - - 1 | - - 5 -", "5 - - 5 | - - 5 -",
          "4 - - 4 | - - 1 -", "1 - - 1 | - - 5 -", "5 - - 5 | - - 5 -", "1 - - 5 | 1 - - -")],
  set:{ bpm:140, kit:{dum:[0,3],tek:[6]}, arr:ARR.battle, drive:true, heavy:true } });
compose("final",{ sc:[64,65,68,69,71,72,74],                                    // E Hicaz in 9/8: Reis, breathless
  A:[bars("1 1 | 2 3 | 2 1 | 2 3 4", "5 5 | 4 5 | 6 5 | 4 3 2", "3 3 | 4 5 | 4 3 | 2 3 2", "1 2 | 3 2 | 1 7, | 1 - -"),
     bars("1 - | 5 - | 1 - | 5 - -", "1 - | 5 - | 1 - | 5 - -", "4 - | 8 - | 4 - | 8 - -", "1 - | 5 - | 1 - | 1 - -")],
  B:[bars("5 5 | 6 7 | 8 7 | 6 5 6", "5 4 | 5 6 | 5 4 | 3 4 5", "8 8 | 7 6 | 7 6 | 5 4 5", "4 3 | 2 3 | 2 1 | 1 - -"),
     bars("5 - | 5 - | 5 - | 5 - -", "1 - | 5 - | 1 - | 5 - -", "4 - | 8 - | 4 - | 5 - -", "1 - | 5 - | 1 - | 1 - -")],
  set:{ bpm:172, bar:9, kit:{dum:[0,6],tek:[2,4,8]}, arr:ARR.battle, drive:true, heavy:true } });
compose("legend",{ sc:[57,58.5,60,62,64,65,67], bsc:[45,46.5,48,50,52,53,55],   // A Uşşak, low: Battalruh, a slow heavy march
  A:[bars("1 - - - | 1 - 2 3", "4 - - - | 3 - 2 -", "3 - 4 5 | 4 - 3 2", "2 - - - | 1 - - -",
          "5 - - - | 5 - 6 7", "8 - - - | 7 - 6 -", "5 - 6 5 | 4 3 2 3", "2 - 1 - | 1 - - -"),
     bars("1 - - - | 5 - - -", "4 - - - | 1 - - -", "1 - - - | 4 - - -", "5 - - - | 1 - - -",
          "1 - - - | 5 - - -", "4 - - - | 5 - - -", "1 - - - | 4 - - -", "5 - - - | 1 - - -")],
  B:[bars("5 - 5 - | 6 - 5 -", "4 - 4 - | 5 - 4 -", "3 - 3 - | 4 - 3 2", "3 - - - | - - - -",
          "8 - 8 - | 7 - 6 -", "5 - 6 - | 5 - 4 -", "3 - 4 3 | 2 - 1 2", "1 - - - | 1 - - -"),
     bars("1 - - - | 5 - - -", "4 - - - | 1 - - -", "1 - - - | 5 - - -", "1 - - - | 5 - - -",
          "1 - - - | 5 - - -", "4 - - - | 1 - - -", "5 - - - | 5 - - -", "1 - - - | 1 - - -")],
  set:{ bpm:116, kit:{dum:[0,4],tek:[2,6]}, drive:true, heavy:true, deep:true, zil:true,
        arr:[ {sec:"A",ney:1,neyAll:1,saz:.7}, {sec:"A",saz:1,ney:.8,neyAll:1,orn:1}, {sec:"B",saz:1,cura:.3,orn:1},
              {sec:"A",saz:1,ney:1,neyAll:1,orn:1,fill:1}, {sec:"B",ney:1,neyAll:1,saz:.8,orn:1}, {sec:"A",saz:1,cura:.4,ney:.8,neyAll:1,orn:2,fill:1} ] } });

/* ---- everything else ---- */
compose("title",{ sc:[67,69,70.5,72,74,76,78],                                  // G Rast: an invitation
  A:[bars("5 - - - | 6 - 5 -", "4 - - 3 | 4 - 5 -", "3 - - - | 4 - 3 2", "3 - 2 - | 1 - - -",
          "1 - 2 3 | 4 - 5 -", "6 - - 5 | 4 - 3 -", "5 - 4 3 | 2 - 3 2", "1 - - - | - - - -"),
     bars("1 - 5 - | 8 - 5 -", "1 - 5 - | 8 - 5 -", "4 - 8 - | 4 - 8 -", "5 - 2' - | 1 - 5 -",
          "1 - 5 - | 8 - 5 -", "4 - 8 - | 4 - 8 -", "5 - 2' - | 5 - 2' -", "1 - 5 - | 1 - - -")],
  B:[bars("8 - - - | 7 - 6 -", "5 - - 6 | 5 - 4 -", "3 - 4 5 | 6 - 5 4", "5 - - - | - - - -",
          "4 - - - | 5 - 4 -", "3 - - 2 | 3 - 4 -", "2 - 3 2 | 1 - 7, 1", "1 - - - | - - - -"),
     bars("1 - 5 - | 8 - 5 -", "4 - 8 - | 4 - 8 -", "1 - 5 - | 4 - 8 -", "5 - 2' - | 5 - 2' -",
          "4 - 8 - | 4 - 8 -", "1 - 5 - | 8 - 5 -", "5 - 2' - | 5 - 2' -", "1 - 5 - | 1 - - -")],
  set:{ bpm:122, kit:{dum:[0],tek:[4]}, zil:true,
        arr:[ {sec:"A",ney:1,neyAll:1,drums:"none",pad:1.4}, {sec:"A",ney:.8,neyAll:1,saz:.7,drums:"light"},
              {sec:"B",saz:1,orn:1,drums:"light"}, {sec:"A",ney:1,neyAll:1,saz:.6,cura:.3,orn:1,drums:"light"} ] } });
compose("saray",{ sc:[62,63,66,67,69,70,72],                                    // D Hicaz: the palace — sparse, over a low drone
  A:[bars("1 - - - | - - 2 -", "3 - - - | 2 - 1 -", "1 - - - | - - 7, -", "1 - - - | - - - -",
          "5 - - - | 4 - 3 -", "4 - - - | 3 - 2 -", "3 - - 2 | 1 - 2 -", "1 - - - | - - - -"),
     bars("1 - - - | - - - -", "1 - - - | - - - -", "1 - - - | - - - -", "1 - - - | 5 - - -",
          "1 - - - | - - - -", "4 - - - | - - - -", "5 - - - | - - - -", "1 - - - | - - - -")],
  B:[bars("5 - - - | 6 - 5 -", "4 - - - | 5 - 4 -", "3 - - - | 4 - 3 2", "1 - - - | - - - -"),
     bars("1 - - - | - - - -", "4 - - - | - - - -", "5 - - - | - - - -", "1 - - - | - - - -")],
  set:{ bpm:92, kit:{dum:[0],tek:[]}, deep:true,
        arr:[ {sec:"A",ney:.75,neyAll:1,drums:"light",pad:1.3}, {sec:"B",ney:.6,neyAll:1,saz:.6,orn:1,drums:"light",pad:1.3} ] } });
SONGS.victory=mkSong({ bpm:132, sec:sectionsOf(TRACKS.victory), kit:{dum:[0,4],tek:[]}, zil:true,
  arr:[ {sec:"A",saz:1,cura:.5,ney:.7,orn:1} ] });
SONGS.defeat=mkSong({ bpm:74, sec:sectionsOf(TRACKS.defeat), nodrum:true,
  arr:[ {sec:"A",ney:1,neyAll:1,saz:.4,pad:1.5} ] });

/* ---------- playing a song ---------- */
function mh(a,b){                                      // stable 0..1 from two integers (the same loop always plays the same)
  let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function songFlat(s){
  if(s._f) return s._f;
  const pass=[], idx=[]; let at=0;
  s.arr.forEach((p,n)=>{ const S=s.sec[p.sec], len=S.lead.length;
    pass.push(Object.assign({at, S}, p)); for(let i=0;i<len;i++) idx.push(n); at+=len; });
  return s._f={pass, idx, total:at};
}
const holdLen=(a,j)=>{ let n=1; while(j+n<a.length && !a[j+n]) n++; return n; };
function prevNote(a,j){ for(let q=j-1;q>=0;q--) if(a[q]) return a[q]; return 0; }
// the next note of the song's scale above m
function scaleUp(s,m){
  let best=99;
  for(const pc of s.scale){ let d=(((pc-m)%12)+12)%12; if(d<0.3) d+=12; if(d<best) best=d; }
  return m+(best<=3.2 ? best : 2);
}
// a scale note strictly between a and b (the passing note), or 0
function scaleBetween(s,a,b){
  const lo=Math.min(a,b), hi=Math.max(a,b), mid=(a+b)/2; let best=0, bd=99;
  for(const pc of s.scale){ let n=lo+((((pc-lo)%12)+12)%12);
    if(n>lo+0.3 && n<hi-0.3 && Math.abs(n-mid)<bd){ bd=Math.abs(n-mid); best=n; } }
  return best;
}
// how long the ney holds the note at the head of a beat group: until the next head that has a note
function headLen(s,lead,j){
  let n=1;
  for(let q=j+1; q<lead.length && n<10; q++,n++) if(lead[q] && s.groups.includes(q%s.bar)) break;
  return n;
}
/* One eighth-note step of song `s` at time t. env.night: softer, sparser drums;
   env.tense (a fight going badly): shaker on every step and a zil on each bar. */
function songStep(s,i,t,sd,env){
  const F=songFlat(s), k=i%F.total, pn=F.idx[k], P=F.pass[pn], j=k-P.at, lead=P.S.lead, bass=P.S.bass;
  const L=lead[j], B=bass[j], pos=j%s.bar, lastBar=j>=lead.length-s.bar, M=mixFor(), night=env.night;
  const r=n=>mh(j*7+n, pn*131+7);
  const head=s.groups.includes(pos);
  const vel=(0.92+r(1)*0.16)*(pos===0 ? 1.16 : head ? 1.03 : 0.88);
  // ---- melody ----
  if(L){
    const hold=holdLen(lead,j), ring=Math.min(hold,5)*sd;
    const sazLv=(P.saz||0)*(night?0.8:1), neyLv=P.ney||0;
    let t0=t+(r(2)-0.5)*0.008;                          // nobody plays exactly on the grid
    if(sazLv>0){
      if(P.orn>=1 && head && r(3)<0.34 && prevNote(lead,j)!==L){        // çarpma: a flick from the note above
        pluckStr(M.saz,scaleUp(s,L),t0,0.055,LV.saz*sazLv*vel*0.55,"saz",[0]); t0+=0.045; }
      pluckStr(M.saz,L,t0,ring+0.09,LV.saz*sazLv*vel,"saz",[0,7]);
      if(P.orn>=1 && hold>1){                           // a held note is kept alive with the plectrum
        const n=Math.min(hold,4)*2;
        for(let q=1;q<n;q++) pluckStr(M.saz,L,t+q*sd/2,sd*0.62,LV.saz*sazLv*vel*(q%2?0.4:0.52),"saz",[0]);
      } else if(P.orn>=2 && hold===1 && lead[j+1] && r(4)<0.6){         // a passing note across a third
        const mid=Math.abs(lead[j+1]-L)>=2.8 && Math.abs(lead[j+1]-L)<=4.6 ? scaleBetween(s,L,lead[j+1]) : 0;
        if(mid) pluckStr(M.saz,mid,t+sd/2,sd*0.62,LV.saz*sazLv*vel*0.5,"saz",[0]);
      }
    }
    if(P.cura) pluckStr(M.cura,L+12>93 ? L : L+12,t0,Math.min(ring,sd*1.6)+0.06,LV.cura*P.cura*vel,"saz",[0,6]);
    if(neyLv>0){
      if(P.neyAll) ney(M.ney,L,t,hold*sd*1.03,LV.ney*neyLv*vel);
      else if(head) ney(M.ney,L,t,headLen(s,lead,j)*sd*1.02,LV.ney*neyLv*(pos===0?1.08:1));
    }
  }
  // ---- bass string and drone ----
  if(B) pluckStr(M.bass,B,t,Math.min(holdLen(bass,j),6)*sd+0.1,LV.bass*(pos===0?1.1:0.9),"bass",[0]);
  if(pos===0 && P.pad!==0){
    let root=0; for(let q=j;q<j+s.bar && q<bass.length;q++) if(bass[q]){ root=bass[q]; break; }
    if(root) drone(M.pad,[root+12,root+19],t,s.bar*sd,LV.pad*(P.pad||1)*(night?1.3:1));
  }
  // ---- percussion ----
  const dm = s.nodrum ? "none" : night && (P.drums||"full")==="full" ? "light" : (P.drums||"full");
  if(dm==="full"){
    const K=s.kit, hv=s.heavy?1.25:1;
    if(K.dum.includes(pos)) dum(M.drum,t,LV.dum*hv*(pos===0?1:0.85),s.deep);
    else if(K.tek.includes(pos)) tek(M.drum,t,LV.tek*hv);
    else if(r(5)<(s.drive?0.5:0.3)) ka(M.drum,t,LV.ka*(0.6+r(6)*0.5));
    if(P.fill && lastBar && pos>=s.bar-3) tek(M.drum,t+sd/2,LV.tek*(0.5+0.2*(pos-(s.bar-3))));   // a roll into the next section
    if(s.zil && pos===0 && ((j/s.bar)&1)===0) zil(M.drum,t,LV.zil);
    if(s.drive && pos%2===0) def(M.drum,t,LV.def);
  } else if(dm==="light"){
    if(pos===0) dum(M.drum,t,LV.dum*0.7,s.deep);
    else if(pos===s.kit.tek[0]) tek(M.drum,t,LV.tek*0.55);
  }
  if(env.tense){ def(M.drum,t,LV.def*1.3); if(pos===0) zil(M.drum,t,LV.zil*1.6); }
}
// the short tunes that step in front of the music (healer, evolution), on saz and zil
function jingleNew(seq){
  const M=mixFor(); let t=AC.currentTime+0.02;
  for(const [f,d] of seq){
    const m=69+12*Math.log2(f/440);
    pluckStr(M.saz,m,t,d*2.2,LV.saz*1.5,"saz",[0,7]); pluckStr(M.cura,m+12,t,d*1.6,LV.cura*1.2,"saz",[0]);
    t+=d;
  }
  zil(M.drum,t-seq[seq.length-1][1],LV.zil*2.5);
}
