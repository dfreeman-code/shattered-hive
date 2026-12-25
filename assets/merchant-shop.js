/* Evergarden commerce: integer Seeds (100 = 1 Amber Mark), DM-confirmed only.
   This optional section is NOT seeded at load. Existing sheets, maps and scripts are never rewritten. */
(function(root){
'use strict';
const KEY='evergardenCommerce',MAX=10000000,clone=x=>JSON.parse(JSON.stringify(x));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const whole=(n,max=MAX)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function coins(n){if(!whole(n))return 'Invalid balance';return [Math.floor(n/100)+' AM',Math.floor(n%100/10)+' SH',n%10+' SD'].join(' · ')}
function price(n){if(!whole(n))return '—';return [Math.floor(n/100)?Math.floor(n/100)+' AM':'',Math.floor(n%100/10)?Math.floor(n%100/10)+' SH':'',n%10?n%10+' SD':''].filter(Boolean).join(' ')||'0 SD'}
const SERVICES=new Set(['room','repair','mastertools','grandcommission']);
const GOODS={
 honeycake:['Honeycake',3,'A warm festival treat; roleplay food.',1],
 tea:['Dewdrop tea',5,'A fragrant cup of garden-leaf tea.',1],
 stew:['Mushroom stew',20,'A hearty meal, no automatic healing.',1],
 ration:['Trail ration',50,'One day of adventuring provisions.',1],
 room:['Room at the inn',50,'A night’s lodging; resolve rests manually.',1],
 dagger:['Thorn dagger',200,'Use ordinary dagger statistics; no special poison.',1],
 shield:['Acorn shield',1000,'Use ordinary shield rules; equip and check training manually.',1],
 arrow:['Nettle arrows (bundle of 20)',100,'Ordinary ammunition; nettle appearance only.',1],
 bolts:['Thorn bolts (bundle of 20)',100,'Ordinary ammunition.',1],
 rope:['Spider-silk rope',100,'Ordinary rope, miniature-world flavor.',1],
 lantern:['Glow lantern',500,'Use table-approved lantern rules.',1],
 oil:['Lantern oil',10,'Ordinary lantern fuel.',1],
 kit:['Healer’s kit',500,'Use the existing D&D item rules; no automatic healing.',1],
 potion:['Healing potion',5000,'Apply the table-approved potion rules manually.',1],
 pouch:['Seed pouch',50,'A small coin or material pouch.',1],
 backpack:['Leaf backpack',200,'An ordinary adventuring pack container.',1],
 bedroll:['Moss bedroll',100,'A comfortable travel bedroll.',1],
 herbs:['Medicinal herb packet',50,'Crafting ingredient; no automatic medical benefit.',1],
 tools:['Fine artisan tools',1500,'Choose an appropriate tool type with the DM.',3],
 repair:['Armor repair service',200,'DM resolves any repair and equipment changes.',1],
 maps:['Rootway map',300,'A travel reference; reveals no secret map automatically.',1],
 silk:['Silk fabric',200,'Crafting material; no automatic armor bonus.',1],
 tent:['Silk travel tent',200,'Ordinary travel shelter.',1],
 harness:['Climbing harness',2500,'Use table-approved equipment rules.',3],
 spyglass:['Polished lens spyglass',100000,'Mundane spyglass, no automatic discovery.',8],
 armor:['Studded leaf leather armor',4500,'Use standard studded leather rules; equip manually.',3],
 chain:['Beetle-link chain mail',7500,'Use standard chain mail rules; equip manually.',3],
 plate:['Masterwork shell plate',150000,'Use standard plate armor rules; equip manually.',10],
 alchemy:['Alchemist’s supply case',5000,'Select tool proficiency and effects manually.',5],
 rareherb:['Rare root crafting bundle',2500,'DM crafting material, not a guaranteed magic item.',5],
 mastertools:['Master artisan commission',10000,'Custom mundane equipment commission; no automatic bonus.',8],
 expedition:['Expedition supply crate',5000,'Mundane resupply for longer journeys.',5],
 royalsilk:['Rare archival silk',7500,'High-level crafting material; no automatic magic.',10],
 grandcommission:['Grand artisan commission',50000,'Late-campaign customization; effects require DM approval.',12],
 rareseed:['Rare garden seed collection',20000,'Late-campaign garden upgrade material; no automatic effect.',12]
};
// Read-only item reference; ordinary items follow 2024 D&D rules where stated.
// Reference: https://www.dndbeyond.com/sources/dnd/br-2024/equipment
const ITEM_DETAILS={
 "honeycake": [
  "A little cake of baked seed flour glazed with golden honey and fragrant flower dust.",
  "Share it at a festival, offer one to a friend or enjoy a quiet snack.",
  "Ordinary food; no healing, inspiration or temporary hit points by itself."
 ],
 "tea": [
  "A steaming acorn-cup of garden-leaf tea sweetened with a drop of dew.",
  "Warm up on a chilly evening or linger at the stall to talk with locals.",
  "A roleplay drink, not a potion; no healing, resistance or check bonus."
 ],
 "stew": [
  "A thick, savory bowl of mushroom pieces, root shavings and aromatic herbs.",
  "Eat a filling meal at the inn or market before heading out.",
  "Ordinary meal; no automatic hit point recovery or rest benefits."
 ],
 "ration": [
  "A leaf-wrapped bundle of dried berries, seeds and preserved mushrooms.",
  "Carry one packet for each day of travel when meals are unavailable.",
  "One day of provisions for one hero. Eating it does not restore hit points."
 ],
 "room": [
  "A sheltered guest nook in the inn with soft moss bedding and a quiet place to stow gear.",
  "Arrange lodging for the night, then tell the DM when the party settles down to rest.",
  "Purchasing lodging does not complete a rest; normal rest conditions and effects apply."
 ],
 "dagger": [
  "A sharpened thorn bound into a twig handle, light enough to conceal or throw.",
  "Use it in close combat, throw it at a target, or perform ordinary cutting tasks.",
  "Standard dagger: 1d4 piercing damage; Finesse, Light, Thrown (20/60 feet). Nick mastery only if the hero can use it. No poison."
 ],
 "shield": [
  "A tough acorn cap reinforced with tiny bark ribs and a woven grip.",
  "Wield it with a free hand to guard against incoming attacks.",
  "Standard shield: +2 AC while equipped and properly trained. Not magical; equipment changes are manual."
 ],
 "arrow": [
  "Twenty straight nettle stems with sharpened tips and tiny leaf fletching.",
  "Load them into a compatible bow before firing; track ammunition spent.",
  "Standard arrows, 20 per bundle. Damage and range come from the bow; no poison or bonus."
 ],
 "bolts": [
  "Twenty compact thorn shafts designed to fit miniature crossbows.",
  "Use them as ammunition for a compatible crossbow.",
  "Standard bolts, 20 per bundle. Follow the weapon’s ammunition and loading rules; no bonus damage."
 ],
 "rope": [
  "A tightly braided length of spider silk for ordinary adventuring tasks.",
  "Tie gear, secure a line across roots, help a companion climb or lower a bundle.",
  "Standard rope (50 feet in game units). Anchors, checks and safe loads depend on circumstances; no automatic climbing success."
 ],
 "lantern": [
  "A polished shell lantern with a translucent petal window and an oil reservoir.",
  "Light a dark root tunnel, inspect an alcove or illuminate a campsite.",
  "Use the DM-approved lantern type, light radius and fuel rules. No darkvision or automatic discovery."
 ],
 "oil": [
  "A sealed vial of ordinary combustible oil pressed and filtered for lantern use.",
  "Refill a compatible lantern before entering a dark area.",
  "One flask of fuel. Follow the approved lantern’s burn time; not a magical oil."
 ],
 "kit": [
  "A folded leaf case with clean silk bandages, splints and basic wound-care supplies.",
  "Use a charge to stabilize an unconscious creature at 0 HP during an emergency.",
  "Standard 2024 kit: 10 uses; expend one with the Utilize action to stabilize without a Medicine check. Basic kit restores no HP."
 ],
 "potion": [
  "A sealed seed-glass vial of restorative magic.",
  "Drink it or administer it to a wounded companion nearby.",
  "If using the standard 2024 Potion of Healing: recover 2d4 + 2 HP with a Bonus Action, self or another creature within 5 feet. Record consumption and healing manually."
 ],
 "pouch": [
  "A little sewn seed-skin bag closed with woven silk.",
  "Carry currency, small ingredients or tiny trinkets.",
  "Mundane container. It does not increase carrying capacity or protect its contents from all hazards."
 ],
 "backpack": [
  "A sturdy leaf pack with slender twig ribs and comfortable silk straps.",
  "Organize adventuring gear and food on the hero’s back.",
  "Ordinary backpack, not an extra-dimensional bag. Normal carrying and container limits apply."
 ],
 "bedroll": [
  "A rolled mat of dried moss, soft leaf lining and braided ties.",
  "Unroll it to sleep comfortably when camping away from the village.",
  "Mundane bedding. No completed rest, healing or protection from dangerous weather by itself."
 ],
 "herbs": [
  "A small leaf packet of dried petals and medicinal roots gathered by herbalists.",
  "Bring it to an herbalist or use it in an approved crafting project.",
  "Raw ingredient, not finished medicine. Recipe, proficiency, time and benefit need DM approval."
 ],
 "tools": [
  "A compact collection of shaped miniature implements selected for a particular craft.",
  "Choose a tool type such as woodworking, leatherworking or tinkering with the DM.",
  "Level 3 goods; normal tool rules and proficiency apply. Buying tools does not grant proficiency or a numerical bonus."
 ],
 "repair": [
  "A workshop service to mend cracked bark plates, loose straps or damaged fittings.",
  "Explain the equipment needing work and agree on the repairs with the shopkeeper.",
  "DM decides scope and completion. Not a portable item; no automatic AC or magic restoration."
 ],
 "maps": [
  "A folded leaf parchment showing known paths, root crossings and landmarks.",
  "Consult it while planning a route or describing where the party wants to travel.",
  "Mundane reference. Accuracy, hidden routes and discoveries are DM decisions; does not reveal fog of war."
 ],
 "silk": [
  "A neatly wound roll of supple, finely woven spider silk.",
  "Use for clothing, straps, patches or an agreed crafting project.",
  "Raw fabric only, not armor, rope or magical silk; crafting requires DM approval."
 ],
 "tent": [
  "A compact woven canopy with silk ties and lightweight twig supports.",
  "Pitch at a suitable campsite for shelter from ordinary wind or drizzle.",
  "Mundane shelter; capacity, severe weather and setup use approved equipment rules."
 ],
 "harness": [
  "An adjustable belt of reinforced silk straps made for climbing roots and branches.",
  "Attach to suitable climbing equipment and a secure anchor before a difficult climb.",
  "Level 3 goods. Follow the approved climbing rules; a harness alone is not a complete Climber’s Kit or automatic fall protection."
 ],
 "spyglass": [
  "A fine polished lens mounted inside a slim hollow seed stem to magnify distant sights.",
  "Scout a garden feature, inspect a faraway landmark or watch a path from safety.",
  "Level 8 mundane equipment. Helps distant viewing; no automatic Perception success or discovery."
 ],
 "armor": [
  "Flexible treated leaf leather reinforced with rows of small seed-shell studs.",
  "Wear for lightweight protection that allows a nimble hero to move freely.",
  "Level 3; standard studded leather, light armor, AC 12 + Dexterity modifier. No inherent Stealth disadvantage; armor training required."
 ],
 "chain": [
  "Interlocking beetle-shell rings fitted over a padded leaf garment.",
  "Equip as heavy armor when the hero needs more protection in combat.",
  "Level 3; standard chain mail, AC 16, Strength 13 requirement (normal speed penalty if unmet), Stealth disadvantage; heavy armor training required."
 ],
 "plate": [
  "Individually shaped shell plates joined with articulated bindings, crafted by a master artisan.",
  "Wear the full suit for heavy protection during dangerous adventures.",
  "Level 10; standard plate armor, AC 18, Strength 15 requirement (normal speed penalty if unmet), Stealth disadvantage; heavy armor training required. Not magical."
 ],
 "alchemy": [
  "A sturdy case holding miniature vials, stirring implements and mixing equipment.",
  "Prepare approved alchemical mixtures or use during relevant crafting and investigation.",
  "Level 5; approved alchemist’s supplies. Proficiency and recipes are separate; nothing is brewed automatically."
 ],
 "rareherb": [
  "A carefully wrapped assortment of unusual roots and dried botanical ingredients.",
  "Reserve for a special herbal or alchemical recipe agreed with the DM.",
  "Level 5 material. No guaranteed potion, spell, magic item or healing; recipe and crafting requirements apply."
 ],
 "mastertools": [
  "A skilled artisan’s agreement to design and make customized ordinary gear.",
  "Describe the desired work and agree on what can be made and when.",
  "Level 8 service; no item or bonus is granted automatically. Resulting gear and properties require DM approval."
 ],
 "expedition": [
  "A packed seedwood crate of assorted ordinary expedition supplies.",
  "Arrange a longer journey’s resupply and agree on exact contents before departure.",
  "Level 5 goods. DM decides contents and quantities; no automatic rations, healing or equipment added to separate inventory."
 ],
 "royalsilk": [
  "A rare roll of exceptionally fine archival silk, valued for elaborate craftsmanship.",
  "Reserve for an important textile, heirloom or custom crafting project.",
  "Level 10 raw material. Rarity alone grants no armor, magical, spell or other mechanical advantage."
 ],
 "grandcommission": [
  "A late-campaign agreement with a master craftsperson for an exceptional bespoke project.",
  "Discuss the design, materials and completion milestones with the DM.",
  "Level 12 service. No guaranteed magic item or bonus; finished items and mechanics need DM approval."
 ],
 "rareseed": [
  "A curated collection of unusual garden seeds, stored for future planting.",
  "Discuss planting or a possible village garden upgrade during downtime.",
  "Level 12 material. No automatic garden upgrade, harvest or campaign event."
 ]
};
function itemInfo(id,where,qty=''){
 const g=goodBy(id),d=ITEM_DETAILS[id];if(!g||!d)return esc(g?.[0]||id);
 const tipId='merchant-item-'+where+'-'+id;
 return '<div class="merchant-item-info" data-item="'+esc(id)+'" onpointerenter="SHMerchants.itemInfoEvent(this,event,\'enter\')" onpointerleave="SHMerchants.itemInfoEvent(this,event,\'leave\')"><button type="button" class="merchant-item-name" aria-expanded="false" aria-controls="'+tipId+'" onfocus="SHMerchants.itemInfoEvent(this.parentElement,event,\'focus\')" onblur="SHMerchants.itemInfoEvent(this.parentElement,event,\'blur\')" onclick="SHMerchants.itemInfoEvent(this.parentElement,event,\'toggle\')" onkeydown="SHMerchants.itemInfoEvent(this.parentElement,event,\'key\')">'+esc(g[0])+esc(qty)+' <span aria-hidden="true" class="merchant-item-icon">ⓘ</span></button><div class="merchant-item-detail" id="'+tipId+'" hidden><p>'+esc(d[0])+'</p><p><strong>Use:</strong> '+esc(d[1])+'</p><p><strong>Rules &amp; limits:</strong> '+esc(d[2])+'</p></div></div>';
}
function itemInfoEvent(el,event,action){
 const s=el.dataset;
 if(action==='enter'){if(event.pointerType==='touch')return;if(!s.hover&&!s.focus)delete s.dismissed;s.hover='1'}
 if(action==='leave'){if(event.pointerType==='touch')return;delete s.hover;if(!s.focus)delete s.dismissed}
 if(action==='focus'){if(!s.focus&&!s.hover)delete s.dismissed;s.focus='1'}
 if(action==='blur'){delete s.focus;if(!s.hover)delete s.dismissed}
 if(action==='toggle'){if(s.pinned){delete s.pinned;s.dismissed='1'}else{s.pinned='1';delete s.dismissed}}
 if(action==='key'){if(event.key!=='Escape')return;delete s.pinned;s.dismissed='1';event.preventDefault()}
 const shown=!s.dismissed&&!!(s.hover||s.focus||s.pinned);
 el.querySelector('.merchant-item-detail').hidden=!shown;
 el.querySelector('.merchant-item-name').setAttribute('aria-expanded',String(shown));
}
const make=(id,name,keeper,species,icon,site,place,items,voice,rumor,npcId='')=>({id,name,keeper,species,icon,site,place,items,voice,rumor,npcId:npcId||'merchant-'+id});
const SHOPS=[
 make('bakery','Honeycake Bakery','Bramble Crust','Beetlekin','🪲','home','market-row',{honeycake:24,tea:12,ration:12},'“A little honey makes even a cold day warmer!”','The festival bakers are preparing enough cakes for every traveler.','vesper-bramble'),
 make('workshop',"Maker’s Workshop",'Tink Rootspanner','Antfolk','🐜','home','crafters-circle',{dagger:5,shield:3,arrow:8,bolts:8,repair:6,armor:2,chain:2,mastertools:1,plate:1,grandcommission:1},'“A tool worth carrying is a tool worth caring for!”','Ask about repairs or a custom commission. No work is assumed until agreed.'),
 make('apothecary','Apothecary Pod','Mallow Dewstem','Mothkin','🦋','home','herbal-gardens',{potion:3,kit:4,herbs:10,alchemy:1,rareherb:2,rareseed:1},'“Careful with those roots, dear. A little goes a long way.”','The herbal gardens have seasonal ingredients to trade.'),
 make('market','Market Row General Goods','Petal Pockets','Mantisborn','🦗','home','market-row',{rope:6,lantern:4,oil:12,pouch:8,backpack:5,bedroll:5,maps:3,harness:2},'“Need a spare? A clever traveler always carries one.”','Ask which paths are safe; the DM decides what is actually known.'),
 make('provisions','Provision Storehouse','Odo Grainkeeper','Antfolk','🐜','home','provision-storehouse',{ration:24,oil:12,bedroll:5,tent:3,expedition:2},'“Count your supplies before you count your adventures!”','Supplies can be reserved by agreement; nothing is granted automatically.'),
 make('inn','The Hollow Inn','Juniper Glowglass','Firefly Folk','✨','home','hollow-inn',{room:8,stew:16,tea:12,honeycake:12},'“There’s a warm corner for every weary bug.”','Travelers share stories over stew; the DM decides which are true.'),
 make('tea','Dewdrop Tea Stall','Chai Dewwhistle','Mothkin','🦋','market','tea-stall',{tea:24,honeycake:12,herbs:6},'“Steep slowly, traveler. Even heroes deserve a quiet cup.”','The tea stall is a good place to listen to local conversation.'),
 make('tools','Tool Merchants','Flint Clickcarver','Beetlekin','🪲','market','tool-merchants',{dagger:4,repair:6,tools:3,harness:2,spyglass:1,mastertools:1,grandcommission:1},'“Measure twice, carve once, then buy me a tea.”','Specialty commissions need time and the DM’s approval.'),
 make('weavers','Silk Weavers','Silka Tangleloom','Spiderkin','🕷️','market','weavers',{rope:12,silk:10,tent:4,harness:2,royalsilk:1},'“Every good adventure begins with a thread.”','The weavers can discuss ordinary crafting materials.'),
 make('food','Fungus Food Row','Morel Mossbite','Beetlekin','🍄','market','mushroom-food',{stew:20,ration:20,tea:16,expedition:2},'“Fresh from the garden! Mind the mushroom caps.”','Ask about seasonal foods or supplies for the next journey.')
];
const shopBy=id=>SHOPS.find(s=>s.id===id),goodBy=id=>Object.hasOwn(GOODS,id)?GOODS[id]:null;
const initial=()=>({version:1,purses:[],stock:[],relationships:[],log:[]});
function campaignState(db){
 if(!Object.hasOwn(db,KEY))return initial();
 const x=db[KEY];
 if(!x||x.version!==1||!['purses','stock','relationships','log'].every(k=>Array.isArray(x[k])))throw Error('Merchant data has an unsupported version or is damaged. No changes made; export a backup.');
 if(new Set(x.purses.map(p=>p?.id)).size!==x.purses.length||x.purses.some(p=>!p||typeof p.id!=='string'||!whole(p.seeds)||!Array.isArray(p.items)||new Set(p.items.map(i=>i?.id)).size!==p.items.length||p.items.some(i=>!i||!goodBy(i.id)||!whole(i.qty,MAX))))throw Error('A merchant purse is invalid. No changes made.');
 if(new Set(x.stock.map(s=>s?.shop+'|'+s?.item)).size!==x.stock.length||x.stock.some(s=>!s||!shopBy(s.shop)||!Object.hasOwn(shopBy(s.shop).items,s.item)||!whole(s.qty,MAX)||!whole(s.price)))throw Error('Merchant stock is invalid. No changes made.');
 return x;
}
function purse(state,pc){return state.purses.find(x=>x.id===pc)||null}
function stock(state,shop,item){const s=shopBy(shop),g=goodBy(item);if(!s||!g||!Object.hasOwn(s.items,item))return null;return state.stock.find(x=>x.shop===shop&&x.item===item)||{shop,item,qty:s.items[item],price:g[1]}}
function setStock(state,record){const idx=state.stock.findIndex(x=>x.shop===record.shop&&x.item===record.item);if(idx<0)state.stock.push(record);else state.stock[idx]=record}
function itemQty(p,id){return p?.items.find(x=>x.id===id)?.qty||0}
function itemChange(p,id,qty){const i=p.items.findIndex(x=>x.id===id),n=itemQty(p,id)+qty;if(!whole(n))throw Error('Invalid holding quantity.');if(i<0){if(n)p.items.push({id,qty:n})}else if(n)p.items[i].qty=n;else p.items.splice(i,1)}
function startingSeeds(db,id){
 const text=db.sheets?.[id]?.inventory;
 const matches=typeof text==='string'?[...text.matchAll(/Total starting currency:\s*(\d+)\s*GP\b/gi)]:[];
 const v=matches.length===1?Number(matches[0][1])*100:null;return whole(v)?v:null;
}
function active(db){return (db.pcs||[]).filter((p,i,a)=>p&&typeof p.id==='string'&&p.id&&a.findIndex(x=>x?.id===p.id)===i&&!['Retired','Deceased','Away'].includes(p.status||''))}
function ensureHero(db,id){const pc=active(db).find(p=>p.id===id);if(!pc)throw Error('Select an active hero.');return pc}
function append(state,pc,type,text,delta,balance,extra={}){state.log.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random(),at:new Date().toISOString(),pc,type,text,delta,balance,...extra})}
function initWallet(db,state,id,seeds){ensureHero(db,id);if(!whole(seeds))throw Error('Enter a valid amount.');if(purse(state,id))throw Error('That purse is already initialized.');state.purses.push({id,seeds,items:[]});append(state,id,'opening','DM confirmed opening balance',seeds,seeds)}
function adjustWallet(db,state,id,delta,reason){ensureHero(db,id);const p=purse(state,id);if(!p)throw Error('Initialize the purse first.');if(!Number.isSafeInteger(delta)||!delta||!whole(Math.abs(delta))||!whole(p.seeds+delta))throw Error('Invalid amount or insufficient money.');if(typeof reason!=='string'||!reason.trim())throw Error('Enter the actual reason for the adjustment.');p.seeds+=delta;append(state,id,'adjustment',reason.trim().slice(0,300),delta,p.seeds)}
function levelAllows(g,pc){
 const level=Number(pc?.level||1);
 return !!g&&g[3]<=(Number.isInteger(level)&&level>0?level:1);
}
function line(state,shop,pc,p,raw,sell){
 if(!raw||!raw.id)return null;
 const st=stock(state,shop,raw.id),g=goodBy(raw.id),qty=raw.qty;
 if(!st||!g||!Number.isSafeInteger(qty)||qty<1||qty>99)throw Error('Select an item and quantity between 1 and 99.');
 if(!sell&&!levelAllows(g,pc))throw Error('This item is not yet available at the hero’s level.');
 if(sell&&SERVICES.has(raw.id))throw Error('Services cannot be resold.');
 if(sell&&itemQty(p,raw.id)<qty)throw Error('The hero does not own that many merchant-tracked items.');
 if(!sell&&st.qty<qty)throw Error('Not enough stock.');
 if(sell&&!whole(st.qty+qty))throw Error('Stock limit exceeded.');
 const unit=raw.unit==null?(sell?Math.floor(st.price/2):st.price):raw.unit;
 if(!whole(unit)||!whole(unit*qty))throw Error('Invalid negotiated unit price.');
 return {id:raw.id,name:g[0],qty,unit,total:unit*qty,record:st};
}
function quote(db,state,id,shop,buy,sell){
 const pc=ensureHero(db,id),p=purse(state,id);if(!p)throw Error('Initialize the hero’s purse before trading.');
 if(!shopBy(shop))throw Error('Choose a store.');
 const b=line(state,shop,pc,p,buy,false),s=line(state,shop,pc,p,sell,true);
 if(!b&&!s)throw Error('Choose something to buy or sell.');
 if(b&&s&&b.id===s.id)throw Error('Buy and sell different items when trading.');
 const delta=(s?.total||0)-(b?.total||0),next=p.seeds+delta;
 if(!whole(next))throw Error('Insufficient money or balance limit exceeded.');
 if(b&&!whole(itemQty(p,b.id)+b.qty))throw Error('Holding limit exceeded.');
 return {buy:b,sell:s,delta,next};
}
function transact(db,state,id,shop,buy,sell){
 const q=quote(db,state,id,shop,buy,sell),p=purse(state,id);
 if(q.buy){setStock(state,{...q.buy.record,qty:q.buy.record.qty-q.buy.qty});if(!SERVICES.has(q.buy.id))itemChange(p,q.buy.id,q.buy.qty)}
 if(q.sell){setStock(state,{...q.sell.record,qty:q.sell.record.qty+q.sell.qty});itemChange(p,q.sell.id,-q.sell.qty)}
 p.seeds=q.next;
 const text=[q.buy?'Bought '+q.buy.qty+' × '+q.buy.name+' for '+price(q.buy.total):'',q.sell?'Sold '+q.sell.qty+' × '+q.sell.name+' for '+price(q.sell.total):''].filter(Boolean).join('; ');
 append(state,id,q.buy&&q.sell?'trade':q.buy?'purchase':'sale',text,q.delta,q.next,{shop});
 return q;
}
let api,chosenShop='bakery',chosenHero='',notice='';
function mount(config){api=config}
function current(){return api.getData()}
function report(message){notice=message;api.render()}
function commit(label,apply){
 const db=current(),had=Object.hasOwn(db,KEY),before=db[KEY];
 let next;
 try{next=clone(campaignState(db));apply(db,next)}catch(e){alert(e.message);return false}
 if(!confirm(label))return false;
 db[KEY]=next;
 if(api.save()===false){if(had)db[KEY]=before;else delete db[KEY];alert('Could not save the merchant change. Original purse, stock and ledger restored.');return false}
 report('Saved locally. Cloud synchronization follows the existing campaign workflow.');return true;
}
function amount(prefix){const fields=['am','sh','sd'].map(x=>Number(document.getElementById(prefix+'-'+x)?.value||0));if(!whole(fields[0],100000)||!whole(fields[1],9)||!whole(fields[2],9)||!whole(fields[0]*100+fields[1]*10+fields[2]))throw Error('Use whole Amber Marks and 0–9 Shells and Seeds.');return fields[0]*100+fields[1]*10+fields[2]}
function amountHtml(prefix,seeds=0){return '<div class="merchant-coins">'+[['am','Amber Marks',Math.floor(seeds/100),100000],['sh','Shells',Math.floor(seeds%100/10),9],['sd','Seeds',seeds%10,9]].map(([id,label,v,max])=>'<label>'+label+'<input id="'+prefix+'-'+id+'" type="number" min="0" max="'+max+'" step="1" value="'+v+'"></label>').join('')+'</div>'}
function setHero(id){chosenHero=String(id);notice='';api.render()}
function setShop(id){if(!shopBy(id))return;chosenShop=id;notice='';api.render()}
function open(id,hero){if(shopBy(id))chosenShop=id;if(hero)chosenHero=hero;notice='';api.goto('shops')}
function openWallet(id){open(null,id)}
function initialize(){try{const s=amount('merchant-start'),id=chosenHero;return commit('Confirm opening purse: '+coins(s)+'? This does not change the original character sheet inventory.',(db,state)=>initWallet(db,state,id,s))}catch(e){alert(e.message)}}
function batchInitialize(){
 const db=current();let state;try{state=campaignState(db)}catch(e){return alert(e.message)}
 const eligible=active(db).map(p=>({id:p.id,name:p.name,seeds:startingSeeds(db,p.id)})).filter(p=>p.seeds!==null&&!purse(state,p.id));
 if(!eligible.length)return alert('No uninitialized heroes have a recognizable approved starting currency total.');
 return commit('Create these opening purses using the approved starting-currency totals? Existing purses and original sheets will not change.\n'+eligible.map(p=>p.name+': '+coins(p.seeds)).join('\n'),(d,s)=>eligible.forEach(p=>initWallet(d,s,p.id,p.seeds)));
}
function adjustment(kind){
 try{const n=amount('merchant-adjust'),reason=document.getElementById('merchant-reason').value,id=chosenHero;
 return commit((kind==='add'?'Add ':'Spend ')+price(n)+' for '+reason+'?',(db,state)=>adjustWallet(db,state,id,kind==='add'?n:-n,reason))}catch(e){alert(e.message)}
}
function removeHolding(){
 const item=document.getElementById('merchant-remove-item')?.value,qty=Number(document.getElementById('merchant-remove-qty')?.value),reason=document.getElementById('merchant-remove-reason')?.value.trim(),id=chosenHero;
 return commit('Confirm removing merchant goods used, given away or lost? No effect or money is applied.',(db,state)=>{
  ensureHero(db,id);const p=purse(state,id);
  if(!p||!goodBy(item)||!Number.isSafeInteger(qty)||qty<1||qty>itemQty(p,item)||!reason)throw Error('Choose owned goods, a valid quantity and the actual reason.');
  itemChange(p,item,-qty);append(state,id,'holding','Removed '+qty+' × '+goodBy(item)[0]+': '+reason.slice(0,300),0,p.seeds);
 });
}
function inputLine(prefix){const id=document.getElementById(prefix+'-item')?.value||'';if(!id)return null;const qty=Number(document.getElementById(prefix+'-qty')?.value);const unit=document.getElementById(prefix+'-unit')?.value;return {id,qty,unit:unit===''||unit==null?null:Number(unit)}}
function checkout(){
 let q,b,s;const id=chosenHero,shop=chosenShop;try{b=inputLine('merchant-buy');s=inputLine('merchant-sell');q=quote(current(),campaignState(current()),id,shop,b,s)}catch(e){return alert(e.message)}
 const text=(q.buy?'Buy '+q.buy.qty+' × '+q.buy.name+' ('+price(q.buy.total)+')\n':'')+(q.sell?'Sell '+q.sell.qty+' × '+q.sell.name+' ('+price(q.sell.total)+')\n':'')+'New purse: '+coins(q.next)+'\nConfirm that this transaction occurred in play?';
 return commit(text,(db,state)=>transact(db,state,id,shop,b,s));
}
function editStock(){
 const id=document.getElementById('merchant-stock-item').value,qty=Number(document.getElementById('merchant-stock-qty').value),p=Number(document.getElementById('merchant-stock-price').value),shop=chosenShop;
 return commit('Confirm new stock and unit price for '+(goodBy(id)?.[0]||'item')+'?',(db,state)=>{if(!stock(state,shop,id)||!whole(qty)||!whole(p))throw Error('Enter a valid stock count and price in Seeds.');setStock(state,{shop,item:id,qty,price:p})});
}
function stockPick(id){try{const row=stock(campaignState(current()),chosenShop,id);if(!row)return;document.getElementById('merchant-stock-qty').value=row.qty;document.getElementById('merchant-stock-price').value=row.price}catch(e){alert(e.message)}}
function relation(){
 const standing=document.getElementById('merchant-standing').value,note=document.getElementById('merchant-relation-note').value.trim(),shop=chosenShop;
 return commit('Record this actual merchant relationship update?',(db,state)=>{if(!['Unknown','Friendly','Trusted','Neutral','Wary','Hostile'].includes(standing)||!note)throw Error('Select standing and describe what actually happened.');const next={shop,standing,note:note.slice(0,500)},i=state.relationships.findIndex(x=>x?.shop===shop);if(i<0)state.relationships.push(next);else state.relationships[i]=next});
}
function findNpc(db,s){return db.npcs.find(n=>n.id===s.npcId)||db.npcs.find(n=>String(n.name).toLowerCase()===s.keeper.toLowerCase())}
function portrait(s,npc,compact=false){
 const name=npc?.name||s.keeper;
 return '<div class="merchant-avatar merchant-portrait merchant-art-'+esc(s.id)+(compact?' merchant-portrait-small':'')+'" role="img" aria-label="Portrait of '+esc(name)+'" data-merchant-portrait="'+esc(s.id)+'"><span aria-hidden="true">'+s.icon+'</span></div>';
}
function npcPortrait(npc){
 const s=SHOPS.find(x=>x.npcId===npc?.id)||SHOPS.find(x=>String(npc?.name||'').toLowerCase()===x.keeper.toLowerCase());
 return s?portrait(s,npc,true):'';
}
function npcAction(){
 const db=current(),s=shopBy(chosenShop),existing=findNpc(db,s);
 if(existing)return api.editNpc(existing.id);
 if(!confirm('Add '+s.keeper+' to the campaign NPC directory? This is preparation only.'))return;
 const before=db.npcs;
 db.npcs=[...before,{id:s.npcId,name:s.keeper,species:s.species,role:'Shopkeeper — '+s.name,faction:'Independent',location:s.site==='home'?'Hearthhollow':'Mushroom Market',status:'Alive',relationship:'Unknown',notes:s.voice+' '+s.rumor,secret:''}];
 if(api.save()===false){db.npcs=before;alert('NPC could not be saved. Original directory preserved.');return}report('Shopkeeper added to NPC directory; no gameplay recorded.');
}
function option(id,label,selected=false){return '<option value="'+esc(id)+'" '+(selected?'selected':'')+'>'+esc(label)+'</option>'}
function walletHtml(db,state,pc){
 if(!pc)return '<div class="card section"><p>Add an active hero before using a purse.</p></div>';
 const p=purse(state,pc.id),suggested=startingSeeds(db,pc.id),eligible=active(db).filter(x=>startingSeeds(db,x.id)!==null&&!purse(state,x.id)).length;
 const items=p?.items||[],logs=state.log.filter(x=>x?.pc===pc.id).slice().reverse();
 return '<section class="card section merchant-wallet" aria-label="Hero purse"><h3>'+esc(pc.name)+' · Purse</h3>'+
 (!p?'<p class="muted">Not initialized. '+(suggested!==null?'Approved starting currency: '+esc(coins(suggested))+'. ':'Enter the approved amount manually. ')+'The original sheet is never changed.</p>'+amountHtml('merchant-start',suggested??0)+'<button class="btn" onclick="SHMerchants.initialize()">Confirm opening balance</button>'+(eligible>1?'<button class="btn secondary" onclick="SHMerchants.batchInitialize()">Initialize all '+eligible+' uninitialized approved purses</button>':''):
 '<div class="merchant-balance" aria-label="Current money">'+esc(coins(p.seeds))+'</div><div class="muted">1 AM = 10 Shells = 100 Seeds. This is the current spendable balance.</div><details><summary>Record loot, an expense or a manual correction</summary>'+amountHtml('merchant-adjust')+'<label>Reason (actual event)<input id="merchant-reason" maxlength="300" placeholder="e.g. reward approved by DM"></label><div class="actions"><button class="btn secondary" onclick="SHMerchants.adjustment(\'add\')">Add money</button><button class="btn secondary" onclick="SHMerchants.adjustment(\'spend\')">Spend money</button></div></details><h4>Merchant-tracked holdings</h4>'+(items.length?'<ul>'+items.map(i=>'<li>'+itemInfo(i.id,'wallet',' × '+i.qty)+'</li>').join('')+'</ul><details><summary>Record goods used, given away or lost</summary><label>Item<select id="merchant-remove-item">'+items.map(i=>option(i.id,goodBy(i.id)[0])).join('')+'</select></label><label>Quantity<input id="merchant-remove-qty" type="number" min="1" value="1"></label><label>Reason<input id="merchant-remove-reason" maxlength="300"></label><button class="btn secondary" onclick="SHMerchants.removeHolding()">Confirm removal</button></details>':'<p class="muted">No goods purchased yet.</p>')+'<p class="muted">Original character equipment stays in the approved inventory field. Only merchant-tracked items can be sold or traded here; equip, consume and handle outside equipment manually.</p><details><summary>Transaction history ('+state.log.filter(x=>x?.pc===pc.id).length+')</summary>'+(logs.length?'<ol class="merchant-history">'+logs.map(l=>'<li>'+esc(l.text)+' <b>'+esc((l.delta>=0?'+':'−')+price(Math.abs(l.delta)))+'</b><small>Balance: '+esc(coins(l.balance))+'</small></li>').join('')+'</ol>':'<p>No transactions.</p>')+'</details>')+'</section>';
}
function page(){
 const db=current();let state;try{state=campaignState(db)}catch(e){return '<h2>Evergarden Shops & Merchants</h2><div class="card"><p>'+esc(e.message)+'</p></div>'}
 const heroes=active(db);if(!heroes.some(p=>p.id===chosenHero))chosenHero=heroes[0]?.id||'';
 const pc=heroes.find(x=>x.id===chosenHero),p=purse(state,chosenHero),s=shopBy(chosenShop)||SHOPS[0],npc=findNpc(db,s),relationship=state.relationships.find(x=>x?.shop===s.id)||{standing:'Unknown',note:''};
 const allProducts=Object.keys(s.items).map(id=>({id,g:goodBy(id),st:stock(state,s.id,id)}));
 const products=allProducts.filter(x=>levelAllows(x.g,pc));
 const available=products.filter(x=>x.st.qty>0),sellable=allProducts.filter(x=>!SERVICES.has(x.id)&&itemQty(p,x.id)>0);
 const lineHtml=(side,opts)=>'<div class="merchant-order-line"><h4>'+side+'</h4><label>Item<select id="merchant-'+side.toLowerCase()+'-item">'+option('','None')+opts.map(x=>option(x.id,x.g[0]+' — '+price(side==='Buy'?x.st.price:Math.floor(x.st.price/2)))).join('')+'</select></label><label>Quantity<input id="merchant-'+side.toLowerCase()+'-qty" type="number" min="1" max="99" value="1"></label><label>Negotiated unit price (Seeds, optional)<input id="merchant-'+side.toLowerCase()+'-unit" type="number" min="0" max="'+MAX+'" placeholder="Default price"></label></div>';
 return '<div class="merchant-page"><div class="headrow"><div><h2>Evergarden Shops & Merchants</h2><p class="muted">DM-only commerce · Amber Marks, Shells and Seeds</p></div></div>'+
 (notice?'<p class="banner" role="status">'+esc(notice)+'</p>':'')+
 '<div class="card section merchant-picker"><label>Hero<select id="merchant-hero" onchange="SHMerchants.setHero(this.value)">'+(heroes.length?heroes.map(x=>option(x.id,x.name+' · Level '+(x.level||1),x.id===chosenHero)).join(''):option('','No active heroes'))+'</select></label><label>Shop<select id="merchant-shop" onchange="SHMerchants.setShop(this.value)">'+SHOPS.map(x=>option(x.id,x.name+' — '+(x.site==='home'?'Hearthhollow':'Mushroom Market'),x.id===s.id)).join('')+'</select></label></div>'+
 (heroes.length?'<div class="gameplay-inline" aria-label="Party purses"><h3>Party purses</h3><div class="merchant-party-purses">'+heroes.map(h=>'<button class="btn secondary small" data-hero="'+esc(h.id)+'" onclick="SHMerchants.setHero(this.dataset.hero)">'+esc(h.name)+' · '+(purse(state,h.id)?esc(coins(purse(state,h.id).seeds)):'Not initialized')+'</button>').join('')+'</div></div>':'')+
 '<div class="merchant-layout"><div>'+
 '<section class="card merchant-profile"><div class="merchant-npc">'+portrait(s,npc)+'<div><small>'+esc(s.name)+'</small><h3>'+esc(npc?.name||s.keeper)+'</h3><p>'+esc(npc?.species||s.species)+' · '+esc(relationship.standing)+'</p></div></div><blockquote>'+esc(s.voice)+'</blockquote><p>'+esc(s.rumor)+'</p><button class="btn secondary small" onclick="SHMerchants.npcAction()">'+(npc?'View NPC record':'Add shopkeeper to NPC directory')+'</button><details><summary>Record relationship from play</summary><label>Standing<select id="merchant-standing">'+['Unknown','Friendly','Trusted','Neutral','Wary','Hostile'].map(v=>option(v,v,v===relationship.standing)).join('')+'</select></label><label>What actually happened<textarea id="merchant-relation-note" maxlength="500">'+esc(relationship.note)+'</textarea></label><button class="btn secondary" onclick="SHMerchants.relation()">Confirm relationship</button></details></section>'+
 '<section class="card section"><h3>Goods & services</h3><p class="muted">Only goods available at this hero’s level are shown. Hover, focus or tap an item name for details. Campaign-local prices; equipment and effects remain manual.</p><div class="merchant-stock-list">'+products.map(x=>'<article class="merchant-good"><div>'+itemInfo(x.id,'stock')+'<small>'+esc(x.g[2])+'</small><small>'+x.st.qty+' in stock'+'</small></div><b>'+esc(price(x.st.price))+'</b></article>').join('')+'</div>'+(products.length?'<details><summary>Manage stock & prices (DM)</summary><label>Item<select id="merchant-stock-item" onchange="SHMerchants.stockPick(this.value)">'+products.map(x=>option(x.id,x.g[0])).join('')+'</select></label><label>Stock quantity<input id="merchant-stock-qty" type="number" min="0" value="'+products[0].st.qty+'"></label><label>Unit price in Seeds (100 SD = 1 AM)<input id="merchant-stock-price" type="number" min="0" value="'+products[0].st.price+'"></label><button class="btn secondary" onclick="SHMerchants.editStock()">Confirm stock and price</button></details>':'<p class="muted">No goods available at this level.</p>')+'</section></div><div>'+
 walletHtml(db,state,pc)+
 (p?'<section class="card section merchant-checkout"><h3>Buy, sell or trade</h3><p class="muted">Choose a purchase, a sale, or both to exchange items and settle the difference. Default buyback is half the current unit price, rounded down to Seeds. All changes require DM confirmation.</p>'+lineHtml('Buy',available)+lineHtml('Sell',sellable)+'<button class="btn" onclick="SHMerchants.checkout()">Review & confirm transaction</button></section>':'')+'</div></div></div>';
}
function sheetPanel(pc){
 try{const state=campaignState(current()),p=purse(state,pc.id);return '<div class="card section merchant-sheet" aria-label="Evergarden character purse"><div class="headrow"><div><h3>Evergarden money & merchant goods</h3><p class="muted">'+(p?'Current balance (not starting gold)':'Purse not initialized. Original starting gold is preserved.')+'</p></div><button class="btn secondary" onclick="SHMerchants.openWallet(this.dataset.hero)" data-hero="'+esc(pc.id)+'">Open purse & shops</button></div>'+(p?'<strong class="merchant-balance">'+esc(coins(p.seeds))+'</strong>'+(p.items.length?'<ul>'+p.items.map(i=>'<li>'+itemInfo(i.id,'sheet',' × '+i.qty)+'</li>').join('')+'</ul>':'<p>No merchant-tracked goods.</p>'):'')+'</div>'}catch(e){return '<p class="muted">'+esc(e.message)+'</p>'}
}
function mapShops(m){
 const site=['home-hive-orthographic-v1','evergarden-home-hive'].includes(m?.id)?'home':['mushroom-market-orthographic-v1','evergarden-mushroom-market'].includes(m?.id)?'market':'';
 return SHOPS.filter(s=>s.site===site);
}
function mapPanel(m,player){if(player)return '';const rows=mapShops(m);if(!rows.length)return '';return '<section class="card merchant-map" aria-label="DM map shops"><h3>Shops on this map</h3>'+rows.map(s=>'<button class="btn secondary small" onclick="SHMerchants.open(\''+s.id+'\')">'+esc(s.name)+'</button>').join('')+'</section>'}
function landmarkLink(m,selected){return selected?mapShops(m).filter(s=>s.place===selected.id||(s.id==='workshop'&&selected.id==='maker-workshop')||(s.id==='bakery'&&selected.id==='bakery')||(s.id==='apothecary'&&selected.id==='apothecary')).map(s=>'<button class="btn secondary small" onclick="SHMerchants.open(\''+s.id+'\')">Visit '+esc(s.name)+'</button>').join(''):''}
root.SHMerchants={mount,page,open,openWallet,setHero,setShop,initialize,batchInitialize,adjustment,removeHolding,checkout,editStock,stockPick,relation,npcAction,npcPortrait,sheetPanel,mapPanel,landmarkLink,itemInfoEvent,
 // Pure operations exposed for isolated tests; only commit() writes campaign data.
 model:{KEY,GOODS,ITEM_DETAILS,SHOPS,campaignState,startingSeeds,coins,price,initWallet,adjustWallet,quote,transact,stock,purse}};
})(typeof window!=='undefined'?window:globalThis);
