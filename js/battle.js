"use strict";
/* ============================================================
   battle — Gen-1 stat/damage/status math, the arena backdrop,
   the DOM info panels, command menus, AI and the turn flow.
   ============================================================ */
/* ---------- Stat math — authentic Gen-1 (DV/IV based, EV=0) ----------
   Non-HP : floor( (Base + DV) * 2 * Lvl / 100 ) + 5
   HP     : floor( (Base + DV) * 2 * Lvl / 100 ) + Lvl + 10
   DV ("Determinant Value", Gen-1 IV) range 0..15.
   These are documented mathematical systems, not ROM content.        */
const AVG_DV = {hp:8,atk:8,def:8,spd:8};           // representative DVs for previews
const randDV = ()=>({hp:rnd16(),atk:rnd16(),def:rnd16(),spd:rnd16()});
const rnd16  = ()=>Math.floor(Math.random()*16);
function gStat(base,dv,lvl){ return Math.floor((base+dv)*2*lvl/100)+5; }
function gHp  (base,dv,lvl){ return Math.floor((base+dv)*2*lvl/100)+lvl+10; }
function calcStats(b,dv,lvl){
  return {
    maxHp: gHp (b.hp ,dv.hp ,lvl),
    atk:   gStat(b.atk,dv.atk,lvl),
    def:   gStat(b.def,dv.def,lvl),
    spd:   gStat(b.spd,dv.spd,lvl),
  };
}
// medium-fast experience group: total EXP to reach level n = n^3
const xpForLevel = n => n*n*n;
// Gen-1 base EXP yield, derived from this species' own base stats (original)
function baseExpYield(b){ return Math.round((b.hp+b.atk+b.def+b.spd)/2); }

// Moves: see grow.js (learnsets, defaultMoves, teachMove). A combatant carries
// moveIds (what is saved) and moves (full copies used during the fight).
function makeCombatant(id, opts){
  opts = opts||{};
  const sp  = SPECIES[id];
  const lvl = opts.level || LEVEL;
  const dv  = opts.dv || randDV();
  const s   = calcStats(sp.base, dv, lvl);
  const exp = opts.exp!=null ? opts.exp : xpForLevel(lvl);
  // Persisted HP/status (player only — enemies pass neither → full & clean).
  const hp = opts.hp!=null ? Math.max(0, Math.min(s.maxHp, opts.hp)) : s.maxHp;
  const st = (opts.hp===0) ? null : (opts.st || null);  // fainted carries no status
  let moveIds = Array.isArray(opts.moves) ? opts.moves.filter(m=>MOVES[m]).slice(0,4) : [];
  if(!moveIds.length) moveIds = defaultMoves(id, lvl);   // wild / trainer / old saves: by level
  return {
    id, sp, level:lvl, dv,
    maxHp:s.maxHp, hp, dispHp:hp,
    atk:s.atk, def:s.def, spd:s.spd,
    baseSpd: sp.base.spd,                           // Gen-1 crit uses BASE Speed
    stages:{atk:0,def:0},
    status:st, slpTurns: st==="slp" ? 1+Math.floor(Math.random()*7) : 0,
    volat:{conf:0,flinch:false},                    // volatile: never persisted
    exp, expCur:xpForLevel(lvl), expNext:xpForLevel(lvl+1),
    moveIds, moves: buildMoves(moveIds),
    lastMove: moveIds.includes(opts.last) ? opts.last : null,   // the move it made last (saved as `last`): the menu's repeat button
    types: sp.types,
    shakeT:0, flashT:0, faintT:0, castT:0, hurtT:0,
  };
}
function stageMul(st){ return st>=0 ? (2+st)/2 : 2/(2-st); }
function burnMul(c){ return c.status==="brn" ? 0.5 : 1; }            // Gen-1: burn halves Atk
function statusSpeedMul(c){ return c.status==="par" ? 0.25 : 1; }    // Gen-1: paralysis ¼ Speed
function effAtk(c){ return c.atk * stageMul(c.stages.atk) * burnMul(c); }
function effDef(c){ return c.def * stageMul(c.stages.def); }

/* ---------- Status conditions — authentic Gen-1 systems ----------
   Non-volatile (one at a time, set on the combatant): slp/frz/par/brn/psn.
   Volatile (cleared at battle end): confusion, flinch.
   NOTE: status is battle-scoped here — it is NOT persisted to G.roster, so it
   clears between battles. Gen-1 persists it until cured; we defer that until a
   healer/cure exists (roadmap), to avoid an unwinnable softlock with no cure.  */
const ST = {                                         // HUD tag + colour
  slp:{tag:"UYKU", col:"#9a8cff"}, frz:{tag:"DON", col:"#7fd0ff"},
  par:{tag:"FELÇ", col:"#f3c23a"}, brn:{tag:"YANIK",col:"#ff7a4a"},
  psn:{tag:"ZEHİR",col:"#c07bff"},
};
const STATUS_VERB = {slp:"uykuya daldı",frz:"buz tuttu",par:"felç oldu",
                     brn:"yandı",psn:"zehirlendi",confuse:"kafası karıştı"};
const foePre = ()=> G.trainer ? "Rakip " : G.legend ? "" : "Vahşi ";
const dName = c => (c===G.enemy ? foePre() : "") + c.sp.name;
// Faithful immunity *mechanism* (original chart): Ateş can't be burned.
function immuneTo(c, st){ return st==="brn" && c.types.includes("Ateş"); }
function inflictStatus(c, st){                       // non-volatile
  if(c.hp<=0 || c.status || immuneTo(c,st)) return false;   // Gen-1: 1 NV status max
  c.status = st;
  if(st==="slp") c.slpTurns = 1 + Math.floor(Math.random()*7);  // Gen-1 sleep: 1..7
  return true;
}
function inflictConfuse(c){                          // volatile
  if(c.hp<=0 || c.volat.conf>0) return false;
  c.volat.conf = 1 + Math.floor(Math.random()*4);    // Gen-1 confusion: 1..4 turns
  return true;
}
function applyStatusEffect(c, st){
  return st==="confuse" ? inflictConfuse(c) : inflictStatus(c, st);
}

/* ---------- Damage ---------- */
function typeMult(moveType, defTypes){
  let m=1; for(const t of defTypes) m *= (CHART[moveType]?.[t] ?? 1); return m;
}
// Gen-1 critical hit: probability = floor(baseSpeed/2) / 256 (normal moves).
// On a crit the formula uses 2×Level and IGNORES stat-stage modifiers.
function critChance(c){ return Math.min(255, Math.floor(c.baseSpd/2)) / 256; }

/* Weather in battle (v2.5 — added on top of the Gen-1 formula). The arena shows
   the village's weather (bg → battleWeather) and it leans on two types:
   rain: Su ×1.3, Ateş ×0.7 · sun: Ateş ×1.3, Su ×0.7 · snow: Ateş ×0.8.
   A village's rooms share its weather, as they share its backdrop. */
function weatherMul(type){
  const wk=battleClim().weather;
  if(wk==="rain") return type==="Su" ? 1.3 : type==="Ateş" ? 0.7 : 1;
  if(wk==="sun")  return type==="Ateş" ? 1.3 : type==="Su" ? 0.7 : 1;
  if(wk==="snow") return type==="Ateş" ? 0.8 : 1;
  return 1;
}
const WEATHER_NOTE={ rain:"Yağmur yağıyor: Su güçlü, Ateş zayıf.", sun:"Güneş kavuruyor: Ateş güçlü, Su zayıf.",
                     snow:"Kar yağıyor: Ateş zayıf." };

function calcDamage(att, def, move){
  const crit = Math.random() < critChance(att);
  const L = crit ? att.level*2 : att.level;
  const A = crit ? att.atk*burnMul(att) : effAtk(att);  // crit ignores stages, not burn
  const D = crit ? def.def : effDef(def);
  const eff  = typeMult(move.type, def.types);
  const stab = att.types.includes(move.type) ? 1.5 : 1;
  if(eff===0) return {dmg:0, eff:0, crit:false};

  // authentic Gen-1 nested-floor core. Gen-1 integer-divides the level
  // sub-term: floor(2*Level*Crit/5) + 2  (L already carries the ×2 on a crit).
  let dmg = Math.floor(Math.floor(Math.floor(
              (Math.floor(2*L/5) + 2) * move.power * A / Math.max(1,D)) / 50) + 2);
  dmg = Math.floor(dmg * stab);
  // type effectiveness applied factor-by-factor (dual-type chaining)
  for(const t of def.types) dmg = Math.floor(dmg * (CHART[move.type]?.[t] ?? 1));
  dmg = Math.floor(dmg * weatherMul(move.type));      // the village's weather (not Gen-1)
  // Gen-1 damage spread: ×(217..255)/255
  dmg = Math.floor(dmg * (217 + Math.floor(Math.random()*39)) / 255);
  return {dmg: Math.max(1,dmg), eff, crit};
}
function effLabel(eff){
  if(eff===0) return "Etkisiz…";
  if(eff>=2)  return "Süper etkili!";
  if(eff>1)   return "Çok etkili!";
  if(eff<1)   return "Pek etkili değil…";
  return "";
}

/* ---------- Battle log ---------- */
const logEl = $("#log");
function log(text, sys=false){
  logEl.innerHTML = sys ? `<span class="sys">${text}</span>` : text;
}

/* Battle scene layout (stage px). The bottom 136 px is covered by the command
   panel, so the action lives in the top ~310 px: enemy far (up-right, on the
   horizon), player near (down-left). */
const BT={ hor:190, eX:W*0.73, eY:156, pX:W*0.25, pY:228, eS:1, pS:1.3 };
// bg() and platform() — the backdrop — are in scenery.js.
/* Stateless weather ambience for the battle arena (screen-space, no camera —
   particles derive from CLOCK + a per-index seed, so no arrays to maintain). */
function battleWeather(wk){
  const wr=(v,m)=>((v%m)+m)%m;
  ctx.save();
  if(wk==="sun"){ drawSun(); }
  else if(wk==="snow"){
    ctx.fillStyle="#fff";
    for(let i=0;i<40;i++){ const sd=i*137.5;
      const x=wr(sd*7.3+Math.sin(CLOCK*0.8+i)*9+CLOCK*12, W);
      const y=wr(sd*4.7+CLOCK*(16+(i%5)*6), H);
      ctx.globalAlpha=0.35+(i%3)*0.15;
      ctx.beginPath(); ctx.arc(x,y,1.2+(i%3)*0.7,0,7); ctx.fill(); }
  } else if(wk==="rain"){
    ctx.strokeStyle="rgba(170,200,235,.4)"; ctx.lineWidth=1.2; ctx.beginPath();
    for(let i=0;i<70;i++){ const sd=i*97.3;
      const x=wr(sd-CLOCK*40, W), y=wr(sd*3.1+CLOCK*(300+(i%4)*40), H);
      ctx.moveTo(x,y); ctx.lineTo(x-2.5,y+10); }
    ctx.stroke();
  } else if(wk==="wind"){
    for(let i=0;i<6;i++){ const sd=i*61.7;
      const x=wr(sd*5.9+CLOCK*(40+(i%3)*14), W);
      const y=wr(sd*2.3, H*0.7)+Math.sin(CLOCK*1.6+i)*16;
      ctx.save(); ctx.translate(x,y); ctx.rotate(CLOCK*2+i);
      ctx.fillStyle=i%2?"#c9863a":"#7a9a3a";
      ctx.beginPath(); ctx.ellipse(0,0,5,2.5,0,0,7); ctx.fill(); ctx.restore(); }
  }
  ctx.restore();
}

/* --- DOM battle HUD: glass panels over the canvas, synced once per frame.
   The bar width animates via the CSS transition (target hp), while the
   number counts along the canvas-side dispHp animation. --- */
function bhudRefs(id){
  const el=document.getElementById(id);
  return { el, nm:el.querySelector(".nm"), lv:el.querySelector(".lv"),
           bar:el.querySelector(".bar i"), chips:el.querySelector(".chips"),
           hpnum:el.querySelector(".hpnum"), pips:el.querySelector(".pips"), sig:"" };
}
const BHUD={ root:document.getElementById("battle-hud"),
             e:bhudRefs("bhud-e"), p:bhudRefs("bhud-p") };
/* A raised or lowered stat stays on the creature's panel for as long as it lasts (user, v3.9.12: after a
   roar "durumunda göremiyorum" — sleep was written there, a weakening nowhere). Gold and ▲ for raised,
   violet and ▼ for lowered, like the sparkles of the move; one arrow per stage, a number from three on. */
const STAGE_NAME={atk:"Saldırı",def:"Savunma"};
const stageArrows = n => { const a=n>0?"▲":"▼", m=Math.abs(n); return m<3 ? a.repeat(m) : a+m; };
function stageChips(c){
  let h="";
  for(const k of ["atk","def"]){
    const n=(c.stages&&c.stages[k])||0; if(!n) continue;
    h+=`<span class="chip stg ${n>0?"up":"down"}" title="${STAGE_NAME[k]} ${n>0?"yükseldi":"düştü"}">${STAGE_NAME[k]} ${stageArrows(n)}</span>`;
  }
  return h;
}
function chipHtml(c){
  let h=c.types.map(t=>`<span class="chip" style="background:${TYPE_COLOR[t]}">${t}</span>`).join("");
  if(c.status&&ST[c.status]) h+=`<span class="chip" style="background:${ST[c.status].col}">${ST[c.status].tag}</span>`;
  if(c.volat&&c.volat.conf>0) h+=`<span class="chip" style="background:#ffd27a">?</span>`;
  return h+stageChips(c);
}
function syncPanel(r,c,list,idx){
  const hp=Math.ceil(Math.max(0,c.dispHp)), ratio=Math.max(0,c.hp/c.maxHp);
  const pipSig = list && list.length>1 ? list.map(m=>m.hp>0?1:0).join("")+":"+idx : "";
  const sig=[c.id,c.level,hp,c.hp,c.maxHp,c.status,(c.volat&&c.volat.conf)||0,c.stages.atk,c.stages.def,pipSig].join("|");
  if(sig===r.sig) return;
  r.sig=sig;
  r.nm.textContent=c.sp.name;
  r.lv.textContent="Sv "+c.level;
  r.chips.innerHTML=chipHtml(c);
  r.bar.style.width=(ratio*100).toFixed(1)+"%";
  r.bar.style.backgroundColor = ratio>.5?"#6be07a":ratio>.2?"#f3c23a":"#ff6b6b";
  r.hpnum.textContent=hp+" / "+c.maxHp;
  if(r.pips) r.pips.innerHTML = pipSig ? list.map((m,i)=>
      `<span class="pip ${m.hp>0?(i===idx?"on":""):"out"}"></span>`).join("") : "";
}
function syncBattleHud(){
  const on = G.screen==="battle" && !!(G.player&&G.enemy);
  BHUD.root.classList.toggle("hidden", !on);
  if(!on){ BHUD.e.sig=BHUD.p.sig=""; return; }
  syncPanel(BHUD.e, G.enemy, G.foes, G.fIndex);       // a trainer's team shows as pips
  syncPanel(BHUD.p, G.player, G.partyMon, G.pIndex);
}

/* battle juice: brief impact freeze (HITSTOP), damage-scaled screen shake,
   and floating damage/heal numbers (FLOATERS) */
let HITSTOP=0, SHAKE={t:0,mag:0};
const FLOATERS=[];
function addFloater(c, txt, opt){
  opt=opt||{};
  const isPlayer = c===G.player;
  FLOATERS.push({ x:(isPlayer?BT.pX:BT.eX)+(Math.random()*24-12),
                  y:isPlayer?BT.pY-74:BT.eY-60, vy:-36, t:1.1,
                  txt, col:opt.col||"#fff", big:!!opt.big });
}

// What a creature's face, hands and feet show right now (the moods of art.js).
function moodOf(c, foe){
  if(c.faintT>0) return "faint";
  if(c.hurtT>0) return "hurt";
  if(c.hp<=0) return "faint";
  if(c.cheerAt) return "happy";                      // it has won (or its team has): see cheer()
  if(c.castT>0 || c.lungeT>0) return "attack";
  if(c.status==="slp") return "sleep";
  if(c.volat && c.volat.conf>0) return "dizzy";
  if(c.status) return "sick";
  if(foe && foe.hp<=0) return "happy";
  if(c.hp/c.maxHp<0.25) return "tired";
  return "idle";
}
/* ---------- wear and shedding ----------
   A hit knocks something off a creature — whatever its kind is made of: leaves, feathers, tufts of
   fur, scales, crumbs, chips of stone, drops, sparks, wisps — and some of it stays lying at its feet
   for the rest of the fight. Its face shows the rest (art.js wearMarks, by wearLevel of the HP on its
   bar), and healing takes the marks away again. Sweet, never gory: no wounds, no blood. */
const COAT={ dutkus:"feather", pekmezkanat:"feather", korbaykus:"feather", korpuhu:"feather",
  bozkurt:"fur", kartilki:"fur", tipitilki:"fur",
  tohmakan:"scale", caglakan:"scale", selkagan:"scale", sazkeler:"scale", sazejder:"scale", alapul:"scale", golaga:"scale",
  komes:"crumb", orcikan:"crumb", tankartal:"chip" };
const COAT_BY_TYPE={ "Meyve":"leaf", "Su":"drop", "Ateş":"ember", "Taş":"chip", "Ruh":"wisp" };
const SHED_COLS={ leaf:["#4f9a45","#8fbf4a","#e2b23a","#e0862a","#b5651d"], drop:["#8fd3ff","#bfe8ff"], ember:["#ffb43a","#ff7a3a","#ffe08a"], wisp:["#d9c2ff","#b99aff"] };
function coatOf(id){ return COAT[id] || COAT_BY_TYPE[SPECIES[id].types[0]] || "chip"; }
function shedColor(id,kind){
  const set=SHED_COLS[kind]; if(set) return set[Math.floor(Math.random()*set.length)];
  return hexShade(SPECIES[id].color, Math.round(Math.random()*56-18));          // its own colour, a little lighter or darker
}
function shed(c){
  const mine=c===G.player, S=(mine?BT.pS:BT.eS)*(c.sp.size||1), x=mine?BT.pX:BT.eX, y=mine?BT.pY:BT.eY;
  const kind=coatOf(c.id), lost=Math.max(0,(c.dispHp-c.hp)/c.maxHp), n=Math.min(12, 3+Math.round(lost*16));
  const light=kind==="leaf"||kind==="feather"||kind==="fur", rises=kind==="ember"||kind==="wisp";
  for(let i=0;i<n;i++){
    const an=-Math.PI*Math.random(), sp=40+Math.random()*90;                    // out and up, to either side
    spawnPart(Object.assign({ x:x+(Math.random()*44-22)*S, y:y+(Math.random()*34-26)*S, shape:kind, col:shedColor(c.id,kind),
        s:(4.6+Math.random()*3)*S, rot:Math.random()*7, vr:Math.random()*9-4.5, a0:1 },
      rises ? { vx:Math.cos(an)*sp*0.5, vy:-30-Math.random()*60, grav:-25, life:0.7+Math.random()*0.5 }
      : light ? { vx:Math.cos(an)*sp*0.9, vy:Math.sin(an)*sp*0.7, grav:150, vmax:52+Math.random()*26, drag:2.2,
                  flut:5+Math.random()*3, amp:26, ph:Math.random()*7, life:1.25+Math.random()*0.6 }
      :         { vx:Math.cos(an)*sp, vy:Math.sin(an)*sp-40, grav:430, life:0.55+Math.random()*0.3 }));
  }
  if(kind==="wisp") return;                                                     // a spirit leaves nothing lying about
  c.litter=c.litter||[];
  for(let i=Math.min(6, 2+Math.round(lost*10)); i>0; i--)
    c.litter.push({ dx:(Math.random()<0.5?-1:1)*(14+Math.random()*46), dy:Math.random()*13-3, rot:(Math.random()-0.5)*1.3, s:5+Math.random()*3,
      kind: kind==="drop" ? "puddle" : kind==="ember" ? "ash" : kind, col:shedColor(c.id,kind),
      born:CLOCK+(light?1.15:0.6)+Math.random()*0.3 });                         // it shows once the pieces have come down
  if(c.litter.length>18) c.litter.splice(0, c.litter.length-18);
}
// What has been shed lies round the feet: the pieces behind them are drawn before the creature, the rest after.
function drawLitter(c,x,y,S,front){
  if(!c.litter) return;
  for(const l of c.litter){ if((l.dy>=2)!==front || CLOCK<l.born) continue;
    ctx.save(); ctx.globalAlpha=Math.min(1,(CLOCK-l.born)/0.25)*(c.goneT>0?1-c.goneT:1);
    ctx.translate(x+l.dx*S, y+l.dy*S); ctx.scale(1,0.62); ctx.rotate(l.rot); shedShape(l.kind, l.s*S, l.col); ctx.restore(); }
}
// Draws the whole battle scene: backdrop, both creatures, VFX, floaters.
function drawBattle(){
  // damage-scaled screen shake (decays over SHAKE.t)
  const shaken = SHAKE.t>0;
  if(shaken){ const a=SHAKE.t/0.32;
    ctx.save(); ctx.translate(Math.sin(CLOCK*91)*SHAKE.mag*a, Math.cos(CLOCK*83)*SHAKE.mag*a); }
  bg(true);
  const p=G.player, e=G.enemy;
  if(p&&e){
    const eShake = e.shakeT>0 ? Math.sin(e.shakeT*40)*7 : 0;
    const pShake = p.shakeT>0 ? Math.sin(p.shakeT*40)*7 : 0;
    const eCh=cheerPose(e), pCh=cheerPose(p);          // the winner hops and spins
    // attack lunge: out-and-back arc toward the opponent
    const pLu = p.lungeT>0 ? Math.sin((1-p.lungeT/0.3)*Math.PI) : 0;
    const eLu = e.lungeT>0 ? Math.sin((1-e.lungeT/0.3)*Math.PI) : 0;

    // enemy: up-right (far) ; player: down-left (near)
    const eIn=(e.enterT||0)*(e.enterT||0)*300, pIn=(p.enterT||0)*(p.enterT||0)*300;   // slide in from the sides
    const eCX=BT.eX-eLu*30+eIn, eCY=BT.eY+eLu*12, pCX=BT.pX+pLu*30-pIn, pCY=BT.pY-pLu*12;
    const eSz=BT.eS*(e.sp.size||1), pSz=BT.pS*(p.sp.size||1);          // where each one's soles are: its litter lies there
    drawLitter(e, BT.eX+eIn, BT.eY+46*eSz, eSz, false);
    ctx.save(); if(e.goneT>0) ctx.globalAlpha=1-e.goneT;     // a fainted creature lies where it fell; it fades only when the next one comes
    drawCreature(e.id, eCX+eShake, eCY, BT.eS, -eCh.face, moodOf(e,p),
                 {wear:wearLevel(e.dispHp/e.maxHp), fall:fallEase(e.faintT||0), lift:eCh.lift*eSz});
    ctx.restore();
    drawLitter(e, BT.eX+eIn, BT.eY+46*eSz, eSz, true);
    if(e.flashT>0){ ctx.save(); ctx.globalAlpha=e.flashT; ctx.fillStyle="#fff";
      ctx.beginPath(); ctx.arc(eCX,eCY,50,0,7); ctx.fill(); ctx.restore(); }

    drawLitter(p, BT.pX-pIn, BT.pY+46*pSz, pSz, false);
    ctx.save(); if(p.goneT>0) ctx.globalAlpha=1-p.goneT;
    drawCreature(p.id, pCX+pShake, pCY, BT.pS, pCh.face, moodOf(p,e),
                 {wear:wearLevel(p.dispHp/p.maxHp), fall:fallEase(p.faintT||0), lift:pCh.lift*pSz});
    ctx.restore();
    drawLitter(p, BT.pX-pIn, BT.pY+46*pSz, pSz, true);
    if(p.flashT>0){ ctx.save(); ctx.globalAlpha=p.flashT; ctx.fillStyle="#fff";
      ctx.beginPath(); ctx.arc(pCX,pCY,64,0,7); ctx.fill(); ctx.restore(); }

    drawFx();                                      // move effects in flight (fx.js)
    drawParts(false,0,0);                          // impact bursts / sparkles
    // floating damage/heal numbers (fade out over the last 0.4 s)
    for(const f of FLOATERS){
      ctx.save(); ctx.globalAlpha=Math.min(1, f.t/0.4);
      ctx.font=(f.big?"bold 26px":"bold 18px")+" 'Segoe UI',system-ui,sans-serif"; ctx.textAlign="center";
      ctx.lineWidth=4; ctx.strokeStyle="rgba(10,14,22,.85)"; ctx.strokeText(f.txt,f.x,f.y);
      ctx.fillStyle=f.col; ctx.fillText(f.txt,f.x,f.y); ctx.restore();
    }
  }
  if(shaken) ctx.restore();
  drawAmbient();                                   // same day/night tint in the arena
}

async function animHit(c){ c.shakeT=0.35; c.flashT=1; c.hurtT=0.85; shed(c); await waitHp(c); }
function waitHp(c){ return new Promise(res=>{
  const iv=setInterval(()=>{ if(Math.abs(c.dispHp-c.hp)<0.6){c.dispHp=c.hp;clearInterval(iv);res();} }, 16);
});}
/* ---------- the loser falls, the winner cheers ----------
   A fainted creature no longer sinks out of sight: it goes down (art.js lays it on its back or its belly
   by c.faintT through fallEase), lands with a thud and a puff of dust, and lies there seeing stars.
   The one left standing at the end of the fight celebrates: hops, a spin in the air, confetti. */
const fallEase=t=> t<=0 ? 0 : t<0.55 ? (t/0.55)*(t/0.55)                       // it falls faster and faster…
                 : 1-Math.abs(Math.sin((t-0.55)/0.45*Math.PI*2))*0.1*(1-(t-0.55)/0.45);   // …and bounces twice, a little
async function animFaint(c){
  let landed=false;
  for(let i=0.03;i<1;i+=0.03){ c.faintT=i;
    if(!landed && i>=0.55){ landed=true; thud(c); }
    await sleep(16); }
  c.faintT=1;
}
function thud(c){
  const mine=c===G.player, S=(mine?BT.pS:BT.eS)*(c.sp.size||1), x=(mine?BT.pX:BT.eX)-(mine?1:-1)*34*S, y=(mine?BT.pY:BT.eY)+46*S;
  for(let i=0;i<14;i++) spawnPart({x:x+Math.random()*70-35, y:y-2, vx:Math.random()*100-50, vy:-(10+Math.random()*36), grav:60,
    r:2.6+Math.random()*3, life:0.5+Math.random()*0.35, col:"#d6c4a0", a0:0.6});
  SHAKE={t:0.2, mag:3.5}; sfx("thud");
}
async function fadeAway(c){ for(let i=0.12;i<1;i+=0.12){ c.goneT=i; await sleep(16); } c.goneT=1; }
function confetti(x,y,n){
  const cols=["#ff5a5a","#ffd84a","#5ad1ff","#7be07a","#c58bff","#ff9a3a"];
  for(let i=0;i<n;i++){ const an=-Math.PI*Math.random(), sp=70+Math.random()*130;
    spawnPart({x:x+Math.random()*30-15, y, shape:Math.random()<0.25?"star":"confetti", col:cols[i%cols.length], s:3.4+Math.random()*2.4,
      rot:Math.random()*7, vr:Math.random()*14-7, a0:1, vx:Math.cos(an)*sp, vy:Math.sin(an)*sp-60, grav:230,
      vmax:80+Math.random()*40, drag:1.6, flut:6+Math.random()*4, amp:22, ph:Math.random()*7, life:1.5+Math.random()*0.7}); }
}
function cheer(c){
  if(!c || c.cheerAt || c.hp<=0) return;
  c.cheerAt=CLOCK; cry(c.id);
  const mine=c===G.player, x=mine?BT.pX:BT.eX, y=(mine?BT.pY:BT.eY)-70;
  confetti(x,y,26); setTimeout(()=>{ if(G.screen==="battle" && c.cheerAt) confetti(x,y-20,16); }, 700);
}
// where a cheering creature is in its dance: lift (how high off the ground), face (1 … −1 … 1: a turn in the air)
function cheerPose(c){
  if(!c.cheerAt) return {lift:0, face:1};
  const T=0.62, t=CLOCK-c.cheerAt, k=(t%T)/T, n=Math.floor(t/T);
  const turn = n%2===1 ? Math.cos(k*Math.PI*2) : 1;                  // every second hop it spins right round
  return {lift:Math.sin(k*Math.PI)*30, face: Math.abs(turn)<0.2 ? (turn<0?-0.2:0.2) : turn};
}

/* ============================================================
   BATTLE FLOW
   ============================================================ */
const menuEl=$("#menu");
function clearMenu(){ menuEl.innerHTML=""; menuEl.classList.remove("one","three","root"); }
function btn(label, meta, cls, onClick, disabled){
  const b=document.createElement("button");
  b.className="cmd"+(cls?(" "+cls):"");
  b.innerHTML=`<span class="mv">${label}</span>`+(meta?`<span class="meta">${meta}</span>`:"");
  if(disabled) b.disabled=true; else b.addEventListener("click",onClick);
  menuEl.appendChild(b); return b;
}

function backBtn(){ return btn("↩︎ Geri","","",()=>{ sfx("cancel"); rootMenu(); }); }

// What a move's button says under its name (the move list and the repeat button).
function moveMeta(m){
  let meta = m.kind==="damage"
    ? `${m.type} · Güç ${m.power} · İsb %${m.acc}`
    : `${m.type} · ${({buff:"Güçlendir",debuff:"Zayıflat",heal:"İyileş",status:"Durum"})[m.kind]}`;
  if(m.status) meta += ` · %${Math.round(m.chance*100||100)} ${m.status==="confuse"?"KAFA":ST[m.status].tag}`;
  if(m.flinch) meta += ` · %${Math.round(m.flinch*100)} İRKİL`;
  const wm = m.kind==="damage" ? weatherMul(m.type) : 1;       // the weather helps or hinders this move
  if(wm!==1) meta += wm>1 ? " · Hava ▲" : " · Hava ▼";
  return meta;
}
/* The fight's first menu: Savaş and, beside it, "Tekrarla: <move>" — the move this
   creature made last, by name, one press away (key T). It is remembered from fight to
   fight; until the creature has made a move (or once it has forgotten that move) the
   button is there but greyed, so the other buttons never change places. */
function rootMenu(){
  if(G.over || !G.player) return;                    // (beginBattle calls this on a timer: the fight may be gone by then)
  clearMenu(); menuEl.classList.add("root");
  const p=G.player, li=p.moveIds.indexOf(p.lastMove), lm=li>=0 ? p.moves[li] : null;
  btn(icon("sword")+" Savaş","Bir hamle seç","",()=>moveMenu());
  btn(icon("again")+(lm ? ` Tekrarla: ${lm.name}` : " Tekrarla"),
      lm ? moveMeta(lm)+(TOUCH ? "" : " · T tuşu") : "Henüz bir hamle yapmadın", "again", ()=>doTurn(li), !lm);
  btn(icon("bag")+" Çanta","Küp at ya da eşya kullan","",()=>itemMenu());
  const canSwap = benchAlive().length>0;
  btn(icon("swap")+" Değiştir", canSwap?"Yoldaş değiştir":"Yedek yok", "",
      ()=>switchMenu(false), !canSwap);
  btn(icon("run")+" Kaç", G.trainer?"Eğitmen savaşından kaçılmaz":G.legend?"Bu savaştan kaçılmaz":"Vahşi yaratıktan kaç","",()=>tryRun());
}
// Bag in battle: jars (wild only) + healing items for the creature on the field.
function itemMenu(){
  clearMenu();
  const ids=ITEM_ORDER.filter(id=>(G.bag[id]||0)>0 && ["jar","heal","cure"].includes(ITEMS[id].kind));   // no saplings or rods here
  if(!ids.length) log("Çantanda savaşta işe yarar bir şey yok.", true);
  for(const id of ids){
    const it=ITEMS[id], n=G.bag[id], jar=it.kind==="jar";
    btn(`${icon(id)} ${it.name}`, jar&&G.trainer ? "Eğitmen yaratığına atılmaz" : `Adet ${n} · ${it.desc}`,
        "", ()=>useItem(id), jar&&!!G.trainer);
  }
  backBtn();
  menuEl.classList.toggle("three", menuEl.children.length>6);
}
async function useItem(id){
  if(G.busy||G.over) return;
  const it=ITEMS[id], p=G.player;
  if((G.bag[id]||0)<=0) return;
  if(it.kind==="jar") return throwJar(id);
  if(it.kind==="heal" && p.hp>=p.maxHp){ sfx("error"); log(`${p.sp.name} zaten tam canlı.`, true); return; }
  if(it.kind==="cure" && !p.status && !(p.volat.conf>0)){ sfx("error"); log(`${p.sp.name} için buna gerek yok.`, true); return; }
  sfx("select"); G.busy=true; lockMenu();
  G.bag[id]--;
  log(`${it.name} kullandın!`); await sleep(620);
  if(it.kind==="heal"){
    const before=p.hp; p.hp=Math.min(p.maxHp, p.hp+it.heal);
    sfx("heal"); addFloater(p, "+"+(p.hp-before), {col:"#6be07a"}); riseAt(BT.pX, BT.pY, "#6be07a", 12);
    await waitHp(p);
    log(`${p.sp.name} ${p.hp-before} CP yeniledi.`);
  } else {
    p.status=null; p.volat.conf=0;
    sfx("heal"); riseAt(BT.pX, BT.pY, "#ffd27a", 12);
    log(`${p.sp.name} kendine geldi!`);
  }
  await sleep(820);
  if(await enemyResponds()) return;                 // using an item costs the turn
  G.busy=false; rootMenu();
}
// Authentic Gen-1 capture math (a documented system, not ROM content):
// a ball gate roll, then an HP/jar f-comparison. catchRate is per-species
// (0..255). This game has no status conditions, so the Gen-1 status bonus S=0.
async function throwJar(itemId){
  if(G.busy||G.over) return;
  if((G.bag[itemId]||0)<=0) return;
  sfx("select");
  G.busy=true; lockMenu();
  G.bag[itemId]--;
  const e=G.enemy, it=ITEMS[itemId];
  sfx("throw");
  log(`${it.name} fırlattın!`);
  e.flashT=1; e.shakeT=0.3;
  await sleep(720);
  const rate=SPECIES[e.id].catch||60;
  // Gen-1 status bonus S: sleep/freeze = +25, par/brn/psn = +12, none = 0.
  const S = e.status ? ((e.status==="slp"||e.status==="frz") ? 25 : 12) : 0;
  // Step 1 — break-free gate: R0 in 0..gate; pass if R0 <= catchRate + S.
  const R0 = Math.floor(Math.random()*(it.gate+1));
  const passedGate = R0 <= rate + S;
  // Step 2 — f-comparison: f = floor(maxHp*255/bf) / max(1,floor(hp/4)), cap 255.
  let f = 0, caught = false;
  if(passedGate){
    f = Math.min(255, Math.floor(
          Math.floor(e.maxHp*255 / it.bf) / Math.max(1, Math.floor(e.hp/4))));
    caught = Math.floor(Math.random()*256) <= f;
  }
  // Wobble count mirrors Gen-1 feel: 3 on a catch; 3 if it cleared the gate
  // but slipped the f-roll (it nearly stuck); else scaled by how close the
  // gate roll was to the catch rate.
  const shakes = caught ? 3
               : passedGate ? 3
               : (rate >= it.gate*0.7 ? 2 : rate >= it.gate*0.3 ? 1 : 0);
  for(let i=0;i<shakes;i++){
    await sleep(560); sfx("wobble"); e.shakeT=0.26;
    log(`Küp sallanıyor… (${i+1}/3)`);
  }
  await sleep(540);
  if(caught){
    sfx("caught");
    log(`<b>${e.sp.name} yakalandı!</b>`);
    cheer(G.player);
    // One creature per species: of two, the higher level stays (equal: the old friend). The level of
    // the one you have is its level NOW — in the party it may have grown in this very fight.
    const prev=G.roster[e.id], mine=G.partyMon[G.party.indexOf(e.id)];
    const had = prev ? (mine ? mine.level : prev.level) : 0, newer = !prev || e.level>had;
    if(newer) G.roster[e.id]={level:e.level, exp:xpForLevel(e.level), dv:e.dv, moves:e.moveIds.slice()};
    const fresh = (G.dex[e.id]||0) < 2;              // first of its kind → said on the result screen
    dexMark(e.id,2);
    const joined = addToParty(e.id);                 // → party if room, else box
    await sleep(950);
    G.over=true;
    endBattle(false,false,e.id,joined,fresh, prev ? {had, newer} : null);
  } else {
    sfx("weak");
    log(`${e.sp.name} küpten kurtuldu!`);
    await sleep(900);
    const pl=G.player, m=aiChoose(e,pl);          // wasted turn → enemy attacks
    await applyMove(e,pl,m,false);
    if(e.hp<=0){ await knockout(e); return; }     // enemy self-KO via confusion
    if(pl.hp<=0){ await knockout(pl); return; }
    if(await endRound()) return;
    G.busy=false; rootMenu();
  }
}
function moveMenu(){
  clearMenu();
  const p=G.player;
  p.moves.forEach((m,i)=>btn(`${i+1}. ${m.name}`, moveMeta(m), "", ()=>doTurn(i)));
  backBtn();
}
function lockMenu(){ [...menuEl.children].forEach(b=>b.disabled=true); }

/* ---------- AI ---------- */
function aiChoose(self, foe){
  const dmgMoves = self.moves.filter(m=>m.kind==="damage");
  let best=null,bestScore=-1;
  for(const m of dmgMoves){
    const eff=typeMult(m.type,foe.types);
    const stab=self.types.includes(m.type)?1.5:1;
    const score=m.power*eff*stab*(m.acc/100);
    if(score>bestScore){bestScore=score;best=m;}
  }
  // heal if hurt and has heal
  const heal=self.moves.find(m=>m.kind==="heal");
  if(heal && self.hp/self.maxHp < 0.35 && Math.random()<0.7) return heal;
  // sometimes use a buff move early
  const buff=self.moves.find(m=>m.kind==="buff");
  if(buff && self.hp/self.maxHp>0.7 && (self.stages[buff.stat]||0)<2 && Math.random()<0.3) return buff;
  // land a status move while the foe is still clean
  const stMove=self.moves.find(m=>m.kind==="status");
  if(stMove && !foe.status && Math.random()<0.45) return stMove;
  // 25% random damage move for unpredictability
  if(dmgMoves.length && Math.random()<0.25) return dmgMoves[Math.floor(Math.random()*dmgMoves.length)];
  return best || self.moves[0];
}

// Gen-1 pre-move gate. Returns true if the turn is consumed without the move.
// Order (≈Gen-1): freeze → sleep → flinch → confusion → full-paralysis.
async function preMoveBlocked(a, who){
  if(a.status==="frz"){                                  // no natural thaw (Gen-1)
    log(`${who} buz tuttu, kıpırdayamıyor!`); await sleep(900); return true;
  }
  if(a.status==="slp"){
    a.slpTurns--;
    if(a.slpTurns<=0){ a.status=null; log(`${who} uyandı!`); }
    else log(`${who} mışıl mışıl uyuyor…`);
    await sleep(900); return true;                        // wake-up turn still wasted
  }
  if(a.volat.flinch){
    a.volat.flinch=false;
    log(`${who} irkildi, hareket edemedi!`); await sleep(880); return true;
  }
  if(a.volat.conf>0){
    a.volat.conf--;
    if(a.volat.conf===0){ log(`${who} kafasını topladı!`); await sleep(820); }
    else {
      log(`${who} kafası karışık…`); await sleep(720);
      if(Math.random()<0.5){                              // 50% typeless self-hit
        const d = Math.max(1, Math.floor(Math.floor(Math.floor(
            (Math.floor(2*a.level/5)+2)*40*a.atk/Math.max(1,a.def))/50)+2));
        a.hp=Math.max(0,a.hp-d);
        log(`${who} şaşkınlıkla kendine vurdu! (${d})`);
        await animHit(a); await sleep(840); return true;
      }
    }
  }
  if(a.status==="par" && Math.random()<0.25){             // Gen-1 full-para: 25%
    log(`${who} felçli, hareket edemedi!`); await sleep(900); return true;
  }
  return false;
}
// End-of-round residual (burn/poison 1/16 max HP) + volatile cleanup.
// Returns true if the battle ended (someone fainted).
async function endRound(){
  for(const c of [G.player, G.enemy]){
    if(!c || c.hp<=0) continue;
    if(c.status==="brn" || c.status==="psn"){
      const tick=Math.max(1, Math.floor(c.maxHp/16));
      c.hp=Math.max(0, c.hp-tick);
      addFloater(c, "-"+tick, {col: c.status==="brn"?"#ff9a5a":"#c98ae0"});
      log(`${dName(c)} ${c.status==="brn"?"yanığından":"zehirden"} ${tick} CP kaybetti!`);
      await animHit(c); await sleep(820);
      if(c.hp<=0){ await knockout(c); return true; }
    }
  }
  if(G.player) G.player.volat.flinch=false;               // flinch never carries over
  if(G.enemy)  G.enemy.volat.flinch=false;
  return false;
}

/* ---------- resolve one move ---------- */
async function applyMove(att, def, move, attackerIsPlayer){
  const who = attackerIsPlayer ? att.sp.name : foePre()+att.sp.name;
  // VFX anchors (canvas positions of the two combatants)
  const aX=attackerIsPlayer?BT.pX:BT.eX, aY=attackerIsPlayer?BT.pY:BT.eY;
  const dX=attackerIsPlayer?BT.eX:BT.pX, dY=attackerIsPlayer?BT.eY:BT.pY;
  if(await preMoveBlocked(att, who)) return;
  log(`${who}, ${move.name} kullandı!`);
  await sleep(620);

  // Gen-1 accuracy check: thresh = floor(acc/100*255); miss if rand(0..255) >= thresh.
  // At 100% acc this still misses ~1/256 of the time — the authentic Gen-1 quirk.
  const accThresh = Math.floor(move.acc/100*255);
  if(Math.floor(Math.random()*256) >= accThresh){
    log(`${who} ıskaladı!`); await sleep(800); return;
  }

  if(move.kind==="damage"){
    att.castT=0.65;                              // the attacker's face and arms (moodOf)
    if(move.type==="Yalın") att.lungeT=0.3;      // plain moves lunge; typed moves send something over
    else att.flashT=0.3;
    moveSound(move);
    await rawSleep(castFx(move, attackerIsPlayer));   // fx.js: the hit lands when the effect arrives
    const {dmg,eff,crit}=calcDamage(att,def,move);
    def.hp=Math.max(0,def.hp-dmg);
    sfx(eff>1?"super":eff<1?"weak":"hit");
    HITSTOP=0.04+Math.min(0.06, dmg/def.maxHp*0.1);          // impact freeze
    SHAKE={t:0.32, mag:Math.min(7, 2+(dmg/def.maxHp)*16)};   // damage-scaled shake
    addFloater(def, "-"+dmg,
      {col: eff>1?"#ff6b6b":eff<1?"#9fb3d6":"#fff", big: crit||eff>1});
    burstAt(dX, dY, TYPE_COLOR[move.type], crit||eff>1?16:10);   // type-coloured impact
    await animHit(def);
    if(crit){ log("<b>Kritik vuruş!</b>"); await sleep(560); }
    const lbl=effLabel(eff);
    log(`${dmg} hasar!` + (lbl?` <b>${lbl}</b>`:""));
    await sleep(820);
    // Gen-1: a Fire-type (Ateş) hit thaws a frozen target.
    if(def.hp>0 && def.status==="frz" && move.type==="Ateş"){
      def.status=null; log(`${dName(def)} çözüldü!`); await sleep(760);
    }
    // secondary effect: status / flinch chance on a connecting damage move
    if(def.hp>0 && move.status && Math.random()<move.chance){
      if(applyStatusEffect(def, move.status)){
        log(`${dName(def)} ${STATUS_VERB[move.status]}!`);
        def.flashT=0.7; sfx("weak"); await sleep(840);
      }
    }
    if(def.hp>0 && move.flinch && Math.random()<move.flinch){
      def.volat.flinch=true;                  // consumed if def acts later this round
    }
  } else if(move.kind==="status"){            // pure status move (e.g. Uyku Poleni)
    if(applyStatusEffect(def, move.status)){
      log(`${dName(def)} ${STATUS_VERB[move.status]}!`);
      burstAt(dX, dY, (ST[move.status]&&ST[move.status].col)||TYPE_COLOR[move.type], 8);
      def.flashT=0.7; sfx("status"); await sleep(860);
    } else {
      log("Ama işe yaramadı!"); await sleep(820);
    }
  } else if(move.kind==="heal"){
    const heal=Math.floor(att.maxHp*move.ratio);
    const before=att.hp; att.hp=Math.min(att.maxHp,att.hp+heal);
    sfx("heal");
    if(att.hp>before){ addFloater(att, "+"+(att.hp-before), {col:"#6be07a"});
      riseAt(aX, aY, "#6be07a", 12); }                           // healing sparkles
    await waitHp(att);
    log(`${who} ${att.hp-before} CP yeniledi.`);
    await sleep(820);
  } else { // buff / debuff
    const target = move.kind==="buff" ? att : def;
    const cur = target.stages[move.stat]||0;
    const next = Math.max(-6,Math.min(6,cur+move.stages));   // Gen-1 stage range
    target.stages[move.stat]=next;
    if(next===cur){
      log(`Ama daha fazla ${move.stat==="atk"?"yükselemez":"değişemez"}!`);
      await sleep(820); return;
    }
    const tn = target===att ? who : dName(def);
    const stN = move.stat==="atk"?"saldırısı":"savunması";
    log(`${tn} ${stN} ${move.stages>0?"yükseldi":"düştü"}!`);
    addFloater(target, (STAGE_NAME[move.stat]||"")+" "+(move.stages>0?"▲":"▼"), {col:move.stages>0?"#ffd27a":"#c9a6ff"});
    if(target===att) riseAt(aX, aY, "#ffd27a", 10);              // buff: rising gold
    else             riseAt(dX, dY, "#b07bff", 10, true);        // debuff: falling violet
    sfx(move.kind==="buff"?"buff":"debuff"); target.flashT=0.7; await sleep(820);
  }
}

async function doTurn(playerMoveIdx){
  if(G.busy||G.over) return;
  const p=G.player, e=G.enemy;
  const pMove=p.moves[playerMoveIdx];
  if(!pMove) return;                             // key 1–4 for a slot that isn't unlocked yet
  p.lastMove=p.moveIds[playerMoveIdx];           // what the repeat button offers next
  sfx("select");
  G.busy=true; lockMenu();
  const eMove=aiChoose(e,p);

  // turn order: speed, ties random
  const pFirst = effSpd(p)===effSpd(e) ? Math.random()<.5 : effSpd(p)>effSpd(e);
  const order = pFirst ? [[p,e,pMove,true],[e,p,eMove,false]]
                       : [[e,p,eMove,false],[p,e,pMove,true]];

  for(const [a,d,m,isP] of order){
    if(a.hp<=0||d.hp<=0) continue;
    await applyMove(a,d,m,isP);
    if(a.hp<=0){ await knockout(a); return; }   // self-KO via confusion
    if(d.hp<=0){ await knockout(d); return; }
  }
  if(await endRound()) return;                   // burn/poison tick
  G.busy=false; rootMenu();
}
function effSpd(c){ return c.spd * statusSpeedMul(c); }   // Gen-1: paralysis ¼ Speed

// Gen-1: switching out clears stat stages + all volatile status.
function resetVolatile(c){ c.stages={atk:0,def:0}; c.volat={conf:0,flinch:false}; }
// Indices of bench party members that can still fight.
function benchAlive(){
  return G.partyMon.map((c,i)=>i).filter(i=>i!==G.pIndex && G.partyMon[i].hp>0);
}
function doSwitch(idx){
  resetVolatile(G.player);                          // leaving mon loses stages/volatile
  const out=G.player.sp.name;
  G.pIndex=idx; G.player=G.partyMon[idx]; G.player.enterT=1; cry(G.player.id);
  G.participated.add(idx);                          // shares EXP on a win
  log(`${out} geri döndü! Haydi, <b>${G.player.sp.name}</b>!`);
}
// Enemy's free retaliation (shared by item/run/voluntary-switch turns).
// Returns true if the battle flow was handed off (ended or a switch is pending).
async function enemyResponds(){
  const e=G.enemy, p=G.player, m=aiChoose(e,p);
  await applyMove(e,p,m,false);
  if(e.hp<=0){ await knockout(e); return true; }
  if(p.hp<=0){ await knockout(p); return true; }
  if(await endRound()) return true;
  return false;
}
function switchMenu(forced){
  clearMenu();
  const opts=benchAlive();
  for(const i of opts){
    const c=G.partyMon[i];
    const tag=c.status?` · ${ST[c.status]?ST[c.status].tag:""}`:"";
    btn(`${c.sp.name}`, `Sv ${c.level} · CP ${Math.ceil(c.hp)}/${c.maxHp}${tag}`, "",
        ()=>chooseSwitch(i, forced));
  }
  if(!forced){
    backBtn();
  }
}
async function chooseSwitch(idx, forced){
  if(G.over) return;
  sfx("select"); G.busy=true; lockMenu();
  if(G.player.hp<=0 && G.player.faintT>0) await fadeAway(G.player);   // the fallen one is called back
  doSwitch(idx);
  await sleep(820);
  if(forced){                                       // free: a fresh turn begins
    G.busy=false; rootMenu();
  } else {                                           // voluntary: costs the turn
    if(await enemyResponds()) return;
    G.busy=false; rootMenu();
  }
}

async function knockout(loser){
  await sleep(200);
  sfx("faint"); cry(loser.id,true);
  log(`${dName(loser)} bayıldı!`);
  await animFaint(loser);
  // the fight is decided: the last foe is down, or the last of the player's team — the winner celebrates
  if(loser===G.enemy ? G.fIndex>=G.foes.length-1 : !benchAlive().length) cheer(loser===G.enemy ? G.player : G.enemy);
  await sleep(900);
  if(loser===G.enemy){
    await grantExp(loser);                            // Gen-1: EXP is paid per fainted foe
    if(G.fIndex < G.foes.length-1){                   // trainer sends the next creature
      await fadeAway(loser);                          // (the fallen one is called back)
      G.fIndex++; G.enemy=G.foes[G.fIndex]; dexMark(G.enemy.id,1); G.enemy.enterT=1; cry(G.enemy.id);
      G.participated=new Set([G.pIndex]);
      log(`${G.trainer.name}, <b>${G.enemy.sp.name}</b> (Sv ${G.enemy.level}) gönderdi!`);
      await sleep(1000);
      G.busy=false; rootMenu();
    } else endBattle(true);
    return;
  }
  loser.hp=0; resetVolatile(loser);                  // our mon fainted
  if(benchAlive().length){                            // send out the next one
    log(`Sıradaki yaratığını seç!`);
    G.busy=true; switchMenu(true);
  } else {
    endBattle(false);                                 // whole party down → whiteout
  }
}

// Authentic Gen-1 escape formula (wild only): with current Speeds (paralysis
// applies) and the per-battle attempt count C,
//   A = playerSpeed mod 256,  B = (enemySpeed/4) mod 256,
//   F = floor(A*32 / B) + 30*C   → always flee if B==0 or F>255,
//   else flee if rand(0..255) < F.
async function tryRun(){
  if(G.busy||G.over) return;
  if(G.trainer){ sfx("error"); log("Eğitmen savaşından kaçamazsın!", true); return; }
  if(G.legend){ sfx("error"); log(`${G.enemy.sp.name} yolunu kesiyor; kaçamazsın!`, true); return; }
  sfx("select");
  G.busy=true; lockMenu();
  const e=G.enemy, p=G.player;
  G.runs=(G.runs||0)+1;
  const A = Math.floor(p.spd*statusSpeedMul(p)) & 255;
  const B = Math.floor(e.spd*statusSpeedMul(e)/4) & 255;
  const F = B===0 ? 256 : Math.floor(A*32 / B) + 30*G.runs;
  const ok = F>255 ? true : Math.floor(Math.random()*256) < F;
  if(ok){ G.over=true; endBattle(false,true); return; }   // away at once: nothing to read, nothing to press (see endBattle)
  log("Kaçamadın!");
  await sleep(900);
  const m=aiChoose(e,p);
  await applyMove(e,p,m,false);
  if(e.hp<=0){ await knockout(e); return; }     // enemy self-KO via confusion
  if(p.hp<=0){ await knockout(p); return; }
  if(await endRound()) return;
  G.busy=false; rootMenu();
}

// Gen-1 EXP gain: floor( baseExpYield * defeatedLevel / 7 / participants ),
// ×1.5 against a trainer, then level up through the medium-fast curve
// (total EXP for level n = n^3).
function awardExp(p, e, parts, mult){
  const gained = Math.floor(baseExpYield(e.sp.base) * e.level / 7 / Math.max(1, parts||1) * (mult||1));
  p.exp += gained;
  let from = p.level;
  while(p.level < 100 && p.exp >= xpForLevel(p.level+1)){
    p.level++;
    const s = calcStats(p.sp.base, p.dv, p.level);   // recompute with same DVs
    const hpGain = s.maxHp - p.maxHp;                 // Gen-1: current HP rises too
    p.maxHp=s.maxHp; p.hp+=hpGain; p.dispHp=p.hp;
    p.atk=s.atk; p.def=s.def; p.spd=s.spd;
  }
  p.expCur=xpForLevel(p.level); p.expNext=xpForLevel(p.level+1);
  return { gained, leveled: p.level>from, from, to:p.level };
}
// Pay out EXP for one fainted foe to every non-fainted creature that faced it.
async function grantExp(foe){
  const parts=[...G.participated].filter(i=>G.partyMon[i] && G.partyMon[i].hp>0);
  const n=Math.max(1, parts.length);
  for(const i of parts){
    const mon=G.partyMon[i], r=awardExp(mon, foe, n, G.trainer?1.5:1);
    G.sum.gain[i]=(G.sum.gain[i]||0)+r.gained;
    log(`${mon.sp.name} ${r.gained} TP kazandı!`); await sleep(760);
    if(r.leveled){
      sfx("level");
      log(`⭐ ${mon.sp.name} <b>Sv ${r.to}</b> oldu!`); await sleep(950);
      for(let L=r.from+1; L<=r.to; L++)                 // every level passed can teach something
        for(const mid of movesLearnedAt(mon.id, L))
          if(await teachMove(mon, mon.sp.name, mid, async t=>{ log(t); await sleep(1050); }))
            (G.sum.learned[i]=G.sum.learned[i]||[]).push(MOVES[mid].name);
    }
  }
}

/* Start a battle. `foes` = combatants (one for a wild fight); `trainer` = a
   TRAINERS entry or null. Trainer fights: no running, no catching, ×1.5 EXP,
   prize money; `trainer.soft` means a loss doesn't send you back to the healer.
   `opts.legend`: a legendary fight — wild rules (it can be caught), but no
   running, its own music, and a loss costs nothing (`opts.lose`: the text then).
   `opts.fished`: an ordinary wild fight that started on a fishing line (yan.js). */
function beginBattle(foes, trainer, opts){
  // Build a combatant for every party member; the lead that can fight goes out.
  G.partyMon = G.party.map(id=>makeCombatant(id, G.roster[id]));
  if(G.partyMon.every(c=>c.hp<=0))                  // corrupt-save safety: revive
    G.partyMon.forEach(c=>{ c.hp=c.maxHp; c.dispHp=c.maxHp; c.status=null; });
  G.pIndex = Math.max(0, G.partyMon.findIndex(c=>c.hp>0));
  G.player = G.partyMon[G.pIndex];
  G.participated = new Set([G.pIndex]);              // for the Gen-1 EXP split
  G.trainer=trainer||null; G.foes=foes; G.fIndex=0; G.enemy=foes[0];
  G.legend=!trainer && !!(opts && opts.legend);
  G.legendLose=(opts && opts.lose) || null;           // the result text if this legendary fight is lost
  dexMark(G.enemy.id,1);                             // seen → the journal
  G.enemy.enterT=1; G.player.enterT=1; FX.length=0;
  // For the result screen: EXP gained and moves learned per party slot, and
  // where each creature stood when the fight began (level + EXP → its bar).
  G.sum={gain:{}, learned:{}, start:G.partyMon.map(c=>({level:c.level, exp:c.exp}))};
  G.busy=false; G.over=false; G.runs=0;
  FLOATERS.length=0; HITSTOP=0; SHAKE.t=0; PARTS.length=0;  // no leftover juice/VFX
  show("battle");
  const note=WEATHER_NOTE[battleClim().weather];
  log((trainer
    ? `<b>${trainer.cls} ${trainer.name}</b> savaş istiyor! ${G.enemy.sp.name} (Sv ${G.enemy.level}) çıktı. Hadi, ${G.player.sp.name}!`
    : G.legend
    ? `<b>${G.enemy.sp.name}</b> (Sv ${G.enemy.level}) uyandı! Hadi, ${G.player.sp.name}!`
    : (opts && opts.fished)
    ? `Oltanın ucunda vahşi bir <b>${G.enemy.sp.name}</b> (Sv ${G.enemy.level}) çırpınıyor! Hadi, ${G.player.sp.name}!`
    : `Uzun otlardan vahşi <b>${G.enemy.sp.name}</b> (Sv ${G.enemy.level}) çıktı! Hadi, ${G.player.sp.name}!`)
    + (note ? ` <span class="sys">${note}</span>` : ""));
  setTimeout(rootMenu, 300);
  setTimeout(()=>{ if(G.screen==="battle" && G.enemy) cry(G.enemy.id); }, 430);   // its voice as it appears
}
// → Promise<{won,caught}>: resolves once the player is back in the world, so story
// scripts can simply `await` a fight.
function trainerBattle(tr){
  if(!G.party.length) return Promise.resolve({won:false, caught:false});   // nobody to send out: no fight (trainerTalk says so first)
  const team = typeof tr.party==="function" ? tr.party() : tr.party;   // [[speciesId, level], …]
  return new Promise(res=>{
    G.battleDone=res;
    sfx("encounter");
    flashTo(()=>beginBattle(team.map(([id,lvl])=>makeCombatant(id,{level:lvl})), tr));
  });
}

/* ---------- result screen ----------
   One row per creature that earned EXP (picture, level, EXP bar that fills from
   where it stood to where it stands), then what the fight paid as chips.
   buildResult() fills the DOM; playResult() runs the bars once it is on screen. */
function expPct(level, exp){
  if(level>=100) return 100;
  const a=xpForLevel(level), z=xpForLevel(level+1);
  return Math.max(0, Math.min(100, (exp-a)/(z-a)*100));
}
function resultRow(i){
  const c=G.partyMon[i], s=G.sum.start[i], up=c.level>s.level, learned=G.sum.learned[i]||[];
  const row=document.createElement("div"); row.className="res-row"+(up?" up":"");
  const cv=previewCanvas(46,42);
  withCtx(cv.getContext("2d"), ()=>drawCreature(c.id, 23, 23, 0.4/(c.sp.size||1), 1, up?"happy":"still"));
  const main=document.createElement("div"); main.className="res-main";
  const left = c.level>=100 ? "En yüksek seviyede"
             : `Sonraki seviyeye <b>${xpForLevel(c.level+1)-c.exp} TP</b>`;
  main.innerHTML =
    `<div class="res-top"><span class="nm">${c.sp.name}</span>`+
      `<span class="lv">${up ? `Sv ${s.level} → <b>Sv ${c.level}</b>` : `Sv ${c.level}`}</span>`+
      `<span class="tp">+${G.sum.gain[i]} TP</span></div>`+
    `<div class="res-bar"><i style="width:${expPct(s.level,s.exp).toFixed(1)}%"></i></div>`+
    `<div class="res-sub">${up ? `<span class="up">${icon("star")} Seviye atladı!</span>` : left}`+
      (learned.length ? ` <span class="mv">Yeni hamle: ${learned.join(", ")}</span>` : "")+`</div>`;
  const bar=main.querySelector(".res-bar i");
  bar.dataset.to=expPct(c.level,c.exp).toFixed(1); bar.dataset.up=up?"1":"";
  row.append(cv, main);
  return row;
}
function resultChip(html){ const s=document.createElement("span"); s.className="res-chip"; s.innerHTML=html; return s; }
// r = {title, icon, text, rows:[party slots], loot:[html], mon:{id,level,tags,moves}}
function buildResult(r){
  const t=$("#result-title"); t.textContent=r.title; if(r.icon) t.insertAdjacentHTML("beforeend", icon(r.icon));
  $("#result-text").textContent=r.text;
  const mon=$("#result-mon"), rows=$("#result-rows"), loot=$("#result-loot");
  mon.innerHTML=""; rows.innerHTML=""; loot.innerHTML="";
  if(r.mon){
    const sp=SPECIES[r.mon.id], cv=previewCanvas(96,84);
    withCtx(cv.getContext("2d"), ()=>drawCreature(r.mon.id,48,45,0.8/(sp.size||1),1,"still"));
    const d=document.createElement("div");
    d.innerHTML=`<div class="nm">${sp.name} <span class="lv">Sv ${r.mon.level}</span></div>`+
                `<div class="ty">${sp.types.join(" / ")}</div>`+
                r.mon.tags.map(x=>`<span class="res-chip">${x}</span>`).join("")+
                (r.mon.moves ? `<div class="mvs"><span class="lb">Hamleleri:</span> ${r.mon.moves.map(m=>`<span>${MOVES[m].name}</span>`).join(" · ")}</div>` : "");
    mon.append(cv,d);
  }
  for(const i of r.rows||[]) rows.appendChild(resultRow(i));
  for(const x of r.loot||[]) loot.appendChild(resultChip(x));
  mon.classList.toggle("hidden", !r.mon);
  rows.classList.toggle("hidden", !rows.children.length);
  loot.classList.toggle("hidden", !loot.children.length);
  $("#result-panel").classList.toggle("two", rows.children.length>3);   // 4–6 rows: two columns
}
// Fill the EXP bars: straight to the new mark, or to the end, back to empty and on
// (a level gained). The numbers beside them are already final, so nothing is lost
// if the player presses on before the bars finish.
function playResult(){
  for(const bar of document.querySelectorAll("#result-rows .res-bar i")){
    const to=bar.dataset.to+"%";
    if(!bar.dataset.up){ bar.style.width=to; continue; }
    bar.style.width="100%";
    setTimeout(()=>{
      bar.classList.add("snap"); bar.style.width="0%"; void bar.offsetWidth;   // jump back without a transition
      bar.classList.remove("snap"); bar.style.width=to;
      bar.closest(".res-row").classList.add("pop");
    }, 620);
  }
}

// dup = {had, newer}: a creature of this species was yours already (its level; did the newcomer take its place?)
function endBattle(playerWon, ran, caught, joined, fresh, dup){
  G.over=true;
  const tr=G.trainer;
  const lost = !ran && !playerWon && !caught;       // whole party fainted
  const lg=G.legend;
  const whiteout = lost && !(tr && tr.soft) && !lg; // back to the healer
  const res={ title:"", icon:null, text:"", loot:[], mon:null,
              rows:Object.keys(G.sum.gain).map(Number).filter(i=>G.partyMon[i]).sort((a,b)=>a-b) };
  if(caught){
    const sp=SPECIES[caught], got=G.enemy.level, sv=n=>"Sv\u00a0"+n;      // "Sv 13" never breaks across two lines
    res.title="Yakalandı!"; res.icon="kup";
    // Two of a kind: say WHICH one stays, with both levels (user, v3.9.12 — "güçlü olan seninle
    // kalıyor" alone left them asking what the one they now had knew).
    res.text = dup
      ? ( dup.newer    ? `Yeni ${sp.name} daha güçlü (${sv(got)}); o seninle kalıyor. Eski yoldaşın (${sv(dup.had)}) doğaya döndü.`
        : dup.had>got  ? `Sendeki ${sp.name} daha güçlü (${sv(dup.had)}); o seninle kalıyor. Yakaladığın (${sv(got)}) doğaya döndü.`
                       : `İkisi de aynı seviyede (${sv(got)}); eski yoldaşın seninle kalıyor. Yakaladığın doğaya döndü.` )
      : joined ? `${sp.name} bir küpe girdi ve takımına katıldı!`
      : `Takım dolu olduğu için kutuna gönderildi. "Yaratıklarım" ekranından takıma alabilirsin.`;
    const tags=[];
    if(fresh) tags.push(`${icon("book")} Deftere yazıldı`);
    if(dup) tags.push(dup.newer ? `${icon("swap")} Yenisi kaldı` : `${icon("star")} Eskisi kaldı`);
    tags.push(G.party.includes(caught) ? `${icon("team")} Takımda` : `${icon("bag")} Kutuda`);
    res.mon={id:caught, tags};                       // its level and moves: filled in below, once the roster is final
  } else if(playerWon){
    res.title="Zafer!"; res.icon="trophy";
    res.text = tr ? `${tr.cls} ${tr.name} yenildi!` : lg ? `${G.enemy.sp.name} yatıştı.` : `Vahşi ${G.enemy.sp.name} yenildi!`;
    const gold = tr ? (tr.money||0) : 10 + 8*G.enemy.level + Math.floor(Math.random()*9);
    if(gold){ G.money+=gold; res.loot.push(`${icon("coin")} <b>+${gold}</b> altın <small>toplam ${G.money}</small>`); }
    if(!tr && Math.random()<0.30){
      G.bag.kup=(G.bag.kup||0)+1;
      res.loot.push(`${icon("kup")} <b>+1</b> Kayısı Küpü <small>yerde buldun</small>`);
    }
  } else if(whiteout){
    res.title="Yenildin…";
    res.text = `Tüm takımın bayıldı! Gözünü ${G.flags.rsp ? "kayıt taşının" : "şifacının"} yanında açtın; takımın iyileşmiş.`;
  } else if(!ran){
    res.title="Yenildin…";
    res.text = lg ? (G.legendLose || `${G.enemy.sp.name} çok güçlüydü. Zeliha Nine takımını toparladı; hazır olunca yeniden dene.`)
        : tr.loseText || `${tr.name} bu sefer daha iyiydi. Takımın dinlenip toparlandı.`;
  }
  G.resultMus = ran ? null : (playerWon||caught) ? "victory" : "defeat";

  // Persist EVERY party member's progress + HP/status. A loss = Gen-1: wake up
  // fully healed (hp:undefined → restored at full, st:null).
  G.partyMon.forEach((c,i)=>{
    const id=G.party[i]; if(!id) return;
    // The newcomer took this one's place (throwJar): writing the fighter back would undo that. Until
    // v3.9.12 it did — with the species in the party the old one always stayed, whatever the screen said.
    if(dup && dup.newer && id===caught) return;
    G.roster[id] = {
      level:c.level, exp:c.exp, dv:c.dv, moves:c.moveIds,
      hp: lost ? undefined : c.hp,
      st: lost ? null : (c.hp<=0 ? null : c.status),
      last: c.lastMove||undefined                    // the repeat button remembers it in the next fight
    };
  });
  if(res.mon){                                        // the card shows the one that stays, and what it knows
    const r=G.roster[caught];
    res.mon.level=r.level;
    res.mon.moves = Array.isArray(r.moves) && r.moves.length ? r.moves : defaultMoves(caught, r.level);
  }
  saveGame();

  const leave=()=>{                                   // back to the world
    const done=G.battleDone; G.battleDone=null; G.trainer=null; G.legend=false;
    if(whiteout) enterWorld(true); else resumeWorld();
    // anyone who reached their level evolves now; then the story script (if any) continues
    runEvolutions().then(()=>{ if(done) done({won:!!playerWon, caught:!!caught}); });
  };
  // Ran away: there is nothing to tell — no "you got away" line, no result screen, no button
  // to press. The iris closes on the fight and opens on the walk (user, v3.9.4).
  if(ran){ flashTo(leave); return; }

  buildResult(res);

  const again=$("#btn-again");
  again.textContent = whiteout ? (G.flags.rsp ? "Kayıt taşına dön →" : "Şifacıya dön →") : "Devam et →";
  again.disabled=true;                               // a key still held from the fight must not skip the screen
  again.onclick = ()=>{ again.onclick=null; leave(); };
  setTimeout(()=>{
    show("result");
    setTimeout(playResult, 180);
    setTimeout(()=>{ again.disabled=false; }, 420);
  }, 700);
}
