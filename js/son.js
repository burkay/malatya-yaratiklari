"use strict";
/* ============================================================
   son — what there is to do once the seal is back (v3.0):
   · the festival arena in the caravanserai courtyard: the five
     guardians, the rival and the mentor, one after another
   · the dawn at Nemrut: the stone eagle wakes at sunrise
   · rewards for filling the creature journal
   · the quest list (ui.js shows it) and the post-game objective
   Also: wild creatures are stronger after the ending (postLv).

   Flags added here:
     arena_in     the crier has explained the arena
     arena        how many of the seven arena opponents are beaten (a number)
     arena_done   all seven → "Malatya Ustası"
     d12 / d22    journal rewards handed out · usta: the journal is complete
   ============================================================ */

// once the seal is back the wild grows stronger (world.js rollEncounter, yan.js rollFish, the map)
const postLv=l=>flag("ending") ? Math.min(40,l+8) : l;

/* ============================================================
   THE ARENA
   ============================================================ */
const ARENA_LOSE="Arenada yenilmek ayıp değil. Takımın dinlendi; hazır olunca yeniden dene.";
Object.assign(TRAINERS,{
  a_irmak:{ name:"Irmak", cls:"Su Bekçisi", soft:true, money:300, music:"boss", loseText:ARENA_LOSE,
    party:[["sazejder",29],["golaga",29],["bulutkurba",30],["selkagan",31]],
    intro:"Şenlik diye yumuşak oynayacağımı sanma. Hazır mısın?", win:"Bugün akıntı senden yana. Çok iyi maçtı." },
  a_kaya:{ name:"Kaya", cls:"Taş Bekçisi", soft:true, money:320, music:"boss", loseText:ARENA_LOSE,
    party:[["bozkurt",30],["orcikan",30],["nemrulkan",31],["aslankale",32]],
    intro:"Taş yerinde ağırdır. Bakalım bugün beni yerimden kim oynatacak.", win:"Oynattın. Hem de yerinden." },
  a_alaz:{ name:"Alaz", cls:"Ateş Bekçisi", soft:true, money:340, music:"boss", loseText:ARENA_LOSE,
    party:[["kavurbas",31],["nemrulkan",31],["korpuhu",32]],
    intro:"Şenlik ateşi yandı! Benimki ondan da sıcak; uyarmadı deme.", win:"Söndüm ama keyfim yerinde!" },
  a_yaprak:{ name:"Yaprak", cls:"Meyve Bekçisi", soft:true, money:360, music:"boss", loseText:ARENA_LOSE,
    party:[["yelyaprak",32],["pekmezkanat",32],["orcikan",32],["hasatsah",33]],
    intro:"Çiçekler açtı, rüzgâr tatlı tatlı esiyor. Tam maç havası!", win:"Rüzgâr bugün senden esti." },
  a_eren:{ name:"Eren", cls:"Ruh Bekçisi", soft:true, money:380, music:"boss", loseText:ARENA_LOSE,
    party:[["tipitilki",33],["korpuhu",33],["aslankale",33],["hasatsah",34]],
    intro:"Battalruh'u yatıştıran el titremez. Yine de bir bakalım.", win:"Elin de yüreğin de sağlam." },
  a_poyraz:{ name:"Poyraz", cls:"Rakip", soft:true, money:450, music:"rival", loseText:ARENA_LOSE,
    party:()=>[["korpuhu",33],["sazejder",33],["pekmezkanat",34],["kavurbas",34], rivalMon(35)],
    intro:"Kazanı karıştırdım, kolum ısındı. Bu sefer farklı olacak, görürsün!", win:"Olmadı! Neyse… En azından kazan benim." },
  a_nine:{ name:"Zeliha Nine", cls:"Usta", soft:true, money:800, music:"final", loseText:ARENA_LOSE,
    party:[["pekmezkanat",34],["golaga",34],["nemrulkan",35],["aslankale",35],["selkagan",35],["hasatsah",36]],
    intro:"Sana ilk yoldaşını ben verdim evladım. Bakalım ne kadar büyümüşsün.", win:"Aferin {ad}. Usta, çırağına yenildiği gün sevinir." },
});
const ARENA=["a_irmak","a_kaya","a_alaz","a_yaprak","a_eren","a_poyraz","a_nine"];
const arenaN=()=>Math.max(0, Math.min(ARENA.length, G.flags.arena|0));
const arenaWho=id=>`${TRAINERS[id].cls} ${TRAINERS[id].name}`;
async function arenaTalk(){
  const T="Tellal Hıdır";
  if(!flag("arena_in")){
    G.flags.arena_in=true;
    await say(whoSays(T, [
      "Duyduk duymadık demeyin! Şenlik Arenası açılmıştır!",
      "Beş bekçi, bir rakip, en sonda da Kayısı Ustası. Yedisini de yenene “Malatya Ustası” denir.",
      "Her dövüşten sonra takımın dinlendirilir; yenilirsen bir şey kaybetmezsin. Yendiklerinle dilediğin kadar yeniden dövüşebilirsin." ]));
  }
  healParty(); updateWorldHud();                       // you always step into the ring rested
  const n=arenaN(), next=n<ARENA.length ? ARENA[n] : null, opts=[], ids=[];
  if(next){ opts.push(`Sıradaki: ${arenaWho(next)}`); ids.push(next); }
  for(let i=0;i<n;i++){ opts.push(`Yeniden: ${arenaWho(ARENA[i])}`); ids.push(ARENA[i]); }
  opts.push("Sonra");
  const c=await ask({who:T, text: next ? `Arenada ${n}/${ARENA.length} galibiyetin var. Kiminle dövüşeceksin?`
                                       : "Malatya Ustası! Canın kiminle dövüşmek ister?"}, opts, {cancel:opts.length-1});
  if(c===undefined || c>=ids.length) return;
  const id=ids[c], tr=TRAINERS[id];
  await say({who:tr.name, text:tr.intro});
  const r=await trainerBattle(tr);
  healParty(); updateWorldHud();
  if(!r.won){ await say({who:T, text:"Olur böyle şeyler! Takımın dinlendi; hazır olunca yine gel."}); return; }
  await say({who:tr.name, text:tr.win});
  if(id!==next) return;
  G.flags.arena=n+1; saveGame();
  if(n+1<ARENA.length){
    await say({who:T, text:`${n+1}/${ARENA.length}! Sıradaki rakibin ${arenaWho(ARENA[n+1])}. Takımın dinlendi; hazır olunca söyle.`});
    return;
  }
  setFlag("arena_done"); give("altin",3); give("pestil",5); jingle("evo");
  await say([...whoSays(T, ["Yedide yedi! Duyduk duymadık demeyin: {ad} artık MALATYA USTASI!",
                            "Şenlik heyetinden üç Altın Küp'le beş Pestil. Hak ettin."]),
             "Arenayı tamamladın! Dilediğin rakiple yeniden dövüşebilirsin."]);
}

// the courtyard: a stone-floored room behind the caravanserai gate (world.js: exit at Battalgazi 9,4)
AREAS.arena={ name:"Kervansaray Avlusu", interior:true, parent:"bahce", climate:"avlu", enc:[],
  build:buildRoom(13,10,{to:"bahce",tx:10,ty:4,dir:"right"},(set,rect)=>{
    rect(4,4,8,6,T_RUG); set(1,1,T_TABLE); set(11,1,T_TABLE); set(1,8,T_SHELF); set(11,8,T_SHELF); }) };
LOOKS.tellal={skin:"#e0b088", top:"#b8324a", style:"cap", body:"#2f5f8f", arm:"#254c73", feet:"#2a2a30", beard:"#3a2a22"};
WHO_LOOK["Tellal Hıdır"]="tellal";
const arenaSay=(who,before,after)=>talk(who, ()=>flag("arena_done") ? after : before);
NPCS.arena=[
  { id:"tellal", x:6,y:2, dir:"down", look:"tellal", talk:arenaTalk },
  { id:"a_s_irmak",  x:2,y:3,  dir:"right", look:"irmak",  talk:arenaSay("Irmak",  "Tohma'nın suyu bu yıl gürül gürül. Sıran gelince Tellal'a söyle.", "Malatya Ustası ha? Su bile önünde durulur artık.") },
  { id:"a_s_kaya",   x:2,y:6,  dir:"right", look:"kaya",   talk:arenaSay("Kaya",   "Höyük sustu, ben de rahat uyuyorum. Arenada görüşürüz.", "Taş gibi sağlam bir ustamız oldu.") },
  { id:"a_s_alaz",   x:10,y:3, dir:"left",  look:"alaz",   talk:arenaSay("Alaz",   "Şenlik ateşini ben yaktım, gördün mü? Arenada daha da harlayacağım!", "Ateşim sana yetmedi. Seneye yine denerim!") },
  { id:"a_s_yaprak", x:10,y:6, dir:"left",  look:"yaprak", talk:arenaSay("Yaprak", "Çiçek kokusu buraya kadar geliyor. Senin sayende.", "Bahçeler de arena da senden sorulur.") },
  { id:"a_s_eren",   x:4,y:1,  dir:"down",  look:"eren",   talk:arenaSay("Eren",   "Battalruh'un uykusu derin. İçim rahat.", "Ruhun da ustalaştı. Belli oluyor.") },
];
// after the ending the guardians are here, not in their halls
for(const [room,id] of [["bekci_t","irmak"],["bekci_h","kaya"],["bekci_n","alaz"],["bekci_r","yaprak"],["bekci_y","eren"]]){
  const g=(NPCS[room]||[]).find(n=>n.id===id); if(g) g.show=()=>!flag("ending");
}

/* ============================================================
   THE DAWN AT NEMRUT
   One of the stone heads is an eagle. After the ending it wakes
   with the first light: a legendary fight, again every dawn
   until it has been caught.
   ============================================================ */
const isDawn=()=>{ const t=(CLOCK%DAYLEN)/DAYLEN; return t>=0.88 || t<0.05; };
// → Promise<{won,caught}>: a legendary fight (no running, it can be caught, a loss costs nothing)
function legendFight(id,lvl,lose){
  return new Promise(res=>{
    G.battleDone=res; sfx("encounter");
    flashTo(()=>beginBattle([makeCombatant(id,{level:lvl})], null, {legend:true, lose}));
  });
}
async function dawnTalk(){
  if(!flag("ending")){ await say("Nemrut'un taş başları. İçlerinden biri kartal; gözleri doğuya, gün doğumuna bakıyor."); return; }
  if(G.dex.tankartal>=2){ await say("Kartalın yeri boş; o artık seninle. Öbür başlar doğuya bakmayı sürdürüyor."); return; }
  if(!partyAlive().length){ await say("Yaratıkların ayakta değil. Önce şifahaneye uğra."); return; }
  if(!isDawn()){
    if(await ask("Taş kartalın gözleri doğuya bakıyor. Köylüler, gün doğarken canlandığını söyler. Şafağı burada bekler misin?",
                 ["Bekle","Vazgeç"], {cancel:1})!==0) return;
    await new Promise(res=>flashTo(()=>{ CLOCK+=((0.9*DAYLEN-(CLOCK%DAYLEN))+DAYLEN)%DAYLEN; NIGHT=nightF(); res(); }));
    await say("Kayaların dibine oturdun. Gece ağır ağır geçti… Ufuk kızarmaya başladı.");
  }
  await say(["Güneşin ilk ışığı taş kartalın gagasına vurdu. Taş çatırdıyor…", {who:"Tankartal", text:"Kıııy!"}]);
  const r=await legendFight("tankartal",32,"Tankartal göğe yükselip gözden kayboldu. Takımın toparlandı; bir sonraki şafakta yine gelir.");
  if(r.caught) await say("Tankartal artık yoldaşın! Nemrut'un şafağı seninle.");
  else if(r.won) await say("Tankartal yeniden taşa döndü. Bir sonraki şafakta yine uyanır; yoldaş etmek istersen küp at.");
}
SPOT_TALK["nemrut:13,13"]=dawnTalk;                    // world tiles: the head at the west foot, faced from below
{ const f=(NPCS.nemrut||[]).find(n=>n.id==="koz_k");   // Közlü Fatma knows the rumour
  if(f){ const chat=f.talk;
    f.talk=async n=>{
      if(flag("ending") && !(G.dex.tankartal>=2)){
        await say({who:"Közlü Fatma", text:"Şafak sökerken taş kartalın gözleri kızarır derler. Başların batı dibinde dur da bak."}); return; }
      return chat(n); }; } }

/* ============================================================
   THE JOURNAL — Zeliha Nine rewards a growing collection
   ============================================================ */
async function nineFest(){
  const N="Zeliha Nine", k=dexCounts();
  for(const [n,f,item,q,text] of [
        [12,"d12","bakir",3,"Defter'inde on iki yoldaş olmuş! Al evladım, üç Bakır Küp; devamını getir."],
        [22,"d22","altin",3,"Yirmi iki yoldaş! Defter'in dolmaya yüz tuttu. Üç Altın Küp senin."] ])
    if(k.own>=n && !flag(f)){ give(item,q); setFlag(f); sfx("caught"); await say({who:N, text}); return; }
  if(k.own>=k.total && !flag("usta")){
    give("altin",5); setFlag("usta"); jingle("evo");
    await say([...whoSays(N, ["{ad}… Defter'in tamam! Malatya'nın bütün yaratıklarını tanıyan ilk kişi sensin.",
                              "Bu köyde bana “usta” derler. Bugünden sonra sana da diyecekler. Al, beş Altın Küp; gerçi artık pek işine yaramaz!"]),
               "Yaratık Defteri tamamlandı. Tebrikler!"]);
    return;
  }
  const goal = !flag("d12") ? "On iki olunca bana uğra." : !flag("d22") ? "Yirmi iki olunca bana uğra." : flag("usta") ? "Hepsi tamam; maşallah." : "Hepsini tamamlarsan sana söyleyeceklerim var.";
  const tips=[];
  if(!flag("arena_done")) tips.push("Kervansarayın kapısı açıldı; avluda arena kurulmuş.");
  if(!(G.dex.tankartal>=2)) tips.push("Bir de derler ki Nemrut'un taş kartalı gün doğarken canlanırmış.");
  await say(whoSays(N, ["Çiçek kokusunu alıyor musun {ad}? Eline, yüreğine sağlık evladım.",
                        `Defter'inde ${k.own}/${k.total} yoldaş var. ${goal}`, ...tips]));
}
{ const n=NPCS.bahce.find(x=>x.id==="nine_s"); if(n) n.talk=nineFest; }

/* ============================================================
   WHAT IS LEFT TO DO — the HUD line after the ending, and the
   quest list (G, or a tap on that line; ui.js buildQuests)
   ============================================================ */
function postObjective(){
  if(!flag("arena_done")) return `Şenlik zamanı! Kervansaray avlusundaki arenaya uğra (${arenaN()}/${ARENA.length}).`;
  if(!(G.dex.tankartal>=2)) return "Köz'de, taş başların dibinde şafağı bekle.";
  const k=dexCounts();
  return k.own<k.total ? `Yaratık Defteri: ${k.own}/${k.total}.` : "Malatya Ustası! Her şey tamam.";
}
function questList(){
  const L=[], add=(t,s,done)=>L.push({t, s, done:!!done});
  const sc=sealCount(), left=(flag("seal_su") ? [] : ["Su: Tohma"]).concat(sealsLeft());
  add("Beş mühür", sc>=5 ? "Beşi de sende." : `${sc}/5 · Kalanlar → ${left.join(" · ")}`, sc>=5);
  add("Aslantepe Sarayı", flag("reis") ? "Defineci başı Sedat Abi yenildi." : sc>=5 ? "Höyük'teki taş kapıdan gir." : "Beş mühür bir araya gelmeden kapı açılmaz.", flag("reis"));
  add("Battalruh", flag("ending") ? "Yatıştı; şenlik başladı." : "Sarayın sunağında uyuyor.", flag("ending"));
  if(sc>=1 && sc<5){ const ev=eventHint(); if(ev) add("Bu köyde", ev, false); }       // olay.js: the village's own trouble
  add("Dursun'un Dutkuş'u", flag("q_dutkus") ? "Gösterdin; ödülünü aldın." : "Battalgazi'de Bahçıvan Dursun bir Dutkuş görmek istiyor.", flag("q_dutkus"));
  add("Nuri Amca'nın oltası", flag("q_sazkeler") ? "Gösterdin; ödülünü aldın." : "Tohma'da Nuri Amca bir Sazkeler görmek istiyor.", flag("q_sazkeler"));
  for(const q of ERRANDS) if(G.flags["v_"+q.area]) add(q.title, flag(q.flag) ? "Tamam; ödülünü aldın." : q.hint, flag(q.flag));   // olay.js: only villages you have seen
  const trees=G.garden.plots.filter(Boolean).length;
  add("Bahçe", !flag("g_fidan") ? "Battalgazi'de Bahçıvan Dursun'la konuş." : `${trees}/4 ocakta ağaç var.`, trees>=4);
  add("Olta", !(G.bag.olta>0) ? "Tohma'da Balıkçı Sami'yi yen." : G.dex.alapul>=2 || G.dex.golaga>=2 ? "Alapul'u tuttun." : "Bir su kenarında Alapul tut.",
      G.dex.alapul>=2 || G.dex.golaga>=2);
  const k=dexCounts();
  add("Yaratık Defteri", `${k.own}/${k.total} yoldaş · ${k.seen} görüldü`, k.own>=k.total);
  if(flag("ending")){
    add("Şenlik Arenası", flag("arena_done") ? "Malatya Ustası!" : `${arenaN()}/${ARENA.length} · Battalgazi'de kervansaray avlusu.`, flag("arena_done"));
    add("Nemrut'ta gün doğumu", G.dex.tankartal>=2 ? "Tankartal yoldaşın." : "Köz'de taş başların batı dibinde şafağı bekle.", G.dex.tankartal>=2);
    add("Battalruh'u yoldaş et", G.dex.battalruh>=2 ? "Yoldaşın." : "Sarayın sunağında gücünü yeniden sına.", G.dex.battalruh>=2);
  }
  return L;
}
