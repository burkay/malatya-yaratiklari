"use strict";
/* ============================================================
   act2 — Perde 2 and 3 of "Kırık Mühür": the four remaining
   seals (Höyük, Köz, Rüzgârtepe, Sürgü), the Defineciler, the
   palace under the mound, Battalruh, and the festival.
   Also: the buildings and dolmuş stops of every village
   (FACILITIES) and fast travel.

   Flags added here:
     seal_tas / seal_ates / seal_meyve / seal_ruh   the seals
     seals5        all five held → the palace door opens
     t_<id>        trainers (see TRAINERS below)
     saray_in      the palace has been entered once
     reis          the Defineci leader is beaten → the altar is free
     ending        Battalruh is calmed; the festival is on
   ============================================================ */

/* ---------- small helpers ---------- */
const SEAL_TYPES=["Su","Taş","Ateş","Meyve","Ruh"];      // same order as SEAL_FLAGS (act1.js)
// the form a species has reached by a level (for the rival and late trainers)
function evoAt(id,lvl){ let s=id; while(SPECIES[s].evo && lvl>=SPECIES[s].evo.lvl) s=SPECIES[s].evo.to; return s; }
function gotSeal(k){
  G.flags["seal_"+k]=true;
  if(sealCount()>=5) G.flags.seals5=true;
  saveGame();
}
const whoSays=(who,arr)=>[].concat(arr).map(text=>({who,text}));

/* ============================================================
   FACILITIES — buildings and props laid over the hand-built maps
   (applied once per area by loadArea → applyFacilities).
     bld:   [x0,y0,x1,y1, doorX,doorY, roomId]   a building + its room
     tiles: [x,y,tile]                            props (dolmuş, portal…)
     exits: extra exits · locks: story locks on existing exits
     signs: new text for existing signposts
   ============================================================ */
const FACILITIES={
  bahce:    { tiles:[[10,6,T_DOLMUS]] },
  kanyon:   { tiles:[[2,6,T_DOLMUS]] },
  nemrut:   { bld:[[3,7,4,7, 3,7,"sifa_n"],[19,7,20,7, 20,7,"dukkan_n"],[12,6,13,7, 13,7,"bekci_n"]],
              tiles:[[7,7,T_DOLMUS]],
              locks:{"22,8":{flag:"seal_ates", who:"Köz Nöbetçisi", text:"Beydağı yolu çetindir. Ateş Bekçisi Alaz'ın iznini almadan kimseyi salmıyoruz."}},
              signs:{"11,3":"Köz Köyü. Batıda şifahane, yolun ortasında Ateş Bekçisi'nin konağı, doğuda bakkal. Doğu → Beydağı."} },
  aslantepe:{ bld:[[9,4,10,4, 10,4,"sifa_h"],[17,4,18,4, 18,4,"dukkan_h"],[5,4,6,5, 5,5,"bekci_h"]],
              tiles:[[14,2,T_DOLMUS],[15,2,T_GRASS],[11,9,T_SEAL]],        // (15,2): room for the dolmuş beside the house
              exits:{"11,9":{to:"saray",tx:6,ty:9,dir:"up",
                lock:{flag:"seals5", text:"Taş kapının üstünde beş oyuk var. Beş mühür bir araya gelmeden açılmaz."}}},
              locks:{"12,14":{flag:"seal_tas", who:"Höyük Nöbetçisi", text:"Günova yolu Taş Bekçisi Kaya'dan sorulur. Önce konağına uğra; halkanın batısında."}},
              signs:{"10,2":"Höyük Köyü. Halkanın içinde şifahane ve bakkal; Taş Bekçisi'nin konağı batıda. Höyüğün güney yüzünde eski bir taş kapı var. Güney → Günova."} },
  kar:      { bld:[[3,7,4,7, 3,7,"sifa_k"],[12,7,13,7, 12,7,"dukkan_k"]], tiles:[[6,7,T_DOLMUS]],
              locks:{"22,8":{flag:"t_balyoz", who:"Balyoz", text:"Brr… Geçiş yok dedim! Derdin varsa yanıma gel, uzaktan bağırma."}},
              signs:{"8,7":"Beydağı Köyü. Batıda şifahane, ortada bakkal. Kar yağarken Ateş hamleleri zayıflar. Doğu → Sürgü."} },
  yagmur:   { bld:[[3,7,4,7, 3,7,"sifa_y"],[12,7,13,7, 12,7,"dukkan_y"],[17,6,19,7, 18,7,"bekci_y"]], tiles:[[15,7,T_DOLMUS]],
              signs:{"8,7":"Sürgü Köyü. Yağmurda Su hamleleri güçlenir, Ateş hamleleri zayıflar. Ruh Bekçisi'nin konağı doğuda."} },
  gunes:    { bld:[[3,7,4,7, 3,7,"sifa_g"],[15,7,16,7, 15,7,"dukkan_g"]], tiles:[[6,7,T_DOLMUS]],
              locks:{"22,8":{flag:"t_kazma", who:"Kazma", text:"Hop! Kazı var, yol kapalı. İtirazın varsa gel de yüzüme söyle!"}},
              signs:{"10,7":"Günova Köyü. Güneşin altında Ateş hamleleri güçlenir, Su hamleleri zayıflar. Doğu → Rüzgârtepe."} },
  ruzgar:   { bld:[[3,7,4,7, 3,7,"sifa_r"],[11,7,12,7, 11,7,"dukkan_r"],[15,6,17,7, 16,7,"bekci_r"]], tiles:[[20,7,T_DOLMUS]],
              signs:{"8,7":"Rüzgârtepe Köyü. Ortada bakkal, doğuda Meyve Bekçisi'nin konağı. Batı → Günova."} },
};
function applyFacilities(id,a){
  const f=FACILITIES[id]; if(!f) return;
  for(const [x0,y0,x1,y1,dx,dy,room] of (f.bld||[])){
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) a.grid[y][x]=T_BLD;
    a.grid[dy][dx]=T_DOOR;
    const hall=room.startsWith("bekci");
    a.exits[dx+","+dy]={to:room, tx:hall?5:4, ty:hall?6:5, dir:"up"};
    if(room.startsWith("sifa")) a.safe=[dx,dy+1];        // you wake up in front of the healer
  }
  for(const [x,y,t] of (f.tiles||[])) a.grid[y][x]=t;
  Object.assign(a.exits, f.exits||{});
  for(const k in (f.locks||{})) if(a.exits[k]) a.exits[k].lock=f.locks[k];
  Object.assign(a.signs, f.signs||{});
}
// one interior per building in FACILITIES
const HALL_NAME={ nemrut:"Ateş Bekçisi'nin Konağı", aslantepe:"Taş Bekçisi'nin Konağı",
                  ruzgar:"Meyve Bekçisi'nin Konağı", yagmur:"Ruh Bekçisi'nin Konağı" };
for(const area of Object.keys(FACILITIES)) for(const [, , , , dx,dy,room] of (FACILITIES[area].bld||[])){
  const kind=room.split("_")[0], out={to:area, tx:dx, ty:dy+1, dir:"down"}, village=AREAS[area].name.replace(" Köyü","");
  AREAS[room]={ interior:true, parent:area, climate:"ic", enc:[],
    name: kind==="bekci" ? HALL_NAME[area] : village+(kind==="sifa" ? " Şifahanesi" : " Bakkalı"),
    build: kind==="bekci"
      ? buildRoom(11,8,out,(set,rect)=>{ rect(4,2,6,5,T_RUG); set(1,1,T_SHELF); set(9,1,T_SHELF); set(1,5,T_TABLE); set(9,5,T_TABLE); })
      : buildRoom(9,7,out,(set,rect)=>{ rect(3,2,5,2,T_COUNTER);
          if(kind==="sifa"){ set(1,1,T_SHELF); rect(6,1,7,1,T_BED); }
          else { rect(1,1,2,1,T_SHELF); rect(6,1,7,1,T_SHELF); set(1,4,T_TABLE); } }) };
}
// the palace under the mound: a stone hall, four pillars, the altar at the far end
AREAS.saray={ name:"Aslantepe Sarayı", interior:true, parent:"aslantepe", climate:"saray", music:"saray", enc:[],
  build:buildRoom(13,11,{to:"aslantepe",tx:11,ty:10,dir:"down"},(set,rect)=>{
    rect(6,3,6,8,T_RUG); set(6,1,T_ALTAR);
    for(const [x,y] of [[3,3],[9,3],[3,7],[9,7]]) set(x,y,T_WALL); }) };

/* ============================================================
   (All tile positions in this file are DESIGN tiles on the 24×16
   grid — see "BIG MAPS" in world.js — except where marked w:true.)
   DOLMUŞ — fast travel between villages you have walked to.
   The minibus is a T_DOLMUS prop; its driver stands beside it
   and you get off on the tile below the driver.
   ============================================================ */
const DRIVER={ bahce:[11,6], kanyon:[2,7], nemrut:[8,7], aslantepe:[13,2], kar:[7,7], yagmur:[16,7], gunes:[7,7], ruzgar:[19,7] };
const STOPS ={ bahce:[11,7], kanyon:[2,8], nemrut:[8,8], aslantepe:[12,2], kar:[7,8], yagmur:[16,8], gunes:[7,8], ruzgar:[19,8] };
async function dolmusTalk(){
  const D="Dolmuşçu";
  if(!flag("seal_su")){ await say({who:D, text:"Yollar kapalıyken dolmuş mu çalışır? Su Mührü bulunsun, o zaman kalkarız."}); return; }
  const list=Object.keys(STOPS).filter(id=>id!==AREA && G.flags["v_"+id]);
  if(!list.length){ await say({who:D, text:"Daha gittiğin başka köy yok. Bir kere yürüyerek uğra; sonrasında ben götürürüm."}); return; }
  const i=await ask({who:D, text:"Nereye gidiyoruz? Zeliha Nine'nin yolcusundan para alınmaz."},
                    [...list.map(id=>AREAS[id].name), "Vazgeç"], {cancel:list.length});
  if(i===undefined || i>=list.length) return;
  const to=list[i], [tx,ty]=areaData(to).stop;         // world tiles: beside that village's driver
  await new Promise(res=>flashTo(()=>{ goArea({to,tx,ty,dir:"down"}); res(); }));
}

/* ============================================================
   TRAINERS
   ============================================================ */
const rivalMon=lvl=>[evoAt(G.flags.rival||"aslatas",lvl), lvl];
Object.assign(TRAINERS,{
  // --- Höyük / Köz (Sv 10–15) ---
  huseyin:{ name:"Hüseyin", cls:"Çoban", money:90, party:[["bozkurt",11],["komes",11]],
    intro:"Höyüğün etrafında dolanan sen misin? Koyunlarım zaten gergin. Gel, bu işi yaratıklarımız çözsün.",
    win:"Tamam, sürü de sakinleşti ben de. Geçebilirsin.", after:"Geceleri höyüğün içinden kazma sesi geliyor. Koyunlar uyuyamıyor; onları saymaya kalkınca ben de uyuyamıyorum." },
  davut:{ name:"Davut", cls:"Kömürcü", money:90, party:[["nemralev",11],["komes",12]],
    intro:"Köz'de kural basit: yürüyen ısınır, duran yanar. Sen durdun… O zaman maç yapıyoruz!",
    win:"Elim kömür, yüzüm kül, skor da senin. Tebrikler.", after:"Alaz'ın konağı yolun hemen üstünde. Ateşle oynamayı çok sever; hazırlıklı git." },
  kaya:{ name:"Kaya", cls:"Taş Bekçisi", money:350, music:"boss", party:[["bozkurt",13],["orcikan",14],["aslatas",15]] },
  alaz:{ name:"Alaz", cls:"Ateş Bekçisi", money:350, music:"boss", party:[["korbaykus",13],["gunbas",14],["nemralev",15]] },
  // --- Günova / Beydağı (Sv 15–17) ---
  cemile:{ name:"Cemile", cls:"Bahçeci", money:130, party:[["gunbas",15],["dutkus",15]],
    intro:"Bu sıcakta dışarıda gezen ya çok cesurdur ya da başına güneş geçmiştir. Hangisi olduğunu görelim!",
    win:"Cesurmuşsun. Yine de git bir gölgeye otur, su iç.", after:"Güneşte Ateş hamleleri daha çok yakar, Su hamleleri buharlaşır. Aklında olsun." },
  rival2:{ name:"Poyraz", cls:"Rakip", soft:true, money:200, music:"rival",
    party:()=>[rivalMon(17), ["korbaykus",15]],
    loseText:"Poyraz bu sefer hazırlıklıydı. Yaratıklarını gölgede dinlendirdin." },
  kazma:{ name:"Kazma", cls:"Defineci", money:220, party:[["bozkurt",16],["nemralev",16],["aslakaya",17]],
    intro:["Dur! Bu yol bakım çalışması nedeniyle kapalı. Tabelayı da ben yazdım.","Mühürleri toplayan sensin, değil mi? Sedat Abi fotoğrafını gruba attı, hepimiz seni tanıyoruz!"],
    win:"Nasıl oldu bu şimdi? Sedat Abi'ye “yol kendiliğinden açıldı” derim artık…", after:"…" },
  zeynep:{ name:"Zeynep", cls:"Kayakçı", money:130, party:[["kartilki",15],["tohmakan",15]],
    intro:"Karda iz bırakmadan yürüyemezsin; seni ta yukarıdan gördüm. Hadi, kayaklarımı çıkarmadan bir maç!",
    win:"Kaydım, düştüm, kaybettim. Olsun, çok iyi maçtı!", after:"Karda Ateş hamleleri zayıflar. Kartilki bunu iyi bilir." },
  balyoz:{ name:"Balyoz", cls:"Defineci", money:220, party:[["aslakaya",16],["kartilki",16],["bozkurt",17]],
    intro:["Brr… Bu soğukta nöbet mi olur? Sedat Abi sıcacık odasında çay içiyordur şimdi.","Neyse, mesai mesaidir: buradan geçiş yok!"],
    win:"Dondum, yenildim… Ben bu işi bırakıyorum. Eve gidip çorba içeceğim.", after:"…" },
  // --- Rüzgârtepe / Sürgü (Sv 19–23) ---
  ali:{ name:"Ali", cls:"Uçurtmacı", money:170, party:[["yelyaprak",19],["pekmezkanat",19]],
    intro:"Uçurtmam kaçtı, moralim sıfır. Bir maç yapsam belki düzelir!",
    win:"Moralim düzeldi. Uçurtma hâlâ yok ama.", after:"Bekçi Yaprak'ın konağı ileride. Yaratıkları rüzgâr gibi hızlıdır, haberin olsun." },
  ihsan:{ name:"İhsan", cls:"Yağmurcu", money:170, party:[["yagkurba",19],["sazejder",19]],
    intro:"Şemsiye mi arıyorsun? Sürgü'de şemsiye taşıyana gülerler. Maç yapana ise saygı duyarlar!",
    win:"Saygı duydum. Hem de çok.", after:"Yağmurda Su hamleleri güçlenir. Eren'in yaratıkları bunu sonuna kadar kullanır." },
  yaprak:{ name:"Yaprak", cls:"Meyve Bekçisi", money:450, music:"boss", party:[["yelyaprak",20],["pekmezkanat",21],["altinsah",22]] },
  eren:{ name:"Eren", cls:"Ruh Bekçisi", money:450, music:"boss", party:[["bulutkurba",21],["korpuhu",22],["tipitilki",23]] },
  // --- the palace (Sv 23–27) ---
  kurek2:{ name:"Kürek", cls:"Defineci", money:250, party:[["orcikan",23],["aslakaya",24]],
    intro:"Yine mi sen?! Bu sefer hazırım: küreğim yeni, yaratıklarım antrenmanlı!", win:"Kürek yeni ama şansım hâlâ eski model…", after:"…" },
  capa:{ name:"Çapa", cls:"Defineci", money:250, party:[["nemrulkan",24],["bozkurt",24]],
    intro:"Sedat Abi içeride, önemli bir işin ortasında. Randevun var mı senin?", win:"Tamam tamam, randevun varmış. Buyur geç.", after:"…" },
  rival3:{ name:"Poyraz", cls:"Rakip", soft:true, money:300, music:"rival",
    party:()=>[rivalMon(26), ["korpuhu",24], ["sazejder",24]],
    loseText:"Poyraz bu provayı aldı. Zeliha Nine ikinizi de toparladı." },
  reis:{ name:"Sedat Abi", cls:"Defineci Başı", money:800, music:"final",      // the id stays `reis` (flags, saves)
    party:[["aslakaya",26],["nemrulkan",26],["korpuhu",27],["sazejder",27]] },
});

/* ---------- guardians: one script for all four ---------- */
function guardianTalk(o){
  return async ()=>{
    if(flag("seal_"+o.seal)){ await say({who:o.who, text:o.after}); return; }
    if(o.pre && !(await o.pre())) return;              // olay.js: the village's own trouble comes first
    await say(whoSays(o.who, o.intro));
    const r=await trainerBattle(TRAINERS[o.id]);
    if(!r.won) return;
    G.flags["t_"+o.id]=true; gotSeal(o.seal); sfx("caught");
    gotCard({ic:"seal", name:o.sealName+" Mührü", note:sealCount()+"/5"}); o.reward();      // the seal and the gifts: on a card, not in the talk
    await say(whoSays(o.who, o.win));
    if(sealCount()>=5)
      await say("Beş mühür de sende! Höyük'teki taş kapı artık açılır. Hazırlığını yap; Defineciler de oraya gidiyor.");
  };
}
const GUARD={
  kaya:{ id:"kaya", who:"Kaya", seal:"tas", sealName:"Taş", reward:()=>give("pestil",2),
    intro:["Yavaş gel. Burada her şey taş gibidir: sabırlı, ağır, inatçı. Ben de dahil.","Su Mührü'nü almışsın, gördüm. Taş'ınki o kadar kolay gelmez. Hazırsan başlayalım."],
    win:["Taşı yerinden oynattın… Bunu pek kimse başaramaz. Tebrikler.","Taş Mührü senin. İki Pestil'i de al; güney yolu uzundur."],
    after:"Güneyde Günova var; oradan Rüzgârtepe'ye geçilir. Meyve Mührü orada, Yaprak'ta." },
  alaz:{ id:"alaz", who:"Alaz", seal:"ates", sealName:"Ateş", reward:()=>give("pestil",2),
    intro:["Köz'e hoş geldin! Burada kural tek: soğukkanlı kalan kazanır, heyecana kapılan yanar.","Mührü istiyorsan önce beni geçeceksin. Uyarayım, ben biraz sıcak oynarım!"],
    win:["Vay be… Demek ateşi körükleyen değil, kontrol eden kazanıyormuş. Not aldım.","Ateş Mührü senin. İki Pestil de benden. Doğuda Beydağı var; sıkı giyin."],
    after:"Beydağı'nın ötesi Sürgü. Ruh Mührü'nü Eren saklar; onu yağmurun altında ara." },
  yaprak:{ id:"yaprak", who:"Yaprak", seal:"meyve", sealName:"Meyve", reward:()=>{ give("altin",1); give("pestil",2); },
    intro:["Rüzgârtepe'de her şey uçar: yaprak da, şapka da, plan da.","Bakalım senin planın rüzgâra dayanıyor mu?"],
    win:["Köklerin sağlammış, hiç sallanmadın. Meyve Mührü'nü hak ettin.","Bir Altın Küp'le iki Pestil de yanında gitsin. Bahçelerin çiçek açması artık sana bağlı."],
    after:"Rüzgâr dinince kayısı çiçeğinin kokusu buraya kadar gelir. Umarım bu yıl da gelir." },
  eren:{ id:"eren", who:"Eren", seal:"ruh", sealName:"Ruh", reward:()=>{ give("altin",1); give("pestil",2); },
    intro:["Yağmurun sesi kalabalıktır. Ama dinlemeyi bilirsen her damla ayrı bir şey söyler.","Ruh Mührü'nü taşıyacak el titrememeli. Seninkine bir bakalım."],
    win:["Elin hiç titremedi. Mühür artık sende; bir Altın Küp'le iki Pestil de.","Battalruh'un uykusu hafifledi, hissediyorum. Acele et."],
    after:"Mühürler bir araya gelince höyüğün kapısı açılır. Orada seni bekleyen yalnız Defineciler değil." },
};

/* ---------- Zeliha Nine after Perde 1, and the HUD objective ---------- */
function sealsLeft(){
  const l=[];
  if(!flag("seal_tas"))   l.push("Taş: Höyük");
  if(!flag("seal_ates"))  l.push("Ateş: Köz");
  if(!flag("seal_meyve")) l.push("Meyve: Rüzgârtepe");
  if(!flag("seal_ruh"))   l.push("Ruh: Sürgü");
  return l;
}
async function nineAct2(){
  const N="Zeliha Nine";
  if(flag("ending")){ await say({who:N, text:"Çiçek kokusunu alıyor musun {ad}? Eline, yüreğine sağlık evladım."}); return; }
  if(sealCount()>=5){ await say({who:N, text:"Beşi de sende mi? Höyük'teki taş kapı sana açılır artık. Defineciler çoktan içeride olmalı; dikkatli ol, ben de arkandan geleceğim."}); return; }
  await say(whoSays(N, [`Elinde ${sealCount()} mühür var; aferin sana. Kalanlar: ${sealsLeft().join(", ")}.`,
    "Güney yolu Höyük'ten, doğu yolu Tohma'dan geçer. Hangisinden başlarsan başla; yorulunca dolmuşa bin."]));
}
function objective2(){
  if(flag("ending")) return postObjective();           // son.js: the arena, the dawn, the journal
  if(sealCount()>=5) return flag("reis") ? "Sarayın sunağına git." : "Höyük'teki taş kapı açıldı. Saraya gir.";
  const ev=eventHint();                                // olay.js: what the village you are in asks of you
  if(ev) return ev;
  return `Mühür ${sealCount()}/5. Kalanlar → ${sealsLeft().join(" · ")}`;
}

/* ============================================================
   PERDE 3 — the palace, Sedat Abi (id `reis`), Battalruh, the festival
   ============================================================ */
AREA_ENTER.saray = ()=>{
  if(flag("saray_in")) return;
  runScript(async ()=>{
    G.flags.saray_in=true;
    await say(["Taş kapı ağır ağır açıldı. İçeriden kazma sesleri ve boğuk bir uğultu geliyor.",
               {who:"Zeliha Nine", text:"Ben de geldim {ad}. Yaratıkların yorulursa bana gel; gerisi sende."}]);
  });
};
async function nineSaray(){
  healParty(); jingle("heal"); updateWorldHud();
  await say({who:"Zeliha Nine", text: flag("ending") ? "Hepsi toparlandı. Hadi, şenliğe geç kalmayalım."
    : flag("reis") ? "Hepsi toparlandı. Sunak seni bekliyor evladım. Aklında olsun: Ruh'a en iyi Taş dayanır."
    : "Hepsi toparlandı. Definecilerin başı sunağın önünde; adamlarına dikkat et."});
}
async function rival3Talk(){
  const P="Poyraz";
  if(flag("ending")){ await say({who:P, text:"Burası artık sessiz. Hadi köye dönelim, kazan soğuyor."}); return; }
  if(flag("t_rival3")){ await say({who:P, text:"“Sedat Abi” dedikleri adam içeride. Hadi, sen yaparsın; ben kapıyı tutuyorum."}); return; }
  const i=await ask({who:P, text:"Vay, benden önce gelmişsin! İçeri girmeden son bir antrenman maçı yapalım mı? Kazanana iki Pestil."}, ["Olur","Sonra"], {cancel:1});
  if(i!==0) return;
  const r=await trainerBattle(TRAINERS.rival3);
  if(r.won) give("pestil",2);
  healParty(); setFlag("t_rival3"); updateWorldHud();
  await say({who:P, text: r.won ? "Al şu Pestilleri. Bu yıl kazanı gerçekten ben karıştıracağım galiba." : "Bak, bu sefer ben kazandım! Ama o Sedat Abi'yi sen yen, olur mu?"});
}
async function reisTalk(){
  const R="Sedat Abi";
  await say(whoSays(R, ["Demek mühürleri toplayan sensin. Eline sağlık; beşini de ayağıma kadar getirdin.",
                        "Bu sarayın altında Battal Gazi'nin ruhu uyuyor. Onu ben uyandıracağım; bundan sonra benim için çalışacak.",
                        "Şimdi mühürleri bırak, kimsenin canı sıkılmasın."]));
  const r=await trainerBattle(TRAINERS.reis);
  if(!r.won) return;
  G.flags.t_reis=true; setFlag("reis");
  await say(whoSays(R, ["Yok artık… Bu kadar adam, bu kadar yaratık; bir çocuğa mı yenildik?","Ama geç kaldın. Kazdık, sarstık, uyandırdık. O artık uyanık; gerisi senin derdin!"]));
  await say("Sedat Abi adamlarını toplayıp kaçtı. Sunak artık önünde.");
}
// → Promise<{won,caught}>: the legendary fight (no running; it can be caught; a loss costs nothing)
function legendBattle(){
  return new Promise(res=>{
    G.battleDone=res; sfx("encounter");
    flashTo(()=>beginBattle([makeCombatant("battalruh",{level:28})], null, {legend:true}));
  });
}
async function altarTalk(){
  const ready=()=>partyAlive().length>0;
  if(flag("ending")){
    if(G.roster.battalruh){ await say("Beş mühür sunakta yan yana duruyor. Hafifçe ışıldıyorlar."); return; }
    const i=await ask("Beş mühür sunakta ışıldıyor. Battalruh'un sesi hâlâ duyuluyor. Gücünü bir kez daha sınamak ister misin?",
                      ["Evet","Hayır"], {cancel:1});
    if(i!==0) return;
    if(!ready()){ await say("Yaratıkların ayakta değil. Önce Zeliha Nine'ye uğra."); return; }
    const r=await legendBattle();
    if(r.caught) await say({who:"Battalruh", text:"Demek yolumuz bir. Öyle olsun."});
    return;
  }
  if(!flag("reis")){ await say("Sunağa yaklaşamıyorsun; önünde biri var."); return; }
  if(!ready()){ await say("Yaratıkların ayakta değil. Önce Zeliha Nine'ye uğra."); return; }
  await say(["Sunağın üstünde beş oyuk var. Mühürleri tek tek yerlerine koyuyorsun…",
             "Saray titriyor. Sunağın ardındaki karanlıktan bir kılıç parıltısı yükseliyor.",
             {who:"Battalruh", text:"Kim uyandırdı beni? Kim bozdu dengeyi?"}]);
  const r=await legendBattle();
  if(!r.won && !r.caught) return;                     // not this time: Zeliha Nine patches you up, try again
  await endingScene(!!r.caught);
}
async function endingScene(caught){
  await say([
    caught ? {who:"Battalruh", text:"Küpün beni tutamazdı. Seninle gelmeyi ben seçtim."}
           : {who:"Battalruh", text:"Öfkem dindi. Denge yerine geldi; uykuma dönebilirim."},
    "Sarsıntı kesildi. Sunaktan yükselen ışık höyüğün üstünden bütün ovaya yayıldı.",
  ]);
  healParty(); setFlag("ending");
  await new Promise(res=>flashTo(()=>{ const [tx,ty]=D2W(6,6); goArea({to:"bahce",tx,ty,dir:"down"}); res(); }));
  jingle("evo");
  await say([
    {who:"Zeliha Nine", text:"{ad}! Bak, bak! Ağaçlar çiçek açtı!"},
    {who:"Poyraz", text:"Tamam, kabul: kazanı bu yıl ben karıştırıyorum. Hak ettin."},
    {who:"Zeliha Nine", text:"Şenlik başlasın! Bugün Malatya'nın bütün yaratıkları davetli."},
    "KIRIK MÜHÜR — SON",
    "Oynadığın için teşekkürler! Köyleri gezmeye, yaratık toplamaya ve Defter'i tamamlamaya devam edebilirsin.",
  ]);
}
TILE_TALK[T_ALTAR]=altarTalk;

/* ============================================================
   WHO STANDS WHERE (Perde 2–3)
   ============================================================ */
Object.assign(LOOKS,{
  sofor:  {skin:"#e0b088", top:"#2f4a7a", style:"kasket", body:"#4a6a9a", arm:"#3a547c", feet:"#26303e", beard:"#4a3a2a"},
  kaya:   {skin:"#d9a67c", top:"#8c7c5e", style:"kasket", body:"#9c8f78", arm:"#7d725f", feet:"#3a342a", beard:"#6a5a4a"},
  alaz:   {skin:"#e6b48c", top:"#c0392b", style:"hair",   body:"#e8532f", arm:"#b9401f", feet:"#3a2420"},
  yaprak: {skin:"#ecc3a0", top:"#3f8a3a", style:"long",   body:"#8fae4a", arm:"#728c3a", feet:"#3a4a2a"},
  eren:   {skin:"#e2c0a6", top:"#c4bae4", style:"hair",   body:"#8a6fc0", arm:"#6f579c", feet:"#2e2644", trim:"#e9e2ff", beard:"#c4bae4", eye:"#6a4fa0"},   // a silver-haired sage (it was a headscarf and a dress: a man's name)
  reis:   {skin:"#d39a6e", top:"#1c1a20", style:"mask",   body:"#7a2a2a", arm:"#5e1f1f", feet:"#141218", mean:true},
});
Object.assign(WHO_LOOK,{ "Dolmuşçu":"sofor", "Kaya":"kaya", "Alaz":"alaz", "Yaprak":"yaprak", "Eren":"eren", "Sedat Abi":"reis",
  "Kazma":"defineci", "Balyoz":"defineci", "Çapa":"defineci", "Hüseyin":"bahcivan", "Davut":"dede", "Cemile":"koylu",
  "Zeynep":"sazci", "Ali":"cirak", "İhsan":"balikci" });

// builders for the people every village has
function mkHealer(id,name){ WHO_LOOK[name]="sifaci"; return { id, x:4,y:1, dir:"down", look:"sifaci", talk:()=>useHealer(name) }; }
function mkKeeper(id,name,stock){ WHO_LOOK[name]="bakkal"; return { id, x:4,y:1, dir:"down", look:"bakkal", talk:shopTalk(name,stock) }; }
const mkDriver=area=>({ id:"dolmus_"+area, x:DRIVER[area][0], y:DRIVER[area][1], dir:"down", look:"sofor", talk:dolmusTalk });
const mkTrainer=(id,x,y,dir,look,sight,extra)=>Object.assign({ id, x,y, dir, look, sight, trainer:id, talk:trainerTalk(id) }, extra||{});
function mkFolk(id,x,y,dir,look,who,fn){ WHO_LOOK[who]=look; return { id, x,y, dir, look, talk:talk(who,fn) }; }
const STOCK_A=["kup","bakir","kuru","pestil","pekmez"], STOCK_B=["bakir","altin","kuru","pestil","pekmez"];

// Battalgazi and Tohma: the dolmuş, and the festival after the ending
NPCS.bahce.push(mkDriver("bahce"),
  { id:"nine_s", x:7,y:6, dir:"down", look:"nine", show:()=>flag("ending"), talk:nineAct2 },
  { id:"poyraz_s", x:8,y:6, dir:"down", look:"poyraz", show:()=>flag("ending"),
    talk:talk("Poyraz", ()=>"Kazan kaynıyor, kaşık bende! Bir tabak ister misin?") });
NPCS.usta_ev[0].show=()=>!flag("ending");            // Zeliha Nine is outside, at the festival
NPCS.kanyon.push(mkDriver("kanyon"));

NPCS.nemrut=[ mkDriver("nemrut"),
  mkTrainer("davut",10,7,"down","dede",1),
  mkFolk("koz_k",16,7,"down","koylu","Közlü Fatma", ()=> flag("seal_ates")
    ? "Alaz seni övdü. Köz'de övgü zor bulunur, tadını çıkar."
    : ["Taş başları gördün mü? Nemrut'un bekçileridir. Biz önlerinden selam vermeden geçmeyiz; sen de ver, bir kaybın olmaz.",
       "Bir de tüyo: Korbaykuş'u gündüz arama. Yalnızca gece, közler parlarken çıkar."]) ];
NPCS.sifa_n=[mkHealer("sifaci_n","Şifacı Gülizar")];
NPCS.dukkan_n=[mkKeeper("bakkal_n","Bakkal Sadık",STOCK_A)];
NPCS.bekci_n=[{ id:"alaz", x:5,y:2, dir:"down", look:"alaz", talk:guardianTalk(GUARD.alaz) }];

NPCS.aslantepe=[ mkDriver("aslantepe"),
  mkTrainer("huseyin",14,10,"left","bahcivan",3),
  mkFolk("hoyuk_k",9,10,"right","dede","Halil Dede", ()=> flag("ending")
    ? "Höyük sustu. Geceleri artık yalnızca cırcır böceği duyuluyor."
    : flag("seals5") ? "Taş kapı açılmış! İçeriden kazma sesi geliyor; Defineciler senden önce davranmış."
    : "Şu taş kapıyı görüyor musun? Dedemin dedesi bile açık görmemiş. Üstünde beş oyuk var.") ];
NPCS.sifa_h=[mkHealer("sifaci_h","Şifacı Medine")];
NPCS.dukkan_h=[mkKeeper("bakkal_h","Bakkal Yusuf",STOCK_A)];
NPCS.bekci_h=[{ id:"kaya", x:5,y:2, dir:"down", look:"kaya", talk:guardianTalk(GUARD.kaya) }];

NPCS.gunes=[ mkDriver("gunes"),
  mkTrainer("cemile",9,7,"down","koylu",1),
  { id:"poyraz_g", x:13,y:7, dir:"down", look:"poyraz", sight:2, trainer:"rival2", show:()=>!flag("t_rival2"),
    talk:async ()=>{
      await say(whoSays("Poyraz", ["{ad}! Sen de mi buradasın? Günova'ya senden önce geldim, bunu bir kenara yaz.",
                                   "Yoldaşım kocaman oldu, görmen lazım! Hadi, hemen burada bir maç!"]));
      const r=await trainerBattle(TRAINERS.rival2);
      healParty(); setFlag("t_rival2"); updateWorldHud();
      await say({who:"Poyraz", text: r.won ? "Yine mi ya? Tamam… Doğu yolunu Defineciler kesmiş, haberin olsun. Ben öbür taraftan dolanacağım."
                                           : "İşte bu! Doğu yolunu Defineciler kesmiş, haberin olsun. Görüşürüz!"});
    } },
  mkTrainer("kazma",20,8,"left","defineci",1,{show:()=>!flag("t_kazma")}),
  mkFolk("gunes_k",18,7,"down","dede","Sabri Dede", ()=> flag("t_kazma")
    ? "Maskeli gitti, yol açıldı. Rüzgârtepe'ye selam söyle."
    : "Doğu yolunda maskeli biri var, kimseyi geçirmiyor. Rüzgârtepe'deki torunuma gidecektim; bir haftadır görüntülü aramayla idare ediyoruz.") ];
NPCS.sifa_g=[mkHealer("sifaci_g","Şifacı Hacer")];
NPCS.dukkan_g=[mkKeeper("bakkal_g","Bakkal Kemal",STOCK_A)];

NPCS.ruzgar=[ mkDriver("ruzgar"),
  mkTrainer("ali",13,7,"down","cirak",1),
  mkFolk("ruzgar_k",6,7,"down","koylu","Emine", ()=> flag("seal_meyve")
    ? "Yaprak'ı yenen sen misin? Rüzgâr bile bir an durdu sanki."
    : "Burada şapkanı sıkı tut. Geçen hafta benimki Günova'ya kadar uçtu.") ];
NPCS.sifa_r=[mkHealer("sifaci_r","Şifacı Dudu")];
NPCS.dukkan_r=[mkKeeper("bakkal_r","Bakkal Nazım",STOCK_B)];
NPCS.bekci_r=[{ id:"yaprak", x:5,y:2, dir:"down", look:"yaprak", talk:guardianTalk(GUARD.yaprak) }];

NPCS.kar=[ mkDriver("kar"),
  mkTrainer("zeynep",15,7,"down","sazci",1),
  mkTrainer("balyoz",20,8,"left","defineci",1,{show:()=>!flag("t_balyoz")}),
  mkFolk("kar_k",10,7,"down","dede","Bekir Dede", ()=> flag("t_balyoz")
    ? "Yol açıldı. Sürgü'ye inerken ayağını sağlam bas, çamurdur."
    : "Doğu yolunda biri titreye titreye nöbet tutuyor. Acıdım, çay götürdüm; içmedi, “mesaideyim” dedi.") ];
NPCS.sifa_k=[mkHealer("sifaci_k","Şifacı Fadime")];
NPCS.dukkan_k=[mkKeeper("bakkal_k","Bakkal Osman",STOCK_A)];

NPCS.yagmur=[ mkDriver("yagmur"),
  mkTrainer("ihsan",10,7,"down","balikci",1),
  mkFolk("yagmur_k",6,7,"down","koylu","Hatun", ()=> flag("seal_ruh")
    ? "Eren'in yüzü güldü; yıllardır görmemiştim."
    : ["Eren'in konağı yolun doğu ucunda. Kapıyı çalma, zaten duyar.",
       "Geceleri sazlığın üstünde kor gibi bir kuş dolanır. Gündüz hiç görmedim."]) ];
NPCS.sifa_y=[mkHealer("sifaci_y","Şifacı Şerife")];
NPCS.dukkan_y=[mkKeeper("bakkal_y","Bakkal Hilmi",STOCK_B)];
NPCS.bekci_y=[{ id:"eren", x:5,y:2, dir:"down", look:"eren", talk:guardianTalk(GUARD.eren) }];

NPCS.saray=[
  { id:"nine_p", x:4,y:9, dir:"right", look:"nine", talk:nineSaray },
  { id:"poyraz_p", x:8,y:9, dir:"left", look:"poyraz", talk:rival3Talk },
  mkTrainer("kurek2",2,6,"right","defineci",4,{show:()=>!flag("t_kurek2")}),
  mkTrainer("capa",10,4,"left","defineci",4,{show:()=>!flag("t_capa")}),
  { id:"reis", x:6,y:2, dir:"down", look:"reis", sight:2, trainer:"reis", show:()=>!flag("reis"), talk:reisTalk },
];
