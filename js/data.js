"use strict";
/* ============================================================
   MALATYA YARATIKLARI — data
   Pure content tables: types, moves, species, items.
   Plain <script> files, no build, no deps (see CLAUDE.md).
   ============================================================ */
const VERSION="v3.9.10";                       // single source of truth — keep the ?v= in index.html in step
const LEVEL=5;                              // starter level
const START_BAG={kup:0, bakir:0, altin:0, kuru:0, pestil:0, pekmez:0, kayisi:0, fidan:0, olta:0};  // the mentor hands out the first jars
const START_MONEY=100;

/* ---------- Types & effectiveness chart ---------- */
const TYPES = ["Meyve","Su","Ateş","Taş","Ruh"];
const TYPE_COLOR = {Meyve:"#f3a23a",Su:"#4ea8ff",Ateş:"#ff6b4a",Taş:"#b6a98c",Ruh:"#b07bff",
                    "Yalın":"#cfd6e4"};   // Yalın = typeless moves only (not in CHART → always ×1, never STAB)
// chart[attacker][defender] = multiplier. A creature may have two types: the
// multipliers chain (see typeMult / calcDamage in battle.js).
const CHART = {
  Meyve:{Meyve:.5, Su:2,   Ateş:.5, Taş:2,   Ruh:.5},
  Su:   {Meyve:.5, Su:.5,  Ateş:2,  Taş:2,   Ruh:1 },
  Ateş: {Meyve:2,  Su:.5,  Ateş:.5, Taş:.5,  Ruh:1 },
  Taş:  {Meyve:.5, Su:.5,  Ateş:2,  Taş:1,   Ruh:2 },
  Ruh:  {Meyve:1,  Su:1,   Ateş:1,  Taş:.5,  Ruh:2 },
};

/* ============================================================
   MOVES — one table, referenced by id from the species learnsets.
   kind: damage | buff | debuff | heal | status
     damage : power/acc, optional secondary {status,chance} or {flinch:p}
     buff   : {stat,stages} on the user · debuff: {stat,stages} on the foe
     heal   : {ratio} of max HP · status: {status} (slp/frz/par/brn/psn/confuse)
   ============================================================ */
function mkMove(name,type,power,acc,kind,opt){return Object.assign({name,type,power,acc,kind},opt||{});}
const MOVES={
  // ---- Yalın (typeless) ----
  toslama:    mkMove("Toslama","Yalın",35,95,"damage"),
  tirmalama:  mkMove("Tırmalama","Yalın",40,100,"damage"),
  isirik:     mkMove("Isırık","Yalın",55,95,"damage",{flinch:.10}),
  cifte:      mkMove("Çifte","Yalın",65,90,"damage"),
  // ---- Meyve ----
  cekirdek:   mkMove("Çekirdek Atışı","Meyve",45,100,"damage"),
  gagavurusu: mkMove("Gaga Vuruşu","Meyve",42,100,"damage"),
  yaprakkeseri:mkMove("Yaprak Keseri","Meyve",45,100,"damage"),
  dalkirbaci: mkMove("Dal Kırbacı","Meyve",60,100,"damage"),
  dutbombasi: mkMove("Dut Bombası","Meyve",65,90,"damage",{status:"confuse",chance:.10}),
  ruzgarburgusu:mkMove("Rüzgâr Burgusu","Meyve",65,90,"damage",{flinch:.20}),
  kayisibombasi:mkMove("Kayısı Bombası","Meyve",70,85,"damage",{status:"confuse",chance:.10}),
  hasatfirtinasi:mkMove("Hasat Fırtınası","Meyve",95,85,"damage"),
  sifaozu:    mkMove("Şifa Özü","Meyve",0,100,"heal",{ratio:.5}),
  fotosentez: mkMove("Fotosentez","Meyve",0,100,"heal",{ratio:.5}),
  uykupoleni: mkMove("Uyku Poleni","Meyve",0,75,"status",{status:"slp"}),
  tatlikoku:  mkMove("Tatlı Koku","Meyve",0,100,"debuff",{stat:"atk",stages:-1}),
  tuysavurma: mkMove("Tüy Savurma","Meyve",0,100,"debuff",{stat:"atk",stages:-1}),
  savrulus:   mkMove("Savruluş","Meyve",0,100,"debuff",{stat:"atk",stages:-1}),
  // ---- Su ----
  sudarbesi:  mkMove("Su Darbesi","Su",45,100,"damage"),
  susicramasi:mkMove("Su Sıçraması","Su",45,100,"damage"),
  karpencesi: mkMove("Kar Pençesi","Su",45,100,"damage"),
  sutokati:   mkMove("Su Tokatı","Su",45,100,"damage"),
  dereakini:  mkMove("Dere Akını","Su",60,100,"damage"),
  kamiskamcisi:mkMove("Kamış Kamçısı","Su",65,90,"damage",{status:"par",chance:.10}),
  burgac:     mkMove("Burgaç","Su",70,85,"damage",{status:"frz",chance:.10}),
  buzsacmasi: mkMove("Buz Saçması","Su",70,90,"damage",{status:"frz",chance:.10}),
  saganak:    mkMove("Sağanak","Su",75,85,"damage",{status:"par",chance:.10}),
  selbaskini: mkMove("Sel Baskını","Su",95,85,"damage"),
  pulzirhi:   mkMove("Pul Zırhı","Su",0,100,"buff",{stat:"def",stages:2}),
  sazlikzirhi:mkMove("Sazlık Zırhı","Su",0,100,"buff",{stat:"def",stages:2}),
  kurkzirhi:  mkMove("Kürk Zırhı","Su",0,100,"buff",{stat:"def",stages:2}),
  balcikkalkani:mkMove("Balçık Kalkanı","Su",0,100,"buff",{stat:"def",stages:2}),
  sisperdesi: mkMove("Sis Perdesi","Su",0,100,"debuff",{stat:"atk",stages:-1}),
  camuratisi: mkMove("Çamur Atışı","Su",0,100,"debuff",{stat:"atk",stages:-1}),
  viraklama:  mkMove("Vıraklama","Su",0,100,"debuff",{stat:"atk",stages:-1}),
  tipi:       mkMove("Tipi","Su",0,80,"status",{status:"slp"}),
  // ---- Ateş ----
  kozatisi:   mkMove("Köz Atışı","Ateş",45,100,"damage"),
  kozgagasi:  mkMove("Köz Gagası","Ateş",45,100,"damage"),
  gunescarpmasi:mkMove("Güneş Çarpması","Ateş",45,100,"damage"),
  korpuskurtu:mkMove("Kor Püskürtü","Ateş",60,100,"damage"),
  alevtopu:   mkMove("Alev Topu","Ateş",75,85,"damage",{status:"brn",chance:.10}),
  alevdalisi: mkMove("Alev Dalışı","Ateş",75,85,"damage",{status:"brn",chance:.10}),
  kavurma:    mkMove("Kavurma","Ateş",75,85,"damage",{status:"brn",chance:.10}),
  volkanofkesi:mkMove("Volkan Öfkesi","Ateş",95,85,"damage",{status:"brn",chance:.10}),
  isinma:     mkMove("Isınma","Ateş",0,100,"buff",{stat:"atk",stages:2}),
  guneslenme: mkMove("Güneşlenme","Ateş",0,100,"buff",{stat:"atk",stages:2}),
  yakis:      mkMove("Yakış","Ateş",0,100,"debuff",{stat:"def",stages:-1}),
  kulbulutu:  mkMove("Kül Bulutu","Ateş",0,100,"debuff",{stat:"def",stages:-1}),
  pirilti:    mkMove("Pırıltı","Ateş",0,100,"debuff",{stat:"def",stages:-1}),
  // ---- Taş ----
  kabukvurusu:mkMove("Kabuk Vuruşu","Taş",35,100,"damage"),
  kayapencesi:mkMove("Kaya Pençesi","Taş",45,100,"damage"),
  bozkirpencesi:mkMove("Bozkır Pençesi","Taş",48,100,"damage"),
  cakilsavuru:mkMove("Çakıl Savuru","Taş",60,100,"damage"),
  tasyagmuru: mkMove("Taş Yağmuru","Taş",75,80,"damage",{flinch:.30}),
  surusaldirisi:mkMove("Sürü Saldırısı","Taş",75,85,"damage",{flinch:.20}),
  kalecokusu: mkMove("Kale Çöküşü","Taş",95,80,"damage"),
  kayakalkani:mkMove("Kaya Kalkanı","Taş",0,100,"buff",{stat:"def",stages:2}),
  uluma:      mkMove("Uluma","Taş",0,100,"buff",{stat:"atk",stages:2}),
  kukreme:    mkMove("Kükreme","Taş",0,100,"debuff",{stat:"atk",stages:-1}),
  tozbulutu:  mkMove("Toz Bulutu","Taş",0,100,"debuff",{stat:"atk",stages:-1}),
  // ---- Ruh ----
  ruhkilici:  mkMove("Ruh Kılıcı","Ruh",50,100,"damage"),
  golgepencesi:mkMove("Gölge Pençesi","Ruh",60,100,"damage"),
  gazivurusu: mkMove("Gazi Vuruşu","Ruh",80,80,"damage",{status:"par",chance:.30}),
  ataofkesi:  mkMove("Ata Öfkesi","Ruh",95,85,"damage"),
  savasnarasi:mkMove("Savaş Narası","Ruh",0,100,"buff",{stat:"atk",stages:2}),
  atasifasi:  mkMove("Ata Şifası","Ruh",0,100,"heal",{ratio:.5}),
};

/* ============================================================
   SPECIES
   base: hp, atk, def, spd · catch: Gen-1 catch rate (0..255)
   learn: [[level, moveId], …] — the whole evolution line shares one
          learnset; an evolved form says  learn:"<base id>"  instead.
   evo:   {to, lvl} — evolves after a battle once it is that level.
   size:  drawing scale (evolved forms are bigger).
   Drawings: base forms in art.js, evolved forms in art2.js.
   ============================================================ */
const SPECIES = {
  // ---- Meyve starter line ----
  kayisah:{ name:"Kayışah", types:["Meyve"], base:{hp:48,atk:50,def:50,spd:46}, color:"#f3a23a", catch:55,
    blurb:"Kayısı ejderi. Dengeli ve dayanıklı.", evo:{to:"altinsah",lvl:16},
    learn:[[1,"toslama"],[4,"sifaozu"],[6,"cekirdek"],[10,"uykupoleni"],[13,"dalkirbaci"],
           [18,"kayisibombasi"],[24,"cifte"],[30,"hasatfirtinasi"],[33,"golgepencesi"]] },
  altinsah:{ name:"Altınşah", types:["Meyve"], base:{hp:62,atk:66,def:64,spd:58}, color:"#f0a31f", catch:45, size:1.12,
    blurb:"Olgunlaşınca altın gibi parlar. Yaprak kanatlarıyla bahçeden bahçeye süzülür.",
    evo:{to:"hasatsah",lvl:30}, learn:"kayisah" },
  hasatsah:{ name:"Hasatşah", types:["Meyve","Ruh"], base:{hp:80,atk:84,def:80,spd:72}, color:"#e2881a", catch:30, size:1.25,
    blurb:"Hasadın ruhu. Dallarında çiçek açtığı yıl bahçeler bereketli olur derler.", learn:"kayisah" },
  // ---- Su starter line ----
  tohmakan:{ name:"Tohmakan", types:["Su"], base:{hp:45,atk:48,def:44,spd:62}, color:"#4ea8ff", catch:75,
    blurb:"Tohma kanyonunun hızlı su yılanı.", evo:{to:"caglakan",lvl:16},
    learn:[[1,"toslama"],[4,"pulzirhi"],[6,"sudarbesi"],[10,"sisperdesi"],[13,"dereakini"],
           [18,"burgac"],[24,"isirik"],[30,"selbaskini"]] },
  caglakan:{ name:"Çağlakan", types:["Su"], base:{hp:58,atk:62,def:56,spd:80}, color:"#3f97f0", catch:45, size:1.12,
    blurb:"Şelalelerden yukarı tırmanır. Sırtındaki yüzgeç çağlayan gibi köpürür.",
    evo:{to:"selkagan",lvl:30}, learn:"tohmakan" },
  selkagan:{ name:"Selkağan", types:["Su"], base:{hp:74,atk:80,def:70,spd:98}, color:"#2f7fd8", catch:30, size:1.25,
    blurb:"Kanyonun hükümdarı. Öfkelendiğinde Tohma taşar.", learn:"tohmakan" },
  // ---- Taş starter line ----
  aslatas:{ name:"Aslataş", types:["Taş"], base:{hp:62,atk:52,def:64,spd:34}, color:"#b6a98c", catch:65,
    blurb:"Aslantepe'nin taş aslanı. Tanksı.", evo:{to:"aslakaya",lvl:16},
    learn:[[1,"toslama"],[4,"kayakalkani"],[6,"kayapencesi"],[10,"kukreme"],[13,"cakilsavuru"],
           [18,"tasyagmuru"],[24,"isirik"],[30,"kalecokusu"],[33,"golgepencesi"]] },
  aslakaya:{ name:"Aslakaya", types:["Taş"], base:{hp:78,atk:68,def:84,spd:42}, color:"#a89a7c", catch:45, size:1.12,
    blurb:"Yelesi sivri kayalara dönmüştür. Yerinden oynatmak için bir köy gerekir.",
    evo:{to:"aslankale",lvl:30}, learn:"aslatas" },
  aslankale:{ name:"Aslankale", types:["Taş","Ruh"], base:{hp:98,atk:86,def:106,spd:50}, color:"#9c8f78", catch:30, size:1.25,
    blurb:"Höyüğün kadim bekçisi. Sırtında bir kale burcu taşır; gözleri geceleri yanar.", learn:"aslatas" },

  // ---- common ----
  komes:{ name:"Kömeş", types:["Meyve"], base:{hp:41,atk:41,def:41,spd:41}, color:"#c98a4b", catch:200,
    blurb:"Kömeden doğan ufak yaratık. Yaygın ve zayıf.", evo:{to:"orcikan",lvl:12},
    learn:[[1,"toslama"],[4,"tatlikoku"],[6,"cekirdek"],[9,"kabukvurusu"],[12,"sifaozu"],
           [16,"dalkirbaci"],[22,"cakilsavuru"],[28,"cifte"]] },
  orcikan:{ name:"Orcikan", types:["Meyve","Taş"], base:{hp:66,atk:58,def:78,spd:44}, color:"#a8703a", catch:90, size:1.12,
    blurb:"Ceviz kabuğundan zırh kuşanmış, ipe dizili bir tatlı devi. Kırması zordur.", learn:"komes" },
  // ---- village signature creatures ----
  dutkus:{ name:"Dutkuş", types:["Meyve"], base:{hp:44,atk:44,def:40,spd:58}, color:"#8a4f9e", catch:170,
    blurb:"Battalgazi bahçelerinin dut kuşu. Çevik ve uysal.", evo:{to:"pekmezkanat",lvl:16},
    learn:[[1,"toslama"],[4,"tuysavurma"],[6,"gagavurusu"],[9,"sifaozu"],[13,"dalkirbaci"],
           [17,"dutbombasi"],[24,"cifte"],[30,"hasatfirtinasi"]] },
  pekmezkanat:{ name:"Pekmezkanat", types:["Meyve"], base:{hp:62,atk:66,def:54,spd:82}, color:"#6a3a7e", catch:60, size:1.15,
    blurb:"Kanatları pekmez gibi koyu ve parlaktır. Dut ağaçlarının üstünde süzülür.", learn:"dutkus" },
  sazkeler:{ name:"Sazkeler", types:["Su"], base:{hp:50,atk:46,def:54,spd:42}, color:"#3f8f6a", catch:90,
    blurb:"Tohma sazlıklarının kertenkelesi. Sabırlı ve dayanıklı.", evo:{to:"sazejder",lvl:18},
    learn:[[1,"toslama"],[4,"sazlikzirhi"],[6,"susicramasi"],[9,"camuratisi"],[13,"dereakini"],
           [17,"kamiskamcisi"],[23,"isirik"],[30,"selbaskini"]] },
  sazejder:{ name:"Sazejder", types:["Su"], base:{hp:72,atk:68,def:78,spd:54}, color:"#2f7f5a", catch:50, size:1.15,
    blurb:"Sazlığın ejderi. Sırtındaki kamışlar rüzgârda ıslık çalar.", learn:"sazkeler" },
  nemralev:{ name:"Nemralev", types:["Ateş"], base:{hp:43,atk:62,def:38,spd:54}, color:"#ff6b4a", catch:85,
    blurb:"Nemrut'un köz ruhu. Cam top gibi vurucu.", evo:{to:"nemrulkan",lvl:20},
    learn:[[1,"toslama"],[4,"isinma"],[6,"kozatisi"],[9,"yakis"],[13,"korpuskurtu"],
           [17,"alevtopu"],[23,"cakilsavuru"],[30,"volkanofkesi"]] },
  nemrulkan:{ name:"Nemrulkan", types:["Ateş","Taş"], base:{hp:60,atk:90,def:58,spd:66}, color:"#e8532f", catch:45, size:1.18,
    blurb:"Köz ruhu taşa bürünüp küçük bir yanardağ olmuş. Tepesinden kor fışkırır.", learn:"nemralev" },
  korbaykus:{ name:"Korbaykuş", types:["Ateş"], base:{hp:46,atk:60,def:42,spd:60}, color:"#e5733a", catch:70,
    blurb:"Köz tepelerinin baykuşu. Sıcak rüzgârda avlanır.", evo:{to:"korpuhu",lvl:20},
    learn:[[1,"toslama"],[4,"kulbulutu"],[6,"kozgagasi"],[9,"isinma"],[13,"korpuskurtu"],
           [17,"alevdalisi"],[23,"golgepencesi"],[30,"volkanofkesi"]] },
  korpuhu:{ name:"Korpuhu", types:["Ateş","Ruh"], base:{hp:62,atk:84,def:56,spd:84}, color:"#d65f2a", catch:40, size:1.18,
    blurb:"Gece yarısı kor gözleriyle uçan dev puhu. Kanat sesi duyulmaz.", learn:"korbaykus" },
  bozkurt:{ name:"Bozkurt", types:["Taş"], base:{hp:52,atk:62,def:44,spd:60}, color:"#9a9382", catch:45,
    blurb:"Höyük bozkırının boz kurdu. Sürü hâlinde, hızlı.",
    learn:[[1,"toslama"],[4,"uluma"],[6,"bozkirpencesi"],[9,"tozbulutu"],[13,"isirik"],
           [17,"surusaldirisi"],[23,"cakilsavuru"],[30,"kalecokusu"]] },
  kartilki:{ name:"Kartilki", types:["Su"], base:{hp:48,atk:54,def:46,spd:60}, color:"#dfe9f5", catch:80,
    blurb:"Beydağı'nın kar tilkisi. Tipide bile çevik.", evo:{to:"tipitilki",lvl:22},
    learn:[[1,"toslama"],[4,"kurkzirhi"],[6,"karpencesi"],[9,"isirik"],[13,"dereakini"],
           [17,"buzsacmasi"],[22,"tipi"],[26,"golgepencesi"],[32,"selbaskini"]] },
  tipitilki:{ name:"Tipitilki", types:["Su","Ruh"], base:{hp:66,atk:76,def:62,spd:84}, color:"#cfe0f2", catch:40, size:1.18,
    blurb:"Üç kuyruklu kar ruhu. Geçtiği yerde tipi kopar, izi kalmaz.", learn:"kartilki" },
  yagkurba:{ name:"Yağkurba", types:["Su"], base:{hp:55,atk:50,def:52,spd:48}, color:"#4f8a9a", catch:90,
    blurb:"Yağmur köyünün iri kurbağası. Sağanakta güçlenir.", evo:{to:"bulutkurba",lvl:22},
    learn:[[1,"toslama"],[4,"balcikkalkani"],[6,"sutokati"],[9,"viraklama"],[13,"dereakini"],
           [17,"saganak"],[24,"cifte"],[30,"selbaskini"]] },
  bulutkurba:{ name:"Bulutkurba", types:["Su"], base:{hp:84,atk:68,def:72,spd:56}, color:"#3f7a8c", catch:45, size:1.18,
    blurb:"Sırtında kendi yağmur bulutunu taşır. Vırakladığında gök gürler.", learn:"yagkurba" },
  gunbas:{ name:"Günbaş", types:["Ateş"], base:{hp:46,atk:60,def:44,spd:58}, color:"#ffb43a", catch:75,
    blurb:"Güneş ovasının kertenkelesi. Sıcakta hızlanır.", evo:{to:"kavurbas",lvl:20},
    learn:[[1,"toslama"],[4,"guneslenme"],[6,"gunescarpmasi"],[9,"pirilti"],[13,"korpuskurtu"],
           [17,"kavurma"],[23,"isirik"],[30,"volkanofkesi"]] },
  kavurbas:{ name:"Kavurbaş", types:["Ateş"], base:{hp:62,atk:86,def:60,spd:76}, color:"#f09a20", catch:45, size:1.18,
    blurb:"Yakası öğle güneşi gibi açılır. Bakan gözünü kısar, dokunan elini çeker.", learn:"gunbas" },
  yelyaprak:{ name:"Yelyaprak", types:["Meyve"], base:{hp:44,atk:48,def:42,spd:64}, color:"#8fae4a", catch:110,
    blurb:"Rüzgâr köyünün yaprak ruhu. Eserken uçar.",
    learn:[[1,"toslama"],[4,"savrulus"],[6,"yaprakkeseri"],[9,"fotosentez"],[13,"dalkirbaci"],
           [17,"ruzgarburgusu"],[24,"tirmalama"],[30,"hasatfirtinasi"]] },
  // ---- only ever on the end of a fishing line (yan.js) ----
  alapul:{ name:"Alapul", types:["Su"], base:{hp:58,atk:44,def:48,spd:50}, color:"#6fb7a8", catch:120,
    blurb:"Tohma'nın benekli alabalığı. Akıntıya karşı yüzer; ancak oltayla tutulur.", evo:{to:"golaga",lvl:20},
    learn:[[1,"toslama"],[4,"pulzirhi"],[6,"susicramasi"],[9,"sisperdesi"],[13,"dereakini"],
           [17,"burgac"],[23,"isirik"],[30,"selbaskini"]] },
  golaga:{ name:"Gölağa", types:["Su"], base:{hp:88,atk:66,def:72,spd:62}, color:"#4f9a8c", catch:50, size:1.18,
    blurb:"Gölün ağası. Sırtı yosun tutmuş kaya gibidir; kıpırdayınca göl dalgalanır.", learn:"alapul" },
  // ---- legendary ----
  // met once, in the palace under the mound (act2.js); never in the wild
  battalruh:{ name:"Battalruh", types:["Ruh"], base:{hp:84,atk:86,def:78,spd:84}, color:"#b07bff", catch:30, size:1.2,
    blurb:"Höyüğün altında uyuyan savaşçı ruh. Beş mühür onun uykusunu bekler.",
    learn:[[1,"ruhkilici"],[8,"savasnarasi"],[14,"golgepencesi"],[20,"gazivurusu"],[26,"atasifasi"],[34,"ataofkesi"]] },
  // wakes at sunrise among the stone heads of Nemrut, after the ending (son.js); never in the wild
  tankartal:{ name:"Tankartal", types:["Ateş","Taş"], base:{hp:80,atk:90,def:84,spd:76}, color:"#c9a66a", catch:30, size:1.2,
    blurb:"Nemrut'un taş kartalı. Yalnızca gün doğarken uyanır; kanatlarının ucunda şafak yanar.",
    learn:[[1,"kayapencesi"],[8,"isinma"],[14,"korpuskurtu"],[20,"tasyagmuru"],[26,"alevdalisi"],[34,"volkanofkesi"]] },
};
const PLAYER_PICKS = ["kayisah","tohmakan","aslatas"];
// order of the creature journal (Yaratık Defteri): evolution lines stay together
const DEX_ORDER = ["kayisah","altinsah","hasatsah","tohmakan","caglakan","selkagan","aslatas","aslakaya","aslankale",
  "komes","orcikan","dutkus","pekmezkanat","sazkeler","sazejder","nemralev","nemrulkan","korbaykus","korpuhu",
  "bozkurt","kartilki","tipitilki","yagkurba","bulutkurba","gunbas","kavurbas","yelyaprak","alapul","golaga","battalruh","tankartal"];

/* ---------- Items ----------
   kind "jar":  catch items — Gen-1 ball constants: gate = ceiling of the R0
                break-free roll (lower = easier), bf = HP-factor divisor.
   kind "heal": restores `heal` CP · kind "cure": clears status + confusion.
   kind "plant" / "key": the garden's sapling and the fishing rod (yan.js) — never used in battle.
   sell: what any shop pays for one (only the garden's produce is bought). */
const ITEMS={
  kup:   {name:"Kayısı Küpü", kind:"jar", gate:255, bf:12, icon:"🫙", price:150,  desc:"Standart küp"},
  bakir: {name:"Bakır Küp",   kind:"jar", gate:200, bf:8,  icon:"🥣", price:450,  desc:"Gelişmiş küp"},
  altin: {name:"Altın Küp",   kind:"jar", gate:150, bf:12, icon:"🏺", price:1200, desc:"Usta işi küp"},
  kuru:  {name:"Gün Kurusu",  kind:"heal", heal:20, icon:"🍑", price:60,  sell:25, desc:"20 CP yeniler"},
  pestil:{name:"Pestil",      kind:"heal", heal:50, icon:"🍬", price:160, desc:"50 CP yeniler"},
  pekmez:{name:"Dut Pekmezi", kind:"cure",          icon:"🍯", price:90,  desc:"Durumu iyileştirir"},
  kayisi:{name:"Yaş Kayısı",  kind:"heal", heal:8,  icon:"🍑", sell:12,   desc:"8 CP yeniler · sergide kurutulur"},
  fidan: {name:"Kayısı Fidanı", kind:"plant",       icon:"🌱", price:120, desc:"Bahçendeki boş ocağa dikilir"},
  olta:  {name:"Olta",        kind:"key",           icon:"🎣",            desc:"Suya dön, onay tuşuna bas"},
};
const ITEM_ORDER=["kup","bakir","altin","kuru","pestil","pekmez","kayisi","fidan","olta"];
