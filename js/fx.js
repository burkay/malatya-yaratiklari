"use strict";
/* ============================================================
   fx — battle move effects (one look per type), and the small
   drawn icons that replace emoji in the HUD and menus.
   Effects are timed drawables in FX[]; drawBattle calls drawFx().
   castFx(move, playerAttacks) starts one and returns how many ms
   the caller should wait before the hit lands.
   ============================================================ */
const FX=[];
function fxAdd(dur, draw, delay){ FX.push({t0:CLOCK+(delay||0), dur, draw}); }
function drawFx(){
  for(let i=FX.length-1;i>=0;i--){
    const f=FX[i], k=(CLOCK-f.t0)/f.dur;
    if(k>=1){ FX.splice(i,1); continue; }
    if(k>=0){ ctx.save(); f.draw(k); ctx.restore(); }
  }
}
const lerp=(a,b,k)=>a+(b-a)*k;
function castFx(move, playerAttacks){
  const sp=bspeed();
  const a={x:playerAttacks?BT.pX+34:BT.eX-30, y:playerAttacks?BT.pY-20:BT.eY-6};      // from the attacker's front
  const d={x:playerAttacks?BT.eX:BT.pX,       y:playerAttacks?BT.eY:BT.pY};
  const T=(s)=>s/sp;                                     // seconds, scaled by battle speed
  const t=move.kind==="damage" ? move.type : move.kind;
  if(t==="Meyve"){                                       // seeds lobbed in an arc
    for(let i=0;i<3;i++) fxAdd(T(0.34), k=>{
      const x=lerp(a.x,d.x,k), y=lerp(a.y,d.y,k)-Math.sin(k*Math.PI)*(46+i*10)+i*6-6;
      ctx.translate(x,y); ctx.rotate(k*9+i);
      ctx.fillStyle="#7a4a22"; ctx.beginPath(); ctx.ellipse(0,0,6,4,0,0,7); ctx.fill();
      ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.ellipse(-1,-1,3,2,0,0,7); ctx.fill();
    }, T(i*0.07));
    fxAdd(T(0.3), k=>{ ctx.globalAlpha=1-k; ctx.fillStyle="#6fae3a";
      for(let i=0;i<7;i++){ const an=i*0.9, r=10+k*38; ctx.beginPath();
        ctx.ellipse(d.x+Math.cos(an)*r, d.y+Math.sin(an)*r, 6, 3, an, 0, 7); ctx.fill(); } }, T(0.34));
    return 420/sp;
  }
  if(t==="Su"){                                          // a jet of water, then a splash ring
    fxAdd(T(0.42), k=>{
      for(let i=0;i<10;i++){ const kk=k*1.25-i*0.045; if(kk<0||kk>1) continue;
        const x=lerp(a.x,d.x,kk), y=lerp(a.y,d.y,kk)-Math.sin(kk*Math.PI)*14;
        ctx.fillStyle=i%3 ? "#7fd0ff" : "#dff3ff"; ctx.globalAlpha=0.9-i*0.05;
        ctx.beginPath(); ctx.arc(x,y,7-i*0.45,0,7); ctx.fill(); } });
    fxAdd(T(0.34), k=>{ ctx.globalAlpha=1-k; ctx.strokeStyle="#bfe8ff"; ctx.lineWidth=4*(1-k)+1;
      ctx.beginPath(); ctx.ellipse(d.x,d.y+18,18+k*44,6+k*14,0,0,7); ctx.stroke();
      ctx.fillStyle="#dff3ff"; for(let i=0;i<6;i++){ const an=Math.PI+i*0.63; ctx.beginPath();
        ctx.arc(d.x+Math.cos(an)*k*42, d.y+10+Math.sin(an)*k*52+k*k*40, 3.2, 0, 7); ctx.fill(); } }, T(0.34));
    return 400/sp;
  }
  if(t==="Ateş"){                                        // a fireball with a tail, then a blast
    fxAdd(T(0.36), k=>{
      for(let i=4;i>=0;i--){ const kk=Math.max(0,k-i*0.05), x=lerp(a.x,d.x,kk), y=lerp(a.y,d.y,kk)-Math.sin(kk*Math.PI)*22;
        ctx.globalAlpha=1-i*0.18; ctx.fillStyle=i===0 ? "#fff1a8" : i<3 ? "#ffb43a" : "#ff6b4a";
        ctx.beginPath(); ctx.arc(x,y,12-i*1.8,0,7); ctx.fill(); } });
    fxAdd(T(0.32), k=>{ const r=14+k*52;
      const g=ctx.createRadialGradient(d.x,d.y,2,d.x,d.y,r);
      g.addColorStop(0,`rgba(255,241,168,${1-k})`); g.addColorStop(0.5,`rgba(255,150,60,${0.8*(1-k)})`); g.addColorStop(1,"rgba(255,90,50,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(d.x,d.y,r,0,7); ctx.fill(); }, T(0.34));
    return 380/sp;
  }
  if(t==="Taş"){                                         // rocks from above
    for(let i=0;i<4;i++){ const ox=(i-1.5)*24;
      fxAdd(T(0.3), k=>{ const y=lerp(d.y-190,d.y+6,k*k);
        ctx.translate(d.x+ox,y); ctx.rotate(k*4+i);
        ctx.fillStyle="#8c7c5e"; ctx.beginPath(); ctx.moveTo(-10,3); ctx.lineTo(-5,-9); ctx.lineTo(7,-8); ctx.lineTo(11,2); ctx.lineTo(3,9); ctx.closePath(); ctx.fill();
        ctx.fillStyle="#b6a98c"; ctx.beginPath(); ctx.moveTo(-5,-9); ctx.lineTo(7,-8); ctx.lineTo(1,-1); ctx.closePath(); ctx.fill(); }, T(i*0.07)); }
    fxAdd(T(0.3), k=>{ ctx.globalAlpha=0.5*(1-k); ctx.fillStyle="#cdbfa0";
      for(let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(d.x+(i-2)*20, d.y+30-k*14, 8+k*12, 0, 7); ctx.fill(); } }, T(0.3));
    return 420/sp;
  }
  if(t==="Ruh"){                                         // two crossing slashes of pale light
    for(let i=0;i<2;i++) fxAdd(T(0.26), k=>{
      const s=i?-1:1, len=k<0.5 ? k*2 : 1, fade=k<0.5 ? 1 : 2-k*2;
      ctx.globalAlpha=fade; ctx.lineCap="round";
      ctx.strokeStyle="rgba(176,123,255,.5)"; ctx.lineWidth=13;
      ctx.beginPath(); ctx.moveTo(d.x-44*s,d.y-40); ctx.lineTo(d.x-44*s+88*s*len,d.y-40+80*len); ctx.stroke();
      ctx.strokeStyle="#f1e8ff"; ctx.lineWidth=4;
      ctx.beginPath(); ctx.moveTo(d.x-44*s,d.y-40); ctx.lineTo(d.x-44*s+88*s*len,d.y-40+80*len); ctx.stroke();
    }, T(i*0.12));
    return 300/sp;
  }
  if(move.kind==="damage"){                              // Yalın: a plain impact star (the attacker lunges)
    fxAdd(T(0.2), k=>{ ctx.globalAlpha=1-k; ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.lineCap="round";
      for(let i=0;i<6;i++){ const an=i*1.05+0.3; ctx.beginPath();
        ctx.moveTo(d.x+Math.cos(an)*(10+k*14), d.y+Math.sin(an)*(10+k*14));
        ctx.lineTo(d.x+Math.cos(an)*(22+k*30), d.y+Math.sin(an)*(22+k*30)); ctx.stroke(); } }, T(0.12));
    return 130/sp;
  }
  return 0;                                              // buff / debuff / heal / status keep their sparkles
}

/* ============================================================
   ICONS — small inline SVGs (emoji look different on every device)
   icon("coin") → an <svg> string for innerHTML.
   ============================================================ */
const JAR=(body,lid)=>`<path d="M7 9h10l1 3v6a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-6z" fill="${body}"/><path d="M8 5h8v4H8z" fill="${lid}"/><path d="M8.5 13v5" stroke="rgba(255,255,255,.45)" stroke-width="1.6" stroke-linecap="round"/>`;
const ICONS={
  kup:   JAR("#f3a23a","#8a5a2f"),
  bakir: JAR("#c9703a","#7a3f1f"),
  altin: JAR("#f3d23a","#a8861f"),
  kuru:  `<circle cx="12" cy="13" r="8" fill="#e2881a"/><path d="M12 6c-2 4-2 10 0 14" stroke="#a85a12" stroke-width="1.6" fill="none"/><path d="M12 5c1-2 3-3 5-2-1 2-3 3-5 2z" fill="#3f8a3a"/>`,
  pestil:`<rect x="4" y="8" width="16" height="9" rx="2" fill="#b0452f"/><path d="M4 11h16M4 14h16" stroke="#7a2a1c" stroke-width="1.2"/><path d="M6 8l3 9M12 8l3 9" stroke="rgba(255,255,255,.25)" stroke-width="1.4"/>`,
  pekmez:`<path d="M8 9h8l2 4v5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5z" fill="#4a2a4e"/><path d="M9 5h6v4H9z" fill="#e8dcc0"/><path d="M8 14h8" stroke="#b07bff" stroke-width="2"/>`,
  kayisi:`<circle cx="12" cy="13" r="8" fill="#f3a23a"/><path d="M12 6c-2 4-2 10 0 14" stroke="#d6801f" stroke-width="1.4" fill="none"/><circle cx="9" cy="10" r="2.2" fill="rgba(255,255,255,.35)"/><path d="M12 5c1-2 3-3 5-2-1 2-3 3-5 2z" fill="#3f8a3a"/>`,
  fidan: `<path d="M12 21V10" stroke="#6b4a2a" stroke-width="2.2" stroke-linecap="round"/><path d="M12 12c-5 0-7-3-7-6 4 0 7 2 7 6z" fill="#4f9a45"/><path d="M12 10c0-4 2-7 7-7 0 4-3 7-7 7z" fill="#3f8a3a"/><path d="M7 21h10" stroke="#86603c" stroke-width="2.4" stroke-linecap="round"/>`,
  olta:  `<path d="M5 21L17 3" stroke="#8a5a2f" stroke-width="2.2" stroke-linecap="round"/><path d="M17 3c3 3 3 8 1 12" fill="none" stroke="#eaf0ff" stroke-width="1.2"/><circle cx="18" cy="17" r="2.6" fill="#e0532f"/><path d="M15.4 17h5.2" stroke="#f4f1e8" stroke-width="1.4"/>`,
  coin:  `<circle cx="12" cy="12" r="8.5" fill="#f3c23a"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#a8861f" stroke-width="1.6"/>`,
  // "Yaratıklarım" (the top bar, the party count, result chips): a creature's face — it was two people, which read as "friends"
  team:  `<path d="M4.9 10.2L3.9 3.5l5.9 3z" fill="#e0862a"/><path d="M19.1 10.2l1-6.7-5.9 3z" fill="#e0862a"/><ellipse cx="12" cy="13.7" rx="8.7" ry="7.7" fill="#f3a23a"/><ellipse cx="12" cy="17" rx="4.8" ry="3.3" fill="#ffd9a0"/><ellipse cx="8.5" cy="12.3" rx="2.1" ry="2.6" fill="#fff"/><ellipse cx="15.5" cy="12.3" rx="2.1" ry="2.6" fill="#fff"/><circle cx="8.9" cy="12.7" r="1.25" fill="#1a1f2b"/><circle cx="15.1" cy="12.7" r="1.25" fill="#1a1f2b"/><path d="M10.5 16.6q1.5 1.3 3 0" fill="none" stroke="#7a3b32" stroke-width="1.2" stroke-linecap="round"/>`,
  seal:  `<path d="M12 2l8 10-8 10L4 12z" fill="#4ea8ff"/><path d="M12 6l4.6 6-4.6 6-4.6-6z" fill="#bfe8ff"/>`,
  scroll:`<rect x="5" y="4" width="14" height="16" rx="2" fill="#e8dcc0"/><path d="M8 9h8M8 12h8M8 15h5" stroke="#8a6a3a" stroke-width="1.5" stroke-linecap="round"/>`,
  bag:   `<path d="M5 9h14l-1 10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#c0563a"/><path d="M9 9V7a3 3 0 0 1 6 0v2" fill="none" stroke="#f0c39a" stroke-width="2"/><rect x="9" y="12" width="6" height="4" rx="1" fill="#f3d7a0"/>`,
  book:  `<path d="M4 5h7a2 2 0 0 1 1 .5A2 2 0 0 1 13 5h7v14h-7a2 2 0 0 0-1 .4 2 2 0 0 0-1-.4H4z" fill="#eaf0ff"/><path d="M12 5.5v13.9" stroke="#9fb3d6" stroke-width="1.4"/><path d="M6 9h4M6 12h4M14 9h4M14 12h4" stroke="#9fb3d6" stroke-width="1.2"/>`,
  map:   `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="#8fae4a"/><path d="M9 4v14M15 6v14" stroke="#4f7a2e" stroke-width="1.3"/><circle cx="12" cy="11" r="2.2" fill="#e0532f"/>`,
  gear:  `<circle cx="12" cy="12" r="6.5" fill="none" stroke="#eaf0ff" stroke-width="3.2" stroke-dasharray="3.4 2.3"/><circle cx="12" cy="12" r="4.6" fill="#9fb3d6"/><circle cx="12" cy="12" r="1.9" fill="#16223a"/>`,
  sword: `<path d="M19 3l2 2-9 9-2-2z" fill="#eaf0ff"/><path d="M8 11l5 5-2 2-5-5z" fill="#f3a23a"/><path d="M4 18l2 2-2 1-1-1z" fill="#8a5a2f"/><path d="M5 17l2 2" stroke="#8a5a2f" stroke-width="2.4"/>`,
  swap:  `<path d="M5 9h11l-3-3M19 15H8l3 3" fill="none" stroke="#5fd0c5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  trophy:`<path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="#f3c23a"/><path d="M7 4.6H4.2v1.6A3 3 0 0 0 7.2 9.2M17 4.6h2.8v1.6a3 3 0 0 1-3 3" fill="none" stroke="#f3c23a" stroke-width="1.8"/><path d="M11 13h2v4.2h-2z" fill="#c9962a"/><rect x="7.5" y="17" width="9" height="3.6" rx="1.2" fill="#8a5a2f"/><path d="M9.3 4.6v3.2" stroke="rgba(255,255,255,.5)" stroke-width="1.4" stroke-linecap="round"/>`,
  star:  `<path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z" fill="#f3c23a"/>`,
  // quest items found on the ground (olay.js PICKUP_KIND): a pinwheel, a straw hat, a little bell
  q_gul: `<path d="M12 10v12.5" stroke="#8a5a2f" stroke-width="2" stroke-linecap="round"/><path d="M12 10V1.5l6.5 4.5z" fill="#e0532f"/><path d="M12 10h8.5L16 16.5z" fill="#f3c23a"/><path d="M12 10v8.5L5.5 14z" fill="#4ea8ff"/><path d="M12 10H3.5L8 3.5z" fill="#6be07a"/><circle cx="12" cy="10" r="1.7" fill="#fff"/>`,
  q_sapka:`<ellipse cx="12" cy="16" rx="10.5" ry="4" fill="#d8b877"/><path d="M5.5 15.5a6.5 7.5 0 0 1 13 0z" fill="#e8cc8a"/><path d="M5.7 13.4h12.6v2.1H5.7z" fill="#b8324a"/>`,
  q_can: `<path d="M11 1.5h2v3h-2z" fill="#a8861f"/><path d="M12 4a6 6 0 0 1 6 6v5l2 3.2H4L6 15v-5a6 6 0 0 1 6-6z" fill="#f3c23a"/><path d="M8.5 9.5a3.5 3.5 0 0 1 2.6-3.3" fill="none" stroke="#fff1a8" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="20.3" r="2" fill="#a8861f"/>`,
  again: `<path d="M19 12a7 7 0 1 1-2.3-5.2" fill="none" stroke="#ffd27a" stroke-width="2.6" stroke-linecap="round"/><path d="M18.2 2.6v5h-5" fill="none" stroke="#ffd27a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  run:   `<circle cx="14" cy="5" r="2.4" fill="#f0c39a"/><path d="M13 8l-4 3 1 4-3 5M12 12l4 3v5M10 9l5 1 3 2" fill="none" stroke="#eaf0ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
};
function icon(name){ return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]||""}</svg>`; }
