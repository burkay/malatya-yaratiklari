"use strict";
/* ============================================================
   music — the instrument engine (v2.5.1; arranged anew in v2.5.2).
   audio.js keeps the buses, the SFX and the original 8-bit voices;
   this file decides what a tune is played ON and how it is arranged
   over a long loop, and holds the themes written since.
   The brief since v2.5.2 is "oriental, but modern": the tune stays on
   Anatolian instruments, the floor under it is a modern rhythm section.
   Everything is synthesised in code — nothing is sampled:
     saz / cura          plucked strings (Karplus–Strong, baked into buffers)
     ney                 blown: soft harmonics, breath, a scoop, late vibrato
     düm · tek · ka      darbuka strokes; zil (finger cymbals)
     kick · clap · hat   the modern kit; the kick ducks everything else a little
     synth bass          a short filtered saw with a sine under it
   in a small room (convolution reverb), with a tempo-synced echo that
   only opens in the thin passes.
   Two rules keep it from crowding: ONE instrument carries the tune at a
   time (a second may answer phrase by phrase, never double it), and a
   pass adds at most one extra (a bouncing bass OR off-beat stabs).
   SONGS[id] is what plays; SET.chip switches back to the old 8-bit
   voices (schedStep in audio.js), kept so the two can be compared.
   ============================================================ */

/* ---------- the room, the echo and the instrument channels ---------- */
let MX=null;
// impulse response of a small room: decaying noise that gets darker as it dies
const SYN_SR=44100;                                    // everything baked into buffers is computed at this rate,
                                                       // so it sounds the same on a 44.1, 48 or 96 kHz device
function roomIR(ac){
  const sr=SYN_SR, len=Math.floor(sr*1.1), pre=Math.floor(sr*0.01);
  const out=ac.sampleRate, olen=Math.floor(len*out/sr), buf=ac.createBuffer(2,olen,out), d=new Float32Array(len+1);
  for(let c=0;c<2;c++){
    let lp=0, seed=(c+1)*9973; d.fill(0);
    for(let i=pre;i<len;i++){
      seed=(seed*1664525+1013904223)>>>0;
      const tt=(i-pre)/sr, a=0.55-0.42*Math.min(1,tt/0.9);
      lp+=a*((seed/2147483648-1)-lp);
      d[i]=lp*Math.exp(-tt/0.16);
    }
    const o=buf.getChannelData(c);                     // a ConvolverNode wants the context's own rate
    for(let i=0;i<olen;i++){ const x=i*sr/out, k=Math.floor(x); o[i]=d[k]+(d[k+1]-d[k])*(x-k); }
  }
  return buf;
}
/* Built once per AudioContext. A channel is: input gain → EQ → pan → `duck` (+ a send
   to the room, + a feed to the echo). `duck` is the gain the kick pushes down for a
   moment; the drums go round it. */
function mixFor(){
  if(MX && MX.ac===AC) return MX;
  const ac=AC, top=ac.createBiquadFilter(), duck=ac.createGain();
  top.type="highshelf"; top.frequency.value=4500; top.gain.value=-5;    // nothing here needs a sharp top end
  top.connect(BUS.xf); duck.connect(top);
  let rev=null;
  try{ rev=ac.createConvolver(); rev.buffer=roomIR(ac); rev.connect(top); }catch(e){ rev=null; }
  const ein=ac.createGain(), dly=ac.createDelay(1.6), dlp=ac.createBiquadFilter(), fb=ac.createGain();
  ein.gain.value=0; dly.delayTime.value=0.5; dlp.type="lowpass"; dlp.frequency.value=2200; fb.gain.value=0.28;
  ein.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(duck);
  const ch=(pan,send,eq,echo,dry)=>{
    const inp=ac.createGain(); let n=inp;
    for(const [type,f,g,q] of eq){ const b=ac.createBiquadFilter(); b.type=type; b.frequency.value=f;
      if(g!=null) b.gain.value=g; if(q!=null) b.Q.value=q; n.connect(b); n=b; }
    if(pan && ac.createStereoPanner){ const p=ac.createStereoPanner(); p.pan.value=pan; n.connect(p); n=p; }
    n.connect(dry ? top : duck);
    if(rev && send){ const s=ac.createGain(); s.gain.value=send; n.connect(s); s.connect(rev); }
    if(echo) n.connect(ein);
    return inp;
  };
  return MX={ ac, duck, ein, dly, es:-1, dt:0,
    saz: ch(-0.14, 0.11, [["peaking",330,2,1],["lowpass",2600,null,0.5]], true),    // the body of the instrument
    cura:ch( 0.28, 0.12, [["highpass",420,null,0.5],["lowpass",4600,null,0.5]], true),
    ney: ch( 0.16, 0.22, [["lowpass",3800,null,0.6]], true),
    bass:ch( 0,    0,    [["lowpass",1100,null,0.5]]),
    pad: ch( 0,    0.25, []),
    drum:ch( 0,    0.05, [], false, true) };
}
// the kick leans on everything else for a moment — the "pump" of a dance mix, kept shallow
function pump(M,t,sd,depth){
  const g=M.duck.gain;
  g.setValueAtTime(1,t); g.linearRampToValueAtTime(depth,t+0.012); g.linearRampToValueAtTime(1,t+Math.min(0.2,sd*0.9));
}

/* ---------- plucked strings: Karplus–Strong, one buffer per pitch ----------
   A burst of noise the length of one period goes round a delay line through a
   two-tap filter; what comes out is a plucked string. The burst is shaped by
   where the string is plucked (a comb), the filter by how bright the string
   is. The buffer is tuned to a whole number of samples, so the exact pitch —
   quarter-tones included — comes from the playback rate. */
const STRKIND={ //  len s · S: loop filter (lower = brighter) · t60 at 220 Hz · bright: the pick · pick: position
  saz:  {len:0.85, S:0.5,  t60:1.2, bright:0.18, pick:0.28} };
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
  const a=Math.min(0.045,dur*0.25), r=Math.min(0.12,dur*0.35);
  o.setPeriodicWave(neyWave());
  o.frequency.setValueAtTime(f*0.988,t); o.frequency.exponentialRampToValueAtTime(f,t+Math.min(0.06,dur*0.3));   // it scoops up into the note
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

/* ---------- drone and darbuka ---------- */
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
  noiseHit(t,0.035,vol*0.35,"lowpass",900,0.5,0,ch);  // the hand on the skin
}
function tek(ch,t,vol){                                // the sharp stroke at the rim
  noiseHit(t,0.05,vol,"bandpass",2500,1.4,0,ch);
  const o=AC.createOscillator(), g=quietGain();
  o.type="triangle"; o.frequency.setValueAtTime(760,t); o.frequency.exponentialRampToValueAtTime(560,t+0.06);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol*0.55,t+0.002); g.gain.exponentialRampToValueAtTime(0.0001,t+0.07);
  o.connect(g).connect(ch); o.start(t); o.stop(t+0.09);
}
function ka(ch,t,vol){ noiseHit(t,0.03,vol,"bandpass",1500,1.2,0,ch); }                 // a ghost stroke between the two
function zil(ch,t,vol){
  for(const [f,a] of [[3830,1],[5440,0.7],[7260,0.45]]){ const o=AC.createOscillator(), g=quietGain();
    o.type="sine"; o.frequency.value=f;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol*a,t+0.002); g.gain.exponentialRampToValueAtTime(0.0001,t+0.32);
    o.connect(g).connect(ch); o.start(t); o.stop(t+0.34); }
}

/* ---------- the modern half: kick, clap, hat, synth bass ---------- */
function mKick(ch,t,vol,deep){
  const f0=deep?44:52, o=AC.createOscillator(), g=quietGain();
  o.type="sine"; o.frequency.setValueAtTime(f0*3.4,t);
  o.frequency.exponentialRampToValueAtTime(f0*1.25,t+0.03); o.frequency.exponentialRampToValueAtTime(f0,t+0.16);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+0.003);
  g.gain.setValueAtTime(vol,t+0.05); g.gain.exponentialRampToValueAtTime(0.0001,t+(deep?0.36:0.26));
  o.connect(g).connect(ch); o.start(t); o.stop(t+0.4);
  const k=AC.createOscillator(), kg=quietGain();       // a knock an octave up: what a phone speaker hears of it
  k.type="triangle"; k.frequency.setValueAtTime(f0*5,t); k.frequency.exponentialRampToValueAtTime(f0*2.2,t+0.05);
  kg.gain.setValueAtTime(0,t); kg.gain.linearRampToValueAtTime(vol*0.4,t+0.002); kg.gain.exponentialRampToValueAtTime(0.0001,t+0.07);
  k.connect(kg).connect(ch); k.start(t); k.stop(t+0.09);
  noiseHit(t,0.012,vol*0.25,"highpass",1800,0.5,0,ch);
}
function clap(ch,t,vol){                               // three quick hands, then the room
  for(const d of [0,0.011,0.023]) noiseHit(t+d,0.02,vol*0.7,"bandpass",1500,1.1,0,ch);
  noiseHit(t+0.03,0.13,vol,"bandpass",1300,0.9,0,ch);
}
function mHat(ch,t,vol){ noiseHit(t,0.035,vol,"highpass",7500,0.6,0,ch); }
function sbass(ch,m,t,dur,vol){
  const f=midi(m), o=AC.createOscillator(), u=AC.createOscillator(), fl=AC.createBiquadFilter(), og=AC.createGain(), g=quietGain(), e=t+dur;
  o.type="sawtooth"; u.type="sine"; o.frequency.value=f; u.frequency.value=f; og.gain.value=0.55;
  fl.type="lowpass"; fl.Q.value=1.2;                   // the filter snaps shut: that is the "pluck" of a synth bass
  fl.frequency.setValueAtTime(Math.min(1500,f*9),t); fl.frequency.exponentialRampToValueAtTime(Math.max(180,f*2.2),t+0.11);
  const r=Math.min(0.05,dur*0.4);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+0.005);
  g.gain.linearRampToValueAtTime(vol*0.8,e-r); g.gain.linearRampToValueAtTime(0,e);
  o.connect(fl).connect(og).connect(g); u.connect(g); g.connect(ch);
  o.start(t); u.start(t); o.stop(e+0.02); u.stop(e+0.02);
}
// levels, balanced by offline renders (music ≈ 0.02 RMS in all, like the 8-bit engine)
const LV={ saz:0.044, cura:0.04, ney:0.024, sb:0.0085, stab:0.016, pad:0.003,
           dum:0.1, tek:0.055, ka:0.028, zil:0.0045, kick:0.042, clap:0.065, hat:0.011 };

/* ============================================================
   SONGS — a tune and its arrangement.
     sec:   {A:{lead,bass}, B:…, C:…}   eighth-note steps; 0 = the previous note rings on,
            -1 = a rest (written "." in mel() notation)
     arr:   the passes of one loop. Each pass plays one section and says how:
              lead: "saz" | "cura" | "ney"   who carries the tune
              ans:  the same — takes every second phrase (ph bars long; default 1, or 2
                    in sections of 8 bars). An answering ney sings only the note at the
                    head of each beat group, held, instead of every note.
              drums: "full" (kick, clap, hat over the darbuka) · "darb" (darbuka alone) ·
                     "clap" (claps and ghost strokes, no low end) · "none"
              bass: 0 none · 1 as written · 2 + an octave pop on the last step of each beat group
              stab: off-beat root-and-fifth plucks on the cura
              vary: the tune with a lilt (see varied) · orn: 0 plain · 1 grace notes, tremolo
                    on long notes · 2 + passing notes
              echo: opens the echo · pad: a drone bed (level) · fill: a roll into the next
              section · stop: everything but a darbuka roll stops before the next section
              or: the section to play instead when the song has no `sec`
     kit:   {dum:[…], tek:[…]} positions in the bar — kick and clap; the beat groups come from it
     darb:  the darbuka's own strokes per position (D, T, k), derived from the kit
     scale: the makam's notes, for ornaments
   ============================================================ */
const SONGS={};
const ARR={
  // a village: the riff alone → the beat comes in → question and answer → lift →
  // a clap break and a stop → the drop → a lighter turn with the ney → home
  village:[ {sec:"C",or:"A",lead:"saz",drums:"darb",bass:0,echo:1},
            {sec:"A",lead:"saz",drums:"full",bass:1},
            {sec:"A",lead:"saz",ans:"cura",drums:"full",bass:2,vary:1,orn:1,fill:1},
            {sec:"B",lead:"saz",drums:"full",bass:1,stab:1},
            {sec:"C",or:"B",lead:"cura",drums:"clap",bass:1,stop:1},
            {sec:"A",lead:"saz",drums:"full",bass:2,orn:2},
            {sec:"B",lead:"saz",ans:"ney",drums:"darb",bass:1,echo:1,fill:1},
            {sec:"A",lead:"saz",ans:"cura",drums:"full",bass:2,orn:1,stop:1} ],
  // the same shape for a village whose voice is the ney (Rüzgârtepe): the strings do the answering
  breeze: [ {sec:"C",or:"A",lead:"saz",drums:"darb",bass:0,echo:1},
            {sec:"A",lead:"ney",drums:"full",bass:1},
            {sec:"A",lead:"ney",ans:"saz",drums:"full",bass:2,fill:1},
            {sec:"B",lead:"saz",drums:"full",bass:1,stab:1,orn:1},
            {sec:"C",or:"B",lead:"cura",drums:"clap",bass:1,stop:1},
            {sec:"A",lead:"ney",ans:"cura",drums:"full",bass:2},
            {sec:"B",lead:"ney",drums:"darb",bass:1,echo:1,fill:1},
            {sec:"A",lead:"ney",ans:"saz",drums:"full",bass:2,orn:1,stop:1} ],
  battle: [ {sec:"A",lead:"saz",drums:"full",bass:1},
            {sec:"A",lead:"saz",ans:"cura",drums:"full",bass:2,orn:1,fill:1},
            {sec:"B",lead:"saz",drums:"full",bass:1,stab:1},
            {sec:"A",lead:"cura",ans:"saz",drums:"clap",bass:1,stop:1},
            {sec:"B",lead:"saz",ans:"ney",drums:"full",bass:2,orn:1},
            {sec:"A",lead:"saz",drums:"full",bass:2,orn:2,fill:1} ],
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
  o.bar=o.bar||8;
  const std=!o.kit;
  o.kit=o.kit||{dum:[0,4], tek:[2,6]};
  const G=o.groups=[...new Set([0,...o.kit.dum,...o.kit.tek])].sort((a,b)=>a-b);
  const isH=p=>G.includes(((p%o.bar)+o.bar)%o.bar);
  o.tails=[]; for(let p=0;p<o.bar;p++) if(!isH(p) && isH(p+1)) o.tails.push(p);       // the last step of each beat group
  if(typeof o.darb==="string") o.darb=[...o.darb].map(c=>c==="-" ? null : c);          // written out: "D-----k-"
  else if(std && o.bar===8) o.darb=["D","T",null,"T","D",null,"T",null];              // maksum, under the backbeat
  else { o.darb=[]; for(let p=0;p<o.bar;p++)
    o.darb.push(o.kit.dum.includes(p) ? "D" : o.kit.tek.includes(p) ? "T" : !isH(p) && !isH(p-1) ? "k" : null); }
  let sp=G.find(g=>g>=o.bar/2 && o.bar-g<=4);                                                       // where a stop begins in the last bar
  if(sp==null || o.bar-sp<2) sp=G.slice().reverse().find(g=>g>0 && o.bar-g>=2);
  o.stopPos = sp==null ? o.bar-2 : sp;
  const pcs=new Set();
  if(o.scale) for(const n of o.scale) pcs.add(((n%12)+12)%12);
  else for(const k in o.sec) for(const n of o.sec[k].lead) if(n>0) pcs.add(((n%12)+12)%12);
  o.scale=[...pcs];
  o.arr=(o.arr||ARR[o.main==="ney"?"breeze":"village"])
    .map(p=>o.sec[p.sec] ? p : p.or && o.sec[p.or] ? Object.assign({},p,{sec:p.or}) : null).filter(Boolean);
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

/* ---- the villages, Anatolian arrangements: A and B are the v2.4.1 tunes. C is each
        village's riff (v2.5.2): short, rhythmic, full of rests, over a bass that moves —
        it opens the loop on its own and comes back as the clap break. All original. ---- */
function villageC(id,sc,lead,bass){
  const tk=TRACKS[id], sec=sectionsOf(tk);
  sec.C={lead:mel(sc,lead), bass:mel(low(sc),bass)};
  SONGS[id]=mkSong({ bpm:tk.bpm, bar:tk.bar, sec, kit:kitOf(tk), scale:sc, main:tk.flute?"ney":"saz", zil:true });
}
villageC("world_a",[67,69,70.5,72,74,76,78],                                    // Battalgazi — Rast, 7/8
  bars("5 . 5 | 6 . | 5 .", "4 . 4 | 5 . | 3 .", "5 . 5 | 6 . | 8 .", "5 4 3 | 2 . | 1 ."),
  bars("1 - - | 1 - | 5 -", "4 - - | 4 - | 1 -", "1 - - | 1 - | 5 -", "5 - - | 5 - | 1 -"));
villageC("kanyon_a",[69,70.5,72,74,76,78,79],                                   // Tohma — Hüseyni, 9/8
  bars("5 5 | . 5 | 6 5 | 4 . .", "4 4 | . 4 | 5 4 | 3 . .", "5 5 | . 5 | 6 5 | 8 . 7", "5 4 | 3 2 | 3 2 | 1 . ."),
  bars("1 - | 5 - | 1 - | 5 - -", "7, - | 4 - | 7, - | 4 - -", "1 - | 5 - | 1 - | 5 - -", "5 - | 5 - | 1 - | 1 - -"));
villageC("nemrut_a",[69,70,73,74,76,77,79],                                     // Köz — Hicaz, 5/8
  bars("1 . | 1 2 3", "2 . | 1 . .", "1 . | 1 2 3", "4 . | 5 . 4", "5 . | 5 4 3", "4 . | 3 2 1", "2 . | 3 2 1", "1 . | 1 . ."),
  bars("1 - | 5 - -", "2 - | 1 - -", "1 - | 5 - -", "4 - | 4 - -", "1 - | 5 - -", "1 - | 5 - -", "2 - | 2 - -", "1 - | 1 - -"));
villageC("aslantepe_a",[69,70.5,72,74,76,77,79],                                // Höyük — Uşşak, 10/8
  bars("4 . 4 | 3 . | 4 . | 5 . .", "4 . 4 | 3 . | 2 . | 1 . .", "4 . 4 | 3 . | 4 . | 5 . 6", "5 4 3 | 4 . | 2 . | 1 . ."),
  bars("1 - - | 1 - | 5 - | 5 - -", "7, - - | 7, - | 1 - | 1 - -", "6, - - | 6, - | 7, - | 7, - -", "4 - - | 4 - | 5 - | 1 - -"));
villageC("kar_a",[71,72.5,74,76,78,80,81],                                      // Beydağı — Hüseyni (high), 7/8
  bars("5 5 | 8 . | 7 . .", "5 5 | 6 . | 5 . .", "4 4 | 6 . | 5 . .", "4 3 | 2 . | 3 . .",
       "5 5 | 8 . | 7 . .", "5 5 | 6 . | 5 . 4", "3 3 | 4 . | 3 . 2", "1 . | 1 . | 1 . ."),
  bars("1 - | 5 - | 1 - -", "1 - | 5 - | 1 - -", "4 - | 8 - | 4 - -", "7, - | 4 - | 7, - -",
       "1 - | 5 - | 1 - -", "1 - | 5 - | 1 - -", "7, - | 4 - | 5 - -", "1 - | 5 - | 1 - -"));
villageC("yagmur_a",[74,75,77,79,81,82,84],                                     // Sürgü — Kürdi, 6/8
  bars("1 . 1 | 3 . 4", "5 . 5 | 4 . 3", "1 . 1 | 3 . 4", "5 . 7 | 5 . .", "8 . 8 | 7 . 6", "5 . 5 | 4 . 3", "4 . 3 | 2 . 3", "1 . . | 1 . ."),
  bars("1 - - | 5 - -", "1 - - | 5 - -", "6, - - | 3 - -", "7, - - | 7, - -", "1 - - | 5 - -", "4 - - | 8 - -", "7, - - | 4 - -", "1 - - | 1 - -"));
villageC("gunes_a",[67,69,71,72,74,76,78],                                      // Günova — Mahur, halay
  bars("5 . 5 5 | . 6 5 .", "3 . 3 3 | . 4 3 .", "4 . 4 4 | . 5 6 7", "8 . 5 . | 1 . . ."),
  bars("1 - 5 - | 1 - 5 -", "6, - 3 - | 6, - 3 -", "4 - 8 - | 5 - 2' -", "1 - 5 - | 1 - - -"));
villageC("ruzgar_a",[69,70.5,72,74,76,78,79],                                   // Rüzgârtepe — Hüseyni, 5/8; the ney leads, the strings answer
  bars("5 . 5 | 6 .", "5 . 4 | 5 .", "5 . 5 | 6 .", "8 . 7 | 5 .", "4 . 4 | 5 .", "4 . 3 | 4 .", "3 . 4 | 3 2", "1 . . | 1 ."),
  bars("1 - - | 5 -", "1 - - | 5 -", "1 - - | 5 -", "3 - - | 7 -", "7, - - | 4 -", "7, - - | 4 -", "4 - - | 5 -", "1 - - | 1 -"));

/* ---- fights. The wild-battle tune is the old one; every other kind of fight has a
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
        arr:[ {sec:"A",lead:"ney",drums:"darb",bass:1,pad:1}, {sec:"A",lead:"saz",ans:"ney",drums:"full",bass:1,orn:1},
              {sec:"B",lead:"saz",drums:"full",bass:1,stab:1}, {sec:"A",lead:"ney",ans:"saz",drums:"full",bass:1,orn:1,stop:1},
              {sec:"B",lead:"saz",ans:"cura",drums:"full",bass:2,orn:1}, {sec:"A",lead:"saz",drums:"full",bass:2,orn:2,fill:1} ] } });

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
  set:{ bpm:126, zil:true,
        arr:[ {sec:"A",lead:"saz",drums:"darb",bass:0,echo:1}, {sec:"A",lead:"saz",ans:"ney",drums:"full",bass:1},
              {sec:"B",lead:"saz",drums:"full",bass:1,stab:1,orn:1,fill:1}, {sec:"A",lead:"saz",ans:"cura",drums:"full",bass:1,orn:1,stop:1} ] } });
compose("saray",{ sc:[62,63,66,67,69,70,72],                                    // D Hicaz: the palace — sparse, over a low drone
  A:[bars("1 - - - | - - 2 -", "3 - - - | 2 - 1 -", "1 - - - | - - 7, -", "1 - - - | - - - -",
          "5 - - - | 4 - 3 -", "4 - - - | 3 - 2 -", "3 - - 2 | 1 - 2 -", "1 - - - | - - - -"),
     bars("1 - - - | - - - -", "1 - - - | - - - -", "1 - - - | - - - -", "1 - - - | 5 - - -",
          "1 - - - | - - - -", "4 - - - | - - - -", "5 - - - | - - - -", "1 - - - | - - - -")],
  B:[bars("5 - - - | 6 - 5 -", "4 - - - | 5 - 4 -", "3 - - - | 4 - 3 2", "1 - - - | - - - -"),
     bars("1 - - - | - - - -", "4 - - - | - - - -", "5 - - - | - - - -", "1 - - - | - - - -")],
  set:{ bpm:92, kit:{dum:[0],tek:[]}, darb:"D-----k-", deep:true,
        arr:[ {sec:"A",lead:"ney",drums:"darb",bass:1,pad:1.3,echo:1}, {sec:"B",lead:"saz",ans:"ney",drums:"darb",bass:1,pad:1.3,orn:1} ] } });
SONGS.victory=mkSong({ bpm:132, sec:sectionsOf(TRACKS.victory), zil:true,
  arr:[ {sec:"A",lead:"saz",ans:"cura",drums:"full",bass:2,orn:1} ] });
SONGS.defeat=mkSong({ bpm:74, sec:sectionsOf(TRACKS.defeat), nodrum:true,
  arr:[ {sec:"A",lead:"ney",bass:1,pad:1.5} ] });

/* ---------- playing a song ---------- */
function mh(a,b){                                      // stable 0..1 from two integers (the same loop always plays the same)
  let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
/* The same tune with a lilt: where a beat group is filled with notes, one inner note is
   left out and the one before it rings on — long–short instead of a row of equal notes.
   The last bar (the cadence) is kept as written. */
function varied(s,a){
  const out=a.slice(), bar=s.bar, G=s.groups, nb=Math.round(a.length/bar);
  for(let b=0;b<nb-1;b++) for(let gi=0;gi<G.length;gi++){
    const g0=b*bar+G[gi], g1=b*bar+(gi+1<G.length ? G[gi+1] : bar), n=g1-g0;
    let full=n>1; for(let q=g0;q<g1;q++) if(!(a[q]>0)) full=false;
    if(!full) continue;
    if(n>=3) out[g0+1]=0; else if((gi+b)%2===1) out[g0+1]=0;
  }
  return out;
}
function songFlat(s){
  if(s._f) return s._f;
  const pass=[], idx=[]; let at=0;
  s.arr.forEach((p,n)=>{ const S=s.sec[p.sec], len=S.lead.length, nb=Math.round(len/s.bar), P=Object.assign({at, S}, p);
    P.mel = p.vary ? varied(s,S.lead) : S.lead;                    // the tune as this pass plays it
    P.ph  = (p.ph || (nb>=8 ? 2 : 1))*s.bar;                       // phrase length in steps (question / answer)
    P.stopAt = p.stop ? len-s.bar+s.stopPos : -1;
    P.root=[];                                                     // each bar's root: its first bass note
    for(let b=0;b<nb;b++){ let r0=0; for(let q=b*s.bar;q<(b+1)*s.bar;q++) if(S.bass[q]>0){ r0=S.bass[q]; break; } P.root.push(r0); }
    let hi=0; for(const m of S.lead) if(m>hi) hi=m;
    P.cu = hi+12<=93 ? 12 : 0;                                     // the cura sits an octave up where the tune leaves room
    pass.push(P); for(let i=0;i<len;i++) idx.push(n); at+=len; });
  return s._f={pass, idx, total:at};
}
const holdLen=(a,j)=>{ let n=1; while(j+n<a.length && !a[j+n]) n++; return n; };
function prevNote(a,j){ for(let q=j-1;q>=0;q--) if(a[q]>0) return a[q]; return 0; }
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
// how long a singing ney holds the note at the head of a beat group: until the next head with a note, or a rest
function headLen(s,a,j){
  let n=1;
  for(let q=j+1; q<a.length && n<10; q++,n++) if(a[q]<0 || (a[q]>0 && s.groups.includes(q%s.bar))) break;
  return n;
}
/* One eighth-note step of song `s` at time t. env.night: softer, darbuka only, no extras;
   env.tense (a fight going badly): hats in sixteenths and a zil on each bar. */
function songStep(s,i,t,sd,env){
  const F=songFlat(s), k=i%F.total, pn=F.idx[k], P=F.pass[pn], j=k-P.at, tune=P.mel, bass=P.S.bass;
  const bar=s.bar, pos=j%bar, bi=(j-pos)/bar, M=mixFor(), night=env.night, D=M.drum;
  const r=n=>mh(j*7+n, pn*131+7);
  const head=s.groups.includes(pos), root=P.root[bi];
  const stopped=P.stopAt>=0 && j>=P.stopAt, left=P.stopAt>=0 ? P.stopAt-j : 99;      // the band holds its breath
  const vel=(0.92+r(1)*0.16)*(pos===0 ? 1.14 : head ? 1.03 : 0.9);
  if(pos===0){                                           // the echo: open or shut for this bar, three steps long
    const es=P.echo ? 0.2*P.echo : 0;
    if(M.es!==es){ M.es=es; M.ein.gain.setTargetAtTime(es,t,0.03); }
    if(Math.abs(M.dt-sd*3)>1e-4){ M.dt=sd*3; M.dly.delayTime.setValueAtTime(sd*3,t); }
  }
  // ---- the tune: one instrument at a time ----
  const L=tune[j];
  if(L>0 && !stopped){
    const phN=Math.floor(j/P.ph), who=P.ans && (phN&1) ? P.ans : P.lead;
    const hold=Math.min(holdLen(tune,j),left), lv=(night?0.85:1)*vel;
    if(who==="ney"){
      if(P.ans!=="ney") ney(M.ney,L,t,hold*sd*(hold>1?1.02:0.97),LV.ney*lv);
      else if(head) ney(M.ney,L,t,Math.min(headLen(s,tune,j),left,(phN+1)*P.ph-j)*sd,LV.ney*lv*0.9);   // the answer is sung, not picked
    } else {
      const cu=who==="cura", ch=cu?M.cura:M.saz, up=cu?P.cu:0, v=(cu?LV.cura:LV.saz)*lv;
      let t0=t+(r(2)-0.5)*0.008;                          // nobody plays exactly on the grid
      if(P.orn>=1 && head && r(3)<0.3 && prevNote(tune,j)!==L){          // çarpma: a flick from the note above
        pluckStr(ch,scaleUp(s,L)+up,t0,0.055,v*0.5,"saz",[0]); t0+=0.045; }
      pluckStr(ch,L+up,t0,Math.min(hold,cu?3:5)*sd+(hold>1?0.08:0.03),v,"saz",cu?[0,6]:[0,7]);
      if(P.orn>=1 && hold>=3){                            // a long note is kept alive with the plectrum
        const n=Math.min(hold,4)*2;
        for(let q=1;q<n;q++) pluckStr(ch,L+up,t+q*sd/2,sd*0.6,v*(q%2?0.36:0.48),"saz",[0]);
      } else if(P.orn>=2 && hold===1 && tune[j+1]>0 && r(4)<0.5){        // a passing note across a third
        const d=Math.abs(tune[j+1]-L), mid=d>=2.8 && d<=4.6 ? scaleBetween(s,L,tune[j+1]) : 0;
        if(mid) pluckStr(ch,mid+up,t+sd/2,sd*0.6,v*0.5,"saz",[0]);
      }
    }
  }
  // ---- bass, stabs, drone ----
  const bm=P.bass==null ? 1 : P.bass, B=bass[j];
  if(bm && !stopped){
    if(B>0) sbass(M.bass,B,t,Math.min(holdLen(bass,j),left,night?3:2)*sd*0.9,LV.sb*(pos===0?1.1:0.92));
    else if(bm>=2 && !night && root && s.tails.includes(pos)) sbass(M.bass,root+12,t,sd*0.62,LV.sb*0.55);   // the bounce
  }
  if(P.stab && !stopped && !night && root && !head){
    const v=LV.stab*(s.groups.includes(pos-1) ? 1 : 0.7);                // the one right after a beat is the strong one
    pluckStr(M.cura,root+24,t,sd*0.55,v,"saz",[0]); pluckStr(M.cura,root+31,t,sd*0.55,v*0.9,"saz",[0]);
  }
  if(P.pad && pos===0 && root && !stopped) drone(M.pad,[root+12,root+19],t,Math.min(bar,left)*sd,LV.pad*P.pad*(night?1.3:1));
  // ---- percussion ----
  let dm=s.nodrum ? "none" : (P.drums||"full");
  if(night && dm!=="none") dm="darb";
  if(dm==="none") return;
  const K=s.kit, hv=(s.heavy?1.2:1)*(K.dum.length>2?0.72:1), stroke=s.darb[pos], cl=LV.clap*(K.tek.length>2?0.75:1);
  if(stopped){                                           // a darbuka roll fills the stop, growing
    const tot=P.S.lead.length-P.stopAt, n=j-P.stopAt, up=n/tot;
    tek(D,t,LV.tek*(0.5+0.5*up)); ka(D,t+sd/2,LV.ka*(0.8+0.8*up));
    if(n===tot-1) tek(D,t+sd/2,LV.tek*0.9);
    return;
  }
  if(j===0 && F.pass[(pn+F.pass.length-1)%F.pass.length].stopAt>=0) zil(D,t,LV.zil*2);     // …and the band lands
  if(dm==="full"){
    if(K.dum.includes(pos)){ mKick(D,t,LV.kick*hv*(pos===0?1:0.88),s.deep); dum(D,t,LV.dum*0.3,s.deep); pump(M,t,sd,s.heavy?0.55:0.62); }
    if(K.tek.includes(pos)) clap(D,t,cl*hv);
    if(stroke==="T") tek(D,t,LV.tek*0.6); else if(stroke==="k") ka(D,t,LV.ka*0.8);
    mHat(D,t,LV.hat*(head?0.65:1));
    if(s.drive && !head) mHat(D,t+sd/2,LV.hat*0.45);
  } else if(dm==="darb"){
    const q=night?0.7:1;
    if(stroke==="D") dum(D,t,LV.dum*q*(pos===0?1:0.85),s.deep);
    else if(stroke==="T") tek(D,t,LV.tek*q*0.9);
    else if(stroke==="k" || (!head && !night && r(5)<0.3)) ka(D,t,LV.ka*(0.6+r(6)*0.5));
  } else if(dm==="clap"){
    if(K.tek.includes(pos)) clap(D,t,cl);
    if(stroke==="T" || stroke==="k") ka(D,t,LV.ka*0.9);
    if(head) mHat(D,t,LV.hat*0.8);
    if(pos===0) dum(D,t,LV.dum*0.55,s.deep);              // one soft düm so the bar still has a floor
  }
  if(P.fill && P.stopAt<0 && j>=P.S.lead.length-bar && pos>=bar-3) tek(D,t+sd/2,LV.tek*(0.45+0.2*(pos-(bar-3))));   // a roll into the next section
  if(s.zil && pos===0 && (bi&1)===0) zil(D,t,LV.zil);
  if(env.tense){ mHat(D,t+sd/2,LV.hat*1.1); if(pos===0) zil(D,t,LV.zil*1.6); }
}
// the short tunes that step in front of the music (healer, evolution), on saz and zil
function jingleNew(seq){
  if(!seq.length) return;
  const M=mixFor(); let t=AC.currentTime+0.02;
  for(const [f,d] of seq){
    const m=69+12*Math.log2(f/440);
    pluckStr(M.saz,m,t,d*2.2,LV.saz*1.5,"saz",[0,7]); pluckStr(M.cura,m+12,t,d*1.6,LV.cura*1.2,"saz",[0]);
    t+=d;
  }
  zil(M.drum,t-seq[seq.length-1][1],LV.zil*2.5);
}
