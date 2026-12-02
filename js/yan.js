"use strict";
/* ============================================================
   yan — the side systems of v2.6. Neither gates the story.
   · The player's apricot garden in Battalgazi: plant a sapling in
     one of four beds (T_OCAK), water it, pick the fruit, dry it on
     the trays (T_SERGI), then feed the dried apricots to the team
     or sell them at any shop.
   · Fishing: face water with the rod and press A; when the float
     dips, press again → a Su creature (Alapul and its evolved form
     only ever come up on a line), now and then something else.
   State: G.garden (core.js / save.js). Every time in it is in
   G.play seconds, so nothing grows while the game is closed.
   Flags: g_fidan (Dursun has handed the garden over), f_n (casts
   made so far, for the first hints).
   ============================================================ */

/* ============================================================
   THE GARDEN
   A bed is null (empty) or {t, w, n}: t = when the fruit is ripe,
   w = watered this round, n = harvests so far (0 → still a sapling).
   The tree stays: after a harvest it simply fruits again.
   ============================================================ */
const GROW=300, WATER=90, DRY=150, RACK_MAX=12;      // seconds of play; trays hold a dozen
const PLOTS=[[17,10],[18,10],[19,10],[20,10]].map(([x,y])=>[x*2,y*2+1]);   // the beds in Battalgazi: design tiles (world.js buildBahce) → world tiles
const plotIx=(x,y)=>PLOTS.findIndex(p=>p[0]===x && p[1]===y);
// 0 empty · 1 growing (sapling, or leaves only) · 2 in blossom · 3 fruit on the branch
function plotStage(p){ if(!p) return 0; const left=p.t-G.play; return left<=0 ? 3 : left<=GROW/2 ? 2 : 1; }
const inAbout=s=>{ const m=Math.ceil(s/60); return m<=1 ? "bir dakikaya kalmaz" : `yaklaşık ${m} dakika sonra`; };
const cap=s=>s[0].toUpperCase()+s.slice(1);
// a few specks rising from a tile (world space)
function puff(x,y,col,n){
  for(let i=0;i<n;i++) spawnPart({world:true, x:x*TILE+TILE/2+(Math.random()*20-10), y:y*TILE+TILE-12-Math.random()*14,
    vx:Math.random()*30-15, vy:-(20+Math.random()*30), grav:70, r:1.8+Math.random()*1.6, life:0.5+Math.random()*0.25, col, a0:0.9});
}
async function plotTalk(x,y){
  const i=AREA==="bahce" ? plotIx(x,y) : -1; if(i<0) return;
  const g=G.garden, p=g.plots[i];
  if(!p){
    if(!(G.bag.fidan>0)){
      await say(flag("g_fidan") ? "Boş bir ocak. Dikecek fidanın kalmamış; Bakkal Rıza'da bulunur."
                                : "Boş bir ocak; biri fidan dikmek için kazmış. Bahçıvan Dursun bilir.");
      return;
    }
    if(await ask("Boş bir ocak. Kayısı fidanını buraya diker misin?", ["Dik","Vazgeç"], {cancel:1})!==0) return;
    G.bag.fidan--; g.plots[i]={t:G.play+GROW, w:0, n:0};
    sfx("plant"); puff(x,y,"#86603c",8); saveGame();
    await say("Fidanı diktin, toprağını bastırdın. Meyveye durması birkaç dakika sürer; sularsan daha çabuk olur.");
    return;
  }
  const left=p.t-G.play, what=p.n ? "Ağaç" : "Fidan";
  if(left<=0){
    const n=3+(flag("ending") ? 1 : 0);              // the seal is back: the orchards are generous
    give("kayisi",n); p.n++; p.t=G.play+GROW; p.w=0;
    sfx("caught"); puff(x,y,"#f3a23a",10); saveGame();
    await say(`Dallar yüklü! ${n} Yaş Kayısı topladın. Sergide kurutabilir ya da olduğu gibi yedirebilirsin.`);
    return;
  }
  if(p.w){ await say(`${what} sulanmış, keyfi yerinde. ${cap(inAbout(left))} meyve verir.`); return; }
  if(await ask(`${what} büyüyor; ${inAbout(left)} meyve verir. Çeşmeden su taşıyıp sular mısın?`, ["Sula","Bırak"], {cancel:1})!==0) return;
  p.w=1; p.t-=WATER; sfx("water"); puff(x,y,"#7fd0ff",8); saveGame();
  await say("Dibine su verdin. Yaprakları canlandı; daha çabuk olgunlaşacak.");
}
async function sergiTalk(){
  const r=G.garden.rack, have=G.bag.kayisi||0;
  if(r.n>0){
    const left=r.t-G.play;
    if(left>0){ await say(`Sergideki ${r.n} kayısı güneşte kuruyor. ${cap(inAbout(left))} hazır olur.`); return; }
    const n=r.n; give("kuru",n); r.n=0; sfx("caught"); saveGame();
    await say(`Kayısılar kurumuş! ${n} Gün Kurusu topladın. Yaratıklarına yedir ya da bir bakkala sat.`);
    return;
  }
  if(!have){ await say("Kayısı sergisi. Yaş kayısılar burada güneşte kuruyup gün kurusu olur."); return; }
  const n=Math.min(RACK_MAX,have);
  if(await ask(`Elindeki ${n} Yaş Kayısı'yı sergiye serer misin?`, ["Ser","Vazgeç"], {cancel:1})!==0) return;
  G.bag.kayisi-=n; r.n=n; r.t=G.play+DRY; sfx("select"); saveGame();
  await say(`${n} kayısıyı ikiye bölüp sergiye dizdin. Kuruması birkaç dakika sürer.`);
}
TILE_TALK[T_OCAK]=plotTalk;
TILE_TALK[T_SERGI]=sergiTalk;

// a bed and whatever stands in it (scenery.js drawProp calls this, sorted with the other tall things)
function drawPlot(sx,sy,gx,gy){
  const cx=sx+TILE/2, by=sy+TILE-8;
  ctx.fillStyle="rgba(0,0,0,.16)"; ctx.beginPath(); ctx.ellipse(cx,by+2,17,7.5,0,0,7); ctx.fill();
  ctx.fillStyle="#6e4c30"; ctx.beginPath(); ctx.ellipse(cx,by,16,7,0,0,7); ctx.fill();          // turned earth
  ctx.fillStyle="#86603c"; ctx.beginPath(); ctx.ellipse(cx,by-1,12,4.6,0,0,7); ctx.fill();
  const i=AREA==="bahce" ? plotIx(gx,gy) : -1, p=i<0 ? null : G.garden.plots[i];
  if(!p){ ctx.fillStyle="rgba(0,0,0,.24)"; ctx.beginPath(); ctx.ellipse(cx,by-1,5,2,0,0,7); ctx.fill(); return; }   // the hole waits
  const st=plotStage(p), sway=Math.sin(CLOCK*1.2+gx*1.7)*1.1;
  if(p.w && st<3){ ctx.fillStyle="rgba(40,26,14,.45)"; ctx.beginPath(); ctx.ellipse(cx,by-1,12,4.6,0,0,7); ctx.fill(); }   // wet soil
  if(!p.n && st===1){                                  // a sapling tied to its stake
    ctx.fillStyle="#8a6a3a"; ctx.fillRect(cx+4,by-22,2,22);
    ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=2.5; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(cx,by-1); ctx.quadraticCurveTo(cx-2,by-10,cx+sway,by-20); ctx.stroke();
    ctx.fillStyle="#4f9a45";
    for(const [dx,dy,a] of [[-5,-13,-0.6],[5,-17,0.6],[0,-23,0]]){ ctx.beginPath(); ctx.ellipse(cx+dx+sway*0.6,by+dy,5,2.6,a,0,7); ctx.fill(); }
    return;
  }
  const k=p.n ? 1 : 0.78;                              // the first crop comes from a young tree
  ctx.fillStyle="#6b4a2a"; ctx.fillRect(cx-3*k,by-16*k,6*k,16*k);
  ctx.fillStyle="#2f6b34";
  for(const [dx,dy,r] of [[-9,-24,11],[9,-23,11],[0,-33,13]]){ ctx.beginPath(); ctx.arc(cx+dx*k+sway*(dy<-30?1:0.5),by+dy*k,r*k,0,7); ctx.fill(); }
  ctx.fillStyle="#3a8040"; ctx.beginPath(); ctx.arc(cx-4*k+sway,by-35*k,7.5*k,0,7); ctx.fill();
  const dots=[[-12,-24],[-4,-19],[6,-21],[12,-28],[2,-37],[-7,-33],[9,-36],[-1,-28]];
  if(st===2) dots.forEach(([dx,dy],j)=>{ ctx.fillStyle=j%2 ? "#ffc4d9" : "#fff3f8";
    ctx.beginPath(); ctx.arc(cx+dx*k+sway*0.5,by+dy*k,2.6*k,0,7); ctx.fill(); });
  else if(st===3){
    ctx.fillStyle="#f3a23a";
    for(const [dx,dy] of dots){ ctx.beginPath(); ctx.arc(cx+dx*k+sway*0.5,by+dy*k,3*k,0,7); ctx.fill(); }
    ctx.fillStyle="rgba(255,255,255,.5)";
    for(const [dx,dy] of dots){ ctx.beginPath(); ctx.arc(cx+dx*k+sway*0.5-0.9,by+dy*k-0.9,0.9,0,7); ctx.fill(); }
  }
}

/* ---------- selling what the garden gives (any shop) ---------- */
const SELLABLE=["kuru","kayisi"];
async function sellTalk(who){
  for(;;){
    const ids=SELLABLE.filter(id=>G.bag[id]>0);
    if(!ids.length){ await say({who, text:"Satacak başka bir şeyin kalmamış. Bereketli olsun!"}); return; }
    const i=await ask({who, text:"Ne getirdin bakalım?"},
      [...ids.map(id=>`${ITEMS[id].name} × ${G.bag[id]} · tanesi ${ITEMS[id].sell}`), "Yeter"], {cancel:ids.length});
    if(i===undefined || i>=ids.length) return;
    const id=ids[i], it=ITEMS[id], all=G.bag[id], half=Math.floor(all/2);
    const opts=half>0 ? [`Hepsini sat (${all*it.sell})`, `Yarısını sat (${half*it.sell})`, "Vazgeç"] : [`Sat (${all*it.sell})`, "Vazgeç"];
    const c=await ask({who, text:`${it.name}: elinde ${all} tane var, tanesine ${it.sell} altın veririm.`}, opts, {cancel:opts.length-1});
    if(c===undefined || c===opts.length-1) continue;
    const n = c===0 ? all : half;
    G.bag[id]-=n; G.money+=n*it.sell; sfx("buy"); updateWorldHud(); saveGame();
    await say({who, text:`${n} ${it.name} aldım, ${n*it.sell} altın senin. Hayırlı olsun!`});
  }
}

/* ---------- Bahçıvan Dursun hands the garden over (before his Dutkuş errand) ---------- */
{ const d=NPCS.bahce.find(n=>n.id==="dursun"), errand=d.talk;
  d.talk=async n=>{
    if(!G.party.length || flag("g_fidan")) return errand(n);
    setFlag("g_fidan");
    await say(whoSays("Bahçıvan Dursun", [
      "{ad}, yola çıkıyormuşsun. Gitmeden bir işin ucundan tutsan?",
      "Çeşmenin doğusunda, çitin arasında dört boş ocak var. Orası artık senin bahçen. Al, iki kayısı fidanı.",
      "Fidanı ocağa dik, çeşmeden sula. Meyveye durunca topla, Zeliha Nine'nin evinin yanındaki sergide kurut.",
      "Gün kurusu yaratığına ilaçtır, bakkala götürürsen paradır. Daha fazla fidanı Bakkal Rıza satıyor." ]));
    give("fidan",2); sfx("caught"); saveGame();          // the saplings come up on a card as the talk ends
  }; }

/* ============================================================
   FISHING
   ============================================================ */
// what bites where (weights and level bands like AREAS[..].enc)
const FISH_TBL={
  bahce: [ {id:"alapul",w:5,lo:3,hi:5},   {id:"tohmakan",w:3,lo:3,hi:5} ],
  kanyon:[ {id:"alapul",w:5,lo:6,hi:9},   {id:"tohmakan",w:2,lo:6,hi:9},   {id:"sazkeler",w:2,lo:6,hi:9} ],
  gunes: [ {id:"alapul",w:5,lo:14,hi:16}, {id:"sazkeler",w:3,lo:13,hi:16} ],
  kar:   [ {id:"alapul",w:5,lo:14,hi:17}, {id:"tohmakan",w:3,lo:14,hi:17} ],
  yagmur:[ {id:"alapul",w:4,lo:18,hi:19}, {id:"golaga",w:2,lo:20,hi:22},   {id:"yagkurba",w:3,lo:18,hi:21} ],
};
const FISH={ on:false, phase:"", t:0, bite:0, x:0, y:0, res:null };   // phase: wait → bite → done
function rollFish(){
  const tbl=FISH_TBL[AREA]; let tot=0; for(const e of tbl) tot+=e.w;
  let r=Math.random()*tot, pick=tbl[0];
  for(const e of tbl){ if((r-=e.w)<=0){ pick=e; break; } }
  return { id:pick.id, lvl:postLv(pick.lo+Math.floor(Math.random()*(pick.hi-pick.lo+1))) };
}
const KEY_A=()=>TOUCH ? "A" : "Boşluk";
async function fishTalk(x,y){
  if(!(G.bag.olta>0)){ await say("Suda bir şeyler kıpırdıyor. Oltan olsaydı şansını denerdin; Tohma'daki balıkçıya sor."); return; }
  if(!FISH_TBL[AREA]){ await say("Burada oltaya gelecek bir şey yok gibi."); return; }
  if(!partyAlive().length){ await say("Yaratıkların ayakta değil. Önce bir şifahaneye uğra."); return; }
  G.flags.f_n=(G.flags.f_n||0)+1;
  if(G.flags.f_n<=3) toast(`Şamandıra batınca ${KEY_A()}!`);
  Object.assign(FISH,{ on:true, phase:"wait", t:0, x, y, bite:1.3+Math.random()*2.8 });
  sfx("splash"); puff(x,y-0.3,"#bfe8ff",6);
  const r=await new Promise(res=>{ FISH.res=res; });
  FISH.on=false;
  if(r==="early"){ sfx("cancel"); await say("Erken çektin; şamandıra daha batmamıştı."); return; }
  if(r==="late"){ sfx("cancel"); await say("Geç kaldın; yemi alıp kaçtı."); return; }
  const luck=Math.random();
  if(luck<0.08){ give("kup",1); sfx("caught"); await say("Oltaya bir Kayısı Küpü takıldı! Biri suya düşürmüş olmalı."); return; }
  if(luck<0.14){ await say("Oltaya eski bir çarık takıldı. Suya geri bıraktın."); return; }
  const f=rollFish();
  G.world.lock=true; sfx("encounter");
  flashTo(()=>beginBattle([makeCombatant(f.id,{level:f.lvl})], null, {fished:true}));
}
TILE_TALK[T_WATER]=fishTalk;
function fishEnd(r){ const f=FISH.res; FISH.res=null; FISH.phase="done"; if(f) f(r); }
// A / Boşluk while the line is out (world.js interact)
function fishPress(){
  if(!FISH.res) return;
  if(FISH.phase==="wait" && FISH.t<0.35) return;       // the press that cast the line
  fishEnd(FISH.phase==="bite" ? "hit" : "early");
}
function updateFish(dt){                               // world.js updateWorld
  if(!FISH.on || !FISH.res) return;
  FISH.t+=dt;
  if(FISH.phase==="wait" && FISH.t>=FISH.bite){ FISH.phase="bite"; FISH.t=0; sfx("bite"); puff(FISH.x,FISH.y-0.3,"#ffffff",7); }
  else if(FISH.phase==="bite" && FISH.t>=0.9) fishEnd("late");
}
function drawFish(camX,camY){                          // scenery.js drawWorld
  if(!FISH.on) return;
  const w=G.world, [dx,dy]=DIRV[w.dir], bite=FISH.phase==="bite";
  const bx=FISH.x*TILE+TILE/2-camX, by=FISH.y*TILE+TILE/2-camY+(bite ? 3+Math.sin(CLOCK*32)*2 : Math.sin(CLOCK*3)*1.4);
  const px=w.px+TILE/2-camX, py=w.py+TILE-22-camY;
  const tx=px+dx*20+(dy?9:0), ty=py-16+(dy>0?12:0);    // the tip of the rod
  ctx.save(); ctx.lineCap="round";
  ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(px+dx*7+(dy?8:0),py+2); ctx.lineTo(tx,ty); ctx.stroke();
  ctx.strokeStyle="rgba(255,255,255,.75)"; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(tx,ty); ctx.quadraticCurveTo((tx+bx)/2,Math.max(ty,by)+6,bx,by-3); ctx.stroke();
  const ring=((CLOCK*(bite?3:0.7))%1);
  ctx.strokeStyle=`rgba(255,255,255,${(bite?0.8:0.4)*(1-ring)})`; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.ellipse(bx,FISH.y*TILE+TILE/2-camY+4,5+ring*12,(5+ring*12)*0.45,0,0,7); ctx.stroke();
  ctx.fillStyle="#f4f1e8"; ctx.beginPath(); ctx.arc(bx,by,4,0,7); ctx.fill();                  // the float
  ctx.fillStyle="#e0532f"; ctx.beginPath(); ctx.arc(bx,by,4,Math.PI,0); ctx.fill();
  if(bite){                                            // "!" over your head
    ctx.fillStyle="#fff"; roundRect(px-7,w.py-camY-22,14,18,4); ctx.fill();
    ctx.fillStyle="#d8342a"; ctx.font="bold 15px 'Segoe UI',system-ui,sans-serif"; ctx.textAlign="center";
    ctx.fillText("!", px, w.py-camY-8);
  }
  ctx.restore();
}

/* ---------- the rod: Balıkçı Sami parts with his spare once he is beaten ---------- */
async function giveRod(){
  await say(whoSays("Sami", [
    "Madem yaratığımı yendin, belki balığı da benden iyi tutarsın. Al şu yedek oltamı.",
    `Suyun kenarında dur, suya dön ve ${TOUCH ? "A'ya" : "Boşluk'a"} bas. Şamandıra batınca hemen bir daha bas; erken de çeksen kaçar, geç de.`,
    "Tohma'da, göletlerde, Beydağı'nın buzunda bile tutulur. Alapul yalnızca oltaya gelir; otlarda arama." ]));
  give("olta",1); sfx("caught"); saveGame();              // the rod comes up on a card as the talk ends
}
TRAINERS.balikci.onWin=giveRod;
{ const s=NPCS.kanyon.find(n=>n.id==="sami"), chat=s.talk;      // a save that beat him before v2.6 gets it on the next visit
  s.talk=async n=>{ if(flag("t_balikci") && !(G.bag.olta>0)){ await giveRod(); return; } return chat(n); }; }
