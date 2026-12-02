"use strict";
/* ============================================================
   act1 — Perde 1 of "Kırık Mühür": Battalgazi → Tohma → Su Mührü.
   Cast, trainers, where everyone stands, and their scripts.
   Perde 2–3 (the other four seals, the palace, the finale) are in act2.js.

   Story flags used here (G.flags):
     starter      a first creature has been chosen     starterId / rival = species ids
     rival1       first rival fight is over (win or lose) → east gate opens
     t_<id>       trainer <id> beaten
     seal_su      Su Mührü obtained → Höyük and Köz roads open
     q_dutkus / q_sazkeler   side quests done
     respawn      village of the last healer visited
   ============================================================ */
const SEAL_FLAGS=["seal_su","seal_tas","seal_ates","seal_meyve","seal_ruh"];
const sealCount = ()=>SEAL_FLAGS.filter(f=>flag(f)).length;
function healParty(){
  for(const id of G.party){ const r=G.roster[id]; if(r){ delete r.hp; r.st=null; } }
}
function give(id,n){ G.bag[id]=(G.bag[id]||0)+n; gotCard({ic:id, name:ITEMS[id].name, n, bag:true}); }   // every gift shows on a card of its own (ui.js)
function giveMoney(n){ G.money+=n; gotCard({ic:"coin", name:"Altın", note:"+"+n}); }

// one-line objective shown under the party chip
function objective(){
  if(!flag("rival1")) return "Zeliha Nine'nin evine git (evinin hemen sağında).";
  if(!flag("seal_su")){
    const here=(AREAS[AREA]||{}).parent||AREA;
    if(here!=="kanyon") return "Doğu kapısından Tohma Köyü'ne git.";
    return flag("t_defineci1") ? "Konağa gir, Su Bekçisi Irmak'la konuş." : "Su Bekçisi'nin konağını bul.";
  }
  return objective2();                             // act2.js: the other four seals and the finale
}

/* ---------- trainers ---------- */
Object.assign(TRAINERS,{
  rival1:{ name:"Poyraz", cls:"Rakip", soft:true, money:50, music:"rival",
    party:()=>[[G.flags.rival||"aslatas", 3]],      // a gentle first fight: Sv 3 knows only Toslama
    loseText:"Poyraz bu sefer daha iyiydi. Zeliha Nine takımını bir güzel toparladı." },
  cirak:{ name:"Kerem", cls:"Çırak", money:40, party:[["komes",3],["dutkus",4]],
    intro:"Bir dakika, o yeni yoldaşın mı? Çok iyi ya! Hemen benimkilerle tanıştıralım.",
    win:"Vay, ciddi ciddi iyisin! Zeliha Nine seni boşuna seçmemiş.",
    after:"Ben biraz daha antrenman yapacağım. Rövanşı isterim, haberin olsun!" },
  balikci:{ name:"Sami", cls:"Balıkçı", money:60, party:[["sazkeler",6]],
    intro:"Şşt, sessiz! Üç saattir bekliyorum, balık tam gelecekti… Neyse, kaçtı zaten. Gel, bari bir maç yapalım!",
    win:"Bugün ne balık tuttum ne maç aldım. Tam benim günüm.",
    after:"Tohma'nın balığı da yaratığı da inatçıdır; sabredeceksin. Ben hâlâ sabrediyorum." },
  sazci:{ name:"Derya", cls:"Sazcı", money:80, party:[["tohmakan",6],["komes",7]],
    intro:"Hop, sazlıkta ne işin var? Burası benim stüdyom, prova yapıyorum!",
    win:"Tamam tamam, sazlık hepimizin. Ama sessiz ol, kayıttayım.",
    after:"Sazkeler'le ikili olduk: o sazı kemiriyor, ben üflüyorum. Düdük böyle çıkıyor." },
  /* The Defineciler speak today's Turkish (user, v3.9.12: "çok basit diyaloglar, daha modern olsun") and
     their boss is "Sedat Abi", never "Reis". Only the words changed: his id, flags and look stay `reis`. */
  defineci1:{ name:"Kürek", cls:"Defineci", money:120, party:[["komes",6],["aslatas",7]],
    intro:["Hop hop, nereye? Burası kazı ala… yani özel mülk. Giriş yok!",
           "Sedat Abi açık konuştu: “Mühre kimse yaklaşmayacak.” Kusura bakma, ben işimi yapıyorum."],
    win:"Eyvah! Sedat Abi bunu duyarsa beni gruptan atar… Ben kaçtım!",
    after:"…" },
  irmak:{ name:"Irmak", cls:"Su Bekçisi", money:300, music:"boss", party:[["sazkeler",9],["tohmakan",10]] },
});

/* ---------- small script builders ---------- */
const talk = (who, fn)=> Object.assign(async ()=>{ await say([].concat(fn()).map(t=>({who, text:t}))); }, {who});   // .who: read by the release check
// "show me a <species>" side quest
function showQuest(o){
  return async ()=>{
    if(flag(o.flag)){ await say({who:o.who, text:o.after}); return; }
    if(!G.roster[o.species]){ await say({who:o.who, text:o.ask}); return; }
    o.reward(); setFlag(o.flag); sfx("caught");
    await say({who:o.who, text:o.thanks});
  };
}
const shopTalk = (who, stock)=> async ()=>{
  if(!SELLABLE.some(id=>G.bag[id]>0)){               // nothing a shop buys on you: straight to the shelves
    await say({who, text:"Hoş geldin! Ne lazımsa söyle."});
    openShop(stock, who); return;
  }
  const i=await ask({who, text:"Hoş geldin! Alışveriş mi, satış mı?"}, ["Alışveriş","Satış","Vazgeç"], {cancel:2});
  if(i===0) openShop(stock, who);
  else if(i===1) await sellTalk(who);                // yan.js: kayısı and gün kurusu
};

/* ---------- the opening ---------- */
function startStory(){
  enterWorld(true);
  const a=AREA_CACHE.bahce;
  placePlayer(a.start[0], a.start[1], "down"); snapCam(G.world);
  runScript(async ()=>{
    await say([
      "Battalgazi, hasat şenliğinden bir gün önce…",
      "Ama bu sabah bir tuhaflık var: bahçedeki kayısılar çiçek açmamış, otlardaki yaratıklar da huysuz.",
      {who:"Zeliha Nine", text:"{ad}! Uyandıysan bana gel evladım. Hemen sağdaki ev, kapı açık!"},
      TOUCH ? "Yön tuşlarıyla yürü, A ile konuş, B'ye basılı tutarak koş. Bir kapıdan girmek için üstüne yürümen yeter."
            : "Ok tuşları ya da WASD ile yürü, Shift'e basılı tutarak koş, Boşluk ile konuş. Bir kapıdan girmek için üstüne yürümen yeter.",
      "Üstünde balon olan yerlere yaklaş: ne işe yaradıklarını söylerler. Köyün çıkışları kuleli kapılardır; levhada yolun nereye gittiği yazar.",
    ]);
  });
}

/* ---------- Zeliha Nine: the starter + the first rival fight ---------- */
async function nineScene(){
  const N="Zeliha Nine", P="Poyraz";
  if(!flag("starter")){
    await say([
      {who:N, text:"Gel {ad}, gel. Dün gece Aslantepe'den gelen gümbürtüyü sen de duydun mu?"},
      {who:N, text:"Defineciler höyüğü kazmış. Beş doğayı dengede tutan mührü sökmeye kalkmışlar; mühür beşe bölünüp dört bir yana saçılmış."},
      {who:N, text:"Mühür yerine dönmezse ne kayısı çiçek açar ne yaratıklar durulur. Şenlik de yalan olur."},
      {who:N, text:"Her parça kendi doğasının köyüne düşer; onu o köyün bekçisi saklar. İlki Su Mührü: Tohma'da, Bekçi Irmak'ta."},
      {who:N, text:"Ama yola yoldaşsız çıkılmaz. Bak bakalım, hangisi sana ısındı?"},
    ]);
    const id=await pickStarter();
    G.flags.starterId=id;
    G.flags.rival=PLAYER_PICKS[(PLAYER_PICKS.indexOf(id)+1)%PLAYER_PICKS.length];
    setFlag("starter");
    await say({who:N, text:`${SPECIES[id].name} ha? İyi seçim. Gözünün içine bak; o da seni seçti.`});
  }
  if(!flag("rival1")){
    const rv=SPECIES[G.flags.rival||"aslatas"].name;
    await say([
      {who:P, text:`Dur dur dur! {ad} yola çıkıyorsa ben evde oturmam. Benim yoldaşım da ${rv}, tanış!`},
      {who:P, text:"Hadi bir maç yapalım. İddiaya var mısın? Kaybeden, şenlikte kazan karıştırır!"},
    ]);
    const r=await trainerBattle(TRAINERS.rival1);
    await say({who:P, text: r.won
      ? "Tamam tamam, şanstı o! Tohma'ya senden önce varıyorum, orada görüşürüz."
      : "İşte bu! Kazan sende, kaşığını hazırla. Hadi, Tohma'da görüşürüz!"});
    healParty(); give("kup",5); give("kuru",3);
    setFlag("rival1");                               // Poyraz dashes off; the east gate opens
    sfx("heal");
    await say([
      {who:N, text:"Koşa koşa gitti, deli çocuk. Sen bir nefes al; yaratığını toparladım."},
      {who:N, text:"Al şunları {ad}: beş Kayısı Küpü, üç de Gün Kurusu. Vahşi bir yaratığı yoldaş etmek istersen önce canını azalt, sonra Çanta'dan küp at."},
      {who:N, text:"Doğu kapısından Tohma'ya çık. Yaralanırsan şifahaneye uğra, parası pulu yok. Haydi, yolun açık olsun."},
    ]);
  }
}
async function nineTalk(){
  const N="Zeliha Nine";
  if(!flag("rival1")) return nineScene();
  if(flag("seal_su")) return nineAct2();           // act2.js: what is left, and the way to the palace
  await say({who:N, text:"Tohma doğuda, kapıdan çıkınca. Bekçi Irmak biraz serttir ama adildir; gözün korkmasın."});
}
AREA_ENTER.usta_ev = ()=>{ if(!flag("rival1")) runScript(nineScene); };

/* ---------- Irmak: the Su Mührü ---------- */
async function irmakTalk(){
  const I="Irmak";
  if(flag("seal_su")){
    await say({who:I, text:"Su Mührü emin ellerde. Öbür bekçiler de seni deneyecek; acele etme, su gibi sakin kal."});
    return;
  }
  await say([
    {who:I, text:"Demek Zeliha Nine'nin gönderdiği sensin. Kapıdaki maskeliyi de sen göndermişsin; eline sağlık, epeydir canımı sıkıyordu."},
    {who:I, text:"Ama mühür bana emanet; öyle herkese veremem. Önce seni bir göreyim."},
    {who:I, text:"Tohma'nın suyu sakin görünür ama akıntısı serttir. Ben de öyleyim. Hazırsan başlıyoruz!"},
  ]);
  const r=await trainerBattle(TRAINERS.irmak);
  if(!r.won) return;
  G.flags.t_irmak=true; setFlag("seal_su"); sfx("caught");
  gotCard({ic:"seal", name:"Su Mührü", note:"1/5"}); give("bakir",2); give("pestil",2);
  await say([
    {who:I, text:"Akıntıya karşı yüzmeyi biliyorsun, tebrikler. Su Mührü artık sende. İki Bakır Küp'le iki Pestil de yanında olsun."},
    {who:I, text:"Öbür parçalar da kendi köylerinde: Taş Mührü Höyük'te, Ateş Mührü Köz'de. Defineciler de peşlerinde; oyalanma."},
    "Höyük ve Köz yolları açıldı. Dolmuşlar da çalışmaya başladı: bir kere yürüyerek gittiğin köye sonra duraktan dönebilirsin.",
  ]);
}

/* ============================================================
   WHO STANDS WHERE
   ============================================================ */
NPCS.bahce=[
  { id:"dursun", x:13,y:5, dir:"down", look:"bahcivan", roam:true,
    talk:showQuest({ who:"Bahçıvan Dursun", species:"dutkus", flag:"q_dutkus",
      ask:"Ağaçlar çiçek açmadı, Dutkuşlar da bahçeye uğramaz oldu. Bir tane yakalayıp bana gösterir misin? Cıvıltılarını özledim.",
      thanks:"Aa, Dutkuş! Demek hâlâ buralardalar; içim rahatladı. Al, bir Bakır Küp'le iki Gün Kurusu senin.",
      after:"Dutkuş'una iyi bak. Çiçekler açınca yine gel.",
      reward:()=>{ give("bakir",1); give("kuru",2); } }) },
  { id:"elif", x:8,y:8, dir:"up", look:"kiz", roam:true,
    talk:talk("Elif", ()=> G.party.length
      ? ["Otların içinde yürürsen vahşi yaratık çıkıyor! Taktik şu: önce canını azalt, sonra küp at. Öyle çok daha kolay yakalanıyor.",
         "Bence Tohma'ya tek yoldaşla gitme. Buradaki Dutkuş'la Kömeş, Su türüne karşı çok iyi iş çıkarıyor."]
      : "Senin daha yoldaşın yok mu? Hemen Zeliha Nine'ye git, o veriyor!") },
  { id:"hasan", x:11,y:13, dir:"right", look:"dede",
    talk:talk("Hasan Dede", ()=> flag("seal_su")
      ? "Mührü almışsın, bravo! Höyük yolu artık sana açık."
      : "Güneydeki Höyük yolunu kapattılar. Dün geceki gümbürtüden sonra iyi de yaptılar; ben bile yerimden zıpladım.") },
  { id:"kerem", x:19,y:8, dir:"up", look:"cirak", sight:1, trainer:"cirak", talk:trainerTalk("cirak") },
];
NPCS.usta_ev=[
  { id:"nine", x:4,y:2, dir:"down", look:"nine", talk:nineTalk },
  { id:"poyraz", x:6,y:4, dir:"left", look:"poyraz", show:()=>!flag("rival1"),
    talk:talk("Poyraz", ()=>"Önce Nine konuşsun, sonra sıra bende!") },
];
NPCS.sifa_b  =[ { id:"sifaci_b", x:4,y:1, dir:"down", look:"sifaci", talk:()=>useHealer("Şifacı Hatice") } ];
NPCS.dukkan_b=[ { id:"bakkal_b", x:4,y:1, dir:"down", look:"bakkal", talk:shopTalk("Bakkal Rıza", ["kup","kuru","pekmez","fidan"]) } ];

NPCS.kanyon=[
  { id:"sami",  x:9,y:7,   dir:"down", look:"balikci", sight:1, trainer:"balikci", talk:trainerTalk("balikci") },
  { id:"derya", x:14,y:10, dir:"left", look:"sazci",   sight:4, trainer:"sazci",   talk:trainerTalk("sazci") },
  { id:"kurek", x:30,y:14, w:true, dir:"down", look:"defineci", sight:2, trainer:"defineci1", talk:trainerTalk("defineci1"),   // world tiles: right on the hall's doorstep
    show:()=>!flag("t_defineci1") },
  { id:"nuri", x:8,y:9, dir:"up", look:"dede",
    talk:showQuest({ who:"Nuri Amca", species:"sazkeler", flag:"q_sazkeler",
      ask:"Sazlıkta bir Sazkeler var, oltamı kemirip duruyor. Bu üçüncü oltam! Yakalayıp bir göster de şu yaramazın yüzünü göreyim.",
      thanks:"Hah, işte bu! Demek oltalarımı yiyen sendin… Al, iki Pestil; emeğinin karşılığı.",
      after:"Oltam artık sağlam. Sazkeler'e selam söyle; ama oltama yaklaşmasın.",
      reward:()=>give("pestil",2) }) },
  { id:"gulsum", x:20,y:7, dir:"left", look:"koylu",
    talk:talk("Gülsüm", ()=> flag("t_defineci1")
      ? "Maskeli gitti, oh be! Bu arada bir tüyo: Irmak'ın yaratıkları Su türü. Yanında Meyve türü bir yoldaş varsa işin kolay; Taş ile Ateş suda çabuk yorulur."
      : "Konağın önündeki maskeli adamı gördün mü? Sabahtan beri kapıda dikiliyor, hiç hoşuma gitmedi. Bekçi Irmak içeride, haberi bile yok.") },
];
NPCS.bekci_t =[ { id:"irmak", x:5,y:2, dir:"down", look:"irmak", talk:irmakTalk } ];
NPCS.sifa_t  =[ { id:"sifaci_t", x:4,y:1, dir:"down", look:"sifaci", talk:()=>useHealer("Şifacı Zehra") } ];
NPCS.dukkan_t=[ { id:"bakkal_t", x:4,y:1, dir:"down", look:"bakkal", talk:shopTalk("Bakkal Cemal", ["kup","bakir","kuru","pestil","pekmez"]) } ];

// The six villages beyond Tohma — their buildings, people and story — are in act2.js.

// who gets which face in the dialogue box
Object.assign(WHO_LOOK,{
  "Zeliha Nine":"nine", "Poyraz":"poyraz", "Irmak":"irmak", "Kürek":"defineci",
  "Kerem":"cirak", "Sami":"balikci", "Derya":"sazci",
  "Bahçıvan Dursun":"bahcivan", "Elif":"kiz", "Hasan Dede":"dede", "Nuri Amca":"dede", "Gülsüm":"koylu",
  "Şifacı Hatice":"sifaci", "Şifacı Zehra":"sifaci", "Gezgin Şifacı":"sifaci", "Şifacı":"sifaci",
  "Bakkal Rıza":"bakkal", "Bakkal Cemal":"bakkal",
});
