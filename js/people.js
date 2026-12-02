"use strict";
/* ============================================================
   people — how a person is drawn (the player and every NPC)

   drawAvatar(px,py,dir,moving,t,L,still)   the figure on the map (one 40 px tile);
                                      still: a one-off picture — no blink, no breathing
   drawPortrait(L,mood,talk)          head and shoulders for the dialogue box
   lineMood(text,L)                   which expression a line of dialogue gets

   `L` is a look from LOOKS (npcs.js): skin / top (hair or headwear) / body /
   arm / feet colours and a head style: cap | hair | long | tails (two
   bunches tied with ribbons) | scarf | kasket | mask. Optional: beard
   (colour), trim, hair (under a cap), eye (iris), dress (a dress instead of
   shirt and trousers), kid (a child: drawn smaller), mean (hostile: scowls)
   and cocky (the rival: smirks).
   A NAME MUST FIT ITS LOOK: a woman's name gets scarf / long / tails, a man's
   does not, a child gets `kid` (tools/release-check.mjs checks every name).
   ============================================================ */
function personTones(L){
  const hairy = L.style==="hair" || L.style==="long" || L.style==="tails";
  return { hair: L.hair || (hairy ? L.top : (L.beard || "#3a2a22")),
           pants: L.legs || shadeHex(L.body,-58), skinD: shadeHex(L.skin,-34), topD: shadeHex(L.top,-30) };
}

/* ---------- the figure on the map ---------- */
function drawAvatar(px,py,dir,moving,t,L,still){
  L=L||LOOKS.p1;
  if(!L.kid){ avatarFigure(px,py,dir,moving,t,L,still); return; }
  const cx=px+TILE/2, base=py+TILE-3;                  // a child: the same figure, smaller, feet on the same spot
  ctx.save(); ctx.translate(cx,base); ctx.scale(0.86,0.86); ctx.translate(-cx,-base);
  avatarFigure(px,py,dir,moving,t,L,still); ctx.restore();
}
function avatarFigure(px,py,dir,moving,t,L,still){
  const T=personTones(L), st=L.style, INK="#1a1f2b", OUT="rgba(16,20,30,.5)";
  const cx=px+TILE/2, base=py+TILE-3;
  const ph  = moving ? Math.sin(t*Math.PI*2) : 0;    // walk cycle: -1..1 alternating
  const bob = Math.abs(ph)*2.6;
  const br  = (moving||still) ? 0 : Math.sin(CLOCK*2.1+px*0.05+py*0.03)*0.5;   // breathing while standing
  const up=dir==="up", horiz=dir==="left"||dir==="right", f=dir==="left"?-1:1;
  const lean= moving && horiz ? f*1.5 : 0;
  const bx=cx+lean, by=base-26-bob+br;               // the body spans by … by+17.5
  const hx=cx+lean, hy=base-32-bob+br*1.4;           // head centre
  const skirt=st==="scarf" || !!L.dress;
  const blink=!still && ((CLOCK+px*0.011+py*0.017)%4.2)<0.13;
  ctx.lineJoin="round"; ctx.lineCap="round";
  ctx.fillStyle="rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(cx,base,12,5,0,0,7); ctx.fill();

  // legs and shoes — stride along x when side-on, alternate lift when walking up/down
  const shoe=(x,y,d)=>{ ctx.fillStyle=L.feet; ctx.beginPath(); ctx.ellipse(x+d*1.2,y,4.6,2.9,0,0,7); ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.2)"; ctx.beginPath(); ctx.ellipse(x+d*2.3,y-1,1.7,0.8,0,0,7); ctx.fill(); };
  const legPiece=(x,y1)=>{ if(skirt) return; ctx.fillStyle=T.pants; roundRect(x-2.7,base-11,5.4,y1-(base-11),2); ctx.fill(); };
  if(horiz){
    const s=ph*4.6, l1=Math.max(0,-ph)*2.2, l2=Math.max(0,ph)*2.2;
    legPiece(cx-s-0.5,base-3-l1); shoe(cx-s,base-2.6-l1,f);
    legPiece(cx+s+0.5,base-3-l2); shoe(cx+s,base-2.6-l2,f);
  } else {
    const l1=Math.max(0,ph)*3, l2=Math.max(0,-ph)*3;
    legPiece(cx-4.2,base-3-l1); legPiece(cx+4.2,base-3-l2);
    shoe(cx-4.4,base-2.6-l1,-1); shoe(cx+4.4,base-2.6-l2,1);
  }
  if((st==="long"||st==="scarf") && !up){              // hair / cloth falling behind the shoulders
    ctx.fillStyle=L.top; roundRect(hx-10,hy-5,20,19,6); ctx.fill();
  }
  // an arm seen from the side: it swings from the shoulder and ends in a hand
  const swingArm=(sw,col)=>{ const x0=bx-f*0.5, y0=by+4.5, x1=x0+sw*5.5, y1=y0+9.5-Math.abs(sw)*1.5;
    ctx.strokeStyle=OUT; ctx.lineWidth=6.2; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
    ctx.strokeStyle=col; ctx.lineWidth=4.6; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
    ctx.fillStyle=L.skin; ctx.strokeStyle=OUT; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(x1,y1+1.3,2.5,0,7); ctx.fill(); ctx.stroke(); };
  if(horiz) swingArm(ph, shadeHex(L.arm,-22));          // the far arm, behind the body

  ctx.fillStyle=L.body;                                 // body: a shirt, or a dress under a headscarf
  const bw = horiz ? 6.6 : 9, hw = horiz ? 8 : 10.5;      // half-widths of the shoulders and of a dress's hem (narrower from the side)
  if(skirt){ ctx.beginPath(); ctx.moveTo(bx-bw+0.5,by+3); ctx.quadraticCurveTo(bx-bw,by,bx-bw+4,by); ctx.lineTo(bx+bw-4,by);
    ctx.quadraticCurveTo(bx+bw,by,bx+bw-0.5,by+3); ctx.lineTo(bx+hw,base-5.5); ctx.quadraticCurveTo(bx,base-3,bx-hw,base-5.5); ctx.closePath(); ctx.fill(); }
  else { roundRect(bx-bw,by,bw*2,17.5,5.5); ctx.fill(); }
  ctx.strokeStyle=OUT; ctx.lineWidth=1; ctx.stroke();
  if(skirt && L.trim){ ctx.strokeStyle=L.trim; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(bx-hw+0.9,base-7.5); ctx.quadraticCurveTo(bx,base-5,bx+hw-0.9,base-7.5); ctx.stroke(); }
  if(!up && !horiz){ ctx.fillStyle=T.skinD; ctx.beginPath(); ctx.moveTo(bx-3.2,by+0.4); ctx.lineTo(bx,by+3.8); ctx.lineTo(bx+3.2,by+0.4); ctx.closePath(); ctx.fill(); }   // collar
  // arms: sleeves that end in hands; they counter-swing when walking
  if(horiz) swingArm(-ph, L.arm);
  else for(const s of [-1,1]){ const y=by+3.5+s*ph*2;
    ctx.fillStyle=L.arm; roundRect(bx+s*11-2.3,y,4.6,9.5,2.3); ctx.fill(); ctx.strokeStyle=OUT; ctx.lineWidth=1; ctx.stroke();
    ctx.fillStyle=L.skin; ctx.beginPath(); ctx.arc(bx+s*11,y+10.3,2.5,0,7); ctx.fill(); ctx.stroke(); }

  // head
  ctx.fillStyle=L.skin; ctx.strokeStyle=OUT; ctx.lineWidth=1;
  if(!horiz) for(const s of [-1,1]){ ctx.beginPath(); ctx.arc(hx+s*9,hy+1.2,2.1,0,7); ctx.fill(); ctx.stroke(); }   // ears
  ctx.beginPath(); ctx.arc(hx,hy,9.2,0,7); ctx.fill(); ctx.stroke();
  if(horiz){ ctx.fillStyle=T.skinD; ctx.beginPath(); ctx.arc(hx-f*2.4,hy+1.4,1.9,0,7); ctx.fill();                 // ear and nose in profile
    ctx.fillStyle=L.skin; ctx.beginPath(); ctx.arc(hx+f*9.3,hy+2.6,1.5,0,7); ctx.fill(); }
  if(!up){
    const eyes = horiz ? [hx+f*4.3] : [hx-3.7,hx+3.7], ey=hy+1.2, sh=horiz?f*0.5:0;
    if(L.beard){ ctx.fillStyle=L.beard; ctx.beginPath(); ctx.ellipse(hx+(horiz?f*3:0),hy+5.6,horiz?5.4:6.4,4.2,0,0,7); ctx.fill(); }
    for(const x of eyes){
      if(blink){ ctx.strokeStyle=INK; ctx.lineWidth=1.1; ctx.beginPath(); ctx.moveTo(x-1.8,ey+0.5); ctx.lineTo(x+1.8,ey+0.5); ctx.stroke(); continue; }
      ctx.fillStyle="#fff"; ctx.beginPath(); ctx.ellipse(x,ey,2.2,2.6,0,0,7); ctx.fill();
      ctx.fillStyle=INK; ctx.beginPath(); ctx.ellipse(x+sh,ey+0.2,1.5,2,0,0,7); ctx.fill();
      ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(x+sh-0.5,ey-0.6,0.6,0,7); ctx.fill();
    }
    if(L.mean || L.cocky){ ctx.strokeStyle=INK; ctx.lineWidth=1.2; ctx.beginPath();                            // a scowl reads even this small
      for(const x of eyes){ const k = horiz ? f : (x<hx?1:-1); ctx.moveTo(x-k*2.4,ey-4.4); ctx.lineTo(x+k*2.2,ey-2.9); } ctx.stroke(); }
    if(st==="mask"){ ctx.fillStyle="#22242c"; roundRect(hx-8.4,hy+3,16.8,6.2,3); ctx.fill(); }
    else {
      ctx.strokeStyle="#7a3b32"; ctx.lineWidth=1.1; ctx.beginPath();                                           // mouth
      if(horiz){ ctx.moveTo(hx+f*4.6,hy+5.5); ctx.lineTo(hx+f*7.2,hy+5.1); }
      else if(L.mean) ctx.arc(hx,hy+6.6,2.2,1.2*Math.PI,1.8*Math.PI);
      else ctx.arc(hx,hy+3.5,2.4,0.2*Math.PI,0.8*Math.PI);
      ctx.stroke();
      if(!horiz && !L.beard){ ctx.fillStyle="rgba(240,110,110,.24)";                                           // cheeks
        for(const s of [-1,1]){ ctx.beginPath(); ctx.arc(hx+s*5.7,hy+3.7,1.7,0,7); ctx.fill(); } }
    }
  }
  // hair / headwear
  const back=hx-f*9.8;                                 // x of the back of the head in profile
  const pigtail=(x,s)=>{                               // a bunch of hair tied with a ribbon; s: the side it swings out to
    ctx.fillStyle=L.top; ctx.strokeStyle=OUT; ctx.lineWidth=0.8;
    ctx.beginPath(); ctx.ellipse(x+s*1.7,hy+5.8,3.2,5.8,-s*0.3,0,7); ctx.fill(); ctx.stroke();
    ctx.fillStyle=L.trim||"#e0532f"; ctx.beginPath(); ctx.arc(x+s*0.2,hy+0.6,2.1,0,7); ctx.fill(); };
  if(up){                                              // seen from behind
    if(st==="long"||st==="scarf"){ ctx.fillStyle=L.top; roundRect(hx-10,hy-10,20,24,8); ctx.fill();
      if(st==="scarf" && L.trim){ ctx.fillStyle=L.trim; ctx.fillRect(hx-9,hy-4,18,2); } }
    else { ctx.fillStyle = (st==="hair"||st==="tails") ? L.top : T.hair; ctx.beginPath(); ctx.arc(hx,hy,9.6,0,7); ctx.fill();
      ctx.fillStyle=L.top;
      if(st==="kasket"){ ctx.beginPath(); ctx.ellipse(hx,hy-6,10.6,5.2,0,0,7); ctx.fill(); }
      else if(st==="cap"){ ctx.beginPath(); ctx.arc(hx,hy-1.5,9.7,Math.PI,0); ctx.closePath(); ctx.fill(); ctx.fillRect(hx-9.6,hy-2,19.2,2.4); }
      else if(st==="mask"){ ctx.beginPath(); ctx.arc(hx,hy,9.7,0,7); ctx.fill(); }
      else if(st==="tails"){ pigtail(hx-10.2,-1); pigtail(hx+10.2,1); } }
    return;
  }
  ctx.fillStyle=L.top;
  if(st==="kasket"){                                   // flat cap: hair at the temples, crown, brim
    ctx.fillStyle=T.hair;
    if(horiz) roundRect(Math.min(back,back+f*5),hy-3,5,7,2); else { ctx.fillRect(hx-9.4,hy-3,2.6,5); ctx.fillRect(hx+6.8,hy-3,2.6,5); }
    if(horiz) ctx.fill();
    ctx.fillStyle=L.top; ctx.beginPath(); ctx.ellipse(hx,hy-6.2,10.6,5.2,0,0,7); ctx.fill();
    ctx.fillStyle=T.topD; ctx.beginPath(); ctx.ellipse(hx+(horiz?f*6.2:0),hy-2.8,horiz?6.6:7.6,2.2,0,0,7); ctx.fill();
  } else if(st==="cap"){                               // peaked cap
    ctx.fillStyle=T.hair;
    if(horiz){ roundRect(Math.min(back,back+f*5),hy-3,5,7,2); ctx.fill(); } else { ctx.fillRect(hx-9.4,hy-3,2.6,5.5); ctx.fillRect(hx+6.8,hy-3,2.6,5.5); }
    ctx.fillStyle=L.top; ctx.beginPath(); ctx.arc(hx,hy-2,9.6,Math.PI,0); ctx.closePath(); ctx.fill();
    ctx.fillRect(hx-9.4,hy-3.2,18.8,2.6);
    ctx.fillStyle=T.topD; ctx.beginPath(); ctx.ellipse(hx+(horiz?f*7.5:0),hy-1.3,horiz?6:8,2.3,0,0,7); ctx.fill();
    ctx.beginPath(); ctx.arc(hx,hy-11.4,1.3,0,7); ctx.fill();
  } else if(st==="mask"){                              // hood and band
    ctx.beginPath(); ctx.arc(hx,hy-2,9.6,Math.PI,0); ctx.closePath(); ctx.fill(); ctx.fillRect(hx-9.4,hy-3.2,18.8,3);
  } else if(st==="scarf"){                             // headscarf: crown, cloth framing the face, a knot under the chin
    ctx.beginPath(); ctx.arc(hx,hy-2,9.9,Math.PI,0); ctx.closePath(); ctx.fill();
    if(horiz){ roundRect(Math.min(back,back+f*8.5),hy-3.5,8.5,14,4); ctx.fill(); }
    else { ctx.fillRect(hx-10.2,hy-3,3.6,11.5); ctx.fillRect(hx+6.6,hy-3,3.6,11.5);
      ctx.beginPath(); ctx.moveTo(hx-2.6,hy+9); ctx.lineTo(hx+2.6,hy+9); ctx.lineTo(hx,hy+12.4); ctx.closePath(); ctx.fill(); }
    if(L.trim){ ctx.fillStyle=L.trim; ctx.fillRect(hx-9,hy-4,18,2); }
  } else {                                             // hair: a fringe; long hair also falls beside the face
    ctx.beginPath(); ctx.arc(hx,hy-2,9.6,Math.PI,0); ctx.closePath(); ctx.fill();
    if(horiz){ roundRect(Math.min(back,back+f*7),hy-4.5,7,st==="long"?19:9.5,3.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx+f*9.6,hy-2.2); ctx.lineTo(hx+f*6,hy+0.2); ctx.lineTo(hx+f*2,hy-2.2); ctx.closePath(); ctx.fill();
      if(st==="tails") pigtail(back+f*1.4,-f); }
    else {
      ctx.beginPath(); ctx.moveTo(hx-9.6,hy-2.2);
      if(st==="long"||st==="tails"){ ctx.quadraticCurveTo(hx-4,hy+0.6,hx+2.5,hy-3.4); ctx.lineTo(hx+9.6,hy-2.2); }
      else { ctx.lineTo(hx-6.4,hy-0.2); ctx.lineTo(hx-3.4,hy-2.4); ctx.lineTo(hx-0.2,hy-0.4); ctx.lineTo(hx+3,hy-2.4); ctx.lineTo(hx+6.4,hy-0.2); ctx.lineTo(hx+9.6,hy-2.2); }
      ctx.closePath(); ctx.fill();
      const lock=st==="long"?12:st==="tails"?4.5:6; ctx.fillRect(hx-9.8,hy-3,2.9,lock); ctx.fillRect(hx+6.9,hy-3,2.9,lock);
      if(st==="tails"){ pigtail(hx-10.2,-1); pigtail(hx+10.2,1); }
    }
  }
}

/* ---------- the dialogue portrait ----------
   Head and shoulders in a 64×64 box, drawn with the current ctx (the caller
   scales). mood: neutral | happy | worried | angry | stern | smirk | curious |
   thinking | surprised | sad.  talk: 0..1, how far the mouth is open. */
const PORTRAIT_MOODS={   // bi/bo: inner/outer end of the brows (− is up) · lid: how far the lids close · sm: smile (−1 frown … 1)
  neutral:  {bi:0,   bo:0,   lid:0,    sm:0.5},
  happy:    {bi:-1.2,bo:-1,  lid:0,    sm:1,   cheek:1},
  worried:  {bi:-2.6,bo:1,   lid:0,    sm:-0.5, wide:0.5},
  angry:    {bi:3.2, bo:-1.6,lid:0.3,  sm:-0.9, slant:0.3},
  stern:    {bi:2.2, bo:-0.6,lid:0.22, sm:-0.35, slant:0.2},
  smirk:    {bi:1.6, bo:-0.8,lid:0.14, sm:0.7,  skew:1, slant:0.14},
  curious:  {bi:-0.8,bo:-0.4,lid:0,    sm:0.15, raise:2.8},
  thinking: {bi:-0.4,bo:0,   lid:0.16, sm:0,    look:[-0.55,-0.5]},
  surprised:{bi:-3.6,bo:-3,  lid:0,    sm:0,    wide:1, o:1},
  sad:      {bi:-2.8,bo:1.6, lid:0.26, sm:-0.75, look:[0,0.5]},
};
function drawPortrait(L, mood, talk){
  L=L||LOOKS.koylu; talk=talk||0;
  const P=PORTRAIT_MOODS[mood]||PORTRAIT_MOODS.neutral, T=personTones(L), st=L.style, INK="#1a1f2b";
  const hx=32, hy=29, brow=L.beard||T.hair;
  ctx.save(); ctx.lineJoin="round"; ctx.lineCap="round";
  // shoulders and neck
  ctx.fillStyle=L.body; roundRect(6,51,52,28,13); ctx.fill();
  ctx.fillStyle=L.arm; roundRect(6,57,9,22,5); ctx.fill(); roundRect(49,57,9,22,5); ctx.fill();
  ctx.fillStyle=T.skinD; roundRect(25.5,44,13,11,4); ctx.fill();
  if(L.trim){ ctx.strokeStyle=L.trim; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(21,52.5); ctx.quadraticCurveTo(32,61,43,52.5); ctx.stroke(); }
  else { ctx.fillStyle=L.skin; ctx.beginPath(); ctx.moveTo(26,51); ctx.lineTo(32,57.5); ctx.lineTo(38,51); ctx.closePath(); ctx.fill(); }   // open collar
  ctx.translate(0, Math.sin(CLOCK*2)*0.4 - talk*0.5);                                  // the head lives a little
  if(st==="long"){ ctx.fillStyle=L.top; roundRect(10.5,12,43,47,16); ctx.fill(); }      // hair / cloth behind the head
  if(st==="scarf"){ ctx.fillStyle=L.top; roundRect(9,9,46,49,19); ctx.fill(); }
  if(st==="tails") for(const s of [-1,1]){                                             // two bunches of hair, behind the ears
    ctx.fillStyle=L.top; ctx.beginPath(); ctx.ellipse(hx+s*23,hy+15,6.4,12.5,-s*0.3,0,7); ctx.fill();
    ctx.strokeStyle=T.topD; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(hx+s*22.4,hy+10); ctx.quadraticCurveTo(hx+s*24.6,hy+17,hx+s*25.6,hy+24); ctx.stroke(); }
  if(st!=="scarf" && st!=="long") for(const s of [-1,1]){                              // ears
    ctx.fillStyle=L.skin; ctx.beginPath(); ctx.ellipse(hx+s*18.6,hy+3,3.6,4.8,0,0,7); ctx.fill();
    ctx.fillStyle=T.skinD; ctx.beginPath(); ctx.ellipse(hx+s*18.8,hy+3,1.5,2.5,0,0,7); ctx.fill(); }
  const g=ctx.createRadialGradient(hx-6,hy-8,3,hx,hy,25);
  g.addColorStop(0,shadeHex(L.skin,14)); g.addColorStop(0.72,L.skin); g.addColorStop(1,T.skinD);
  ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(hx,hy,18.6,20,0,0,7); ctx.fill();
  ctx.strokeStyle="rgba(16,20,30,.35)"; ctx.lineWidth=1; ctx.stroke();

  const masked=st==="mask", ey=hy+2.5;
  if((P.cheek || L.kid) && !masked){ ctx.fillStyle="rgba(240,105,110,.26)"; for(const s of [-1,1]){ ctx.beginPath(); ctx.ellipse(hx+s*11.6,hy+9.5,3.6,2.3,0,0,7); ctx.fill(); } }
  // eyes
  const blink=((CLOCK+L.skin.charCodeAt(3)*0.07)%4.4)<0.13 && !P.wide;
  const look=P.look||[0,0], w=P.wide||0, rw=4.3+w*0.6, rh=4.9+w*1.1;
  for(const s of [-1,1]){
    const ex=hx+s*7.6;
    if(blink){ ctx.strokeStyle=INK; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(ex,ey-1.2,rw*0.85,0.15*Math.PI,0.85*Math.PI); ctx.stroke(); continue; }
    const yl=-rh+P.lid*2*rh, sl=-s*(P.slant||0);                                       // the lid line, sloping to the nose when angry
    ctx.save(); ctx.translate(ex,ey);
    ctx.save();
    if(P.lid>0){ ctx.save(); ctx.rotate(sl); ctx.beginPath(); ctx.rect(-rw*2,yl,rw*4,rh*3); ctx.restore(); ctx.clip(); }
    ctx.fillStyle="#fdfdf8"; ctx.beginPath(); ctx.ellipse(0,0,rw,rh,0,0,7); ctx.fill();
    const ir=3.6-w*0.9, ix=look[0]*1.2, iy=look[1]*1.3+0.5;
    ctx.fillStyle=L.eye||"#6a4424"; ctx.beginPath(); ctx.arc(ix,iy,ir,0,7); ctx.fill();
    ctx.fillStyle=INK; ctx.beginPath(); ctx.arc(ix,iy,ir*0.58,0,7); ctx.fill();
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(ix-1.2,iy-1.4,1.15,0,7); ctx.fill();
    ctx.beginPath(); ctx.arc(ix+1.1,iy+1.2,0.5,0,7); ctx.fill();
    ctx.strokeStyle="rgba(26,31,43,.28)"; ctx.lineWidth=1; ctx.beginPath(); ctx.ellipse(0,0,rw,rh,0,0.1*Math.PI,0.9*Math.PI); ctx.stroke();   // a faint lower lid
    ctx.restore();
    ctx.strokeStyle=INK; ctx.lineWidth=1.7; ctx.beginPath();                            // the upper lid
    if(P.lid>0){ ctx.rotate(sl); ctx.moveTo(-rw,yl); ctx.lineTo(rw,yl); } else ctx.ellipse(0,0,rw,rh,0,Math.PI*1.12,Math.PI*1.88);
    ctx.stroke();
    ctx.restore();
  }
  // brows
  ctx.strokeStyle=brow; ctx.lineWidth=2.3; ctx.beginPath();
  for(const s of [-1,1]){ const r=(s>0 && P.raise)||0, by=hy-5.6-w*0.8;
    ctx.moveTo(hx+s*3.6,by+P.bi-r*0.5); ctx.quadraticCurveTo(hx+s*8,by-1.6+(P.bi+P.bo)/2-r,hx+s*12.6,by+P.bo-r*0.7); }
  ctx.stroke();
  if(!masked){                                                                          // nose
    ctx.strokeStyle="rgba(110,60,40,.5)"; ctx.lineWidth=1.3; ctx.beginPath();
    ctx.moveTo(hx-0.4,hy+4.5); ctx.quadraticCurveTo(hx-2.6,hy+9.4,hx+1.6,hy+9.6); ctx.stroke();
  }
  if(L.beard){                                                                          // beard round the jaw, and a moustache
    ctx.fillStyle=L.beard; ctx.beginPath(); ctx.moveTo(hx-18.4,hy+2); ctx.quadraticCurveTo(hx-17.5,hy+20,hx,hy+23);
    ctx.quadraticCurveTo(hx+17.5,hy+20,hx+18.4,hy+2); ctx.quadraticCurveTo(hx+13.5,hy+10.5,hx+7,hy+11);
    ctx.quadraticCurveTo(hx,hy+9.6,hx-7,hy+11); ctx.quadraticCurveTo(hx-13.5,hy+10.5,hx-18.4,hy+2); ctx.fill();
  }
  // mouth
  const my=hy+14, mw=6.2;
  if(masked){                                                                           // a bandana over nose and mouth
    ctx.fillStyle="#22242c"; ctx.beginPath(); ctx.moveTo(hx-18.6,hy+5.5); ctx.quadraticCurveTo(hx,hy+3,hx+18.6,hy+5.5);
    ctx.quadraticCurveTo(hx+17,hy+20,hx,hy+24+talk*1.2); ctx.quadraticCurveTo(hx-17,hy+20,hx-18.6,hy+5.5); ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.13)"; ctx.lineWidth=1.2; ctx.beginPath();
    ctx.moveTo(hx-12,hy+11); ctx.quadraticCurveTo(hx,hy+9,hx+12,hy+11); ctx.moveTo(hx-9,hy+16); ctx.quadraticCurveTo(hx,hy+14.5,hx+9,hy+16); ctx.stroke();
  } else if(P.o){
    ctx.fillStyle="#4a1a22"; ctx.beginPath(); ctx.ellipse(hx,my+0.6,3,3.4+talk*1.4,0,0,7); ctx.fill();
  } else if(talk>0.12){                                                                 // talking: the mouth opens and shuts
    const oh=1.2+talk*3.2, up=P.sm>0?1:-0.6;
    ctx.fillStyle="#4a1a22"; ctx.beginPath(); ctx.moveTo(hx-mw*0.85,my-up*0.6); ctx.quadraticCurveTo(hx,my-0.8,hx+mw*0.85,my-up*0.6);
    ctx.quadraticCurveTo(hx,my+oh*2-(up<0?1.5:0),hx-mw*0.85,my-up*0.6); ctx.fill();
    if(P.sm<-0.6){ ctx.fillStyle="#fff"; ctx.fillRect(hx-3.4,my-0.3,6.8,1.5); }           // gritted teeth
    else { ctx.fillStyle="#e87f86"; ctx.beginPath(); ctx.ellipse(hx,my+oh*1.25,2.6,oh*0.55,0,0,7); ctx.fill(); }
  } else {
    ctx.strokeStyle="#7a3030"; ctx.lineWidth=1.7; ctx.beginPath();
    const k=P.skew?1.2:0;                                                               // a smirk lifts one corner
    ctx.moveTo(hx-mw,my-P.sm*0.6+k*0.8); ctx.quadraticCurveTo(hx+k*1.5,my+P.sm*4.4,hx+mw,my-P.sm*0.6-k*1.6); ctx.stroke();
  }
  if(L.beard && !masked){ ctx.strokeStyle=L.beard; ctx.lineWidth=2.6; ctx.beginPath();
    ctx.moveTo(hx-7,hy+11.6); ctx.quadraticCurveTo(hx-3,hy+9.6,hx,hy+10.8); ctx.quadraticCurveTo(hx+3,hy+9.6,hx+7,hy+11.6); ctx.stroke(); }

  // hair / headwear
  const dome=(cy,r)=>{ ctx.beginPath(); ctx.arc(hx,cy,r,Math.PI,0); ctx.closePath(); ctx.fill(); };
  if(st==="kasket"){
    ctx.fillStyle=T.hair; roundRect(hx-19.4,hy-9,4.4,10,2); ctx.fill(); roundRect(hx+15,hy-9,4.4,10,2); ctx.fill();
    ctx.fillStyle=L.top; ctx.beginPath(); ctx.ellipse(hx,hy-14,21.5,10,0,0,7); ctx.fill();
    ctx.strokeStyle=T.topD; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(hx-12,hy-21); ctx.quadraticCurveTo(hx,hy-17,hx+12,hy-21); ctx.stroke();
    ctx.fillStyle=T.topD; ctx.beginPath(); ctx.ellipse(hx,hy-8.2,15.5,4.2,0,0,7); ctx.fill();
  } else if(st==="cap"){
    ctx.fillStyle=T.hair; roundRect(hx-19.4,hy-9,4.4,11,2); ctx.fill(); roundRect(hx+15,hy-9,4.4,11,2); ctx.fill();
    ctx.fillStyle=L.top; dome(hy-8,19.8); ctx.fillRect(hx-19.6,hy-10.5,39.2,4);
    ctx.strokeStyle=T.topD; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(hx,hy-27.5); ctx.lineTo(hx,hy-10); ctx.stroke();
    ctx.fillStyle=T.topD; ctx.beginPath(); ctx.ellipse(hx,hy-7.6,17,4.8,0,0,7); ctx.fill();
    ctx.beginPath(); ctx.arc(hx,hy-27.6,2.2,0,7); ctx.fill();
  } else if(st==="mask"){
    ctx.fillStyle=L.top; dome(hy-7.5,20); ctx.fillStyle=T.topD; ctx.fillRect(hx-19.6,hy-10.5,39.2,4.4);
    ctx.fillStyle="rgba(0,0,0,.16)"; ctx.fillRect(hx-18,hy-6.1,36,3);                    // the shade it throws on the eyes
  } else if(st==="scarf"){
    ctx.fillStyle=L.top; dome(hy-8,20.4);
    roundRect(hx-21.4,hy-9.5,7,27,3.5); ctx.fill(); roundRect(hx+14.4,hy-9.5,7,27,3.5); ctx.fill();
    ctx.strokeStyle=L.top; ctx.lineWidth=5.5; ctx.beginPath(); ctx.arc(hx,hy+3,19.4,0.14*Math.PI,0.86*Math.PI); ctx.stroke();   // wrapped under the chin
    ctx.fillStyle=T.topD; ctx.beginPath(); ctx.moveTo(hx-3.6,hy+21); ctx.lineTo(hx+3.6,hy+21); ctx.lineTo(hx,hy+26.5); ctx.closePath(); ctx.fill();
    if(L.trim){ ctx.strokeStyle=L.trim; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(hx-17.5,hy-9.4); ctx.quadraticCurveTo(hx,hy-13,hx+17.5,hy-9.4); ctx.stroke(); }
  } else {
    ctx.fillStyle=L.top; dome(hy-9.5,20);
    ctx.beginPath(); ctx.moveTo(hx-20,hy-9.8);
    if(st==="long"||st==="tails"){ ctx.quadraticCurveTo(hx-8,hy-4.5,hx+5,hy-12.5); ctx.lineTo(hx+20,hy-9.8); }
    else { for(const [x,y] of [[-14,-6.8],[-9,-10.6],[-3.5,-7.2],[2.5,-10.8],[8.5,-7],[14,-10.4],[20,-9.8]]) ctx.lineTo(hx+x,hy+y); }
    ctx.lineTo(hx+20,hy-11); ctx.lineTo(hx-20,hy-11); ctx.closePath(); ctx.fill();
    const lock=st==="long"?31:st==="tails"?9:11;
    roundRect(hx-21,hy-10,5.6,lock,2.8); ctx.fill(); roundRect(hx+15.4,hy-10,5.6,lock,2.8); ctx.fill();
    if(st==="tails") for(const s of [-1,1]){                                            // the ribbons that tie them: a bow under each ear
      const rx=hx+s*21.4, ry=hy+9, bow=L.trim||"#e0532f";
      ctx.fillStyle=bow;
      for(const d of [-1,1]){ ctx.beginPath(); ctx.moveTo(rx,ry); ctx.lineTo(rx+d*5,ry-3.8); ctx.lineTo(rx+d*5,ry+3.8); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle=shadeHex(bow,-34); ctx.beginPath(); ctx.arc(rx,ry,1.8,0,7); ctx.fill(); }
  }
  ctx.restore();
}

/* Which expression a line of dialogue gets when the script does not name one:
   read off its last mark, with a few words that turn "!" into worry. */
function lineMood(text, L){
  const s=String(text).trim().replace(/["”’')]+$/,""), mean=!!(L&&L.mean), cocky=!!(L&&L.cocky);
  if(/([?!]{2,}|\?!|!\?)$/.test(s)) return "surprised";
  if(/!$/.test(s)){
    if(mean) return "angry";
    if(/(dikkat|eyvah|yazık|kork|tehlike|kayıp|kaybol|çalın|çaldı|bastı|imdat|yardım et|kırıldı|uyan[ıd]|defineci)/i.test(s)) return "worried";
    return cocky ? "smirk" : "happy";
  }
  if(/\?$/.test(s)) return mean ? "stern" : "curious";
  if(/(…|\.\.\.)$/.test(s)) return mean ? "stern" : "thinking";
  return mean ? "stern" : cocky ? "smirk" : "neutral";
}
