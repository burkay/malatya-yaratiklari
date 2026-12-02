"use strict";
/* ============================================================
   olay — what the big villages of v3.1 added:
   · save stones (T_KAYIT, beside every healer's house)
   · things lying on the ground that you pick up by walking over
     them (PICKUPS)
   · an event in each of the four later guardian villages that
     has to be seen through before the guardian will test you
   · one rewarded errand per village
   · decorate(): trees, flowers and a few more houses on the open
     grass of the doubled maps
   Every tile position in this file is in WORLD tiles (48×32).

   Flags: kaya_gorev / kaya_ok · alaz_gorev / koz / alaz_ok ·
   yaprak_gorev / rg1 rg2 rg3 / yaprak_ok · eren_gorev / cemre /
   eren_ok · t_kazici1 t_kazici2 t_masa · errands: q_azik q_bozkurt
   q_alapul q_sapka (+ _a asked, _b found) q_kartilki q_can (+ _a, _b)
   · rsp: [x,y] of the save stone used last · kayit_ilk: explained
   ============================================================ */

/* ---------- save stones ---------- */
async function saveStoneTalk(){
  G.flags.respawn=AREA; G.flags.rsp=[G.world.tx,G.world.ty];
  saveGame(); sfx("confirm"); toast("Kaydedildi");
  const lines=[`Yolculuğun kayıt taşına işlendi. (Kayıt ${G.slot} · ${fmtPlay(G.play)})`];
  if(!flag("kayit_ilk")){
    G.flags.kayit_ilk=true;
    lines.push("Oyun zaten her adımda kendiliğinden kaydeder. Kayıt taşı ayrıca, yenilirsen nerede uyanacağını belirler: en son dokunduğun taşın ya da uğradığın şifacının yanında.");
  } else lines.push("Yenilirsen burada uyanırsın.");
  await say(lines);
}
TILE_TALK[T_KAYIT]=saveStoneTalk;

/* ---------- small helpers ---------- */
// → Promise<{won,caught}>: an ordinary wild fight that a script waits for
function wildFight(id,lvl){
  return new Promise(res=>{
    G.battleDone=res; sfx("encounter");
    flashTo(()=>beginBattle([makeCombatant(id,{level:lvl})], null));
  });
}
// put something in front of what a villager already says: fn() → true when it has done all the talking
function wrapTalk(area,id,fn){
  const n=(NPCS[area]||[]).find(x=>x.id===id); if(!n) return;
  const chat=n.talk;
  n.talk=async o=>{ if(await fn()) return; return chat(o); };
}

/* ============================================================
   PICKUPS — lying on the ground until their flag is set
   {x,y, kind, flag, show?()}
   Walking onto one shows it on the "you got something" card (ui.js gotCard), headed
   "Görev eşyası", with whom to take it to — not as lines in the dialogue box, which read
   as talk (user, v3.9.8).  PICKUP_KIND: the card's icon (fx.js), name and that hint.
   ============================================================ */
const PICKUPS={
  ruzgar:[
    {x:4,  y:10, kind:"gul", flag:"rg1"},
    {x:44, y:10, kind:"gul", flag:"rg2"},
    {x:24, y:24, kind:"gul", flag:"rg3"},
    {x:44, y:23, kind:"sapka", flag:"q_sapka_b", show:()=>flag("q_sapka_a")},
  ],
  yagmur:[
    {x:44, y:24, kind:"can", flag:"q_can_b", show:()=>flag("q_can_a")},
  ],
};
const PICKUP_KIND={
  gul:  {ic:"q_gul",   name:"Rüzgâr Gülü",  to:"Yaprak'a götür"},
  sapka:{ic:"q_sapka", name:"Hasır Şapka",  to:"Emine'ye götür"},
  can:  {ic:"q_can",   name:"Çıngırak",     to:"Hatun'a götür"},
};
const pickupsHere=()=>(PICKUPS[AREA]||[]).filter(p=>!flag(p.flag) && (!p.show || p.show()));
function pickupStep(){                                 // world.js onStep
  const w=G.world, p=pickupsHere().find(q=>q.x===w.tx && q.y===w.ty);
  if(!p) return false;
  setFlag(p.flag); sfx("caught"); updateWorldHud();
  const k=PICKUP_KIND[p.kind], n=["rg1","rg2","rg3"].filter(f=>flag(f)).length, gul=p.kind==="gul";
  gotCard({ic:k.ic, name:k.name, note:gul ? n+"/3" : "", hd:"Görev eşyası",
           ft: gul && n<3 ? `Köyde ${3-n} tane daha var` : gul ? "Üçü de tamam! "+k.to : k.to});
  return true;
}
function drawPickup(p,camX,camY){                      // scenery.js drawWorld
  const cx=p.x*TILE+TILE/2-camX, by=p.y*TILE+TILE-6-camY;
  ctx.save();
  ctx.fillStyle="rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(cx,by+1,9,3.5,0,0,7); ctx.fill();
  if(p.kind==="gul"){                                  // a pinwheel on a stick
    ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(cx,by); ctx.lineTo(cx,by-18); ctx.stroke();
    ctx.translate(cx,by-20); ctx.rotate(CLOCK*5);
    for(let i=0;i<4;i++){ ctx.rotate(Math.PI/2); ctx.fillStyle=["#e0532f","#f3c23a","#4ea8ff","#6be07a"][i];
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(9,-3); ctx.lineTo(6,5); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(0,0,1.6,0,7); ctx.fill();
  } else if(p.kind==="sapka"){                         // a straw hat
    ctx.fillStyle="#d8b877"; ctx.beginPath(); ctx.ellipse(cx,by-3,12,4.5,0,0,7); ctx.fill();
    ctx.fillStyle="#e8cc8a"; ctx.beginPath(); ctx.ellipse(cx,by-6,6.5,5,0,Math.PI,0); ctx.fill();
    ctx.fillStyle="#b8324a"; ctx.fillRect(cx-6.5,by-7,13,2);
  } else {                                             // a little bell
    ctx.fillStyle="#f3c23a"; ctx.beginPath(); ctx.arc(cx,by-8,6,Math.PI,0); ctx.lineTo(cx+7,by-2); ctx.lineTo(cx-7,by-2); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#a8861f"; ctx.beginPath(); ctx.arc(cx,by-1,2,0,7); ctx.fill(); ctx.fillRect(cx-1,by-16,2,3);
  }
  ctx.restore();
  const tw=(CLOCK*1.6+p.x)%1;                          // a glint, so it is noticed
  ctx.fillStyle=`rgba(255,255,255,${0.9*(1-tw)})`; ctx.beginPath(); ctx.arc(cx+8,by-18-tw*6,1.8,0,7); ctx.fill();
}

/* ============================================================
   EVENTS — the guardians of Höyük, Köz, Rüzgârtepe and Sürgü
   each have a trouble of their own; guardianTalk (act2.js) asks
   GUARD[id].pre() before it lets the fight begin.
   ============================================================ */
Object.assign(TRAINERS,{
  kazici1:{ name:"Bel", cls:"Defineci", money:150, party:[["komes",11],["aslatas",12]],
    intro:"Şşt! Kazı gizli… yani kazı mazı yok burada. Sen bir şey görmedin, tamam mı?",
    win:"Tamam, pes! Sedat Abi sorarsa ben bugün izinliydim. Anlaştık mı?", after:"…" },
  kazici2:{ name:"Külünk", cls:"Defineci", money:150, party:[["bozkurt",12],["nemralev",12]],
    intro:"Dedektör tam burada öttü, hazine kesin bu çukurda. Yaklaşma, dikkatim dağılıyor!",
    win:"Dedektör bozukmuş galiba… Benim moralim de bozuldu.", after:"…" },
  masa:{ name:"Maşa", cls:"Defineci", money:180, party:[["nemralev",12],["korbaykus",13]],
    intro:["Bir dakika! Elindeki köz, mühür sınavının közü, değil mi?","Sedat Abi mühürleri istiyor. Közü bırak, kimsenin tadı kaçmasın."],
    win:"Ay, elim yandı! Al közünü… Bu işe girerken bana böyle anlatmamışlardı.", after:"…" },
});
Object.assign(WHO_LOOK,{ "Bel":"defineci", "Külünk":"defineci", "Maşa":"defineci", "Cemre":"kiz2" });

// --- Höyük: two diggers outside the stone ring ---
NPCS.aslantepe.push(
  { id:"kazici1", x:5,  y:19, w:true, dir:"right", look:"defineci", sight:3, trainer:"kazici1", talk:trainerTalk("kazici1"), show:()=>flag("kaya_gorev") && !flag("t_kazici1") },
  { id:"kazici2", x:42, y:12, w:true, dir:"left",  look:"defineci", sight:3, trainer:"kazici2", talk:trainerTalk("kazici2"), show:()=>flag("kaya_gorev") && !flag("t_kazici2") });
GUARD.kaya.pre=async ()=>{
  const K="Kaya", n=["t_kazici1","t_kazici2"].filter(f=>flag(f)).length;
  if(n>=2){
    if(!flag("kaya_ok")){ setFlag("kaya_ok"); await say({who:K, text:"Kazma sesi kesildi. Eline sağlık; höyük de ben de rahat bir nefes aldık."}); }
    return true;
  }
  if(!flag("kaya_gorev")){
    setFlag("kaya_gorev");
    await say(whoSays(K, ["Hoş geldin. Mühre geçmeden önce çözmemiz gereken bir sorun var.",
      "Taş halkanın dışında iki Defineci toprağı oyuyor: biri batıdaki otlukta, öbürü doğudaki çalılıkta. Onlar kazdıkça taş huzursuzlanıyor.",
      "İkisini de gönder. Sonra gel, seni deneyeyim."]));
  } else await say({who:K, text:`Defineciler hâlâ kazıyor (${n}/2 kovuldu). Biri halkanın batısındaki otlukta, öbürü doğusundaki çalılıkta.`});
  return false;
};

// --- Köz: carry the ember from the stone heads to the hall ---
async function emberTalk(){
  if(flag("seal_ates") || flag("koz")){ await say("Başların dibindeki ocak için için yanıyor."); return; }
  if(!flag("alaz_gorev")){ await say("Taş başların dibinde, küllerin altında için için yanan bir ocak var. Sıcaklığı yüzüne vuruyor."); return; }
  setFlag("koz"); sfx("caught");
  await say(["Küllerin altından bir parça köz alıp kaba koydun. Sönmeden Alaz'a götür!",
             "…Kayaların ardında bir gölge kıpırdadı. Biri seni izliyor."]);
}
SPOT_TALK["nemrut:15,13"]=emberTalk;                   // the east foot of the heads, faced from below
NPCS.nemrut.push(
  { id:"masa", x:26, y:16, w:true, dir:"down", look:"defineci", sight:2, trainer:"masa", talk:trainerTalk("masa"),
    show:()=>flag("koz") && !flag("t_masa") });        // on the doorstep of Alaz's hall
GUARD.alaz.pre=async ()=>{
  const A="Alaz";
  if(flag("koz") && flag("t_masa")){
    if(!flag("alaz_ok")){ setFlag("alaz_ok"); await say({who:A, text:"Közü söndürmeden getirdin, peşindekini de savuşturdun. Ocağa koy; şimdi sıra bende."}); }
    return true;
  }
  if(!flag("alaz_gorev")){
    setFlag("alaz_gorev");
    await say(whoSays(A, ["Demek mühür için geldin. Güzel! Ama burada her sınav ateşle başlar.",
      "Nemrut'un taş başlarının doğu dibinde eski bir ocak yanar; köyün ateşi oradan gelir. Git, bir parça köz al, söndürmeden bana getir.",
      "Ateşi taşımayı bilen, mührü de taşır."]));
  } else await say({who:A, text: flag("koz") ? "Kapıdaki maskeliyi savuşturmadan içeri girmişsin… Yok, olmaz; önce onu hallet."
                                              : "Köz, taş başların doğu dibindeki ocakta. Yolun batı yanında, dolmuşun arkasında."});
  return false;
};

// --- Rüzgârtepe: three pinwheels the wind carried off (PICKUPS above) ---
GUARD.yaprak.pre=async ()=>{
  const Y="Yaprak", n=["rg1","rg2","rg3"].filter(f=>flag(f)).length;
  if(n>=3){
    if(!flag("yaprak_ok")){ setFlag("yaprak_ok"); await say({who:Y, text:"Üçü de burada! Rüzgârın nereye estiğini okumuşsun. Geriye bir tek sınav kaldı."}); }
    return true;
  }
  if(!flag("yaprak_gorev")){
    setFlag("yaprak_gorev");
    await say(whoSays(Y, ["Tam zamanında geldin; başım dertte.",
      "Bu sabah rüzgâr, konağın üç rüzgâr gülünü alıp götürdü. Köyün içinde bir yerlere düştüler: kuzeybatı ve kuzeydoğu köşelerine, bir de güneydeki çalılığa bak.",
      "Üçünü de bulup getir. Rüzgârı okuyabileni sınarım."]));
  } else await say({who:Y, text:`Rüzgâr gülü ${n}/3. Kuzeybatı köşesine, kuzeydoğu köşesine ve güneydeki çalılığa bak.`});
  return false;
};

// --- Sürgü: a child lost in the reeds ---
async function cemreTalk(){
  const C="Cemre";
  if(!partyAlive().length){ await say({who:C, text:"Yaratıkların çok yorgun… Önce onları iyileştir, sonra gel. Lütfen!"}); return; }
  await say([{who:C, text:"Hııı… Kayboldum! Sazların arasında kor gözlü bir kuş var, kıpırdayamıyorum."},
             "Sazlar hışırdadı. Bir Korpuhu üstünüze süzülüyor!"]);
  const r=await wildFight("korpuhu",21);
  if(!r.won && !r.caught) return;                      // ran or lost: she is still there
  setFlag("cemre");
  await say([{who:C, text:"Kaçtı! Sen acayip güçlüsün! Annem şifahanenin orada; yolu artık bulurum!"},
             "Cemre koşarak köye döndü. Eren'e haber ver."]);
}
NPCS.yagmur.push(
  { id:"cemre",  x:8,  y:24, w:true, dir:"up",   look:"kiz2", talk:cemreTalk, show:()=>flag("eren_gorev") && !flag("cemre") },
  { id:"cemre2", x:14, y:15, w:true, dir:"down", look:"kiz2", show:()=>flag("cemre"),
    talk:talk("Cemre", ()=>"Annemi buldum! Çok teşekkür ederim. Sazlığa bir daha tek başıma gitmek yok, söz!") });
GUARD.eren.pre=async ()=>{
  const E="Eren";
  if(flag("cemre")){
    if(!flag("eren_ok")){ setFlag("eren_ok"); await say({who:E, text:"Çocuğun sesi yeniden köyden geliyor. Yağmurun içinde onu sen duydun; ben değil."}); }
    return true;
  }
  if(!flag("eren_gorev")){
    setFlag("eren_gorev");
    await say(whoSays(E, ["Şşt… Dinle. Bugün yağmurda bir ses eksik.",
      "Hatun'un kızı Cemre. Sabah güneybatıdaki sazlığa gitmiş, dönmemiş. Yağmurda çağırıyorum, duymuyor.",
      "Onu bul, köye getir. Ruh Mührü'nü, kayıp bir sesi bulabilen taşır."]));
  } else await say({who:E, text:"Cemre hâlâ dönmedi. Güneybatıdaki sazlığa bak; yağmurda uzağa gidemez."});
  return false;
};

// the HUD line while one of these is going on (act2.js objective2)
function eventHint(){
  const here=(AREAS[AREA]||{}).parent||AREA;
  if(here==="aslantepe" && !flag("seal_tas")){
    const n=["t_kazici1","t_kazici2"].filter(f=>flag(f)).length;
    return !flag("kaya_gorev") ? "Taş Bekçisi Kaya'yla konuş (halkanın içinde, batıdaki konak)."
         : n<2 ? `Höyüğün iki yanındaki Definecileri kov (${n}/2).` : "Kaya'nın konağına dön.";
  }
  if(here==="nemrut" && !flag("seal_ates"))
    return !flag("alaz_gorev") ? "Ateş Bekçisi Alaz'la konuş (yolun ortasındaki konak)."
         : !flag("koz") ? "Taş başların doğu dibindeki ocaktan köz al."
         : !flag("t_masa") ? "Konağın kapısındaki Defineci'yi savuştur." : "Közü Alaz'a götür.";
  if(here==="ruzgar" && !flag("seal_meyve")){
    const n=["rg1","rg2","rg3"].filter(f=>flag(f)).length;
    return !flag("yaprak_gorev") ? "Meyve Bekçisi Yaprak'la konuş (doğudaki konak)."
         : n<3 ? `Savrulan rüzgâr güllerini bul (${n}/3).` : "Rüzgâr güllerini Yaprak'a götür.";
  }
  if(here==="yagmur" && !flag("seal_ruh"))
    return !flag("eren_gorev") ? "Ruh Bekçisi Eren'le konuş (doğudaki konak)."
         : !flag("cemre") ? "Güneybatıdaki sazlıkta kaybolan Cemre'yi bul." : "Eren'in konağına dön.";
  return null;
}

/* ============================================================
   ERRANDS — one per village beyond the first two (those have
   Dursun's and Nuri Amca's). The villager says what they always
   said, then asks; the reward comes when it is done.
   ============================================================ */
const ERRANDS=[
  { area:"nemrut", npc:"koz_k", who:"Közlü Fatma", flag:"q_azik", title:"Fatma'nın azığı",
    ask:"Ocak başındaki işçiler acıktı, atıştırmalık lazım. Bahçenden üç Gün Kurusu getirirsen çok sevinirim; karşılıksız bırakmam.",
    hint:"Köz'de Közlü Fatma üç Gün Kurusu istiyor.",
    ready:()=>(G.bag.kuru||0)>=3, pay:()=>{ G.bag.kuru-=3; give("bakir",2); giveMoney(150); },
    thanks:"Üç Gün Kurusu! İşçiler bayılacak. Al, iki Bakır Küp'le 150 altın senin." },
  { area:"aslantepe", npc:"hoyuk_k", who:"Halil Dede", flag:"q_bozkurt", title:"Halil Dede'nin kurdu",
    ask:"Geceleri bozkırda Bozkurt uluyor; itiraf edeyim, biraz korkuyorum. Birini yoldaş edip bana göstersen belki korkum geçer.",
    hint:"Höyük'te Halil Dede bir Bozkurt görmek istiyor.",
    ready:()=>!!G.roster.bozkurt, pay:()=>give("pestil",2),
    thanks:"Şuna bak, kuzu gibi duruyor! Korkum geçti. Al, iki Pestil senin." },
  { area:"gunes", npc:"gunes_k", who:"Sabri Dede", flag:"q_alapul", title:"Sabri Dede'nin göleti",
    ask:"Göletimizde eskiden benekli balıklar oynaşırdı; Alapul derlerdi. Gözüm artık seçmiyor. Oltayla bir tane tutup gösterir misin?",
    hint:"Günova'da Sabri Dede bir Alapul görmek istiyor.",
    ready:()=>!!(G.roster.alapul || G.roster.golaga), pay:()=>give("altin",1),
    thanks:"Hâlâ buradalarmış! İçim açıldı. Al, bir Altın Küp; bende durup duruyordu." },
  { area:"ruzgar", npc:"ruzgar_k", who:"Emine", flag:"q_sapka", title:"Emine'nin şapkası", find:true,
    ask:"Hasır şapkam yine uçtu! Güneydoğuya doğru savruldu, otların oraya. Bulursan getirir misin?",
    hint:"Rüzgârtepe'de Emine'nin şapkası güneydoğuya uçtu.",
    ready:()=>flag("q_sapka_b"), pay:()=>{ give("pestil",2); giveMoney(100); },
    thanks:"Şapkam! Bu sefer çenemin altından bağlayacağım. İki Pestil'le 100 altın senin." },
  { area:"kar", npc:"kar_k", who:"Bekir Dede", flag:"q_kartilki", title:"Bekir Dede'nin tilkisi",
    ask:"Çocukken bir Kartilki elimden yem yerdi. Yıllardır görmedim. Bir tanesini yoldaş edip getirsen de yüzünü bir göreyim.",
    hint:"Beydağı'nda Bekir Dede bir Kartilki görmek istiyor.",
    ready:()=>!!(G.roster.kartilki || G.roster.tipitilki), pay:()=>give("bakir",2),
    thanks:"Aynı o bakış… Sağ ol evlat. İki Bakır Küp al; daha çok dost edinirsin." },
  { area:"yagmur", npc:"yagmur_k", who:"Hatun", flag:"q_can", title:"Hatun'un çıngırağı", find:true,
    ask:"Keçimin çıngırağı kayboldu; doğudaki göletin ötesinde düşürmüş olmalıyım. Yağmurda arayamıyorum, sen bir bakar mısın?",
    hint:"Sürgü'de Hatun'un çıngırağı doğudaki göletin ötesinde.",
    ready:()=>flag("q_can_b"), pay:()=>give("altin",1),
    thanks:"Çıngırağım! Sesini duymadan uyuyamıyordum. Al, bir Altın Küp; hakkındır." },
];
for(const q of ERRANDS){
  const n=(NPCS[q.area]||[]).find(x=>x.id===q.npc); if(!n) continue;
  const chat=n.talk;
  n.talk=async o=>{
    if(flag(q.flag)) return chat(o);
    if(q.ready()){ q.pay(); setFlag(q.flag); sfx("caught"); updateWorldHud(); await say({who:q.who, text:q.thanks}); return; }
    await chat(o);                                     // what they always say, then the errand
    G.flags[q.flag+"_a"]=true;
    await say({who:q.who, text:q.ask});
  };
}

/* ============================================================
   DECORATION — the doubled maps have a lot of open grass.
   Single trees (or rocks) go on every other tile at most, and
   only where all eight neighbours are grass, so nothing can be
   walled off; flowers are walkable. People, their lines of sight,
   stops and pickups are kept clear.
   ============================================================ */
const EXTRA_HOUSES={                                   // top-left of a 3×2 house; skipped unless the spot is open grass
  bahce:[[40,5],[3,17],[21,23],[42,25]], kanyon:[[38,19],[24,9]], nemrut:[[40,7],[4,19]], aslantepe:[[30,4],[38,27],[3,26]],
  kar:[[40,17],[23,26]], yagmur:[[24,17],[42,7]], gunes:[[30,13],[26,22],[40,4]], ruzgar:[[26,13],[4,26],[42,26]] };
function decorate(id,a){
  const g=a.grid, H=g.length, Wd=g[0].length, clear=new Set();
  const keep=(x,y,r)=>{ for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++) clear.add((x+dx)+","+(y+dy)); };
  for(const n of (NPCS[id]||[])){
    keep(n.x,n.y,n.roam ? 3 : 1);
    if(n.sight){ const [dx,dy]=DIRV[n.dir||"down"]; for(let i=1;i<=n.sight;i++) keep(n.x+dx*i,n.y+dy*i,0); }
  }
  keep(a.safe[0],a.safe[1],1); if(a.stop) keep(a.stop[0],a.stop[1],1); if(a.start) keep(a.start[0],a.start[1],1);
  for(const p of (PICKUPS[id]||[])) keep(p.x,p.y,1);
  for(const k in SPOT_TALK) if(k.startsWith(id+":")){ const [x,y]=k.split(":")[1].split(",").map(Number); keep(x,y,2); }
  const open=(x0,y0,x1,y1)=>{ for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++)
    if(y<0||x<0||y>=H||x>=Wd||g[y][x]!==T_GRASS||clear.has(x+","+y)) return false; return true; };
  for(const [hx,hy] of (EXTRA_HOUSES[id]||[])){
    if(!open(hx-1,hy-1,hx+3,hy+2)) continue;
    for(let y=hy;y<hy+2;y++) for(let x=hx;x<hx+3;x++) g[y][x]=T_BLD;
  }
  const rocky=AREAS[id].climate==="volkanik"||AREAS[id].climate==="bozkir";
  for(let y=2;y<H-2;y+=2) for(let x=2;x<Wd-2;x+=2){
    if(!open(x-1,y-1,x+1,y+1)) continue;
    const r=hash2(x*7+id.length*13, y*11+id.charCodeAt(0));
    if(r<0.17) g[y][x]=(rocky && r<0.06) ? T_ROCK : T_TREE;
  }
  for(let y=2;y<H-2;y++) for(let x=2;x<Wd-2;x++)
    if(g[y][x]===T_GRASS && !clear.has(x+","+y) && hash2(x*3+id.length, y*5+id.charCodeAt(1))<0.035) g[y][x]=T_FLOW;
}
