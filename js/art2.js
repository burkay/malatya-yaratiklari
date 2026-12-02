"use strict";
/* ============================================================
   art2 — evolved forms. drawCreature (art.js) sets up the shadow,
   idle motion, size and colour helpers, then calls ART2[id](h):
     h.col / h.dark           the species colour and its dark tone
     h.shade(hex,±f)          lighter / darker variant
     h.bodyGrad(x,y,r)        radial volume gradient in the species colour
     h.face(o)                eyes, brows and mouth that follow the mood (art.js)
     h.arm / h.foot / h.flipper / h.tap   the shared hands and feet
     h.paint(baseId, faceO)   draw a base form's body here (in this colour);
                              faceO restyles its face, e.g. {glow:"#d9c2ff"}
     h.wear (0–3) / h.wf (0…1) and h.ruffle / h.cracks / h.bare / h.leafCol /
     h.smoke                  what the blows leave on a body (art.js)
   Most evolutions paint their base form and grow new parts around it, so a
   line stays recognisable. Local coordinates: body centre (0,0), about ±50.
   ============================================================ */
const ART2={
  // ---- Meyve line ----
  altinsah(h){ const {col,shade}=h;                    // leaf wings, stem horns, a tail
    for(const s of [-1,1]){ ctx.save(); ctx.scale(s,1); ctx.rotate(h.wf*0.3);          // (worn: the leaf wings yellow and hang)
      ctx.fillStyle=h.leafCol("#3f8a3a"); ctx.beginPath(); ctx.moveTo(26,-10);
      ctx.quadraticCurveTo(62,-42,58,-4); ctx.quadraticCurveTo(48,8,28,6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#2a6328"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(28,-2); ctx.lineTo(54,-16); ctx.stroke();
      ctx.restore(); }
    ctx.strokeStyle=shade(col,-30); ctx.lineWidth=9; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-20,26); ctx.quadraticCurveTo(-46,42,-52,22); ctx.stroke();
    ctx.fillStyle=h.leafCol("#3f8a3a"); ctx.beginPath(); ctx.ellipse(-55,17,8,5,-0.8,0,7); ctx.fill();
    h.paint("kayisah");
    ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=4; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-15,-34); ctx.lineTo(-21,-50); ctx.moveTo(15,-34); ctx.lineTo(21,-50); ctx.stroke();
  },
  hasatsah(h){ const {col,shade}=h;                    // spirit of the harvest: blossoming antlers
    ctx.fillStyle="rgba(176,123,255,.16)"; ctx.beginPath(); ctx.arc(0,-2,56,0,7); ctx.fill();
    for(const s of [-1,1]){ ctx.save(); ctx.scale(s,1); ctx.rotate(h.wf*0.26);
      for(const [dy,c] of [[-6,"#2f7a34"],[10,"#3f8a3a"]]){
        ctx.fillStyle=h.leafCol(c); ctx.beginPath(); ctx.moveTo(24,-8+dy);
        ctx.quadraticCurveTo(66,-40+dy,62,-2+dy); ctx.quadraticCurveTo(50,10+dy,26,8+dy); ctx.closePath(); ctx.fill(); }
      ctx.restore(); }
    ctx.strokeStyle=shade(col,-30); ctx.lineWidth=10; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-18,28); ctx.quadraticCurveTo(-50,46,-56,20); ctx.stroke();
    h.paint("kayisah");
    ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=4; ctx.lineCap="round"; ctx.beginPath();
    for(const s of [-1,1]){ ctx.moveTo(12*s,-34); ctx.lineTo(22*s,-58);
      ctx.moveTo(17*s,-46); ctx.lineTo(33*s,-52); ctx.moveTo(20*s,-54); ctx.lineTo(13*s,-66); }
    ctx.stroke();
    for(const [bx,by] of [[22,-58],[-22,-58],[33,-52],[-33,-52],[13,-66],[-13,-66]].slice(0,6-h.wear*2)){   // apricot blossoms (they fall, two by two)
      ctx.fillStyle="#ffe3ec"; ctx.beginPath(); ctx.arc(bx,by,4.5,0,7); ctx.fill();
      ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(bx,by,1.6,0,7); ctx.fill(); }
  },
  // ---- Su line ----
  caglakan(h){ const {col,shade}=h;                    // dorsal fins like a waterfall's spray
    ctx.fillStyle=shade(col,55);
    for(let i=0;i<4;i++){ const x=-30+i*16, y=Math.sin(i+CLOCK*2.2)*9-(19-i*2);
      ctx.beginPath(); ctx.moveTo(x-8,y+5); ctx.lineTo(x-1+(i%2?h.wf*6:0),y-13+(i%2?h.wf*9:0)); ctx.lineTo(x+7,y+5); ctx.closePath(); ctx.fill(); }   // (worn: bent)
    ctx.beginPath(); ctx.moveTo(-44,2); ctx.lineTo(-62,-12); ctx.lineTo(-58,6); ctx.lineTo(-62,20); ctx.closePath(); ctx.fill();
    h.paint("tohmakan");
    ctx.fillStyle=shade(col,55);
    ctx.beginPath(); ctx.moveTo(14,-25); ctx.lineTo(20,-42); ctx.lineTo(27,-27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(27,-27); ctx.lineTo(36,-40); ctx.lineTo(39,-23); ctx.closePath(); ctx.fill();
  },
  selkagan(h){ const {col,dark,shade,bodyGrad}=h;  // the flood itself: a crowned river serpent
    ctx.strokeStyle="rgba(255,255,255,.28)"; ctx.lineWidth=3; ctx.lineCap="round";
    ctx.beginPath(); ctx.arc(-34,34,16,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(30,36,12,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
    ctx.fillStyle=shade(col,55);                         // tail fin
    ctx.beginPath(); ctx.moveTo(-50,28); ctx.lineTo(-66,12); ctx.lineTo(-62,30); ctx.lineTo(-66,44); ctx.closePath(); ctx.fill();
    const seg=[[-46,28,13],[-32,32,16],[-16,28,18],[-2,18,19],[6,4,19],[10,-10,18]];
    ctx.fillStyle=bodyGrad(-10,14,56);
    for(const [x,y,r] of seg){ ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); }
    ctx.fillStyle=shade(col,60);                         // pale belly plates
    for(const [x,y] of [[-30,40],[-14,37],[0,28],[8,14]]){ ctx.beginPath(); ctx.ellipse(x,y,7,4,0,0,7); ctx.fill(); }
    ctx.fillStyle=shade(col,55);                         // crown fins
    for(const [x0,x1,x2,top] of [[6,12,19,-58],[18,26,32,-64],[31,39,43,-55]]){
      ctx.beginPath(); ctx.moveTo(x0,-40); ctx.lineTo(x1+h.wf*5,top+h.wf*(top<-60?13:5)); ctx.lineTo(x2,-40); ctx.closePath(); ctx.fill(); }
    h.bare([[-16,22,5],[4,6,4.6],[-34,28,4.2]]);
    h.flipper(20,4,17,6.5,h.limb);                        // a flipper for a hand
    ctx.fillStyle=bodyGrad(24,-26,26); ctx.beginPath(); ctx.arc(24,-26,24,0,7); ctx.fill();
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.2)"; ctx.beginPath(); ctx.arc(17,-35,9,0,7); ctx.fill();
    ctx.strokeStyle=shade(col,60); ctx.lineWidth=2.5; ctx.lineCap="round";                 // whiskers
    ctx.beginPath(); ctx.moveTo(44,-20); ctx.quadraticCurveTo(58,-22,60,-8);
    ctx.moveTo(42,-14); ctx.quadraticCurveTo(54,-10,54,2); ctx.stroke();
    h.face({e:[[17,-30],[32,-30]], r:6.6, iris:"#143f78", m:[26,-15,6.5]});
  },
  // ---- Taş line ----
  aslakaya(h){ const {col,shade}=h;                    // mane grown into jagged rock
    ctx.fillStyle=shade(col,-52);
    for(let a=0;a<9;a++){ const an=a/9*Math.PI*2+0.2; ctx.beginPath();
      ctx.moveTo(Math.cos(an-0.22)*36,Math.sin(an-0.22)*36);
      ctx.lineTo(Math.cos(an)*(60-(a%2?h.wf*15:0)),Math.sin(an)*(60-(a%2?h.wf*15:0)));      // (worn: chipped)
      ctx.lineTo(Math.cos(an+0.22)*36,Math.sin(an+0.22)*36); ctx.closePath(); ctx.fill(); }
    h.paint("aslatas");
    ctx.fillStyle="#f4efe2";                              // fangs
    ctx.beginPath(); ctx.moveTo(-7,15); ctx.lineTo(-4,23); ctx.lineTo(-1,15); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(7,15); ctx.lineTo(4,23); ctx.lineTo(1,15); ctx.closePath(); ctx.fill();
  },
  aslankale(h){ const {col,shade}=h;                   // the mound's ancient guardian: a walking keep
    ctx.fillStyle="rgba(176,123,255,.16)"; ctx.beginPath(); ctx.arc(0,-4,60,0,7); ctx.fill();
    ctx.fillStyle=shade(col,-58);
    for(let a=0;a<10;a++){ const an=a/10*Math.PI*2; ctx.beginPath();
      ctx.moveTo(Math.cos(an-0.2)*36,Math.sin(an-0.2)*36);
      ctx.lineTo(Math.cos(an)*(62-(a%3===1?h.wf*16:0)),Math.sin(an)*(62-(a%3===1?h.wf*16:0)));
      ctx.lineTo(Math.cos(an+0.2)*36,Math.sin(an+0.2)*36); ctx.closePath(); ctx.fill(); }
    h.paint("aslatas",{glow:"#d9c2ff"});                                                    // spirit-lit eyes
    ctx.fillStyle=shade(col,-26); ctx.fillRect(-24,-50,48,20);                             // the keep
    ctx.fillStyle=shade(col,-8);  for(const x of (h.wear>=2 ? [-24,8] : [-24,-8,8])) ctx.fillRect(x,-60,16,10);     // merlons (one is knocked off)
    ctx.fillStyle=shade(col,-70); ctx.fillRect(-4,-44,8,12);                                // arrow slit
    ctx.strokeStyle=shade(col,-70); ctx.lineWidth=1.5; ctx.strokeRect(-24,-50,48,20);
    h.cracks([[15,-49,2.2,12]]);
  },
  // ---- others ----
  orcikan(h){ const {col,dark,shade,bodyGrad}=h;   // walnuts on a string, dipped in molasses
    ctx.strokeStyle="#e8dcc0"; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.arc(0,-46,6,0,7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,-40); ctx.lineTo(0,-34); ctx.stroke();
    for(const s of [-1,1]){                               // walnut-shell pauldrons
      ctx.fillStyle="#8a6038"; ctx.beginPath(); ctx.ellipse(27*s,4,11,17,0.25*s,0,7); ctx.fill();
      ctx.strokeStyle="#5e3f26"; ctx.lineWidth=1.5; ctx.beginPath();
      ctx.moveTo(27*s,-11); ctx.lineTo(27*s,19); ctx.moveTo(21*s,-4); ctx.lineTo(33*s,12); ctx.stroke(); }
    h.foot(-11,46,8.5,-1,h.limb,h.tap(0)); h.foot(11,46,8.5,1,h.limb,h.tap(1));
    ctx.fillStyle=bodyGrad(0,2,42);
    for(const [x,y,r] of [[0,-20,19],[0,2,26],[0,25,21]]){ ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); }
    ctx.strokeStyle=dark; ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(0,2,26,-0.5,0.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0,2,26,Math.PI-0.5,Math.PI+0.5); ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.16)"; ctx.beginPath(); ctx.arc(-9,-24,8,0,7); ctx.fill();
    h.cracks([[27,-10,1.25,13],[-27,-8,1.9,13],[5,36,-1.9,9]]);
    h.arm(-29,16,-1,11,6.5,h.limb); h.arm(29,16,1,11,6.5,h.limb);                           // hands below the pauldrons
    h.face({e:[[-9,-22],[9,-22]], r:6.2, m:[0,-11,5.5]});
  },
  pekmezkanat(h){ const {col,shade}=h;                 // wings spread, dark as molasses
    for(const [dx,dy,f] of [[8,-6,-55],[0,0,-32]]){
      ctx.fillStyle=shade(col,f); ctx.beginPath(); ctx.moveTo(-4+dx,-2+dy);
      ctx.quadraticCurveTo(-30+dx,-56+dy,-60+dx,-36+dy); ctx.lineTo(-46+dx,-24+dy);
      ctx.lineTo(-56+dx,-12+dy); ctx.lineTo(-40+dx,-6+dy); ctx.lineTo(-44+dx,8+dy);
      ctx.quadraticCurveTo(-22+dx,10+dy,-4+dx,4+dy); ctx.closePath(); ctx.fill(); }
    h.ruffle([[-46,-34,-2.5],[-53,-12,3.05],[-30,-42,-2.0]], shade(col,-20), 9);
    h.paint("dutkus");
    ctx.fillStyle=shade(col,45);                          // crest
    ctx.beginPath(); ctx.moveTo(2,-25); ctx.lineTo(-4,-42); ctx.lineTo(9,-28); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8,-27); ctx.lineTo(8+h.wf*10,-46+h.wf*9); ctx.lineTo(16,-27); ctx.closePath(); ctx.fill();
  },
  sazejder(h){ const {col,shade}=h;                    // cattails growing from its back
    ctx.lineCap="round";
    for(const [x,top] of [[-12,-44],[2,-52],[15,-42]]){
      const lean=h.wf*(x===2 ? 0.85 : x<0 ? -0.5 : 0.45), tx=x+2+Math.sin(lean)*(-8-top), ty=-8+Math.cos(lean)*(top+8);   // (worn: the cattails hang)
      ctx.strokeStyle="#4f7a4a"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(x,-8); ctx.quadraticCurveTo(x+1,(top-8)/2,tx,ty); ctx.stroke();
      ctx.fillStyle="#6b4a2a"; ctx.beginPath(); ctx.ellipse(tx,ty-2,3.6,9,0.05+lean,0,7); ctx.fill(); }
    ctx.fillStyle=shade(col,40);                          // tail fin
    ctx.beginPath(); ctx.moveTo(-44,10); ctx.lineTo(-62,4); ctx.lineTo(-56,20); ctx.lineTo(-60,32); ctx.closePath(); ctx.fill();
    h.paint("sazkeler");
    ctx.fillStyle=shade(col,50);                          // horns
    ctx.beginPath(); ctx.moveTo(24,-10); ctx.lineTo(22,-26); ctx.lineTo(31,-11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(31,-10); ctx.lineTo(34,-24); ctx.lineTo(38,-8); ctx.closePath(); ctx.fill();
  },
  nemrulkan(h){ const {col}=h;                     // an ember spirit that put on a mountain
    const f=Math.sin(CLOCK*9)*3;
    ctx.save(); ctx.translate(0,-28); ctx.scale(1,1-h.wf*0.55); ctx.translate(0,28);       // (worn: the fire in the crater sinks)
    ctx.fillStyle="#ffb43a"; ctx.beginPath(); ctx.moveTo(-15,-28);
    ctx.quadraticCurveTo(-8,-60+f,0,-40); ctx.quadraticCurveTo(9,-64-f,15,-28); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#fff1a8"; ctx.beginPath(); ctx.moveTo(-7,-28);
    ctx.quadraticCurveTo(-2,-46-f,2,-36); ctx.quadraticCurveTo(6,-44+f,8,-28); ctx.closePath(); ctx.fill(); ctx.restore();
    h.smoke(0,-52);
    h.foot(-22,46,10,-1,"#5a4842",h.tap(0),"#33262a"); h.foot(22,46,10,1,"#5a4842",h.tap(1),"#33262a");   // feet of rock
    const g=ctx.createLinearGradient(0,-28,0,42);
    g.addColorStop(0,"#8a7068"); g.addColorStop(1,"#4a3a36");
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(-46,42); ctx.lineTo(-18,-28); ctx.lineTo(18,-28); ctx.lineTo(46,42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="#33262a"; ctx.lineWidth=1.5; ctx.stroke();
    ctx.strokeStyle=h.shade(col,-Math.round(h.wf*75)); ctx.lineWidth=5; ctx.lineCap="round";   // lava (it cools as the spirit wears down)
    ctx.beginPath(); ctx.moveTo(-8,-27); ctx.quadraticCurveTo(-14,-6,-26,16);
    ctx.moveTo(8,-27); ctx.quadraticCurveTo(18,-2,12,24); ctx.stroke();
    h.cracks([[-32,32,-0.9,13],[26,34,-2.1,12],[31,10,2.6,10]]);
    ctx.fillStyle="#ffd27a"; ctx.beginPath(); ctx.ellipse(0,-28,18,5.5,0,0,7); ctx.fill();   // crater
    h.arm(-33,14,-1,13,8,"#7a6258",null,"#33262a"); h.arm(33,14,1,13,8,"#7a6258",null,"#33262a");   // fists of rock
    h.face({e:[[-10,6],[10,6]], r:6.4, iris:"#a8281a", m:[0,20,7], mc:"#ffd27a"});
  },
  korpuhu(h){ const {col,shade}=h;                     // horned eagle-owl, silent and half spirit
    ctx.fillStyle="rgba(176,123,255,.2)"; ctx.beginPath(); ctx.ellipse(0,42,24,6,0,0,7); ctx.fill();
    ctx.fillStyle=shade(col,-50);
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(14*s,-6);
      ctx.quadraticCurveTo(56*s,-38,62*s,4); ctx.lineTo(49*s,2); ctx.lineTo(54*s,17);
      ctx.lineTo(40*s,11); ctx.lineTo(38*s,26); ctx.quadraticCurveTo(22*s,22,14*s,10); ctx.closePath(); ctx.fill(); }
    h.paint("korbaykus");
    ctx.fillStyle=shade(col,-40);                         // long horn tufts
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(18*s,-30); ctx.lineTo((13+h.wf*14)*s,-56+h.wf*14); ctx.lineTo(4*s,-28); ctx.closePath(); ctx.fill(); }   // (worn: they hang)
    const g=ctx.createRadialGradient(0,12,1,0,12,13);    // ember in its chest
    g.addColorStop(0,`rgba(255,236,170,${0.95*(1-h.wf*0.7)})`); g.addColorStop(1,"rgba(255,180,60,0)");   // (it dims with wear)
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,12,13,0,7); ctx.fill();
  },
  tipitilki(h){ const {col,shade}=h;                   // three tails and a blizzard of its own
    ctx.fillStyle=`rgba(200,230,255,${0.2*(1-h.wf*0.8)})`; ctx.beginPath(); ctx.arc(-4,0,54,0,7); ctx.fill();   // (its blizzard thins with wear)
    for(const [cx1,cy1,ex,ey,cx2,cy2] of [[-50,-34,-34,-40,-28,-16],[-58,-10,-52,-22,-34,-2]]){
      ctx.fillStyle=shade(col,-22); ctx.beginPath(); ctx.moveTo(-16,4);
      ctx.quadraticCurveTo(cx1,cy1,ex,ey); ctx.quadraticCurveTo(cx2,cy2,-14,12); ctx.closePath(); ctx.fill();
      ctx.fillStyle=shade(col,45); ctx.beginPath(); ctx.arc(ex,ey,6,0,7); ctx.fill(); }
    h.paint("kartilki");
    ctx.fillStyle="#fff";                                 // drifting snow
    for(let i=0;i<6-h.wear*2;i++){ const a=CLOCK*0.9+i*1.05, r=44+Math.sin(CLOCK*1.7+i)*6;
      ctx.globalAlpha=0.55+0.4*Math.sin(CLOCK*3+i); ctx.beginPath();
      ctx.arc(-4+Math.cos(a)*r, Math.sin(a)*r*0.7, 1.8, 0, 7); ctx.fill(); }
    ctx.globalAlpha=1;
  },
  bulutkurba(h){                                        // carries its own rain cloud
    h.paint("yagkurba");
    ctx.fillStyle="#7fd0ff";                              // rain
    for(let i=0;i<4-Math.ceil(h.wf*4);i++){ const x=-18+i*12, y=-30+((CLOCK*46+i*7)%16);       // (worn: the rain gives out…)
      ctx.beginPath(); ctx.ellipse(x,y,1.5,3.2,0,0,7); ctx.fill(); }
    const ck=1-h.wf*0.26;                                 // (… and the cloud thins and greys)
    ctx.fillStyle=h.wear>=2 ? "#8f99a6" : "#aebccb";
    for(const [x,y,r] of [[-18,-40,12],[18,-40,12],[0,-36,12]]){ ctx.beginPath(); ctx.arc(x*ck,y,r*ck,0,7); ctx.fill(); }
    ctx.fillStyle=h.wear>=2 ? "#cdd4dc" : "#eef3f9";
    for(const [x,y,r] of [[-14,-44,11],[2,-50,14],[17,-44,10]]){ ctx.beginPath(); ctx.arc(x*ck,y+(1-ck)*22,r*ck,0,7); ctx.fill(); }
  },
  kavurbas(h){ const {col,shade}=h;                    // a frill like the noon sun
    ctx.fillStyle=shade(col,-34);
    for(let a=0;a<12;a++){ const an=a/12*Math.PI*2+0.26; ctx.beginPath();
      ctx.moveTo(18+Math.cos(an-0.16)*24,-6+Math.sin(an-0.16)*24);
      ctx.lineTo(18+Math.cos(an)*(47-(a%2?h.wf*17:0)),-6+Math.sin(an)*(47-(a%2?h.wf*17:0)));   // (worn: ragged)
      ctx.lineTo(18+Math.cos(an+0.16)*24,-6+Math.sin(an+0.16)*24); ctx.closePath(); ctx.fill(); }
    h.paint("gunbas");
    ctx.fillStyle=shade(col,-45);                         // tail spikes
    for(const [x,y] of [[-24,2],[-34,5],[-43,11]]){ ctx.beginPath(); ctx.moveTo(x-4,y+2); ctx.lineTo(x,y-9); ctx.lineTo(x+4,y+2); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle="#fff1a8"; ctx.beginPath(); ctx.moveTo(30,-12); ctx.lineTo(40-h.wf*5,-22+h.wf*6); ctx.lineTo(35,-8); ctx.closePath(); ctx.fill();  // horn (worn: chipped)
  },
  golaga(h){ const {col,shade}=h;                      // the lord of the pond: stones and moss along the back, barbels
    ctx.strokeStyle="rgba(255,255,255,.26)"; ctx.lineWidth=2.5; ctx.lineCap="round";
    ctx.beginPath(); ctx.arc(-4,30,34,Math.PI*1.15,Math.PI*1.85); ctx.stroke();
    h.paint("alapul");
    ctx.fillStyle="#7d8694";
    for(const [x,y,r] of [[-17,-15,8],[-3,-18,10],[12,-15,8]]){ ctx.beginPath(); ctx.arc(x,y,r,Math.PI,0); ctx.fill(); }
    ctx.fillStyle="#4f8a52";
    for(const [x,y] of [[-19,-20],[-4,-26],[11,-20],[4,-22],[-11,-22]].slice(0,5-h.wear)){ ctx.beginPath(); ctx.arc(x,y,3,0,7); ctx.fill(); }   // moss (it comes off)
    ctx.strokeStyle=shade(col,-55); ctx.lineWidth=2; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(33,8); ctx.quadraticCurveTo(43,12,45,22+Math.sin(CLOCK*3)*2);
    ctx.moveTo(30,10); ctx.quadraticCurveTo(35,18,34,27+Math.sin(CLOCK*3+1)*2); ctx.stroke();
  },
};
