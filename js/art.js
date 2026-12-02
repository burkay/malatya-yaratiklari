"use strict";
/* ============================================================
   art — programmatic creature mascots (no image assets)

   drawCreature(id, cx, cy, scale, facing, mood, wear)
   mood (optional) picks the expression and the pose of hands and feet:
     idle (default) · still (idle that never blinks: one-off card pictures)
     happy · attack · hurt · tired · sick · dizzy · sleep · faint
   wear (optional, 0–3: wearLevel(hp/maxHp)) is what the blows have left on it:
   on its face a scuff, then a soft violet bruise, then crossed plasters; on its
   body whatever suits the species (a leaf that yellows and droops, ruffled
   feathers and fur, bent ears and crests, cracks in stone, scales knocked off,
   a fire that burns low: ruffle / cracks / bare / leafCol / smoke below).
   Sweet, never a wound: this is a game for fun, there is no blood in it.
   The fight passes an object instead: {wear, fall, lift} — fall 0…1 lays a
   fainted creature on the ground (most topple onto their backs, the long low
   ones flop onto their bellies: FLOP), lift raises it off its shadow (a hop).
   Each species draws its own body in paint(); the rig above it gives every
   one of them the same kit, all of it following the mood:
     face(o)                    eyes with lids and brows, a mouth, sweat, Zs
     arm / foot                 a stubby arm with a three-fingered hand, a foot with toes
     leg / birdFoot / flipper   four-legged bodies, birds, swimmers
   Local coordinates: body centre (0,0), about ±50, +x is the way it faces.
   GROUND = where a species' soles are, so each one stands on its shadow.
   ============================================================ */
const GROUND={ tohmakan:30, caglakan:30, dutkus:34, pekmezkanat:34, sazkeler:29, sazejder:29,
               korbaykus:42, korpuhu:42, bozkurt:38, kartilki:35, tipitilki:35, yagkurba:29, bulutkurba:29,
               gunbas:28, kavurbas:28, komes:36, tankartal:43 };
function wearLevel(f){ return f>=0.7 ? 0 : f>=0.45 ? 1 : f>=0.25 ? 2 : 3; }   // how worn a creature looks at this share of its HP
// How a species goes down when it faints. The long, low ones (lizards, wolves, foxes, fish, serpents) give way and
// flop onto their bellies: FLOP = how far the body sinks. The rest topple onto their backs, turning on the back
// heel: TOPPLE_R = how far behind its centre the body reaches (so it comes to rest on the ground, not in it).
const FLOP={ tohmakan:5, caglakan:5, selkagan:2, sazkeler:12, sazejder:12, bozkurt:18, kartilki:16, tipitilki:16,
             gunbas:12, kavurbas:12, alapul:25, golaga:25 };
const TOPPLE_R={ kayisah:38, altinsah:48, hasatsah:50, aslatas:38, aslakaya:46, aslankale:46, nemralev:26, nemrulkan:44,
                 battalruh:36, tankartal:42, dutkus:26, pekmezkanat:46, korbaykus:28, korpuhu:46, yagkurba:32, bulutkurba:32, yelyaprak:20 };
const SLUMP={ selkagan:0.4 };                       // an upright coil neither topples nor flops: it sinks into a heap
function drawCreature(id, cx, cy, scale, facing, mood, wear){
  scale*=(SPECIES[id].size||1);                    // evolved forms are bigger
  const XO=(wear && typeof wear==="object") ? wear : null;
  const WEAR=(XO ? XO.wear : wear)|0, WF=WEAR/3, FALL=XO ? (XO.fall||0) : 0, LIFT=XO ? (XO.lift||0) : 0;
  const G0=GROUND[id]||46, flop=FLOP[id], back=facing<0?-1:1, R0=TOPPLE_R[id]||30;
  const lie=(FALL>0 && flop==null) ? Math.min(1,FALL)*(G0*0.55+R0) : 0;      // how far behind its feet a toppled body lies
  let wearDone=false;
  const still = mood==="still";
  const M = (!mood || still) ? "idle" : mood;
  ctx.save();
  // soft contact shadow — grounded (does not bob with the idle sway)
  const air=1-Math.min(0.5,LIFT/(170*scale));         // the shadow shrinks under a hop and follows a fallen body
  ctx.fillStyle="rgba(0,0,0,.20)";
  ctx.beginPath(); ctx.ellipse(cx-back*lie*scale, cy+46*scale, (30+(FALL>0?8*Math.min(1,FALL):0))*scale*air, 8*scale*air, 0,0,7); ctx.fill();
  const ph=cx*0.045;
  let idleX=Math.sin(CLOCK*1.05+ph)*1.5;             // gentle, alive idle sway
  let idleY=Math.sin(CLOCK*1.8 +cx*0.02 )*2;
  let breath=1+Math.sin(CLOCK*2.1+cx*0.07)*0.013;    // subtle vertical breathing
  let tilt=0;                                        // the whole body leans with the mood
  if(M==="happy"){ idleY=-Math.abs(Math.sin(CLOCK*6.5+ph))*6; }                                  // hops
  else if(M==="attack"){ tilt=0.09; }
  else if(M==="hurt"){ tilt=-0.13; }
  else if(M==="tired"){ idleX*=0.4; idleY=1.5+Math.sin(CLOCK*4.6)*1.2; breath=1+Math.sin(CLOCK*4.6)*0.03; tilt=0.05; }   // pants
  else if(M==="sick"){ idleY=1+Math.sin(CLOCK*3)*1; tilt=Math.sin(CLOCK*1.5)*0.035; }
  else if(M==="dizzy"){ tilt=Math.sin(CLOCK*3.1)*0.11; }
  else if(M==="sleep"){ idleX=0; idleY=2; breath=1+Math.sin(CLOCK*1.3)*0.035; tilt=0.06; }
  else if(M==="faint"){ idleX=0; idleY=0; breath=1; tilt=-0.2; }
  ctx.translate(cx+idleX, cy+idleY-LIFT); ctx.scale(facing*scale, scale*breath);
  if(FALL>0 && flop!=null){ const sl=(SLUMP[id]||0)*Math.min(1,FALL);                                          // flops onto its belly
    ctx.translate(0,46+flop*FALL); ctx.rotate(-0.16*FALL); ctx.scale(1+sl*0.3,1-sl); ctx.translate(0,-G0); }
  else if(FALL>0){ ctx.translate(G0*0.45*Math.min(1,FALL)-R0,46); ctx.rotate(-1.5*FALL); ctx.translate(R0,-G0); }   // topples onto its back
  else { ctx.translate(0,46); ctx.rotate(tilt); ctx.translate(0,-G0); }       // lean from the feet; soles on the shadow
  const col = SPECIES[id].color;
  // volume helpers: derive light/dark tones from the species' single colour
  const shade=(h,f)=>{ const n=parseInt(h.slice(1),16), c=v=>Math.max(0,Math.min(255,v+f));
    return `rgb(${c(n>>16)},${c((n>>8)&255)},${c(n&255)})`; };
  const dark=shade(col,-55), limb=shade(col,-26);
  const bodyGrad=(x,y,r)=>{ const g=ctx.createRadialGradient(x-r*0.35,y-r*0.4,r*0.12, x,y,r*1.05);
    g.addColorStop(0,shade(col,62)); g.addColorStop(0.55,col); g.addColorStop(1,dark); return g; };
  const INK="#11161f";
  const blink = M==="idle" && !still && ((CLOCK + cx*0.013) % 3.4) < 0.13;   // occasional eye blink (only when calm)
  const glance = still ? 0 : (g=> g<0.8 ? -1 : (g>3.2 && g<4.1) ? 1 : 0)((CLOCK*0.42+cx*0.011)%6.5);   // now and then a look aside
  const sway = still ? 0 : Math.sin(CLOCK*2.2+ph);
  ctx.lineJoin="round";

  /* ---------- face ---------- */
  let faceOver=null;                                 // an evolved form can restyle its base form's face (paint(id,{…}))
  const mouth=(x,y,w,rot,o)=>{
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot||0); ctx.lineCap="round"; ctx.lineJoin="round";
    const mc=o.mc||INK; ctx.strokeStyle=mc; ctx.lineWidth=2;
    const inside=(path)=>{                           // an open mouth: dark, with a tongue
      ctx.fillStyle="#4a1a22"; ctx.beginPath(); path(); ctx.fill();
      ctx.save(); ctx.beginPath(); path(); ctx.clip();
      ctx.fillStyle="#f08a8a"; ctx.beginPath(); ctx.ellipse(0,w*1.05,w*0.62,w*0.5,0,0,7); ctx.fill(); ctx.restore();
      ctx.lineWidth=1.6; ctx.beginPath(); path(); ctx.stroke(); };
    const d=o.md||0.8;                               // how deep the smile is
    ctx.beginPath();
    switch(M){
      case "happy": inside(()=>{ ctx.moveTo(-w,0); ctx.quadraticCurveTo(0,w*(d+0.9),w,0); ctx.closePath(); }); break;
      case "attack":
        inside(()=>ctx.ellipse(0,w*0.3,w*0.8,w*0.62,0,0,7));
        ctx.fillStyle="#fff";                        // two small teeth
        for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(s*w*0.55,-w*0.2); ctx.lineTo(s*w*0.36,w*0.22); ctx.lineTo(s*w*0.16,-w*0.3); ctx.closePath(); ctx.fill(); }
        break;
      case "hurt": case "dizzy":
        ctx.moveTo(-w,0); ctx.quadraticCurveTo(-w*0.5,-w*0.55,0,0); ctx.quadraticCurveTo(w*0.5,w*0.55,w,0); ctx.stroke(); break;
      case "tired": ctx.moveTo(-w*0.7,w*0.3); ctx.quadraticCurveTo(0,-w*0.3,w*0.7,w*0.3); ctx.stroke(); break;
      case "sick": ctx.moveTo(-w,0); ctx.lineTo(-w*0.5,-w*0.3); ctx.lineTo(0,w*0.1); ctx.lineTo(w*0.5,-w*0.3); ctx.lineTo(w,0); ctx.stroke(); break;
      case "sleep": ctx.fillStyle="#4a1a22"; ctx.ellipse(0,w*0.25,w*0.3,w*0.36,0,0,7); ctx.fill(); break;
      case "faint":
        ctx.moveTo(-w*0.8,0); ctx.quadraticCurveTo(-w*0.3,-w*0.3,0,0); ctx.quadraticCurveTo(w*0.3,w*0.3,w*0.8,0); ctx.stroke();
        ctx.fillStyle="#f08a8a"; ctx.beginPath(); ctx.ellipse(w*0.3,w*0.34,w*0.26,w*0.36,0,0,7); ctx.fill(); break;   // the tongue hangs out
      default:
        if(o.cat){ ctx.moveTo(-w,-w*0.1); ctx.quadraticCurveTo(-w*0.5,w*0.75,0,0); ctx.quadraticCurveTo(w*0.5,w*0.75,w,-w*0.1); }
        else { ctx.moveTo(-w,0); ctx.quadraticCurveTo(0,w*d,w,0); }
        ctx.stroke();
    }
    ctx.restore();
  };
  // o = { e:[[x,y],…] eye centres (one in profile, two from the front) · r eye radius · iris colour ·
  //       m:[x,y,halfWidth] mouth (null for beaks) · ma mouth angle · md smile depth · cat: a cat's mouth ·
  //       stern: brows always drawn · glow: colour of pupil-less spirit eyes · mc mouth colour }
  /* Wear marks sit on the cheeks, found from the eyes: A (beside / below the first eye) takes the scuff
     and later the plasters, B (the other cheek; behind the eye in profile) the bruise. A face that is
     built unusually can say where itself: face({…, wear:[[ax,ay],[bx,by]]}). */
  const wearMarks=(o,eyes,r)=>{
    const two=eyes.length>1, [ax,ay]=eyes[0], [bx,by]=eyes[eyes.length-1];
    const A = o.wear ? o.wear[0] : two ? [ax-r*0.9, ay+r*2.1] : [ax-r*1.0, ay+r*2.1];
    const B = o.wear ? o.wear[1] : two ? [bx+r*0.7,  by+r*1.7]  : [ax-r*2.7, ay+r*0.6];
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    if(WEAR>=2){                                       // a bruise: soft, violet, deeper when it is nearly spent
      const rr=r*(WEAR>=3?1.3:1.05), al=WEAR>=3?0.66:0.5;
      ctx.save(); ctx.translate(B[0],B[1]); ctx.scale(1,0.74);
      const g=ctx.createRadialGradient(0,0,0,0,0,rr);
      g.addColorStop(0,`rgba(112,62,168,${al})`); g.addColorStop(0.55,`rgba(124,76,180,${al*0.62})`); g.addColorStop(1,"rgba(124,76,180,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,rr,0,7); ctx.fill(); ctx.restore();
    }
    if(WEAR>=3){                                       // two plasters, crossed
      for(const an of [-0.62,0.62]){
        ctx.save(); ctx.translate(A[0],A[1]); ctx.rotate(an);
        ctx.fillStyle="#f3dcb6"; ctx.strokeStyle="rgba(120,84,48,.75)"; ctx.lineWidth=1;
        roundRect(-r*1.08,-r*0.36,r*2.16,r*0.72,r*0.32); ctx.fill(); ctx.stroke();
        ctx.fillStyle="#fdf3e2"; ctx.fillRect(-r*0.36,-r*0.37+0.6,r*0.72,r*0.74-1.2);
        ctx.fillStyle="rgba(150,108,66,.6)";
        for(const s of [-1,1]) for(const t of [-0.16,0.16]){ ctx.beginPath(); ctx.arc(s*r*0.72,t*r,r*0.07,0,7); ctx.fill(); }
        ctx.restore(); }
    } else {                                           // a scuff: three little scratches of dust
      ctx.strokeStyle="rgba(74,48,36,.62)"; ctx.lineWidth=Math.max(1.2,r*0.2); ctx.beginPath();
      for(const k of [-0.5,0,0.5]){ ctx.moveTo(A[0]+k*r-r*0.24,A[1]+r*0.42-Math.abs(k)*r*0.2); ctx.lineTo(A[0]+k*r+r*0.24,A[1]-r*0.42+Math.abs(k)*r*0.2); }
      ctx.stroke();
    }
    ctx.restore();
  };
  const face=o=>{
    if(faceOver) o=Object.assign({},o,faceOver);
    const r=o.r||6.5, eyes=o.e, two=eyes.length>1, glow=o.glow||null, ink=glow||INK;
    let kind = M==="happy"?"arc" : M==="hurt"?"squeeze" : M==="faint"?"cross" : M==="sleep"?"shut" : M==="dizzy"?"swirl" : "open";
    if(kind==="open" && blink) kind="shut";
    ctx.lineCap="round"; ctx.lineJoin="round";
    eyes.forEach(([x,y],i)=>{
      const side = two ? (i===0?-1:1) : 0, inn = side===0 ? 1 : -side;   // inn: the way the nose is from this eye
      if(kind==="open"){
        let lid=0, slant=0;                          // how much the lid covers, and how it slopes
        if(M==="attack"){ lid=0.26; slant=0.42*inn; }
        else if(M==="tired"){ lid=0.44; slant=-0.2*inn; }
        else if(M==="sick"){ lid=side>=0?0.5:0.3; slant=-0.12*inn; }
        else if(o.stern){ lid=0.16; slant=0.3*inn; }
        const yl=-r*1.1+lid*2.2*r;
        ctx.save(); ctx.translate(x,y);
        ctx.save();
        if(lid>0){ ctx.save(); ctx.rotate(slant); ctx.beginPath(); ctx.rect(-r*2.4,yl,r*4.8,r*3.4); ctx.restore(); ctx.clip(); }
        if(glow){
          ctx.save(); ctx.globalAlpha*=0.32; ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(0,0,r*1.45,0,7); ctx.fill(); ctx.restore();   // halo
          ctx.fillStyle=glow; ctx.beginPath(); ctx.ellipse(0,0,r,r*0.7,0,0,7); ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse(0,0,r*0.45,r*0.28,0,0,7); ctx.fill();
        } else {
          const lx=(M==="attack"?0.3:glance*0.3)*r, ly=(M==="tired"?0.26:M==="sick"?0.16:0.05)*r;
          ctx.fillStyle="#fbfbf4"; ctx.beginPath(); ctx.ellipse(0,0,r*0.9,r,0,0,7); ctx.fill();
          ctx.fillStyle=o.iris||"#4a2f1a"; ctx.beginPath(); ctx.arc(lx,ly,r*0.66,0,7); ctx.fill();
          ctx.fillStyle=INK; ctx.beginPath(); ctx.arc(lx,ly,r*0.38,0,7); ctx.fill();
          ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(lx-r*0.22,ly-r*0.28,r*0.2,0,7); ctx.fill();
          ctx.beginPath(); ctx.arc(lx+r*0.2,ly+r*0.22,r*0.09,0,7); ctx.fill();
          ctx.strokeStyle=INK; ctx.lineWidth=1.3; ctx.beginPath(); ctx.ellipse(0,0,r*0.9,r,0,0,7); ctx.stroke();
        }
        ctx.restore();
        if(lid>0 && !glow){ ctx.rotate(slant); ctx.strokeStyle=INK; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(-r,yl); ctx.lineTo(r,yl); ctx.stroke(); }
        ctx.restore();
      } else {
        ctx.strokeStyle=ink; ctx.lineWidth=Math.max(1.5,Math.min(2.3,r*0.32)); ctx.beginPath();
        if(kind==="shut") ctx.arc(x,y-r*0.25,r*0.85,Math.PI*0.12,Math.PI*0.88);            // ‿
        else if(kind==="arc") ctx.arc(x,y+r*0.45,r*0.85,Math.PI*1.12,Math.PI*1.88);         // ⌒
        else if(kind==="squeeze"){ ctx.moveTo(x-inn*r*0.75,y-r*0.62); ctx.lineTo(x+inn*r*0.55,y); ctx.lineTo(x-inn*r*0.75,y+r*0.62); }
        else if(kind==="cross"){ ctx.moveTo(x-r*0.6,y-r*0.6); ctx.lineTo(x+r*0.6,y+r*0.6); ctx.moveTo(x+r*0.6,y-r*0.6); ctx.lineTo(x-r*0.6,y+r*0.6); }
        else { const turns=r<5.5?8.4:12.6;
               for(let a=0;a<=turns;a+=0.4){ const rr=a/turns*r*(r<5.5?1.05:0.85), an=a+CLOCK*5;   // a turning spiral
                 if(a===0) ctx.moveTo(x,y); else ctx.lineTo(x+Math.cos(an)*rr,y+Math.sin(an)*rr); } }
        ctx.stroke();
      }
      if(!glow && o.brow!==false){
        ctx.strokeStyle=INK; ctx.beginPath();
        if(M==="attack" || (o.stern && kind==="open" && M==="idle")){ ctx.lineWidth=2.4;
          ctx.moveTo(x-inn*r*1.0,y-r*1.62); ctx.lineTo(x+inn*r*0.85,y-r*1.02); ctx.stroke(); }
        else if(M==="tired" || M==="sick"){ ctx.lineWidth=1.8;
          ctx.moveTo(x-inn*r*0.95,y-r*1.15); ctx.lineTo(x+inn*r*0.7,y-r*1.55); ctx.stroke(); }
      }
      if(M==="happy" && !glow){                      // a blush
        ctx.fillStyle="rgba(255,110,125,.36)"; ctx.beginPath(); ctx.ellipse(x-inn*r*0.5,y+r*1.5,r*0.75,r*0.4,0,0,7); ctx.fill(); }
    });
    if(WEAR>0 && !wearDone && !o.plain){ wearDone=true; wearMarks(o,eyes,r); }
    if(o.m) mouth(o.m[0],o.m[1],o.m[2],o.ma,o);
    const [hx,hy]=eyes[eyes.length-1];
    if(M==="tired"){                                 // a bead of sweat
      const k=still?0.3:(CLOCK*0.9+ph)%1;
      ctx.save(); ctx.globalAlpha*=1-k*0.7; ctx.translate(hx+r*2.3,hy-r*2+k*r*1.8);
      ctx.fillStyle="#8fd3ff"; ctx.beginPath(); ctx.moveTo(0,-r*0.8); ctx.quadraticCurveTo(r*0.6,r*0.2,0,r*0.45); ctx.quadraticCurveTo(-r*0.6,r*0.2,0,-r*0.8); ctx.fill();
      ctx.restore();
    } else if(M==="sleep"){                          // Zs drifting up (drawn unmirrored, whichever way it faces)
      for(let i=0;i<3;i++){ const k=still?(i+1)/4:((CLOCK*0.45+i/3)%1), s=2.6+k*3.4;
        ctx.save(); ctx.globalAlpha*=Math.max(0,1-k); ctx.translate(hx+r*1.8+k*13,hy-r*2-k*24); ctx.scale(facing,1);
        ctx.strokeStyle="#eaf0ff"; ctx.lineWidth=1.7; ctx.lineCap="round";
        ctx.beginPath(); ctx.moveTo(-s,-s); ctx.lineTo(s,-s); ctx.lineTo(-s,s); ctx.lineTo(s,s); ctx.stroke(); ctx.restore(); }
    }
  };
  const eye=(x,y)=>face({e:[[x,y]], r:4, m:null, plain:true});    // older callers: one plain eye

  /* ---------- hands and feet ---------- */
  // how far an arm is raised: 0 hangs down · π/2 points sideways · π straight up.  s: −1 the back arm, +1 the front one
  const armAngle=s=>{
    switch(M){
      case "happy": return 2.5+0.32*Math.sin(CLOCK*12+s);              // both up, waving
      case "attack": return s>0 ? 1.8 : 0.9;                           // front arm thrown forward, the other drawn back
      case "hurt": return 2.1+0.25*Math.sin(CLOCK*38+s);
      case "dizzy": return 1.2+0.5*Math.sin(CLOCK*5+s*1.5);
      case "sick": return s>0 ? 1.05 : 0.3;
      case "tired": case "sleep": return 0.18;
      case "faint": return 0.1;
      default: return 0.55+0.1*sway*s;
    }
  };
  const arm=(x,y,s,len,w,c,th,oc)=>{
    const a = th!=null ? th : armAngle(s), ol=oc||dark;
    if(M==="attack" && s>0 && th==null) len*=1.3;                       // the punch reaches
    const hx=x+s*Math.sin(a)*len, hy=y+Math.cos(a)*len, dx=(hx-x)/len, dy=(hy-y)/len, hr=w*0.74;
    ctx.lineCap="round";
    ctx.strokeStyle=ol; ctx.lineWidth=w+2.2; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(hx,hy); ctx.stroke();
    ctx.strokeStyle=c; ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(hx,hy); ctx.stroke();
    ctx.fillStyle=c; ctx.strokeStyle=ol; ctx.lineWidth=1.2;
    for(const t of [-0.8,0,0.8]){ const ca=Math.cos(t), sa=Math.sin(t);    // three finger bumps round the palm
      ctx.beginPath(); ctx.arc(hx+(dx*ca-dy*sa)*hr*1.05, hy+(dx*sa+dy*ca)*hr*1.05, hr*0.42,0,7); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(hx,hy,hr,0,7); ctx.fill(); ctx.stroke();
  };
  // how high foot i is lifted: weight shifts in idle, a little dance when happy
  const tap=i=> still ? 0 : M==="idle" ? Math.max(0,Math.sin(CLOCK*2.6+ph+i*Math.PI))*1.8
              : M==="happy" ? Math.max(0,Math.sin(CLOCK*13+i*Math.PI))*3 : M==="hurt" ? 2.5 : 0;
  // a foot with its sole at (x,y), toes pointing d (−1/+1)
  const foot=(x,y,w,d,c,lift,oc)=>{
    const ly=y-(lift||0), fx=x+d*w*0.2;
    ctx.fillStyle=c; ctx.strokeStyle=oc||dark; ctx.lineWidth=1.3;
    ctx.beginPath(); ctx.ellipse(fx,ly-w*0.44,w,w*0.5,0,0,7); ctx.fill(); ctx.stroke();
    ctx.lineWidth=1.1; ctx.lineCap="round"; ctx.beginPath();
    for(const k of [0.34,0.7]){ ctx.moveTo(fx+d*w*k,ly-w*0.56); ctx.lineTo(fx+d*w*(k+0.13),ly-w*0.12); } ctx.stroke();   // toes
  };
  // how a four-legged body holds leg i (0 far-back · 1 far-front · 2 near-back · 3 near-front), in radians from straight down
  const legK=i=>{ const front=i%2===1;
    switch(M){
      case "attack": return front ? 0.75 : -0.25;                      // pounces
      case "hurt": return front ? -0.35 : 0.3;
      case "faint": return front ? 0.9 : -0.9;                         // splayed
      case "happy": return 0.35*Math.sin(CLOCK*11+i*2.1);              // prances
      case "tired": case "sleep": return front ? 0.2 : -0.2;
      default: return still ? 0 : 0.07*Math.sin(CLOCK*2.4+ph+i*1.7);
    } };
  const leg=(x,y,len,w,c,k)=>{
    const sx=Math.sin(k), sy=Math.cos(k), fx=x+sx*len, fy=y+sy*len, a=w*0.8, b=w*0.5;   // half-widths at hip and ankle
    ctx.lineCap="round"; ctx.fillStyle=c; ctx.strokeStyle=dark; ctx.lineWidth=1.2;
    ctx.beginPath(); ctx.moveTo(x-sy*a,y+sx*a); ctx.lineTo(x+sy*a,y-sx*a); ctx.lineTo(fx+sy*b,fy-sx*b); ctx.lineTo(fx-sy*b,fy+sx*b); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x,y,a*1.2,a*1.45,-k,0,7); ctx.fill(); ctx.stroke();                                     // haunch
    ctx.beginPath(); ctx.ellipse(fx+w*0.35,fy+w*0.15,w*0.9,w*0.52,0,0,7); ctx.fill(); ctx.stroke();                     // paw
    ctx.lineWidth=1; ctx.beginPath();
    for(const t of [0.3,0.75]){ ctx.moveTo(fx+w*t,fy-w*0.15); ctx.lineTo(fx+w*(t+0.1),fy+w*0.45); } ctx.stroke();       // toes
  };
  // a bird's leg from (x,y): three toes forward and one back (profile), or fanned out (seen from the front)
  const birdFoot=(x,y,len,c,front,lift)=>{
    const fy=y+len-(lift||0);
    ctx.strokeStyle=c; ctx.lineWidth=2.2; ctx.lineCap="round"; ctx.beginPath();
    ctx.moveTo(x,y); ctx.lineTo(x,fy);
    const toes = front ? [[-4.5,3],[0,4.2],[4.5,3]] : [[6.5,1.6],[4.6,3.4],[-3.6,2.4]];
    for(const [tx,ty] of toes){ ctx.moveTo(x,fy); ctx.lineTo(x+tx,fy+ty); }
    ctx.stroke();
  };
  // fins that do a hand's work: the angle swings from pointing down-back (idle) to thrown forward (attack)
  const finA = M==="happy" ? -0.4+0.7*Math.sin(CLOCK*12) : M==="attack" ? -1.3 : M==="hurt" ? 1.25
             : (M==="faint"||M==="sleep"||M==="tired") ? 0.12 : 0.5+0.18*sway;
  const flipper=(x,y,len,w,c,a)=>{
    ctx.save(); ctx.translate(x,y); ctx.rotate(a==null?finA:a);
    ctx.fillStyle=c; ctx.strokeStyle=dark; ctx.lineWidth=1.2;
    ctx.beginPath(); ctx.ellipse(0,len*0.5,w,len*0.55,0,0,7); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  // wings: 0 folded … 1 thrown wide
  const wingUp = M==="happy" ? 0.5+0.5*Math.sin(CLOCK*13) : M==="attack" ? 1 : M==="hurt" ? 0.75
               : (M==="faint"||M==="sleep"||M==="tired") ? -0.25 : 0.1+0.1*sway;

  /* ---------- wear on the body ----------
     What the blows leave on a body, by what it is made of. Every list is in the order the marks
     appear: a third of it at wear 1, two thirds at 2, all of it at 3. */
  const some=pts=>pts.slice(0, Math.ceil(pts.length*WF));
  // ruffled tufts sticking out of fur or feathers: [x, y, the way it points]
  const ruffle=(pts,c,len)=>{ const L=len||9; ctx.fillStyle=c; ctx.strokeStyle=dark; ctx.lineWidth=0.9; ctx.lineJoin="round";
    for(const [x,y,an] of some(pts)) for(const d of [-0.34,0.3]){ ctx.beginPath();
      ctx.moveTo(x-Math.sin(an)*3.2,y+Math.cos(an)*3.2); ctx.lineTo(x+Math.cos(an+d)*L,y+Math.sin(an+d)*L); ctx.lineTo(x+Math.sin(an)*3.2,y-Math.cos(an)*3.2);
      ctx.closePath(); ctx.fill(); ctx.stroke(); } };
  // cracks in stone or crust: [x, y, the way it runs, length], each with a little side branch
  const cracks=pts=>{ ctx.strokeStyle="rgba(44,32,24,.62)"; ctx.lineWidth=1.5; ctx.lineCap="round"; ctx.lineJoin="round"; ctx.beginPath();
    for(const [x,y,an,L] of some(pts)){ const c=Math.cos(an), s=Math.sin(an), kx=x+c*L*0.4-s*L*0.17, ky=y+s*L*0.4+c*L*0.17;
      ctx.moveTo(x,y); ctx.lineTo(kx,ky); ctx.lineTo(x+c*L*0.7+s*L*0.1,y+s*L*0.7-c*L*0.1); ctx.lineTo(x+c*L,y+s*L);
      ctx.moveTo(kx,ky); ctx.lineTo(kx+(c*0.2-s)*L*0.3,ky+(s*0.2+c)*L*0.3); }
    ctx.stroke(); };
  // patches where scales have come off, or skin gone dry: [x, y, r]
  const bare=pts=>{ for(const [x,y,r] of some(pts)){
      ctx.fillStyle=shade(col,48); ctx.beginPath(); ctx.ellipse(x,y,r,r*0.7,-0.3,0,7); ctx.fill();
      ctx.strokeStyle=shade(col,-42); ctx.lineWidth=0.9; ctx.stroke(); } };
  // a leaf yellows as it goes: green → olive → yellow → brown
  const leafCol=c=> WEAR===0 ? c : ["#7d9a34","#c2a430","#a9742a"][WEAR-1];
  // a fire that burns low smokes: grey puffs rising from (x,y) once it is badly worn
  const smoke=(x,y)=>{ for(let i=0;i<WEAR-1;i++){ const k=((still?0.35:CLOCK*0.5)+i/2)%1;
      ctx.save(); ctx.globalAlpha*=(1-k)*0.5; ctx.fillStyle="#6c666c";
      ctx.beginPath(); ctx.arc(x+Math.sin(k*6+i*2)*4,y-k*24,3+k*4.5,0,7); ctx.fill(); ctx.restore(); } };

  // paint(id): the body of a base form, in the current colour. Evolved forms
  // (art2.js) call it and add their own parts around it.
  const paint=(id,fo)=>{
  faceOver=fo||null;
  if(id==="kayisah"){                                   // apricot dragon
    foot(-14,45,9,-1,limb,tap(0)); foot(14,45,9,1,limb,tap(1));
    ctx.fillStyle=leafCol("#2f6b2f");                   // leaf: it yellows and droops as the blows add up
    ctx.beginPath(); ctx.ellipse(-6-WF*10,-44+WF*9,12,7-WF*1.6,-0.5-WF*0.3+Math.sin(CLOCK*2.4)*0.2*(1-WF*0.7),0,7); ctx.fill();
    ctx.fillStyle=bodyGrad(0,0,38); ctx.beginPath(); ctx.arc(0,0,38,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=2; ctx.stroke();
    ctx.strokeStyle="rgba(120,60,15,.4)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(2,-32); ctx.quadraticCurveTo(-10,0,2,32); ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.16)"; ctx.beginPath(); ctx.arc(-15,-20,11,0,7); ctx.fill();
    arm(-34,7,-1,13,7,limb); arm(34,7,1,13,7,limb);
    face({e:[[-13,-7],[13,-7]], r:7.5, iris:"#6a3a14", m:[0,11,8]});
  } else if(id==="tohmakan"){                           // water serpent
    flipper(31,10,14,5,shade(col,-48));                 // the far flipper
    ctx.fillStyle=bodyGrad(8,-4,44);
    for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(-30+i*16, Math.sin(i+CLOCK*2.2)*9, 19-i*2,0,7); ctx.fill(); }
    ctx.beginPath(); ctx.arc(26,-6,22,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.20)"; ctx.beginPath(); ctx.arc(14,-20,7,0,7); ctx.fill();
    { const sy=i=>Math.sin(i+CLOCK*2.2)*9; bare([[3,sy(2)-6,4.6],[-31,sy(0)+2,4.2],[-13,sy(1)+7,3.8]]); }   // scales knocked off
    flipper(17,11,15,5.5,limb);
    face({e:[[19,-11],[34,-11]], r:6.2, iris:"#1a4f8f", m:[27,4,6]});
  } else if(id==="aslatas"){                            // stone lion
    const wag=Math.sin(CLOCK*(M==="happy"?9:3))*5;       // tail with a tuft
    ctx.strokeStyle=shade(col,-45); ctx.lineWidth=4.5; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-26,24); ctx.quadraticCurveTo(-50,30,-52,8+wag); ctx.stroke();
    ctx.fillStyle="#8c7c5e"; ctx.beginPath(); ctx.ellipse(-52,5+wag,6,8,0,0,7); ctx.fill();
    ctx.fillStyle="#8c7c5e";                            // mane
    for(let a=0;a<12;a++){ const an=a/12*7+Math.sin(CLOCK*0.9)*0.07, mr=48-(a%3===1?WF*14:0); ctx.beginPath();   // (worn: spikes chipped short)
      ctx.moveTo(0,0); ctx.lineTo(Math.cos(an)*mr,Math.sin(an)*mr);
      ctx.lineTo(Math.cos(an+.4)*40,Math.sin(an+.4)*40); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle=bodyGrad(0,0,40); roundRect(-30,-30,60,60,14); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=2; ctx.stroke();
    cracks([[-28,-22,0.2,13],[27,14,2.9,13],[-10,29,-1.2,11]]);
    const pawC=shade(col,18);                           // front paws; one swipes when it attacks
    const paw=(x,y)=>{ ctx.fillStyle=pawC; ctx.strokeStyle=dark; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.ellipse(x,y,11,7.5,0,0,7); ctx.fill(); ctx.stroke();
      ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(x-3.5,y-2); ctx.lineTo(x-3.5,y+5); ctx.moveTo(x+3.5,y-2); ctx.lineTo(x+3.5,y+5); ctx.stroke(); };
    paw(-17,35-tap(0));
    if(M==="attack") paw(36,2); else if(M==="happy") paw(30,12-tap(1)*3); else paw(17,35-tap(1));
    ctx.fillStyle=INK; ctx.beginPath(); ctx.moveTo(-5.5,5); ctx.lineTo(5.5,5); ctx.lineTo(0,11.5); ctx.closePath(); ctx.fill();   // nose
    face({e:[[-12,-7],[12,-7]], r:7, iris:"#9a6418", m:[0,13,7], cat:true});
  } else if(id==="nemralev"){                           // ember spirit
    foot(-9,46,7,-1,"#4a3530",tap(0),"#241a18"); foot(9,46,7,1,"#4a3530",tap(1),"#241a18");   // little coal feet
    ctx.fillStyle=bodyGrad(0,-4,42); ctx.beginPath();
    ctx.moveTo(0,-42); ctx.quadraticCurveTo(34,-6,20,30);
    ctx.quadraticCurveTo(0,46,-20,30); ctx.quadraticCurveTo(-34,-6,0,-42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.save(); ctx.translate(0,24); ctx.scale(1-WF*0.3,1-WF*0.45); ctx.translate(0,-24);     // its inner fire burns lower as it wears down
    ctx.fillStyle=WEAR>=2?"#efb268":"#ffd27a"; ctx.beginPath();
    ctx.moveTo(0,-18); ctx.quadraticCurveTo(15,4,8,24);
    ctx.quadraticCurveTo(0,32,-8,24); ctx.quadraticCurveTo(-15,4,0,-18); ctx.fill(); ctx.restore();
    smoke(0,-44);
    arm(-22,12,-1,12,6,shade(col,18)); arm(22,12,1,12,6,shade(col,18));
    face({e:[[-9,2],[9,2]], r:6.5, iris:"#a8281a", m:[0,14,5.5]});
  } else if(id==="battalruh"){                          // the warrior spirit of the mound: helm, cloak, shield and blade
    const fl=Math.sin(CLOCK*2.2)*2;
    ctx.fillStyle=`rgba(176,123,255,${0.14*(1-WF*0.85)})`; ctx.beginPath(); ctx.arc(0,-4,(52+fl)*(1-WF*0.18),0,7); ctx.fill();   // aura (it fades with wear)
    ctx.fillStyle=shade(col,-70); ctx.beginPath();                                                         // the cloak behind
    ctx.moveTo(-24,-16); ctx.quadraticCurveTo(-56,8,-42,42+fl); ctx.lineTo(-16,30); ctx.closePath(); ctx.fill();
    ctx.fillStyle=bodyGrad(0,0,34); ctx.beginPath();                                                       // the body and its ragged hem
    ctx.arc(0,-6,30,Math.PI,0); ctx.lineTo(30,28);
    for(let i=0;i<4;i++) ctx.quadraticCurveTo(30-7.5*(2*i+1),40+Math.sin(CLOCK*4+i*1.3)*4,30-15*(i+1),28);
    ctx.lineTo(-30,-6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="rgba(233,226,255,.45)"; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="#b8324a"; ctx.beginPath(); ctx.moveTo(0,-47);                                           // plume
    ctx.quadraticCurveTo(-24,-54,-30,-32+fl); ctx.quadraticCurveTo(-14,-40,0,-40); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#cfd6e4"; ctx.beginPath(); ctx.arc(0,-13,25,Math.PI,0); ctx.closePath(); ctx.fill();     // helm
    ctx.fillStyle="#e9e2ff"; ctx.beginPath(); ctx.moveTo(-4,-36); ctx.lineTo(0,-51); ctx.lineTo(4,-36); ctx.closePath(); ctx.fill();   // its spike
    ctx.fillStyle="#9aa6b8"; ctx.fillRect(-25,-15,50,4.5); ctx.fillRect(-2.5,-15,5,17);                     // brim and nose guard
    cracks([[10,-34,1.9,12],[-15,-31,1.1,10]]);
    face({e:[[-10,-3],[10,-3]], r:4.8, glow:"#fff7c2", m:null});                                           // eyes that glow under it
    const sh = M==="attack" ? 4 : M==="hurt" ? -5 : 0;                                                    // shield arm: forward to strike, up to guard
    ctx.fillStyle="#6a5a8c"; ctx.beginPath(); ctx.arc(-25+sh,13-Math.abs(sh),14,0,7); ctx.fill();           // round shield
    ctx.strokeStyle="#e9e2ff"; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle="#e9e2ff"; ctx.beginPath(); ctx.arc(-25+sh,13-Math.abs(sh),3.6,0,7); ctx.fill();
    if(WEAR>=3) cracks([[-35+sh,6-Math.abs(sh),0.6,13]]);
    ctx.save(); ctx.translate(20,3);                                                                       // sword arm
    ctx.rotate(M==="attack" ? 0.75 : M==="hurt" ? -0.3 : M==="happy" ? -0.4+Math.sin(CLOCK*9)*0.12 : (M==="faint"||M==="tired") ? 0.9 : Math.sin(CLOCK*1.6)*0.04);
    ctx.lineCap="round";
    ctx.strokeStyle="#e9e2ff"; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(4,-3); ctx.quadraticCurveTo(34,-21,26,-59); ctx.stroke();   // curved blade
    ctx.strokeStyle="#f3c23a"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(-3,2); ctx.lineTo(9,-7); ctx.stroke();                     // hilt
    ctx.fillStyle="#cfd6e4"; ctx.strokeStyle="#6a5a8c"; ctx.lineWidth=1.4;                                 // the gauntlet on it
    ctx.beginPath(); ctx.arc(1,-1,5.6,0,7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2,-4.5); ctx.lineTo(4.5,1.5); ctx.moveTo(-4,-1.5); ctx.lineTo(2,4); ctx.stroke();
    ctx.restore();
  } else if(id==="tankartal"){                          // the stone eagle of Nemrut, lit by the dawn
    const flap=Math.sin(CLOCK*2.6)*0.1 + Math.max(-0.2,wingUp)*0.42;
    ctx.fillStyle="rgba(255,190,110,.2)"; ctx.beginPath(); ctx.arc(0,-8,54,0,7); ctx.fill();               // the sun behind it
    for(const s of [-1,1]){ ctx.save(); ctx.scale(s,1); ctx.rotate(-flap);                                  // wings: stone, fire along the edge
      ctx.fillStyle=shade(col,-52); ctx.beginPath(); ctx.moveTo(12,-8); ctx.quadraticCurveTo(44,-46,64,-22);
      ctx.lineTo(54,-13); ctx.lineTo(61,-3); ctx.lineTo(49,1); ctx.lineTo(53,11); ctx.lineTo(16,13); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#ff8a3a"; ctx.lineWidth=3.5-WF*2.3; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(14,-10); ctx.quadraticCurveTo(44,-48,64,-22); ctx.stroke();
      ctx.strokeStyle="#ffd27a"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(18,-13); ctx.quadraticCurveTo(44,-44,60,-24); ctx.stroke();
      ctx.restore(); }
    ctx.fillStyle=shade(col,-52);                                                                         // tail
    ctx.beginPath(); ctx.moveTo(-10,30); ctx.lineTo(0,48); ctx.lineTo(10,30); ctx.closePath(); ctx.fill();
    ctx.fillStyle=bodyGrad(0,8,30); ctx.beginPath(); ctx.ellipse(0,10,20,26,0,0,7); ctx.fill();            // body
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.strokeStyle="rgba(0,0,0,.25)"; ctx.lineWidth=1.4;                                                  // cracks in the stone
    ctx.beginPath(); ctx.moveTo(-9,2); ctx.lineTo(-3,11); ctx.lineTo(-10,23); ctx.moveTo(9,6); ctx.lineTo(4,17); ctx.lineTo(8,26); ctx.stroke();
    cracks([[-15,12,-0.4,9],[13,-2,2.2,9],[-3,30,-1.7,8]]);
    birdFoot(-9,33,5,"#f3c23a",true,tap(0)); birdFoot(9,33,5,"#f3c23a",true,tap(1));                       // talons
    ctx.fillStyle=shade(col,-52); ctx.beginPath(); ctx.moveTo(-9,-34); ctx.lineTo(-2,-46); ctx.lineTo(3,-36); ctx.closePath(); ctx.fill();   // crest
    ctx.fillStyle=bodyGrad(0,-22,17); ctx.beginPath(); ctx.arc(0,-22,15,0,7); ctx.fill();                  // head
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    const gape = (M==="attack"||M==="happy"||M==="hurt") ? 4 : 0;                                          // the beak opens to cry out
    if(gape){ ctx.fillStyle="#b8862a"; ctx.beginPath(); ctx.moveTo(-4,-12); ctx.lineTo(4,-12); ctx.lineTo(0,-3); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle="#f3c23a"; ctx.beginPath(); ctx.moveTo(-5.5,-19); ctx.lineTo(5.5,-19); ctx.lineTo(0,-6-gape); ctx.closePath(); ctx.fill();   // beak
    face({e:[[-7,-25],[7,-25]], r:4.8, iris:"#b8621e", stern:true, m:null});
  } else if(id==="dutkus"){                             // mulberry bird
    ctx.fillStyle=shade(col,-40); ctx.beginPath();        // tail
    ctx.moveTo(-18,4); ctx.quadraticCurveTo(-44,2,-42,20); ctx.quadraticCurveTo(-30,16,-16,14); ctx.closePath(); ctx.fill();
    birdFoot(-3,21,9,"#caa24a",false,tap(0)); birdFoot(6,21,9,"#caa24a",false,tap(1));
    ctx.fillStyle=bodyGrad(-2,6,26); ctx.beginPath(); ctx.ellipse(-2,6,22,18,-0.15,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,-22); ctx.strokeStyle=dark; ctx.lineWidth=1.2;                                 // the wing is its hand
    ctx.save(); ctx.translate(-8,3); ctx.rotate(0.45-wingUp*1.5);
    ctx.beginPath(); ctx.ellipse(8,6,13,8.5,0,0,7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15,10); ctx.lineTo(21,8); ctx.moveTo(12,13); ctx.lineTo(18,13); ctx.stroke(); ctx.restore();
    ctx.fillStyle=bodyGrad(10,-15,15); ctx.beginPath(); ctx.arc(10,-14,13,0,7); ctx.fill();     // head
    ctx.strokeStyle=dark; ctx.lineWidth=1.2; ctx.stroke();
    ruffle([[5,-26,-1.75],[-19,-6,-2.5],[-23,12,2.9],[0,-23,-2.3]], shade(col,26), 8);            // feathers knocked out of place
    const gape = (M==="attack"||M==="happy"||M==="hurt") ? 5 : 0;                                // beak: opens to sing or squawk
    ctx.fillStyle="#d99a1e"; ctx.beginPath(); ctx.moveTo(22,-11); ctx.lineTo(31,-9+gape); ctx.lineTo(22,-6); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f3c23a"; ctx.beginPath(); ctx.moveTo(22,-16); ctx.lineTo(34,-12); ctx.lineTo(22,-9.5); ctx.closePath(); ctx.fill();
    face({e:[[14,-17]], r:5.2, m:null});
  } else if(id==="sazkeler"){                           // reed lizard
    ctx.strokeStyle=shade(col,-30); ctx.lineWidth=7; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-16,4); ctx.quadraticCurveTo(-40,2,-46,18+sway*2); ctx.stroke();      // tail
    leg(-20,9,14,5,shade(col,-48),legK(0)); leg(9,9,14,5,shade(col,-48),legK(1));
    ctx.fillStyle=bodyGrad(0,2,32); ctx.beginPath(); ctx.ellipse(0,2,30,15,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,50);                          // back ridge
    for(let i=0;i<5;i++){ const bent=i%2 ? WF : 0; ctx.beginPath(); ctx.moveTo(-14+i*9,-10); ctx.lineTo(-9+i*9+bent*5,-20+bent*8); ctx.lineTo(-4+i*9,-10); ctx.closePath(); ctx.fill(); }
    bare([[-6,4,4.6],[10,-1,4],[-19,3,3.6]]);
    leg(-11,11,14,5.5,limb,legK(2)); leg(17,11,14,5.5,limb,legK(3));
    ctx.fillStyle=bodyGrad(28,-2,15); ctx.beginPath();    // head
    ctx.moveTo(20,-11); ctx.quadraticCurveTo(44,-8,42,2); ctx.quadraticCurveTo(40,11,20,12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.2; ctx.stroke();
    face({e:[[32,-3]], r:4.8, iris:"#c9962a", m:[35,5.5,4.5], ma:-0.12});
  } else if(id==="korbaykus"){                          // ember owl
    ctx.fillStyle=shade(col,-30); ctx.strokeStyle=dark; ctx.lineWidth=1.2;                       // wings: they spread and beat
    const wu=Math.max(0,wingUp), wr=0.2+Math.sin(CLOCK*3.2)*0.1+wu*0.95;
    ctx.beginPath(); ctx.ellipse(-22-wu*7,4-wu*9,11,20,wr,0,7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(22+wu*7,4-wu*9,11,20,-wr,0,7); ctx.fill(); ctx.stroke();
    birdFoot(-7,31,5,"#caa24a",true,tap(0)); birdFoot(7,31,5,"#caa24a",true,tap(1));
    ctx.fillStyle=bodyGrad(0,6,32); ctx.beginPath(); ctx.ellipse(0,6,23,27,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,42); ctx.beginPath(); ctx.ellipse(0,12,12,16,0,0,7); ctx.fill();   // belly
    ruffle([[-21,0,3.3],[21,2,-0.2],[-17,24,2.6],[17,25,0.5]], shade(col,-18), 8);
    ctx.fillStyle=bodyGrad(0,-17,21); ctx.beginPath(); ctx.arc(0,-16,20,0,7); ctx.fill();      // head
    ctx.fillStyle=shade(col,-25); ctx.beginPath();        // ear tufts
    ctx.moveTo(-18,-30); ctx.lineTo(-10-WF*10,-42+WF*9); ctx.lineTo(-5,-27); ctx.closePath(); ctx.fill();     // (worn: they droop)
    ctx.beginPath(); ctx.moveTo(18,-30); ctx.lineTo(10+WF*10,-42+WF*9); ctx.lineTo(5,-27); ctx.closePath(); ctx.fill();
    ctx.fillStyle=shade(col,48);                          // the pale discs round an owl's eyes
    for(const s of [-1,1]){ ctx.beginPath(); ctx.arc(s*8.5,-18,9.5,0,7); ctx.fill(); }
    const gape = (M==="attack"||M==="happy"||M==="hurt") ? 3.5 : 0;
    if(gape){ ctx.fillStyle="#b8862a"; ctx.beginPath(); ctx.moveTo(-4,-6); ctx.lineTo(4,-6); ctx.lineTo(0,0+gape); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle="#f3c23a"; ctx.beginPath();             // beak
    ctx.moveTo(0,-11); ctx.lineTo(-5,-4); ctx.lineTo(5,-4); ctx.closePath(); ctx.fill();
    face({e:[[-8.5,-18],[8.5,-18]], r:6.6, iris:"#f3a51e", m:null});
  } else if(id==="bozkurt"){                            // grey wolf
    leg(-15,13,19,5.5,shade(col,-42),legK(0)); leg(13,13,19,5.5,shade(col,-42),legK(1));         // far legs
    ctx.fillStyle=shade(col,-35);
    ctx.beginPath(); ctx.moveTo(-20,2); ctx.quadraticCurveTo(-44,-4+WF*13+Math.sin(CLOCK*(M==="happy"?11:5))*6*(1-WF*0.6),-40,20);  // tail (wags; hangs when worn)
    ctx.quadraticCurveTo(-30,16,-18,12); ctx.closePath(); ctx.fill();
    ctx.fillStyle=bodyGrad(-2,2,34); ctx.beginPath(); ctx.ellipse(-4,4,26,16,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ruffle([[-6,-11,-1.8],[-19,-7,-2.4],[6,-10,-1.35]], shade(col,-18), 8);                       // fur standing on end
    leg(-9,15,19,6,shade(col,-14),legK(2)); leg(19,15,19,6,shade(col,-14),legK(3));              // near legs
    ctx.fillStyle=bodyGrad(24,-10,18); ctx.beginPath();   // head
    ctx.moveTo(14,-18); ctx.lineTo(28,-22); ctx.lineTo(41,-5); ctx.lineTo(40,4);
    ctx.quadraticCurveTo(24,10,14,2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.2; ctx.stroke();
    ctx.fillStyle=shade(col,-25); ctx.beginPath();        // ear
    ctx.moveTo(16,-18); ctx.lineTo(18-WF*10,-32+WF*9); ctx.lineTo(27,-21); ctx.closePath(); ctx.fill();   // (worn: laid back)
    ctx.fillStyle=INK; ctx.beginPath(); ctx.arc(41,-1,2.4,0,7); ctx.fill(); // nose
    face({e:[[27,-9]], r:4.8, iris:"#e0a030", m:[33,3.5,5], ma:-0.12, md:0.6});
  } else if(id==="kartilki"){                           // snow fox
    ctx.fillStyle=shade(col,-22); ctx.beginPath();        // bushy tail
    const tw=Math.sin(CLOCK*(M==="happy"?10:2.2))*3;
    ctx.moveTo(-16,4); ctx.quadraticCurveTo(-48,-6+tw,-44,22+tw); ctx.quadraticCurveTo(-34,26,-16,16); ctx.closePath(); ctx.fill();
    ctx.fillStyle=shade(col,45); ctx.beginPath(); ctx.arc(-43,18+tw,7,0,7); ctx.fill(); // tail tip
    leg(-13,13,17,5,shade(col,-52),legK(0)); leg(11,13,17,5,shade(col,-52),legK(1));
    ctx.fillStyle=bodyGrad(-2,4,30); ctx.beginPath(); ctx.ellipse(-2,4,24,15,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ruffle([[-4,-10,-1.8],[-15,-7,-2.4],[7,-9,-1.35]], shade(col,-30), 8);
    leg(-7,14,17,5.4,shade(col,-30),legK(2)); leg(16,14,17,5.4,shade(col,-30),legK(3));          // dark socks
    ctx.fillStyle=bodyGrad(24,-8,16); ctx.beginPath();    // head
    ctx.moveTo(14,-15); ctx.lineTo(40,-3); ctx.lineTo(20,9); ctx.quadraticCurveTo(12,2,14,-15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.2; ctx.stroke();
    ctx.fillStyle=shade(col,-25); ctx.beginPath();        // ears
    ctx.moveTo(14,-15); ctx.lineTo(12-WF*10,-32+WF*9); ctx.lineTo(25,-17); ctx.closePath(); ctx.fill();          // (worn: laid back)
    ctx.beginPath(); ctx.moveTo(22,-13); ctx.lineTo(27-WF*9,-30+WF*9); ctx.lineTo(33,-11); ctx.closePath(); ctx.fill();
    ctx.fillStyle=INK; ctx.beginPath(); ctx.arc(40,-2,2.2,0,7); ctx.fill(); // nose
    face({e:[[24,-7]], r:4.8, iris:"#3f86c8", m:[31,1.5,4], ma:-0.5, md:0.6});
  } else if(id==="yagkurba"){                           // rain frog
    foot(-28,29,10,-1,limb,tap(0)); foot(28,29,10,1,limb,tap(1));                                 // webbed hind feet
    ctx.fillStyle=shade(col,-30); ctx.beginPath();        // hind legs
    ctx.ellipse(-24,16,12,8,0.5,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24,16,12,8,-0.5,0,7); ctx.fill();
    ctx.fillStyle=bodyGrad(0,6,34); ctx.beginPath(); ctx.ellipse(0,6,30,22,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,38); ctx.beginPath(); ctx.ellipse(0,14,18+Math.sin(CLOCK*3.2)*1.6,11+Math.sin(CLOCK*3.2)*1.6,0,0,7); ctx.fill(); // belly (breathes)
    bare([[-20,3,4.6],[21,1,4.2],[-3,-3,3.4]]);            // its skin goes dry in patches
    const fa = M==="idle" ? 0.22+0.05*sway : null;        // front arms rest on the ground until something happens
    arm(-15,16,-1,12,5.5,limb,fa); arm(15,16,1,12,5.5,limb,fa);
    ctx.fillStyle=bodyGrad(-11,-13,12); ctx.beginPath(); ctx.arc(-11,-14,11,0,7); ctx.fill(); // eye bumps
    ctx.fillStyle=bodyGrad(11,-13,12); ctx.beginPath(); ctx.arc(11,-14,11,0,7); ctx.fill();
    if(WEAR>=3){ ctx.fillStyle=shade(col,36); ctx.strokeStyle=dark; ctx.lineWidth=1.2;             // a bump between the eyes
      ctx.beginPath(); ctx.arc(0,-21,5.6,0,7); ctx.fill(); ctx.stroke();
      ctx.fillStyle="rgba(255,255,255,.5)"; ctx.beginPath(); ctx.arc(-1.7,-23,1.6,0,7); ctx.fill(); }
    face({e:[[-11,-15],[11,-15]], r:7.2, iris:"#c8641e", m:[0,3,14], md:0.5});
  } else if(id==="gunbas"){                             // sun lizard
    ctx.fillStyle=shade(col,28);                          // sun-ray frill (it flares when the lizard is roused)
    const flare = (M==="attack"||M==="happy") ? 6 : (M==="faint"||M==="tired"||M==="sleep") ? -6 : 0;
    for(let a=0;a<12;a++){ const an=a/12*7; ctx.beginPath();
      const fr=32+flare+Math.sin(CLOCK*3+a)*2.5-(a%3===1?WF*13:0);   // the frill shimmers (worn: some rays hang short)
      ctx.moveTo(18,-6); ctx.lineTo(18+Math.cos(an)*fr,-6+Math.sin(an)*fr);
      ctx.lineTo(18+Math.cos(an+.45)*20,-6+Math.sin(an+.45)*20); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle=shade(col,-30); ctx.lineWidth=7; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-14,6); ctx.quadraticCurveTo(-42,4,-46,20+sway*2); ctx.stroke(); // tail
    leg(-19,9,13,5,shade(col,-52),legK(0)); leg(7,9,13,5,shade(col,-52),legK(1));
    ctx.fillStyle=bodyGrad(-2,2,30); ctx.beginPath(); ctx.ellipse(-2,2,28,14,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    bare([[-8,3,4.4],[6,0,3.8],[-19,2,3.4]]);
    leg(-11,11,13,5.5,limb,legK(2)); leg(14,11,13,5.5,limb,legK(3));
    ctx.fillStyle=bodyGrad(20,-5,16); ctx.beginPath(); ctx.arc(20,-4,15,0,7); ctx.fill(); // head
    ctx.strokeStyle=dark; ctx.lineWidth=1.2; ctx.stroke();
    face({e:[[24,-8]], r:5.4, iris:"#b8321e", m:[27,4,5], ma:-0.15});
  } else if(id==="yelyaprak"){                          // leaf / wind sprite
    ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=2;   // wind wisps
    ctx.beginPath(); ctx.moveTo(-42,-18); ctx.quadraticCurveTo(-20,-24,-2,-15);
    ctx.moveTo(-40,28); ctx.quadraticCurveTo(-16,30,4,21); ctx.stroke();
    ctx.strokeStyle="#5c3a1f"; ctx.lineWidth=3; ctx.lineCap="round";                              // twig legs and feet
    for(const s of [-1,1]){ const l=tap(s<0?0:1); ctx.beginPath(); ctx.moveTo(s*5,36); ctx.lineTo(s*7,44-l); ctx.lineTo(s*13,45-l); ctx.stroke(); }
    ctx.fillStyle=bodyGrad(0,0,40); ctx.beginPath();      // leaf body
    ctx.moveTo(0,-44); ctx.quadraticCurveTo(40,-10,8,40);
    ctx.quadraticCurveTo(0,44,-8,40); ctx.quadraticCurveTo(-40,-10,0,-44); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.strokeStyle=shade(col,-42); ctx.lineWidth=2.5;    // mid vein + ribs
    ctx.beginPath(); ctx.moveTo(2,-40); ctx.lineTo(-2,38);
    for(let i=-3;i<=3;i++){ ctx.moveTo(0,i*9); ctx.lineTo(i<0?-15:15, i*9-7); } ctx.stroke();
    if(WEAR){ ctx.fillStyle="rgba(150,96,34,.78)";        // brown blotches spread over the leaf
      for(const [x,y,rx,ry] of [[18,-14,4.6,3.4],[-15,12,5.4,3.8],[9,24,5,3.6],[-9,-25,4.4,3.2],[14,8,3.6,2.8],[-18,2,3.6,2.8]].slice(0,WEAR*2)){
        ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0.4,0,7); ctx.fill(); } }
    for(const s of [-1,1]){                               // twig arms, three twig fingers each
      const a=armAngle(s), x0=s*19, y0=8, len=(M==="attack"&&s>0)?17:13, hx=x0+s*Math.sin(a)*len, hy=y0+Math.cos(a)*len;
      ctx.strokeStyle="#5c3a1f"; ctx.lineWidth=2.8; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(hx,hy);
      for(const t of [-0.7,0,0.7]){ const an=Math.atan2(hy-y0,hx-x0)+t; ctx.moveTo(hx,hy); ctx.lineTo(hx+Math.cos(an)*5,hy+Math.sin(an)*5); }
      ctx.stroke(); }
    face({e:[[-8,-5],[8,-5]], r:6.6, iris:"#2f6b2f", m:[0,7,5.5]});
  } else if(id==="alapul"){                             // speckled trout
    ctx.fillStyle=shade(col,-34);
    ctx.save(); ctx.translate(-28,2); ctx.rotate(Math.sin(CLOCK*(M==="happy"?11:5))*0.22);     // the tail beats
    ctx.beginPath(); ctx.moveTo(4,0); ctx.lineTo(-20,-16); ctx.lineTo(-13,0); ctx.lineTo(-20,16); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-10,-13); ctx.lineTo(WF*6,-30+WF*10); ctx.lineTo(14,-14); ctx.closePath(); ctx.fill();   // dorsal fin (worn: it sags)
    ctx.fillStyle=bodyGrad(2,0,36); ctx.beginPath(); ctx.ellipse(2,2,34,19,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,62); ctx.beginPath(); ctx.ellipse(4,10,24,9,0,0,Math.PI); ctx.fill();   // pale belly
    ctx.fillStyle="#e0532f";                              // the red spots of a mountain trout
    for(const [x,y] of [[-16,-4],[-6,-8],[5,-4],[-9,3],[1,4],[13,-9]]){ ctx.beginPath(); ctx.arc(x,y,2.1,0,7); ctx.fill(); }
    bare([[-11,-3,4.4],[10,7,3.8],[-21,6,3.4]]);
    flipper(9,9,15,5.5,shade(col,-34));                   // the pectoral fin is its hand
    face({e:[[23,-4]], r:5.4, iris:"#2a3a3a", m:[31,7,3.8], ma:-0.3});
  } else {                                              // komeş blob
    foot(-11,35,8.5,-1,limb,tap(0)); foot(11,35,8.5,1,limb,tap(1));
    ctx.fillStyle=bodyGrad(0,4,30); ctx.beginPath(); ctx.ellipse(0,4,30,26,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.14)"; ctx.beginPath(); ctx.arc(-13,-10,8,0,7); ctx.fill();
    cracks([[-6,-21,1.2,8],[-27,8,0.3,10],[8,28,-1.3,9]]);
    arm(-27,9,-1,11,6.5,limb); arm(27,9,1,11,6.5,limb);
    face({e:[[-10,-3],[10,-3]], r:7, m:[0,11,6]});
  }
  faceOver=null;
  };
  const evolved=ART2[id];
  if(evolved) evolved({col,dark,limb,shade,bodyGrad,eye,face,arm,foot,flipper,tap,blink,paint,mood:M,
                       wear:WEAR,wf:WF,ruffle,cracks,bare,leafCol,smoke}); else paint(id);
  ctx.restore();
  if(FALL>=0.97 && M==="faint"){                       // seeing stars: three of them circle over where it lies
    const sx = flop!=null ? cx+back*16*scale : cx-back*lie*scale;
    const sy = cy+(flop!=null ? 46+flop-G0-30 : 46-R0-32)*scale;
    for(let i=0;i<3;i++){ const an=CLOCK*4.2+i*2.094, r=(3.4+0.7*Math.sin(an))*Math.max(0.8,scale);
      ctx.save(); ctx.translate(sx+Math.cos(an)*18*scale, sy+Math.sin(an)*6*scale); ctx.rotate(an);
      ctx.fillStyle="#ffd84a"; ctx.strokeStyle="rgba(120,80,10,.75)"; ctx.lineWidth=0.8; ctx.beginPath();
      for(let k=0;k<10;k++){ const rr=k%2 ? r*0.45 : r, a2=k*Math.PI/5; if(k) ctx.lineTo(Math.cos(a2)*rr,Math.sin(a2)*rr); else ctx.moveTo(rr,0); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
}
