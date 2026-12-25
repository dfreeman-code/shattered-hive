/* Standalone read-only player client: no DM app, session storage, campaign JSON or write APIs. */
(function(root){
'use strict';
const ATTRS=['STR','DEX','CON','INT','WIS','CHA'];
const SKILLS=[['Acrobatics','DEX'],['Animal Handling','WIS'],['Arcana','INT'],['Athletics','STR'],['Deception','CHA'],['History','INT'],['Insight','WIS'],['Intimidation','CHA'],['Investigation','INT'],['Medicine','WIS'],['Nature','INT'],['Perception','WIS'],['Performance','CHA'],['Persuasion','CHA'],['Religion','INT'],['Sleight of Hand','DEX'],['Stealth','DEX'],['Survival','WIS']];
const PORTRAITS={'vismund cygnus':['Spiderkin','Wizard','vismund_cygnus'],'david':['Mantisborn','Rogue','david'],'snoop bugg':['Spiderkin','Warlock','snoop_bugg'],'dr.newton sparknic':['Firefly Folk','Ranger','dr_newton_sparknic'],'mister potts':['Beetlekin','Paladin','mister_potts'],'jawshua red hawk':['Antfolk','Fighter','jawshua_red_hawk'],'etheria':['Mothkin','Cleric','etheria']};
const TRAITS={Beetlekin:['Shell Armor: unarmored AC 13 + Dex modifier (max +2); shields apply','Powerful Build: count one size larger for lifting, carrying, pushing, dragging'],Antfolk:['Colony Cooperation: bonus-action Help for an ally within 5 feet; proficiency bonus uses per long rest','Tunnel Sense: proficiency in Survival or Investigation'],Mantisborn:['Raptorial Strike: unarmed strikes may deal 1d6 slashing','Springing Leap: +10 feet jump distance, proficiency bonus uses per long rest'],Mothkin:['Moonlit Wings: 30-foot flying speed, must end each turn supported; no medium or heavy armor','Night Eyes: darkvision 60 feet'],Spiderkin:['Spider Climb: climbing speed equals walking speed; can climb ceilings','Silk Thread: make 20 feet of silk, proficiency bonus uses per long rest; supports 50 lb'],'Firefly Folk':['Living Lantern: toggle bright light 10 feet and dim light another 10 feet','Guiding Glow: light cantrip; faerie fire 1/long rest, chosen casting ability']};
const GEAR={"honeycake":"Honeycake","tea":"Dewdrop tea","stew":"Mushroom stew","ration":"Trail ration","room":"Room at the inn","dagger":"Thorn dagger","shield":"Acorn shield","arrow":"Nettle arrows (bundle of 20)","bolts":"Thorn bolts (bundle of 20)","rope":"Spider-silk rope","lantern":"Glow lantern","oil":"Lantern oil","kit":"Healer’s kit","potion":"Healing potion","pouch":"Seed pouch","backpack":"Leaf backpack","bedroll":"Moss bedroll","herbs":"Medicinal herb packet","tools":"Fine artisan tools","repair":"Armor repair service","maps":"Rootway map","silk":"Silk fabric","tent":"Silk travel tent","harness":"Climbing harness","spyglass":"Polished lens spyglass","armor":"Studded leaf leather armor","chain":"Beetle-link chain mail","plate":"Masterwork shell plate","alchemy":"Alchemist’s supply case","rareherb":"Rare root crafting bundle","mastertools":"Master artisan commission","expedition":"Expedition supply crate","royalsilk":"Rare archival silk","grandcommission":"Grand artisan commission","rareseed":"Rare garden seed collection"};
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null, show=v=>num(v)===null?'—':String(v), signed=v=>num(v)===null?'—':(v>=0?'+':'')+v;
const str=v=>typeof v==='string'?v.trim():'', mod=v=>num(v)===null?null:Math.floor((v-10)/2);
const has=(list,v)=>Array.isArray(list)&&list.includes(v);
const plus=(a,b)=>num(a)===null||num(b)===null?null:a+b;
const levelProf=l=>num(l)===null?null:2+Math.floor((Math.max(1,l)-1)/4);
function skillBonus(sheet,name,attr,prof){const base=mod(sheet.scores?.[attr]);return has(sheet.skills,name)||has(sheet.expertise,name)?plus(base,num(prof)===null?null:(has(sheet.skills,name)?prof:0)+(has(sheet.expertise,name)?prof:0)):base}
function currency(seeds){return Number.isSafeInteger(seeds)&&seeds>=0&&seeds<=10000000?[Math.floor(seeds/100),Math.floor(seeds%100/10),seeds%10]:null}
function tokenFromHash(hash){const m=/^#share=([0-9a-f]{64})$/.exec(hash);return m?m[1]:null}
function validPayload(v){return v&&v.version===1&&v.hero&&str(v.hero.name)&&v.sheet&&Number.isFinite(Date.parse(v.updatedAt))&&Number.isSafeInteger(v.revision)&&v.revision>0}
function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
const metrics=(pairs,cls='sh-player-metrics')=>{const box=node('div',undefined,cls);for(const [label,value] of pairs){const a=node('div',undefined,'sh-player-metric');a.append(node('strong',value),node('span',label));box.append(a)}return box};
function card(title){const el=node('section',undefined,'sh-player-card');el.append(node('h3',title));return el}
function row(label,value){const el=node('div',undefined,'sh-player-detail-row');el.append(node('span',label),node('strong',value));return el}
function textField(el,title,value){if(str(value)){el.append(node('p',title,'sh-player-section-label'),node('p',str(value)))}}
function fillEmpty(el){if(el.childElementCount===1)el.append(node('p','Not recorded on your character sheet.','sh-player-nodata'))}
function render(target,d){
 const h=d.hero,s=d.sheet,prof=levelProf(h.level),combat=d.combat;
 const hero=node('section',undefined,'sh-player-hero'),identity=node('div');
 const n=str(h.name).replace(/\s*\.\s*/g,'.').replace(/\s+/g,' ').toLowerCase(),art=Object.hasOwn(PORTRAITS,n)?PORTRAITS[n]:null;
 if(art&&str(h.species).toLowerCase()===art[0].toLowerCase()&&str(h.class).toLowerCase()===art[1].toLowerCase()){
  const img=node('img');img.src='assets/hero-tokens/portraits/'+art[2]+'_miniature.png';img.alt='';img.addEventListener('error',()=>{img.replaceWith(node('div',str(h.name).slice(0,2).toUpperCase(),'sh-player-avatar'))});hero.append(img)
 }else hero.append(node('div',str(h.name).slice(0,2).toUpperCase(),'sh-player-avatar'));
 identity.append(node('p','Level '+show(h.level),'sub'),node('h2',str(h.name)),node('p',[h.species,h.class,h.background].map(str).filter(Boolean).join(' · '),'sub'));hero.append(identity);
 const init=plus(mod(s.scores?.DEX),num(s.initiativeBonus)),passive=plus(plus(10,skillBonus(s,'Perception','WIS',prof)),num(s.passiveBonus));
 const vitals=metrics([['Sheet HP',show(s.hp)+' / '+show(s.maxHp)],['Armor Class',show(s.ac)],['Speed (ft)',show(s.speed)],['Initiative',signed(init)],['Proficiency',signed(prof)],['Passive Perception',show(passive)]]);
 const parts=[hero,vitals];
 if(combat){const c=card('Active combat');c.append(metrics([['Combat HP',show(combat.hp)+' / '+show(combat.maxHp)],['Combat AC',show(combat.ac)]]),node('p','Combat tracker values are separate from your character sheet.','sh-player-small'));parts.push(c)}
 const abilities=card('Abilities & saving throws'), grid=node('div',undefined,'sh-player-ability-grid');
 for(const a of ATTRS){const q=node('div',undefined,'sh-player-ability'),score=s.scores?.[a],m=mod(score);q.append(node('span',a),node('strong',show(score)),node('span','Modifier '+signed(m)),node('span','Save '+signed(has(s.saves,a)?plus(m,prof):m)));grid.append(q)}abilities.append(grid);parts.push(abilities);
 const resources=card('Combat & resources');for(const [label,v] of [['Temporary HP',s.tempHp],['Hit Dice spent',s.hitDiceUsed],['Death save successes',s.deathSuccess],['Death save failures',s.deathFailure]])resources.append(row(label,show(v)));resources.append(row('Heroic Inspiration',typeof s.inspiration==='boolean'?(s.inspiration?'Available':'Not available'):'—'));textField(resources,'Conditions',s.conditions);parts.push(resources);
 const weapons=card('Weapons & attacks');textField(weapons,'Attacks',s.attacks);fillEmpty(weapons);parts.push(weapons);
 const magic=card('Spells');if(ATTRS.includes(s.spellAbility)){const sm=mod(s.scores?.[s.spellAbility]);magic.append(row('Spellcasting ability',s.spellAbility),row('Spell attack',signed(plus(sm,prof))),row('Spell save DC',show(plus(8,plus(sm,prof)))));}
 for(let i=1;i<=9;i++){const count=s.spellSlots?.[i];if(num(count)!==null)magic.append(row('Level '+i+' slots remaining',show(count)))}
 textField(magic,'Cantrips & prepared spells',s.spellPrepared);fillEmpty(magic);parts.push(magic);
 const purse=card('Evergarden money'),money=currency(d.purse?.seeds);
 if(money){purse.append(metrics([['Amber Marks',String(money[0])],['Shells',String(money[1])],['Seeds',String(money[2])]],'sh-player-purse'),node('p','Spendable balance from the DM’s confirmed purse.','sh-player-small'));for(const item of Array.isArray(d.purse.items)?d.purse.items:[]){if(str(item.id)&&Number.isSafeInteger(item.qty)&&item.qty>0)purse.append(row(Object.hasOwn(GEAR,item.id)?GEAR[item.id]:item.id, '× '+item.qty));}}
 else purse.append(node('p','Purse not initialized or unavailable. Ask your DM.','sh-player-nodata'));parts.push(purse);
 const inventory=card('Inventory & equipment');textField(inventory,'Character sheet inventory',s.inventory);if(str(s.inventory))inventory.append(node('p','The sheet inventory may include original starting currency; use Evergarden money above for your current balance.','sh-player-small'));fillEmpty(inventory);parts.push(inventory);
 const skills=card('Skills');for(const [name,attr] of SKILLS)skills.append(row(name+(has(s.expertise,name)?' · Expertise':has(s.skills,name)?' · Proficient':''),signed(skillBonus(s,name,attr,prof))));parts.push(skills);
 const features=card('Features & proficiencies');if(Object.hasOwn(TRAITS,h.species))for(const t of TRAITS[h.species])features.append(node('p',t));textField(features,'Class features & feats',s.features);textField(features,'Species notes',s.speciesNotes);textField(features,'Languages',s.languages);textField(features,'Other proficiencies',s.proficiencies);fillEmpty(features);parts.push(features);
 target.replaceChildren(...parts);target.hidden=false;
}
const cfg=root.SH_CLOUD_CONFIG||{},base=str(cfg.url).replace(/\/+$/,''),key=str(cfg.anonKey);
const target=document.getElementById('companion-sheet'),status=document.getElementById('companion-status'),refresh=document.getElementById('companion-refresh');
let requestId=0,controller=null,interval=null;
function clear(msg){target.replaceChildren();target.hidden=true;status.textContent=msg;document.title='Evergarden · Player Companion'}
async function load(){
 const token=tokenFromHash(location.hash),id=++requestId;
 controller?.abort();controller=null;refresh.disabled=false;
 if(!token){clear('Open the private character link provided by your DM.');return}
 if(base!=='https://tlfijoztmohqtqrmtmub.supabase.co'||!(key.startsWith('sb_publishable_')||key.startsWith('eyJ'))){clear('Player sharing is not configured. Contact your DM.');return}
 controller=new AbortController();const current=controller,timer=setTimeout(()=>current.abort(),12000);
 refresh.disabled=true;
 try{
  const headers={'apikey':key,'Content-Type':'application/json'};if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
  const r=await fetch(base+'/rest/v1/rpc/shattered_hive_player_sheet',{method:'POST',headers,body:JSON.stringify({p_token:token}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:current.signal});
  if(id!==requestId)return;
  if(!r.ok)throw Error('Unavailable');
  const v=await r.json();if(id!==requestId)return;
  if(v===null){clear('This private link is invalid, expired, revoked, or the character is no longer available. Ask your DM for a new link.');return}
  if(!validPayload(v))throw Error('Invalid response');
  render(target,v);status.textContent='Updated '+new Date(v.updatedAt).toLocaleString()+' · confirmed cloud save · auto-refreshes every 15 seconds';
 }catch(_){if(id===requestId)clear('Unable to verify your character right now. Your data is hidden until access can be confirmed. Try Refresh.')}
 finally{clearTimeout(timer);if(id===requestId)refresh.disabled=false}
}
function start(){clearInterval(interval);interval=setInterval(()=>{if(!document.hidden)load()},15000)}
refresh.addEventListener('click',load);
root.addEventListener('hashchange',()=>{clear('Checking new private link…');load()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){++requestId;controller?.abort();refresh.disabled=false;clear('Character hidden while this tab is inactive.')}else load()});
root.addEventListener('pagehide',()=>{++requestId;controller?.abort();clearInterval(interval);clear('Character hidden.')});root.addEventListener('pageshow',e=>{if(e.persisted){load();start()}});
root.SHPlayerCompanionModel={tokenFromHash,currency,levelProf,skillBonus,mod,validPayload};
load();start();
})(window);
