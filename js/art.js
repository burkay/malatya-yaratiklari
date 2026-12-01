"use strict";
/* ============================================================
   art — programmatic creature mascots (no image assets)
   ============================================================ */
/* --- creature art: simple programmatic mascots --- */
function drawCreature(id, cx, cy, scale, facing){
  scale*=(SPECIES[id].size||1);                    // evolved forms are bigger
  ctx.save();
  // soft contact shadow — grounded (does not bob with the idle sway)
  ctx.fillStyle="rgba(0,0,0,.20)";
  ctx.beginPath(); ctx.ellipse(cx, cy+46*scale, 30*scale, 8*scale, 0,0,7); ctx.fill();
  const idleX=Math.sin(CLOCK*1.05+cx*0.045)*1.5;     // gentle, alive idle sway
  const idleY=Math.sin(CLOCK*1.8 +cx*0.02 )*2;
  const breath=1+Math.sin(CLOCK*2.1+cx*0.07)*0.013;  // subtle vertical breathing
  ctx.translate(cx+idleX, cy+idleY); ctx.scale(facing*scale, scale*breath);
  const col = SPECIES[id].color;
  // volume helpers: derive light/dark tones from the species' single colour
  const shade=(h,f)=>{ const n=parseInt(h.slice(1),16), c=v=>Math.max(0,Math.min(255,v+f));
    return `rgb(${c(n>>16)},${c((n>>8)&255)},${c(n&255)})`; };
  const dark=shade(col,-55);
  const bodyGrad=(x,y,r)=>{ const g=ctx.createRadialGradient(x-r*0.35,y-r*0.4,r*0.12, x,y,r*1.05);
    g.addColorStop(0,shade(col,62)); g.addColorStop(0.55,col); g.addColorStop(1,dark); return g; };
  const blink = ((CLOCK + cx*0.013) % 3.0) < 0.12;   // occasional eye blink
  const eye=(x,y)=>{
    if(blink){ ctx.strokeStyle="#11161f"; ctx.lineWidth=2; ctx.beginPath();
      ctx.moveTo(x-3.4,y); ctx.lineTo(x+3.4,y); ctx.stroke(); return; }
    ctx.fillStyle="#11161f"; ctx.beginPath(); ctx.arc(x,y,3.4,0,7); ctx.fill();
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(x-1,y-1,1.2,0,7); ctx.fill(); };
  ctx.lineJoin="round";
  // paint(id): the body of a base form, in the current colour. Evolved forms
  // (art2.js) call it and add their own parts around it.
  const paint=id=>{
  if(id==="kayisah"){                                   // apricot dragon
    ctx.fillStyle="#2f6b2f";                            // leaf
    ctx.beginPath(); ctx.ellipse(-6,-44,12,7,-0.5+Math.sin(CLOCK*2.4)*0.2,0,7); ctx.fill();
    ctx.fillStyle=bodyGrad(0,0,38); ctx.beginPath(); ctx.arc(0,0,38,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=2; ctx.stroke();
    ctx.strokeStyle="rgba(120,60,15,.4)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(2,-32); ctx.quadraticCurveTo(-10,0,2,32); ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.16)"; ctx.beginPath(); ctx.arc(-13,-13,12,0,7); ctx.fill();
    eye(-12,-4); eye(12,-4);
    ctx.strokeStyle="#11161f"; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(0,9,9,0.15,Math.PI-0.15); ctx.stroke();
  } else if(id==="tohmakan"){                           // water serpent
    ctx.fillStyle=bodyGrad(8,-4,44);
    for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(-30+i*16, Math.sin(i+CLOCK*2.2)*9, 19-i*2,0,7); ctx.fill(); }
    ctx.beginPath(); ctx.arc(26,-6,22,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.20)"; ctx.beginPath(); ctx.arc(20,-14,8,0,7); ctx.fill();
    eye(20,-10); eye(33,-10);
  } else if(id==="aslatas"){                            // stone lion
    ctx.fillStyle="#8c7c5e";                            // mane
    for(let a=0;a<12;a++){ const an=a/12*7+Math.sin(CLOCK*0.9)*0.07; ctx.beginPath();
      ctx.moveTo(0,0); ctx.lineTo(Math.cos(an)*48,Math.sin(an)*48);
      ctx.lineTo(Math.cos(an+.4)*40,Math.sin(an+.4)*40); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle=bodyGrad(0,0,40); roundRect(-30,-30,60,60,14); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=2; ctx.stroke();
    eye(-12,-4); eye(12,-4);
    ctx.fillStyle="#11161f"; ctx.beginPath(); ctx.moveTo(0,6); ctx.lineTo(-6,14); ctx.lineTo(6,14); ctx.closePath(); ctx.fill();
  } else if(id==="nemralev"){                           // ember spirit
    ctx.fillStyle=bodyGrad(0,-4,42); ctx.beginPath();
    ctx.moveTo(0,-42); ctx.quadraticCurveTo(34,-6,20,30);
    ctx.quadraticCurveTo(0,46,-20,30); ctx.quadraticCurveTo(-34,-6,0,-42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="#ffd27a"; ctx.beginPath();
    ctx.moveTo(0,-18); ctx.quadraticCurveTo(15,4,8,24);
    ctx.quadraticCurveTo(0,32,-8,24); ctx.quadraticCurveTo(-15,4,0,-18); ctx.fill();
    eye(-9,4); eye(9,4);
  } else if(id==="battalruh"){                          // the warrior spirit of the mound: helm, cloak, shield and blade
    const fl=Math.sin(CLOCK*2.2)*2;
    ctx.fillStyle="rgba(176,123,255,.14)"; ctx.beginPath(); ctx.arc(0,-4,52+fl,0,7); ctx.fill();          // aura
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
    if(blink){ ctx.strokeStyle="#fff7c2"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-14,-3); ctx.lineTo(-6,-3); ctx.moveTo(6,-3); ctx.lineTo(14,-3); ctx.stroke(); }
    else { ctx.fillStyle="#fff7c2"; for(const ex of [-10,10]){ ctx.beginPath(); ctx.ellipse(ex,-3,4.4,3,0,0,7); ctx.fill(); } }   // eyes that glow under it
    ctx.fillStyle="#6a5a8c"; ctx.beginPath(); ctx.arc(-25,13,14,0,7); ctx.fill();                           // round shield
    ctx.strokeStyle="#e9e2ff"; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle="#e9e2ff"; ctx.beginPath(); ctx.arc(-25,13,3.6,0,7); ctx.fill();
    ctx.lineCap="round";
    ctx.strokeStyle="#e9e2ff"; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(24,0); ctx.quadraticCurveTo(54,-18,46,-56); ctx.stroke();   // curved blade
    ctx.strokeStyle="#f3c23a"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(17,5); ctx.lineTo(29,-4); ctx.stroke();                   // hilt
  } else if(id==="tankartal"){                          // the stone eagle of Nemrut, lit by the dawn
    const flap=Math.sin(CLOCK*2.6)*0.1;
    ctx.fillStyle="rgba(255,190,110,.2)"; ctx.beginPath(); ctx.arc(0,-8,54,0,7); ctx.fill();               // the sun behind it
    for(const s of [-1,1]){ ctx.save(); ctx.scale(s,1); ctx.rotate(-flap);                                  // wings: stone, fire along the edge
      ctx.fillStyle=shade(col,-52); ctx.beginPath(); ctx.moveTo(12,-8); ctx.quadraticCurveTo(44,-46,64,-22);
      ctx.lineTo(54,-13); ctx.lineTo(61,-3); ctx.lineTo(49,1); ctx.lineTo(53,11); ctx.lineTo(16,13); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#ff8a3a"; ctx.lineWidth=3.5; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(14,-10); ctx.quadraticCurveTo(44,-48,64,-22); ctx.stroke();
      ctx.strokeStyle="#ffd27a"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(18,-13); ctx.quadraticCurveTo(44,-44,60,-24); ctx.stroke();
      ctx.restore(); }
    ctx.fillStyle=shade(col,-52);                                                                         // tail
    ctx.beginPath(); ctx.moveTo(-10,30); ctx.lineTo(0,48); ctx.lineTo(10,30); ctx.closePath(); ctx.fill();
    ctx.fillStyle=bodyGrad(0,8,30); ctx.beginPath(); ctx.ellipse(0,10,20,26,0,0,7); ctx.fill();            // body
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.strokeStyle="rgba(0,0,0,.25)"; ctx.lineWidth=1.4;                                                  // cracks in the stone
    ctx.beginPath(); ctx.moveTo(-9,2); ctx.lineTo(-3,11); ctx.lineTo(-10,23); ctx.moveTo(9,6); ctx.lineTo(4,17); ctx.lineTo(8,26); ctx.stroke();
    ctx.fillStyle="#f3c23a";                                                                              // talons
    for(const tx of [-9,9]){ ctx.beginPath(); ctx.moveTo(tx-4,33); ctx.lineTo(tx,42); ctx.lineTo(tx+4,33); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle=shade(col,-52); ctx.beginPath(); ctx.moveTo(-9,-34); ctx.lineTo(-2,-46); ctx.lineTo(3,-36); ctx.closePath(); ctx.fill();   // crest
    ctx.fillStyle=bodyGrad(0,-22,17); ctx.beginPath(); ctx.arc(0,-22,15,0,7); ctx.fill();                  // head
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="#f3c23a"; ctx.beginPath(); ctx.moveTo(-5.5,-19); ctx.lineTo(5.5,-19); ctx.lineTo(0,-6); ctx.closePath(); ctx.fill();   // beak
    ctx.strokeStyle=dark; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-12,-30); ctx.lineTo(-3,-27); ctx.moveTo(12,-30); ctx.lineTo(3,-27); ctx.stroke();   // stern brows
    eye(-7,-24); eye(7,-24);
  } else if(id==="dutkus"){                             // mulberry bird
    ctx.fillStyle=shade(col,-40); ctx.beginPath();        // tail
    ctx.moveTo(-18,4); ctx.quadraticCurveTo(-44,2,-42,20); ctx.quadraticCurveTo(-30,16,-16,14); ctx.closePath(); ctx.fill();
    ctx.fillStyle=bodyGrad(-2,6,26); ctx.beginPath(); ctx.ellipse(-2,6,22,18,-0.15,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,-22); ctx.beginPath(); ctx.ellipse(0,9,12,9,0.5+Math.sin(CLOCK*7)*0.25,0,7); ctx.fill();   // wing
    ctx.fillStyle=bodyGrad(10,-15,15); ctx.beginPath(); ctx.arc(10,-14,13,0,7); ctx.fill();     // head
    ctx.fillStyle="#f3c23a"; ctx.beginPath();             // beak
    ctx.moveTo(22,-15); ctx.lineTo(34,-12); ctx.lineTo(22,-7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="#caa24a"; ctx.lineWidth=2;           // legs
    ctx.beginPath(); ctx.moveTo(-2,22); ctx.lineTo(-2,30); ctx.moveTo(6,22); ctx.lineTo(6,30); ctx.stroke();
    eye(12,-16);
  } else if(id==="sazkeler"){                           // reed lizard
    ctx.strokeStyle=shade(col,-30); ctx.lineWidth=7; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-16,4); ctx.quadraticCurveTo(-40,2,-46,18); ctx.stroke();      // tail
    ctx.fillStyle=shade(col,-30);
    for(const lx of [-12,16]){ ctx.beginPath(); ctx.ellipse(lx,16,5,9,0.4,0,7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(lx-7,15,5,9,-0.4,0,7); ctx.fill(); }
    ctx.fillStyle=bodyGrad(0,2,32); ctx.beginPath(); ctx.ellipse(0,2,30,15,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,50);                          // back ridge
    for(let i=0;i<5;i++){ ctx.beginPath(); ctx.moveTo(-14+i*9,-10); ctx.lineTo(-9+i*9,-20); ctx.lineTo(-4+i*9,-10); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle=bodyGrad(28,-2,15); ctx.beginPath();    // head
    ctx.moveTo(20,-11); ctx.quadraticCurveTo(44,-8,42,2); ctx.quadraticCurveTo(40,11,20,12); ctx.closePath(); ctx.fill();
    eye(34,-2);
  } else if(id==="korbaykus"){                          // ember owl
    ctx.fillStyle=shade(col,-30);                         // wings
    ctx.beginPath(); ctx.ellipse(-22,4,11,20,0.2+Math.sin(CLOCK*3.2)*0.13,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22,4,11,20,-0.2-Math.sin(CLOCK*3.2)*0.13,0,7); ctx.fill();
    ctx.fillStyle=bodyGrad(0,6,32); ctx.beginPath(); ctx.ellipse(0,6,23,27,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,42); ctx.beginPath(); ctx.ellipse(0,12,12,16,0,0,7); ctx.fill();   // belly
    ctx.fillStyle=bodyGrad(0,-17,21); ctx.beginPath(); ctx.arc(0,-16,20,0,7); ctx.fill();      // head
    ctx.fillStyle=shade(col,-25); ctx.beginPath();        // ear tufts
    ctx.moveTo(-18,-30); ctx.lineTo(-10,-42); ctx.lineTo(-5,-27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18,-30); ctx.lineTo(10,-42); ctx.lineTo(5,-27); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f3c23a"; ctx.beginPath();             // beak
    ctx.moveTo(0,-11); ctx.lineTo(-5,-3); ctx.lineTo(5,-3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="#caa24a"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(-7,32); ctx.lineTo(-7,38); ctx.moveTo(7,32); ctx.lineTo(7,38); ctx.stroke();
    eye(-8,-17); eye(8,-17);
  } else if(id==="bozkurt"){                            // grey wolf
    ctx.fillStyle=shade(col,-35);
    ctx.fillRect(-16,16,6,18); ctx.fillRect(12,16,6,18);  // far legs
    ctx.beginPath(); ctx.moveTo(-20,2); ctx.quadraticCurveTo(-44,-4+Math.sin(CLOCK*5)*6,-40,20);  // tail (wags)
    ctx.quadraticCurveTo(-30,16,-18,12); ctx.closePath(); ctx.fill();
    ctx.fillStyle=bodyGrad(-2,2,34); ctx.beginPath(); ctx.ellipse(-4,4,26,16,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,-15); ctx.fillRect(-12,16,6,18); ctx.fillRect(16,16,6,18); // near legs
    ctx.fillStyle=bodyGrad(24,-10,18); ctx.beginPath();   // head
    ctx.moveTo(14,-18); ctx.lineTo(28,-22); ctx.lineTo(41,-5); ctx.lineTo(40,4);
    ctx.quadraticCurveTo(24,10,14,2); ctx.closePath(); ctx.fill();
    ctx.fillStyle=shade(col,-25); ctx.beginPath();        // ear
    ctx.moveTo(16,-18); ctx.lineTo(18,-32); ctx.lineTo(27,-21); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#11161f"; ctx.beginPath(); ctx.arc(41,-1,2.4,0,7); ctx.fill(); // nose
    eye(28,-8);
  } else if(id==="kartilki"){                           // snow fox
    ctx.fillStyle=shade(col,-22); ctx.beginPath();        // bushy tail
    ctx.moveTo(-16,4); ctx.quadraticCurveTo(-48,-6,-44,22); ctx.quadraticCurveTo(-34,26,-16,16); ctx.closePath(); ctx.fill();
    ctx.fillStyle=shade(col,45); ctx.beginPath(); ctx.arc(-43,18,7,0,7); ctx.fill(); // tail tip
    ctx.fillStyle=shade(col,-30); ctx.fillRect(-12,16,5,16); ctx.fillRect(10,16,5,16);
    ctx.fillStyle=bodyGrad(-2,4,30); ctx.beginPath(); ctx.ellipse(-2,4,24,15,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=bodyGrad(24,-8,16); ctx.beginPath();    // head
    ctx.moveTo(14,-15); ctx.lineTo(40,-3); ctx.lineTo(20,9); ctx.quadraticCurveTo(12,2,14,-15); ctx.closePath(); ctx.fill();
    ctx.fillStyle=shade(col,-25); ctx.beginPath();        // ears
    ctx.moveTo(14,-15); ctx.lineTo(12,-32); ctx.lineTo(25,-17); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22,-13); ctx.lineTo(27,-30); ctx.lineTo(33,-11); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#11161f"; ctx.beginPath(); ctx.arc(40,-2,2.2,0,7); ctx.fill(); // nose
    eye(24,-6);
  } else if(id==="yagkurba"){                           // rain frog
    ctx.fillStyle=shade(col,-30); ctx.beginPath();        // hind legs
    ctx.ellipse(-24,16,12,8,0.5,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24,16,12,8,-0.5,0,7); ctx.fill();
    ctx.fillStyle=bodyGrad(0,6,34); ctx.beginPath(); ctx.ellipse(0,6,30,22,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,38); ctx.beginPath(); ctx.ellipse(0,14,18+Math.sin(CLOCK*3.2)*1.6,11+Math.sin(CLOCK*3.2)*1.6,0,0,7); ctx.fill(); // belly (breathes)
    ctx.fillStyle=bodyGrad(-11,-13,12); ctx.beginPath(); ctx.arc(-11,-14,11,0,7); ctx.fill(); // eye bumps
    ctx.fillStyle=bodyGrad(11,-13,12); ctx.beginPath(); ctx.arc(11,-14,11,0,7); ctx.fill();
    ctx.strokeStyle="#11161f"; ctx.lineWidth=2;           // wide smile
    ctx.beginPath(); ctx.arc(0,2,16,0.15,Math.PI-0.15); ctx.stroke();
    eye(-11,-15); eye(11,-15);
  } else if(id==="gunbas"){                             // sun lizard
    ctx.fillStyle=shade(col,28);                          // sun-ray frill
    for(let a=0;a<12;a++){ const an=a/12*7; ctx.beginPath();
      const fr=32+Math.sin(CLOCK*3+a)*2.5;                // the frill shimmers
      ctx.moveTo(18,-6); ctx.lineTo(18+Math.cos(an)*fr,-6+Math.sin(an)*fr);
      ctx.lineTo(18+Math.cos(an+.45)*20,-6+Math.sin(an+.45)*20); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle=shade(col,-30); ctx.lineWidth=7; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-14,6); ctx.quadraticCurveTo(-42,4,-46,20); ctx.stroke(); // tail
    ctx.fillStyle=shade(col,-25);
    for(const lx of [-12,14]){ ctx.beginPath(); ctx.ellipse(lx,16,5,9,0.3,0,7); ctx.fill(); }
    ctx.fillStyle=bodyGrad(-2,2,30); ctx.beginPath(); ctx.ellipse(-2,2,28,14,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=bodyGrad(20,-5,16); ctx.beginPath(); ctx.arc(20,-4,15,0,7); ctx.fill(); // head
    eye(24,-6);
  } else if(id==="yelyaprak"){                          // leaf / wind sprite
    ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=2;   // wind wisps
    ctx.beginPath(); ctx.moveTo(-42,-18); ctx.quadraticCurveTo(-20,-24,-2,-15);
    ctx.moveTo(-40,28); ctx.quadraticCurveTo(-16,30,4,21); ctx.stroke();
    ctx.fillStyle=bodyGrad(0,0,40); ctx.beginPath();      // leaf body
    ctx.moveTo(0,-44); ctx.quadraticCurveTo(40,-10,8,40);
    ctx.quadraticCurveTo(0,44,-8,40); ctx.quadraticCurveTo(-40,-10,0,-44); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.strokeStyle=shade(col,-42); ctx.lineWidth=2.5;    // mid vein + ribs
    ctx.beginPath(); ctx.moveTo(2,-40); ctx.lineTo(-2,38);
    for(let i=-3;i<=3;i++){ ctx.moveTo(0,i*9); ctx.lineTo(i<0?-15:15, i*9-7); } ctx.stroke();
    ctx.strokeStyle="#5c3a1f"; ctx.lineWidth=3;           // stem
    ctx.beginPath(); ctx.moveTo(-2,40); ctx.lineTo(-2,48); ctx.stroke();
    eye(-7,-2); eye(7,-2);
  } else if(id==="alapul"){                             // speckled trout
    ctx.fillStyle=shade(col,-34);
    ctx.save(); ctx.translate(-28,2); ctx.rotate(Math.sin(CLOCK*5)*0.22);                    // the tail beats
    ctx.beginPath(); ctx.moveTo(4,0); ctx.lineTo(-20,-16); ctx.lineTo(-13,0); ctx.lineTo(-20,16); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-10,-13); ctx.lineTo(0,-30); ctx.lineTo(14,-14); ctx.closePath(); ctx.fill();   // dorsal fin
    ctx.fillStyle=bodyGrad(2,0,36); ctx.beginPath(); ctx.ellipse(2,2,34,19,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=shade(col,62); ctx.beginPath(); ctx.ellipse(4,10,24,9,0,0,Math.PI); ctx.fill();   // pale belly
    ctx.fillStyle="#e0532f";                              // the red spots of a mountain trout
    for(const [x,y] of [[-16,-4],[-6,-8],[5,-4],[-9,3],[1,4],[13,-9]]){ ctx.beginPath(); ctx.arc(x,y,2.1,0,7); ctx.fill(); }
    ctx.fillStyle=shade(col,-34); ctx.beginPath(); ctx.ellipse(8,13,9,5,0.5+Math.sin(CLOCK*6)*0.2,0,7); ctx.fill();   // pectoral fin
    eye(24,-3);
    ctx.strokeStyle="#11161f"; ctx.lineWidth=1.6; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(30,7); ctx.lineTo(35,5); ctx.stroke();
  } else {                                              // komeş blob
    ctx.fillStyle=bodyGrad(0,4,30); ctx.beginPath(); ctx.ellipse(0,4,30,26,0,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.14)"; ctx.beginPath(); ctx.arc(-10,-6,9,0,7); ctx.fill();
    eye(-9,0); eye(9,0);
  }
  };
  const evolved=ART2[id];
  if(evolved) evolved({col,dark,shade,bodyGrad,eye,blink,paint}); else paint(id);
  ctx.restore();
}
