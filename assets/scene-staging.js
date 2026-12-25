/* Evergarden scene staging: explicit, additive DM-only preparation.
 * Layouts live with their map so existing backup/cloud maps handling is reused.
 * Nothing is created on startup, scene navigation, preview, or template save.
 */
'use strict';
(function(root){
 const KEY='sceneStagingV1', MAX=100;
 let editor=null;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const norm=x=>String(x??'').trim().toLowerCase();
 const text=(x,max)=>String(x??'').trim().slice(0,max);
 const markerTypes={C:'Clue / important object',S:'Secret',T:'Terrain / hazard',E:'Encounter point'};
 const label=(e,pcs,npcs)=>e.kind==='pc'||e.kind==='npc'?
  (e.kind==='pc'?pcs:npcs).find(r=>r.id===e.ref)?.name||'(Missing character)':e.name;
 const signature=m=>{
  // Dimensions, art identity and geometry changes invalidate old coordinates.
  let hash=2166136261;for(const ch of String(m.imageData||''))hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  return JSON.stringify([mapCols(m),mapRows(m),m.asset||'',m.theme||'',m.worldRedesignEnabled??null,m.wideSidesV1||null,m.territoryV1||null,m.verticalJourneyV1||null,hash>>>0]);
 };
 // Phase 5B: read-only artwork-reviewed starts. Coordinates are zero-based
 // on the unexpanded 40×60 approved overhead assets (1024×1536). Never scale
 // these starts onto a legacy map, an altered grid or a manual alternate map.
 const heroKey=x=>norm(x).replace(/\s+/g,' ').replace(/\s*\.\s*/g,'.');
 const HEROES=[
  ['vismund cygnus','Spiderkin','Wizard'],['david','Mantisborn','Rogue'],
  ['snoop bugg','Spiderkin','Warlock'],['dr.newton sparknic','Firefly Folk','Ranger'],
  ['mister potts','Beetlekin','Paladin'],['jawshua red hawk','Antfolk','Fighter'],['etheria','Mothkin','Cleric']
 ];
 const ART={
  home:['home-hive-orthographic-v1','home-hive-approved-top-down','home-hive'],
  roots:['frosted-root-tunnels-orthographic-v1','frosted-root-tunnels-top-down','frosted-root-tunnels'],
  market:['mushroom-market-orthographic-v1','mushroom-market-top-down','mushroom-market'],
  tree:['caper-tree-base-orthographic-v1','enchanted-christmas-tree-top-down','enchanted-christmas-tree'],
  berry:['caper-frozen-berry-orthographic-v1','frozen-berry-clearing-top-down','frozen-berry-clearing'],
  doors:['caper-glass-doors-orthographic-v1','three-glass-doors-top-down','three-glass-doors'],
  maze:['caper-gift-maze-orthographic-v1','great-gift-pile-maze-top-down','great-gift-pile-maze'],
  shrine:['caper-starlight-shrine-orthographic-v1','starlight-root-shrine-top-down','starlight-root-shrine'],
  tinsel:['caper-tinsel-crossing-orthographic-v1','tinsel-bell-crossing-top-down','tinsel-bell-crossing']
 };
 const block=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>[x+i%w,y+Math.floor(i/w)]);
 const plaza=block(18,37,3,2),treePath=block(17,38,3,2),shrinePath=block(19,33,2,3);
 const SOLOS=[
  ['roots',[[6,9]],'Optional archive stand-in: dry floor of the upper-left root chamber. The Forbidden Thread needs no map.'],
  ['market',[[17,28]],'Optional market stand-in: clear path south of the lantern court. The meltwater crossing remains narration.'],
  ['tree',[[32,18]],'Optional ornament stand-in: clear trail below the giant bell. The patron scene remains narration.'],
  ['home',[[34,23]],'Optional workshop stand-in: path by Crafter’s Circle, not inside a building.'],
  ['home',[[10,34]],'Optional dry-grass encounter stand-in: path beside the Provision Storehouse.'],
  ['roots',[[8,55]],'Optional frozen-root crossing stand-in: dry southern approach before the stairs.'],
  ['home',[[18,39]],'Optional Etheria stand-in: review the clear plaza approach. Her lantern scene can remain narrative-only.']
 ];
 const PARTY=[
  ['home',plaza,'Optional Hearthhollow welcome: plaza’s south approach. No battlemap is required.'],
  ['tree',treePath,'Open dry trail below the tree roots; investigate without an assigned enemy.'],
  ['tree',block(33,24,2,3),'Eastern root trail before following the footprint or helping Luma.'],
  ['berry',block(25,10,2,3),'Northern dry path before the frozen berry and ice crossing.'],
  ['doors',block(19,34,2,3),'Central stone approach before choosing any door.'],
  ['maze',block(12,55,2,3),'Southern clear aisle between presents; no fight or route is forced.'],
  ['shrine',block(19,53,2,3),'Southern approach before the root arch and guardian encounter.'],
  ['shrine',shrinePath,'Open central path below the altar stairs; no memory is revealed by placement.'],
  ['tree',treePath,'Open trail at the tree base; no decision or reward is recorded.'],
  ['shrine',shrinePath,'Clear path below the shrine stairs for the closing narration.']
 ];
 function canonicalIdentity(pc,index){
  const h=HEROES[index];return !!pc&&!!h&&heroKey(pc.name)===h[0]&&norm(pc.species)===norm(h[1])&&norm(pc.class)===norm(h[2])&&!['retired','deceased','away'].includes(norm(pc.status));
 }
 function canonicalRecord(pcs,index){
  const h=HEROES[index];if(!h)return null;const matches=pcs.filter(pc=>heroKey(pc.name)===h[0]);
  return matches.length===1&&canonicalIdentity(matches[0],index)&&typeof matches[0].id==='string'&&matches[0].id&&pcs.filter(pc=>pc.id===matches[0].id).length===1?matches[0]:null;
 }
 // Separate manually selected supplement — never change the saved six-hero layout.
 const EXTRA_STARTS=[[19,39],[18,40],[33,27],[25,13],[19,37],[12,58],[19,56],[19,36],[18,40],[19,36]];
 function etheriaRecipe(m,scope,pcs,solo=false){
  const pc=canonicalRecord(pcs,6),active=root.SHSeventhHero?.active(pcs);if(!active)return null;
  const note='Etheria only — review the artwork and choose a clear tile. Existing starting positions and tokens stay unchanged.';
  const base=solo?scope:scope.slice('etheria:'.length);
  const i=ADVENTURE_ONE_SCENES.findIndex((_,j)=>adventureSceneId(j)===base);
  if(!solo&&base!=='intro:gathering'&&i<0)return null;
  if(!pc||pc!==active)return {note,error:'Finish and review Etheria’s Cleric build first.'};
  if(!solo&&i>=0&&adventureRunnerMapId(i)!==m.id&&!(i===0&&!adventureRunnerHasMapOverride(0)&&!adventureRunnerMapId(0)&&m.id===ART.home[0]))return null;
  const recipe=solo?SOLOS[6]:base==='intro:gathering'?['home',plaza]:PARTY[i];
  const [art,cells]=recipe,[id,asset,file]=ART[art];if(m.id!==id)return {note,error:'Alternate map: choose Etheria’s position manually in the layer editor.'};
  const w=m.wideSidesV1,shift=w?.originalCols===40&&w?.sideCols===10&&m.cols===60?10:!w&&m.cols===40?0:null;
  if(shift===null||m.rows!==60||m.asset!==asset||m.imageData||m.territoryV1||m.verticalJourneyV1||mapWorldArt(m))return {note,error:'Map is customized: set Etheria’s position in the layer editor.'};
  if(!solo){
   const old=layouts(m).filter(l=>l?.scope===base);
   if(old.length){
    // Only the previously reviewed six original coordinates can supply this
    // supplement; customized formations require individual review.
    const valid=old.length===1&&entriesValid(old[0].entries)&&old[0].geometry===signature(m)&&old[0].entries.filter(e=>e.kind==='pc').length===6&&cells.every(([x,y],j)=>old[0].entries.some(e=>e.kind==='pc'&&e.canonicalHero===j&&e.ref===canonicalRecord(pcs,j)?.id&&e.x===x+shift&&e.y===y));
    if(!valid)return {note,error:'Saved player formation differs; use the layer editor for Etheria without modifying it.'};
   }
  }
  const [x,y]=solo?cells[0]:base==='intro:gathering'?EXTRA_STARTS[0]:EXTRA_STARTS[i];
  return {note,conditional:'Confirm Etheria’s selected position is clear on the artwork and her player is present.',image:'assets/maps/'+file+'-approved-top-down.webp',entries:[{kind:'pc',ref:pc.id,x:x+shift,y,canonicalHero:6}]};
 }
 function canonicalRecipe(m,scope,pcs){
  if(scope.startsWith('etheria:'))return etheriaRecipe(m,scope,pcs);
  let recipe,indices=[0,1,2,3,4,5],isSolo=false;
  if(scope==='intro:gathering')recipe=['home',plaza,'Optional gathering: south approach to the Heartroot Plaza; leave the individual introductions behind.'];
  else if(scope.startsWith('intro:hero:')){
   const id=scope.slice('intro:hero:'.length),pc=pcs.find(p=>p.id===id),i=HEROES.findIndex((_,i)=>canonicalIdentity(pc,i));
   if(i<0)return null;if(i===6)return etheriaRecipe(m,scope,pcs,true);indices=[i];recipe=SOLOS[i];isSolo=true;
  }else{
   const i=ADVENTURE_ONE_SCENES.findIndex((_,i)=>adventureSceneId(i)===scope);
   if(i<0)return null;
   // The welcome is narrative-only unless a DM explicitly chooses a map.
   if(adventureRunnerMapId(i)!==m.id&&!(i===0&&!adventureRunnerHasMapOverride(i)&&!adventureRunnerMapId(i)&&m.id===ART.home[0]))return null;
   recipe=PARTY[i];
  }
  if(!recipe)return null;
  const [art,cells,note]=recipe,[id,asset,file]=ART[art];
  if(m.id!==id)return null;
  if(m.cols!==40||m.rows!==60||m.asset!==asset||m.imageData||m.wideSidesV1||m.territoryV1||m.verticalJourneyV1||mapWorldArt(m))return {note,error:'Artwork or grid geometry changed. Use manual staging.'};
  const heroes=indices.map(i=>canonicalRecord(pcs,i));
  if(heroes.some(p=>!p)||new Set(heroes.map(p=>p.id)).size!==heroes.length||(isSolo&&scope!=='intro:hero:'+heroes[0]?.id))
   return {note,error:'Canonical hero identity is missing, inactive or ambiguous. Review the character directory; no partial party will be suggested.'};
  return {note,image:'assets/maps/'+file+'-approved-top-down.webp',entries:indices.map((i,n)=>({kind:'pc',ref:heroes[n].id,x:cells[n][0],y:cells[n][1],canonicalHero:i}))};
 }
 // Phase 5C: NPC starts are independent from player/manual layouts. Read
 // the authoritative shop catalog and starter NPC identities; never create
 // directory entries, change merchant state or infer a character's rescue.
 const SHOP_STARTS={
  bakery:['home','market-row',11,27],workshop:['home','crafters-circle',34,24],
  apothecary:['home','herbal-gardens',30,15],market:['home','market-row',12,28],
  provisions:['home','provision-storehouse',9,35],inn:['home','hollow-inn',33,35],
  tea:['market','tea-stall',26,17],tools:['market','tool-merchants',13,35],
  weavers:['market','weavers',28,26],food:['market','mushroom-food',9,20]
 };
 const npcStart=(key,x,y)=>({key,x,y});
 const shopStarts=site=>Object.entries(SHOP_STARTS).filter(([,v])=>v[0]===site).map(([id,v])=>npcStart('shop:'+id,v[2],v[3]));
 const storyNpc=(id,x,y)=>npcStart('story:vesper-'+id,x,y);
 const NPC_SCENES={
  'intro:gathering':['home',[storyNpc('maribel',21,37)],'Optional gathering: Mayor Maribel waits on the plaza approach.'],
  'a1-scene-01':['home',[storyNpc('maribel',21,37),npcStart('shop:bakery',11,27)],'Optional welcome: Maribel at the plaza and Bramble by Market Row. The welcome needs no battlemap.'],
  'a1-scene-02':['tree',[storyNpc('tilly',21,39)],'Optional scout staging: Tilly Quickstep finds the first evidence; stage on the dry southern tree trail without revealing a culprit.'],
  'a1-scene-03':['tree',[storyNpc('luma',32,28)],'Luma waits on the eastern root trail. Keep hidden until the rescue scene is revealed; no rescue is assumed.'],
  'a1-scene-04':['berry',[storyNpc('luma',26,13)],'Only if Luma actually accompanies the party from Scene 3: stage her on the dry northern path.', 'Luma is accompanying the party as a result of the actual Scene 3 choices.'],
  'a1-scene-06':['maze',[storyNpc('pip',26,48)],'Pip Thistledown waits in the lower sheltered aisle; keep hidden until the conversation. No hostile encounter or confession is assumed.'],
  'a1-scene-09':['tree',[storyNpc('maribel',20,39)],'Maribel can speak with the heroes on the dry tree approach. No festival outcome is assumed.'],
  'a1-scene-10':['shrine',[storyNpc('maribel',21,33)],'Only if Maribel is present for the closing narration: stage her beside the central approach.', 'Mayor Maribel is actually present for the closing narration.']
 };
 function npcDefinition(key){
  if(typeof key!=='string')return null;
  if(key.startsWith('shop:')){
   const id=key.slice(5),start=SHOP_STARTS[id],shops=(root.SHMerchants?.model?.SHOPS||[]).filter(s=>s.id===id);
   if(!Object.hasOwn(SHOP_STARTS,id)||shops.length!==1||shops[0].site!==start[0]||shops[0].place!==start[1])return null;
   const s=shops[0];return {id:s.npcId,name:s.keeper,species:s.species,role:'Shopkeeper — '+s.name,shop:s.name};
  }
  if(key.startsWith('story:')){
   const id=key.slice(6);
   // Only the named noncombatant identities actually relevant to this phase.
   if(!['vesper-maribel','vesper-tilly','vesper-luma','vesper-pip'].includes(id))return null;
   const matches=VESPER_STORY_STARTERS.npcs.filter(n=>n.id===id);
   return matches.length===1?matches[0]:null;
  }
  return null;
 }
 function npcRecord(npcs,key){
  const def=npcDefinition(key);
  if(!def)return {name:key,error:'Reviewed catalog entry unavailable'};
  const names=npcs.filter(n=>heroKey(n.name)===heroKey(def.name)),ids=npcs.filter(n=>n.id===def.id);
  const result={name:def.name,shop:def.shop};
  if(!names.length&&!ids.length)return {...result,error:def.shop?'Not registered — add via Shops & Merchants first':'Not in NPC directory'};
  if(names.length!==1||ids.length>1||(ids.length===1&&ids[0]!==names[0]))return {...result,error:'NPC identity is ambiguous or renamed'};
  const n=names[0];
  // The merchant system supports pre-existing same-name directory records.
  // Only accept a noncanonical ID when the exact role and species also match.
  const storyBaker=key==='shop:bakery'&&norm(n.role)==='village baker';
  if(!n.id||typeof n.id!=='string'||npcs.filter(p=>p.id===n.id).length!==1||norm(n.species)!==norm(def.species)||(n.id!==def.id&&norm(n.role)!==norm(def.role)&&!storyBaker))
   return {...result,error:'NPC record does not match the reviewed identity'};
  if(norm(n.status)!=='alive')return {...result,error:'NPC is not marked Alive'};
  return {...result,record:n};
 }
 const isNpcScope=scope=>scope.startsWith('npc:');
 function npcRecipe(m,scope,npcs){
  if(!isNpcScope(scope))return null;
  const scene=scope.slice(4);
  let recipe;
  if(scene==='map'){
   const site=m.id===ART.home[0]?'home':m.id===ART.market[0]?'market':'';
   if(site)recipe=[site,shopStarts(site),'Merchant starting positions near their established shops and walkable stall approaches. No commerce or introductions are recorded.'];
  }else recipe=NPC_SCENES[scene];
  if(!recipe)return null;
  const [art,starts,note,conditional]=recipe,[id,asset,file]=ART[art];
  if(m.id!==id)return null;
  if(scene.startsWith('a1-scene-')){
   const i=ADVENTURE_ONE_SCENES.findIndex((_,i)=>adventureSceneId(i)===scene);
   if(i<0||(adventureRunnerMapId(i)!==m.id&&!(i===0&&!adventureRunnerHasMapOverride(i)&&!adventureRunnerMapId(i)&&m.id===ART.home[0])))return null;
  }
  if(m.cols!==40||m.rows!==60||m.asset!==asset||m.imageData||m.wideSidesV1||m.territoryV1||m.verticalJourneyV1||mapWorldArt(m))return {note,error:'Artwork or grid geometry changed. Use manual NPC staging.'};
  const missing=[],entries=[],seen=new Set();
  for(const {key,x,y} of starts){
   const result=npcRecord(npcs,key);
   if(!result.record||seen.has(result.record.id)){missing.push(result.name+' — '+(result.error||'Duplicate NPC record'));continue}
   seen.add(result.record.id);
   entries.push({kind:'npc',ref:result.record.id,x,y,visible:false,canonicalNpc:key});
  }
  return {note,conditional,image:'assets/maps/'+file+'-approved-top-down.webp',entries,missing,error:entries.length?'':'No eligible registered NPCs. Review the directory or add shopkeepers using Shops & Merchants.'};
 }
 // Phase 5D: DM-only encounter aids, reviewed against the same approved art.
 // A marker is a private reminder linked to the existing script, not a new
 // item, trap rule, outcome or combatant. Creatures are optional map tokens.
 const isEncounterScope=scope=>scope.startsWith('encounter:');
 const sceneEnemyGroup=index=>index===3?'mites':index===6?'guardian':'';
 function mapEnemyLayer(m,index){
  const group=sceneEnemyGroup(index);
  if(!group||adventureRunnerMapId(index)!==m.id)return null;
  const sceneLayers=layouts(m).filter(l=>l?.scope==='encounter:'+adventureSceneId(index));
  if(sceneLayers.length>1||sceneLayers.some(l=>!entriesValid(l.entries)))return null;
  // A deliberate scene-specific monster selection always takes precedence.
  if(sceneLayers[0]&&(sceneLayers[0].geometry!==signature(m)||!sceneLayers[0].entries.length||sceneLayers[0].entries.some(e=>e.kind==='monster')))return null;
  const layers=layouts(m).filter(l=>l?.scope==='encounter:map');
  if(layers.length!==1)return null;
  const l=layers[0];
  // Only an exact canonical enemy-only map layout is eligible, never a
  // supplemental/custom encounter or a different scene's creatures.
  return entriesValid(l.entries)&&l.entries.length&&l.entries.every(e=>e.kind==='monster'&&Object.hasOwn(OPTIONAL_ENCOUNTERS,e.canonicalEncounter)&&OPTIONAL_ENCOUNTERS[e.canonicalEncounter].group===group)?l:null;
 }
 const guide=(map,n,x,y)=>({guideId:'caper-guide-'+map+'-'+n,x,y});
 const cue=(key,type,name,notes,scriptScene,scriptField,x,y)=>({key,type,name,notes,scriptScene,scriptField,x,y});
 const ENCOUNTER_SCENES={
  'a1-scene-01':['home',[guide('evergarden-home-hive',1,20,35),guide('evergarden-home-hive',2,13,29)],'Optional welcome: festival and investigation reminders; no battlemap is required.'],
  'a1-scene-02':['tree',[guide('caper-tree-base',1,25,37),guide('caper-tree-base',2,6,33)],'Investigate the light and ribbon; no compulsory combat.'],
  'a1-scene-03':['tree',[guide('caper-tree-base',3,33,31),cue('bell-evidence','C','Half-buried bell','Use the existing evidence and rescue dialogue; no rescue or discovery is recorded.',2,'clues',32,12)],'Eastern approach: evidence and optional rescue, no invented enemy.'],
  'a1-scene-04':['berry',[guide('caper-frozen-berry',1,22,27),guide('caper-frozen-berry',2,7,27),guide('caper-frozen-berry',3,28,37),guide('caper-frozen-berry',4,24,43)],'Frozen berry, ice and cover. Mites are optional: feeding, avoiding or talking through the crossing remains possible.','mites'],
  'a1-scene-05':['doors',[guide('caper-glass-doors',1,9,14),guide('caper-glass-doors',2,20,14),guide('caper-glass-doors',3,30,14),guide('caper-glass-doors',4,20,20)],'Three doors and reflections; no correct answer or combat is selected.'],
  'a1-scene-06':['maze',[guide('caper-gift-maze',1,20,26),guide('caper-gift-maze',2,26,47),guide('caper-gift-maze',3,30,38),cue('pip-object','C','Object held by Pip','Consult the actual dialogue and choices. No confession, inventory transfer or reward is assumed.',5,'npcDialogue',27,48)],'Roleplay and investigation. The Ribbon Snare Wisp is not a Scene 6 default.'],
  'a1-scene-07':['shrine',[guide('caper-starlight-shrine',1,20,45),guide('caper-starlight-shrine',2,34,24)],'The guardian may be approached peacefully; only the DM decides whether to reveal or start combat.','guardian'],
  'a1-scene-08':['shrine',[guide('caper-starlight-shrine',3,20,22)],'The memory is a private narration cue; no answers or outcome are assumed.'],
  'a1-scene-09':['tree',[guide('evergarden-home-hive',3,20,38)],'Homecoming reminder on the assigned tree map; reflect actual player choices.'],
  'a1-scene-10':['shrine',[guide('caper-starlight-shrine',4,20,22)],'Closing light and choices; no automatic reward or story advancement.']
 };
 const OPTIONAL_ENCOUNTERS={
  'mite-1':{group:'mites',name:'Snow-Tuft Mite 1',x:33,y:22,record:'caper-encounter-mites'},
  'mite-2':{group:'mites',name:'Snow-Tuft Mite 2',x:32,y:32,record:'caper-encounter-mites'},
  guardian:{group:'guardian',name:'Hollowroot Guardian',x:20,y:45,record:'caper-encounter-guardian'},
  ribbon:{group:'ribbons',name:'Ribbon Snare Wisp',x:30,y:28},
  'ribbon-2':{group:'ribbons',name:'Ribbon Snare Wisp 2',x:30,y:39},
  'flea-1':{group:'frost-fleas',name:'Frost Flea 1',x:35,y:20},
  'flea-2':{group:'frost-fleas',name:'Frost Flea 2',x:35,y:29},
  'flea-3':{group:'frost-fleas',name:'Frost Flea 3',x:33,y:34}
 };
 function eligibleEncounter(key,pcs){
  const def=OPTIONAL_ENCOUNTERS[key];if(!Object.hasOwn(OPTIONAL_ENCOUNTERS,key)||!def)return false;
  const card=CHRISTMAS_COMBAT_RUN_CARDS.find(c=>c.id===def.group);
  if(!card)return false;
  if(key==='ribbon-2'||def.group==='frost-fleas')return !!root.SHSeventhHero?.seven(pcs);
  if(key==='ribbon')return card.scenes.length===0&&card.presets.some(p=>p[0]==='ribbon'&&p[1]===1);
  const matches=(db.encounters||[]).filter(r=>r.id===def.record),source=CHRISTMAS_PREP_ENCOUNTERS.find(r=>r.id===def.record);
  if(matches.length!==1||!source)return false;
  const actual=christmasEncounterReference(matches[0]);
  if(norm(actual.status)!=='planned'||actual.name!==source.name||actual.location!==source.location)return false;
  if(def.group==='mites'){
   const count=pcs.filter(p=>!['retired','deceased','away'].includes(norm(p.status))).length;
   const full=count===6||(count===7&&root.SHSeventhHero?.seven(pcs));
   return key==='mite-1'?(count===3||full):full;
  }
  return true;
 }
 function encounterRecipe(m,scope,pcs){
  if(!isEncounterScope(scope))return null;
  const scene=scope.slice(10);
  let recipe=ENCOUNTER_SCENES[scene];
  if(scene==='map'&&m.id===ART.tinsel[0])recipe=['tinsel',[guide('caper-tinsel-crossing',1,18,28),guide('caper-tinsel-crossing',2,34,24),guide('caper-tinsel-crossing',3,19,42)],'Optional crossing only; no Adventure Runner assignment or automatic hazard trigger.'];
  if(scene==='map'&&m.id===ART.maze[0])recipe=['maze',[],'Manual supplemental option only: Ribbon Snare Wisp. Not a Scene 6 default.','ribbons'];
  if(!recipe)return null;
  const [art,starts,note,group]=recipe,[id,asset,file]=ART[art];
  if(m.id!==id)return null;
  if(scene.startsWith('a1-scene-')){
   const i=ADVENTURE_ONE_SCENES.findIndex((_,i)=>adventureSceneId(i)===scene);
   if(i<0||(adventureRunnerMapId(i)!==m.id&&!(i===0&&!adventureRunnerHasMapOverride(i)&&!adventureRunnerMapId(i)&&m.id===ART.home[0])))return null;
  }
  if(m.cols!==40||m.rows!==60||m.asset!==asset||m.imageData||m.wideSidesV1||m.territoryV1||m.verticalJourneyV1||mapWorldArt(m))return {note,error:'Artwork or grid geometry changed. Use manual encounter staging.'};
  const entries=[];
  for(const start of starts){
   const g=start.guideId?CHRISTMAS_DM_GUIDES.flatMap(g=>g.marks).find(g=>g.id===start.guideId):start;
   if(!g)return {note,error:'Approved DM guide unavailable. Use manual staging.'};
   entries.push({kind:'marker',type:g.type,name:g.title||g.name,notes:g.notes,x:start.x,y:start.y,scriptScene:g.scriptScene,scriptField:g.scriptField,canonicalEncounter:start.guideId||start.key,guideId:start.guideId||null});
  }
  const monsters=Object.entries(OPTIONAL_ENCOUNTERS).filter(([key,d])=>d.group===group&&key!=='ribbon-2'&&eligibleEncounter(key,pcs)).map(([key,d])=>({kind:'monster',name:d.name,x:d.x,y:d.y,canonicalEncounter:key}));
  return {note,image:'assets/maps/'+file+'-approved-top-down.webp',entries,monsters,group,unavailable:!!group&&!monsters.length};
 }
 function encounterAlias(name){
  const n=norm(name).replace(/\s+/g,' ');
  const mite=/^snow-tuft mite(?: \(draft\))?(?: ([12]))?$/.exec(n)||/^snow-tuft mite ([12]) \(draft\)$/.exec(n);
  if(mite)return {group:'mites',key:mite[1]?'mite-'+mite[1]:null};
  if(/^hollowroot guardian(?: \(draft\))?$/.test(n))return {group:'guardian',key:'guardian'};
  const ribbon=/^ribbon snare wisp(?: \(optional draft\))?(?: ([12]))?$/.exec(n);
  if(ribbon)return {group:'ribbons',key:ribbon[1]==='2'?'ribbon-2':'ribbon'};
  const flea=/^frost flea(?: \(optional draft\))?(?: ([123]))?$/.exec(n);
  if(flea)return {group:'frost-fleas',key:flea[1]?'flea-'+flea[1]:null};
  return null;
 }
 function encounterExisting(m,e){
  const key=e.canonicalEncounter,def=OPTIONAL_ENCOUNTERS[key],matches=[];
  for(const t of m.tokens||[]){
   if(t.kind!=='monster')continue;
   if(t.canonicalEncounter===key){matches.push(t);continue}
   const aliases=[encounterAlias(t.name),encounterAlias((db.combat?.participants||[]).find(p=>p.id===t.combatantId)?.name)].filter(a=>a?.group===def.group);
   if(!aliases.length)continue;
   if(t.canonicalEncounter&&t.canonicalEncounter!==key){
    if(aliases.some(a=>a.key===key))return {error:'Creature identity conflicts with an existing staged token'};
    continue;
   }
   const keys=new Set(aliases.map(a=>a.key).filter(Boolean));
   if(keys.size>1||!keys.size)return {error:'Existing creature identity is ambiguous; review or name numbered mite tokens before staging'};
   if(keys.has(key))matches.push(t);
  }
  return matches.length>1?{error:'Multiple existing tokens match this creature; review before staging'}:{token:matches[0]};
 }
 // Read-only bridge for the encounter launcher. Respect exact live identities,
 // saved layout decisions and reviewed artwork coordinates; never move a token.
 function launchEnemyPlan(m,index,keys){
  const scene=adventureSceneId(index),scope='encounter:'+scene;
  const layer=layouts(m).filter(l=>l?.scope===scope);
  if(layer.length>1)throw Error('Multiple saved encounter layouts. Review scene staging first.');
  const sceneLayer=layer[0],mapLayer=mapEnemyLayer(m,index);
  if(adventureRunnerMapId(index)!==m.id)throw Error('This map is not assigned to the reviewed encounter.');
  const savedLayer=mapLayer||sceneLayer,recipe=encounterRecipe(m,scope,records().pcs);
  const selected=[];
  for(const key of keys){
   const def=OPTIONAL_ENCOUNTERS[key];
   if(!Object.hasOwn(OPTIONAL_ENCOUNTERS,key)||!def||def.group!==sceneEnemyGroup(index)||!eligibleEncounter(key,records().pcs))
    throw Error('This creature or party size is not eligible for the reviewed encounter.');
   const result=encounterExisting(m,{canonicalEncounter:key});
   if(result.error)throw Error(result.error);
   if(result.token){
    const t=result.token;
    // A canonical ID with a contradictory reviewed alias is not safe to auto-link.
    const alias=encounterAlias(t.name);
    if(alias&&(alias.group!==def.group||(alias.key&&alias.key!==key)))throw Error('Existing creature identity conflicts with its token name.');
    if(!Number.isInteger(t.x)||!Number.isInteger(t.y)||t.x<0||t.y<0||t.x>=mapCols(m)||t.y>=mapRows(m))
     throw Error('Existing creature is outside the playable grid. Review its position first.');
    selected.push({key,name:def.name,tokenId:t.id,x:t.x,y:t.y});continue;
   }
   let entry;
   if(sceneLayer&&(!entriesValid(sceneLayer.entries)||sceneLayer.geometry!==signature(m)))throw Error('Saved encounter layout needs review before launching.');
   if(savedLayer){
    // Do not recreate an intentionally omitted or deleted creature, or
    // reinterpret coordinates after the saved map geometry changed.
    if(savedLayer.applied||savedLayer.geometry!==signature(m)||!entriesValid(savedLayer.entries))
     throw Error('Saved encounter layout is placed or needs review. Add the missing creature manually.');
    const matches=savedLayer.entries.filter(e=>e.kind==='monster'&&e.canonicalEncounter===key);
    if(matches.length!==1)throw Error('Missing creature was not uniquely selected in the saved layout. Review encounter staging.');
    entry=matches[0];
   }else{
    const approved=recipe?.monsters?.find(e=>e.canonicalEncounter===key);
    if(recipe?.error||!approved)throw Error('No reviewed starting position for this creature on this map. Stage it manually.');
    entry={...approved,id:'launch:'+key};
   }
   selected.push({key,name:def.name,entry,x:entry.x,y:entry.y});
  }
  const missing=selected.filter(r=>r.entry).map(r=>r.entry);
  const blocked=plan(m,missing,records().pcs,records().npcs).find(r=>r.status!=='ready');
  if(blocked)throw Error(blocked.name+': '+blocked.reason+'. Review encounter staging.');
  return selected;
 }
 // Read-only optional battle positions. Existing scene marker layouts are never
 // repurposed; the primary ribbon uses its previously reviewed map layout.
 function optionalBattlePlan(m,index,keys){
  const r=records(), group=index===2?'frost-fleas':index===5?'ribbons':'';
  if(!group||!root.SHSeventhHero?.seven(r.pcs)||adventureRunnerMapId(index)!==m.id)throw Error('This optional encounter requires the reviewed seven-hero party and assigned map.');
  const [id,asset]=ART[index===2?'tree':'maze'];
  const w=m.wideSidesV1,shift=w?.originalCols===40&&w?.sideCols===10&&m.cols===60?10:!w&&m.cols===40?0:null;
  if(m.id!==id||m.asset!==asset||shift===null||m.rows!==60||m.imageData||m.territoryV1||m.verticalJourneyV1||mapWorldArt(m))throw Error('Alternate artwork or changed grid: use manual combat placement.');
  const scene=layouts(m).filter(l=>l?.scope==='encounter:'+adventureSceneId(index));
  if(scene.length>1||scene.some(l=>!entriesValid(l.entries)||l.entries.some(e=>e.kind==='monster')))throw Error('A different or ambiguous saved scene encounter needs manual review.');
  const legacy=layouts(m).filter(l=>l?.scope==='encounter:map');
  if(index===5&&(legacy.length>1||legacy.some(l=>!entriesValid(l.entries))))throw Error('Saved ribbon layout is ambiguous; review it first.');
  const rows=[];
  for(const key of keys){
   const def=OPTIONAL_ENCOUNTERS[key];
   if(!Object.hasOwn(OPTIONAL_ENCOUNTERS,key)||def.group!==group||!eligibleEncounter(key,r.pcs))throw Error('Creature is not eligible for this optional encounter.');
   const result=encounterExisting(m,{canonicalEncounter:key});if(result.error)throw Error(result.error);
   if(result.token){const t=result.token,alias=encounterAlias(t.name);if(alias&&(alias.group!==group||(alias.key&&alias.key!==key)))throw Error('Existing creature identity conflicts with its token name.');
    if(!Number.isInteger(t.x)||!Number.isInteger(t.y)||t.x<0||t.y<0||t.x>=mapCols(m)||t.y>=mapRows(m))throw Error('Existing token is outside the playable grid.');
    rows.push({key,name:def.name,tokenId:t.id,x:t.x,y:t.y});continue;
   }
   let entry={id:'optional-launch:'+key,kind:'monster',name:def.name,canonicalEncounter:key,x:def.x+shift,y:def.y};
   if(key==='ribbon'&&legacy.length){
    const l=legacy[0],matches=l.entries.filter(e=>e.kind==='monster'&&e.canonicalEncounter===key);
    if(l.applied||l.geometry!==signature(m)||matches.length!==1)throw Error('Saved ribbon placement was omitted, already placed or changed; review it manually.');
    entry=matches[0];
   }
   rows.push({key,name:def.name,entry,x:entry.x,y:entry.y});
  }
  const missing=rows.filter(x=>x.entry).map(x=>x.entry),blocked=plan(m,missing,r.pcs,r.npcs).find(x=>x.status!=='ready');
  if(blocked)throw Error(blocked.name+': '+blocked.reason+'. Review positions manually.');
  return rows;
 }
 // Tactical placement must reuse a creature already staged by the scene plan.
 // Resolve only reviewed encounter aliases; never guess which unnumbered mite
 // belongs to a combatant, auto-link, reveal, move, or delete any token.
 function tacticalCreature(t){
  if(t?.kind!=='monster')return null;
  const key=t.canonicalEncounter;
  if(Object.hasOwn(OPTIONAL_ENCOUNTERS,key))return {key,group:OPTIONAL_ENCOUNTERS[key].group};
  return encounterAlias(t.name);
 }
 function tacticalCreatureMatches(m,p){
  const alias=!p?.pcId&&encounterAlias(p?.name);if(!alias)return [];
  const same=(m?.tokens||[]).filter(t=>tacticalCreature(t)?.group===alias.group);
  const exact=alias.key?same.filter(t=>tacticalCreature(t).key===alias.key):[];
  if(exact.length)return exact;
  // An unnumbered mite is ambiguous, so require explicit selection of an
  // available same-group token before allowing another creature to be placed.
  return same.filter(t=>(!alias.key||!tacticalCreature(t).key)&&
   !(db.combat?.participants||[]).some(q=>q.id===t.combatantId));
 }
 function combatPlacementIssue(m,p){
  const matches=tacticalCreatureMatches(m,p);
  if(!matches.length)return '';
  return matches.some(t=>!(db.combat?.participants||[]).some(q=>q.id===t.combatantId))
   ?'A matching creature is already on this map. Select its existing token and use Link selected token instead.'
   :'A matching creature is already mapped to a combatant. Review the creature identity before placing another token.';
 }
 function combatLinkIssue(m,p,t){
  const alias=!p?.pcId&&encounterAlias(p?.name);if(!alias||!t)return '';
  const actual=tacticalCreature(t);
  if(actual&&(actual.group!==alias.group||(alias.key&&actual.key&&alias.key!==actual.key)))
   return 'The selected creature does not match this combatant. Choose the correct existing token.';
  const matches=tacticalCreatureMatches(m,p);
  if(matches.length&&!matches.some(q=>q.id===t.id))
   return 'A matching creature exists elsewhere on this map. Select that token to link it.';
  return '';
 }
 const records=()=>({pcs:db.pcs||[],npcs:db.npcs||[]});
 function scopes(m){
  const base=[{id:'map',name:'Map default (not a story assignment)'},
   ...christmasIntroDescriptors().map(i=>({id:'intro:'+i.id,name:i.title+' (manual map choice)'})),
   ...ADVENTURE_ONE_SCENES.map((name,i)=>({id:adventureSceneId(i),name:'Scene '+(i+1)+' — '+name,map:adventureRunnerMapId(i),optional:i===0&&!adventureRunnerHasMapOverride(i)&&!adventureRunnerMapId(i)&&m.id===ART.home[0]})).filter(s=>s.map===m.id||s.optional).map(s=>s.optional?{...s,name:s.name+' (optional narrative map)'}:s)];
  // Separate layouts allow NPC placement after an applied player layout is locked.
  const extra=root.SHSeventhHero?.active(records().pcs)?base.filter(s=>s.id==='intro:gathering'||s.id.startsWith('a1-scene-')).map(s=>({id:'etheria:'+s.id,name:'Etheria only — '+s.name})):[];
  return [...base,...base.map(s=>({id:'npc:'+s.id,name:'NPCs & merchants — '+s.name})),...base.map(s=>({id:'encounter:'+s.id,name:'Encounters & secrets — '+s.name})),...extra];
 }
 function layouts(m){
  if(!Object.hasOwn(m,KEY))return [];
  if(!Array.isArray(m[KEY]))throw Error('Saved staging data is not recognized. It has not been changed.');
  return m[KEY];
 }
 function plan(m,entries,pcs,npcs){
  const rows=[],occupied=[...(m.tokens||[])],markers=dmMarkerList(m),seen=new Set(),ids=new Set();
  for(const e of entries){
   const name=label(e,pcs,npcs), row={entry:e,name,status:'ready',reason:'Ready to add'};
   rows.push(row);
   const invalid=reason=>{row.status='blocked';row.reason=reason};
   if(!e||!['pc','npc','monster','marker'].includes(e.kind)||typeof e.id!=='string'||!e.id||ids.has(e.id)){invalid('Invalid or duplicate entry ID');continue}
   ids.add(e.id);
   const linked=e.kind==='pc'||e.kind==='npc',rec=linked&&(e.kind==='pc'?pcs:npcs).find(r=>r.id===e.ref);
   if(linked&&!rec){invalid('Linked record no longer exists');continue}
   if(e.kind==='pc'&&['retired','deceased','away'].includes(norm(rec?.status))){invalid('Character is not active');continue}
   if(e.kind==='pc'&&Object.hasOwn(e,'canonicalHero')&&canonicalRecord(pcs,e.canonicalHero)?.id!==e.ref){invalid('Canonical hero identity changed or is ambiguous');continue}
   if(e.kind==='npc'&&Object.hasOwn(e,'canonicalNpc')&&npcRecord(npcs,e.canonicalNpc).record?.id!==e.ref){invalid('Canonical NPC identity changed, is unavailable or ambiguous');continue}
   if(!norm(name)||(e.kind==='marker'&&!Object.hasOwn(markerTypes,e.type))){invalid('Missing name or marker category');continue}
   const identity=e.kind+':'+(linked?e.ref:e.kind==='marker'?e.type+':'+norm(name):norm(name));
   if(seen.has(identity)){invalid('Duplicate planned identity');continue}seen.add(identity);
   if(!Number.isInteger(e.x)||!Number.isInteger(e.y)||e.x<0||e.y<0||e.x>=mapCols(m)||e.y>=mapRows(m)){invalid('Outside playable grid');continue}
   let canonicalMatch;
   if(e.kind==='monster'&&Object.hasOwn(e,'canonicalEncounter')){
    const def=OPTIONAL_ENCOUNTERS[e.canonicalEncounter];
    if(!def||!Object.hasOwn(OPTIONAL_ENCOUNTERS,e.canonicalEncounter)||e.name!==def.name||!eligibleEncounter(e.canonicalEncounter,pcs)){invalid('Optional encounter reference or party size changed; review this creature');continue}
    if(entries.some(other=>{
     if(other===e||other?.kind!=='monster')return false;
     const alias=encounterAlias(other.name);
     return alias?.group===def.group&&(!alias.key||alias.key===e.canonicalEncounter);
    })){invalid('Conflicting planned creature identity; remove the duplicate or ambiguous draft entry');continue}
    const result=encounterExisting(m,e);if(result.error){invalid(result.error);continue}canonicalMatch=result.token;
   }else if(e.kind==='monster'){
    const alias=encounterAlias(name);
    if(alias){
     const staged=(m.tokens||[]).filter(t=>t.kind==='monster'&&Object.hasOwn(OPTIONAL_ENCOUNTERS,t.canonicalEncounter)&&OPTIONAL_ENCOUNTERS[t.canonicalEncounter].group===alias.group);
     if(!alias.key&&staged.length){invalid('Existing staged creature identity is ambiguous; use its numbered name');continue}
     const matches=staged.filter(t=>t.canonicalEncounter===alias.key);
     if(matches.length>1){invalid('Multiple existing tokens match this creature; review before staging');continue}
     canonicalMatch=matches[0];
    }
   }
   if(e.kind==='marker'&&e.canonicalEncounter){
    const matches=markers.filter(t=>t.canonicalEncounter===e.canonicalEncounter||(e.guideId&&t.id===e.guideId)||(t.type===e.type&&norm(t.title)===norm(name)));
    if(matches.length>1){invalid('Multiple existing markers match this cue; review before staging');continue}
    canonicalMatch=matches[0];
   }
   const existing=canonicalMatch||(e.kind==='marker'?markers.find(t=>t.stagingEntryId===e.id||(t.type===e.type&&norm(t.title)===norm(name))):
    (m.tokens||[]).find(t=>t.stagingEntryId===e.id||(t.kind===e.kind&&(linked?t.ref===e.ref||(!t.ref&&((e.kind==='pc'||Object.hasOwn(e,'canonicalNpc'))?heroKey(t.name)===heroKey(name):norm(t.name)===norm(name))) :norm(t.name)===norm(name)))));
   if(existing){row.status='existing';row.reason='Already on map — keep current position';continue}
   if(e.kind==='pc'&&Object.hasOwn(e,'canonicalHero')&&(m.tokens||[]).some(t=>t.kind==='pc'&&t.ref&&t.ref!==e.ref&&heroKey(t.name)===heroKey(name))){invalid('Same hero name is linked to a different record; review existing token');continue}
   if(e.kind==='npc'&&Object.hasOwn(e,'canonicalNpc')&&(m.tokens||[]).some(t=>t.kind==='npc'&&t.ref&&t.ref!==e.ref&&heroKey(t.name)===heroKey(name))){invalid('Same NPC name is linked to a different record; review existing token');continue}
   if(e.kind!=='marker'){
    if((Object.hasOwn(e,'canonicalHero')||Object.hasOwn(e,'canonicalNpc')||Object.hasOwn(e,'canonicalEncounter'))&&mapWallCells(m).includes(e.y*mapCols(m)+e.x)){invalid('Starting square is a fog wall; choose a clear square');continue}
    const collision=occupied.some(t=>{const n=mapFootprint(t,m);return e.x>=t.x&&e.x<t.x+n&&e.y>=t.y&&e.y<t.y+n});
    if(collision){invalid('Square overlaps a token or planned token');continue}
    // Wall cells and DM guide markers are different: only actual tokens occupy a square.
    occupied.push({kind:e.kind,x:e.x,y:e.y});
    if(e.kind==='monster'||(Object.hasOwn(e,'canonicalNpc')&&!e.visible))row.reason='Ready to add — DM-only until made visible';
    else if((Object.hasOwn(e,'canonicalHero')||Object.hasOwn(e,'canonicalNpc'))&&mapVisionEnabled(m))row.reason='Ready to add — live vision recalculates after confirmation';
    else if((Object.hasOwn(e,'canonicalHero')||Object.hasOwn(e,'canonicalNpc'))&&Array.isArray(m.revealed)&&!m.revealed.includes(e.y*mapCols(m)+e.x))row.reason='Ready to add — hidden by current fog';
   }
  }
  return rows;
 }
 function dm(){return page==='maps'&&mapState().viewMode==='dm'}
 function current(){
  const targetOK=editor&&(editor.runnerContextKey?JSON.stringify(runnerContext())===editor.runnerContextKey&&runnerMap(editor.runnerMapId)===editor.map:dm()&&currentMap()===editor.map);
  if(!targetOK||JSON.stringify(editor.map)!==editor.baseline||
     !scopes(editor.map).some(s=>s.id===editor.scope))throw Error('Map, scene assignment or saved data changed. Close and reopen staging before continuing.');
  return editor.map;
 }
 function saved(m,scope){return layouts(m).find(t=>t.scope===scope)}
 function entriesValid(entries){return Array.isArray(entries)&&entries.length<=MAX&&entries.every(e=>e&&typeof e==='object'&&typeof e.id==='string')}
 function initialDraft(m,scope){
  const old=saved(m,scope);
  if(old&&!entriesValid(old.entries))throw Error('Saved layout is not recognized. It has not been changed.');
  return copy(old||{scope,geometry:signature(m),entries:[],applied:false});
 }
 function createDialog(){
  const d=document.createElement('dialog');d.id='map-staging-dialog';d.className='map-staging-dialog';d.setAttribute('aria-labelledby','staging-title');
  d.addEventListener('cancel',e=>{e.preventDefault();close()});
  document.body.append(d);return d;
 }
 function dirty(){return editor&&JSON.stringify(editor.draft)!==editor.original}
 function close(force=false){
  if(!editor)return;
  if(!force&&dirty()&&!confirm('Discard unsaved staging edits? Live tokens are unchanged.'))return;
  const d=editor.dialog,returnMap=editor.runnerMapId;editor=null;d.close();d.remove();
  if(returnMap&&!force)runnerOpen(returnMap);
 }
 function setScope(scope){
  if(!editor)return;
  try{const m=current();if(!scopes(m).some(s=>s.id===scope))throw Error('Unknown scene');
   if(dirty()&&!confirm('Discard unsaved staging edits before switching scene?')){draw();return}
   if(editor.runnerContextKey&&scope!==editor.scope)throw Error('Return to the unified review to change layers.');
   const draft=initialDraft(m,scope);editor.scope=scope;editor.draft=draft;editor.original=JSON.stringify(draft);editor.message='';draw();
  }catch(e){message(e.message)}
 }
 function switchLayer(){
  if(!editor)return;
  setScope(isNpcScope(editor.scope)?editor.scope.slice(4):isEncounterScope(editor.scope)?editor.scope.slice(10):'npc:'+editor.scope);
 }
 function switchEncounter(){
  if(!editor)return;
  setScope(isEncounterScope(editor.scope)?editor.scope.slice(10):'encounter:'+(isNpcScope(editor.scope)?editor.scope.slice(4):editor.scope));
 }
 function message(msg){if(!editor)return;editor.message=msg;const node=editor.dialog.querySelector('#staging-message');if(node)node.textContent=msg}
 function open(){
  if(!dm())return;
  if(editor){editor.dialog.focus();return}
  try{
   const m=currentMap(),options=scopes(m);
   const desired=christmasIntroSelection!==null?'intro:'+christmasIntroSelection:adventureSceneId(adventurePreviewIndex);
   const scope=options.some(s=>s.id===desired)?desired:'map',draft=initialDraft(m,scope);
   editor={map:m,baseline:JSON.stringify(m),scope,draft,original:JSON.stringify(draft),message:'',dialog:createDialog()};
   draw();editor.dialog.showModal();
  }catch(e){if(editor)close(true);alert(e.message)}
 }
 function editable(){const m=current();if(editor.draft.applied)throw Error('This layout was already placed. Its starting positions are locked.');return m}
 function loadSuggested(){
  try{
   const m=editable();
   if(saved(m,editor.scope)||dirty()||editor.draft.entries.length)throw Error('Existing or edited layout protected. Suggested starts are only available for an untouched layout.');
   const recipe=canonicalRecipe(m,editor.scope,records().pcs);
   if(!recipe||recipe.error)throw Error(recipe?.error||'No reviewed player starting positions for this map and scene.');
   const img=editor.dialog.querySelector('#staging-grid .map-custom-image');
   if(!img||!img.complete||img.naturalWidth!==1024||img.naturalHeight!==1536||img.getAttribute('src')!==recipe.image)throw Error('Approved artwork is not ready. Wait for the map image or reopen staging.');
   editor.draft.entries=recipe.entries.map(e=>({id:uid(),...e}));
   editor.message='Suggested player positions loaded into draft only. Review the artwork, fog and existing tokens; save, then separately confirm placement.';
   draw();
  }catch(e){message(e.message)}
 }
 function loadNpcSuggested(){
  try{
   const m=editable();
   if(!isNpcScope(editor.scope)||saved(m,editor.scope)||dirty()||editor.draft.entries.length)throw Error('Existing or edited layout protected. Choose an untouched NPC staging layout.');
   const recipe=npcRecipe(m,editor.scope,records().npcs);
   if(!recipe||recipe.error)throw Error(recipe?.error||'No reviewed NPC positions for this map and scene.');
   const img=editor.dialog.querySelector('#staging-grid .map-custom-image');
   if(!img||!img.complete||img.naturalWidth!==1024||img.naturalHeight!==1536||img.getAttribute('src')!==recipe.image)throw Error('Approved artwork is not ready. Wait for the map image or reopen staging.');
   if(recipe.conditional&&!confirm('Prepare this optional layout? Place it only when this is true in play: '+recipe.conditional+' No story decision will be recorded.'))return;
   if(recipe.missing.length&&!confirm('Load only '+recipe.entries.length+' eligible NPC(s)? '+recipe.missing.length+' unavailable NPC(s) will be omitted. The layout locks on placement; register missing shopkeepers first if you want the full roster.'))return;
   current();
   if(JSON.stringify(npcRecipe(m,editor.scope,records().npcs))!==JSON.stringify(recipe))throw Error('NPC roster changed. Review the suggestions again.');
   editor.draft.entries=recipe.entries.map(e=>({id:uid(),...e}));
   editor.message='Suggested NPC positions loaded into draft only. All start DM-only; choose visibility, save, then separately confirm placement.';
   draw();
  }catch(e){message(e.message)}
 }
 function loadEncounterSuggested(withEnemies=false){
  try{
   const m=editable();
   if(!isEncounterScope(editor.scope)||saved(m,editor.scope)||dirty()||editor.draft.entries.length)throw Error('Existing or edited layout protected. Choose an untouched encounter staging layout.');
   const recipe=encounterRecipe(m,editor.scope,records().pcs);
   if(!recipe||recipe.error)throw Error(recipe?.error||'No reviewed encounter positions for this map and scene.');
   const img=editor.dialog.querySelector('#staging-grid .map-custom-image');
   if(!img||!img.complete||img.naturalWidth!==1024||img.naturalHeight!==1536||img.getAttribute('src')!==recipe.image)throw Error('Approved artwork is not ready. Wait for the map image or reopen staging.');
   if(withEnemies&&!recipe.monsters.length)throw Error('No eligible optional creatures. Review the encounter and party records.');
   const entries=[...recipe.entries,...(withEnemies?recipe.monsters:[])];
   if(!entries.length)throw Error('No suggested markers; choose the optional creature explicitly or add a manual marker.');
   editor.draft.entries=entries.map(e=>({id:uid(),...e}));
   editor.message='Private draft only. Review, save, and separately confirm placement. Optional creatures remain hidden and do not start or join combat.';
   draw();
  }catch(e){message(e.message)}
 }
 function add(kind){
  try{
   const m=editable(),d=editor.draft,dialog=editor.dialog;if(isNpcScope(editor.scope)&&kind!=='npc')throw Error('This is an independent NPC layout. Use the original scene layout for other entries.');if(isEncounterScope(editor.scope)&&!['monster','marker'].includes(kind))throw Error('This layout accepts enemies and DM markers only.');if(d.entries.length>=MAX)throw Error('Layout limit: '+MAX+' entries.');
   const x=Number(dialog.querySelector('#staging-column').value)-1,y=Number(dialog.querySelector('#staging-row').value)-1;
   if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=mapCols(m)||y>=mapRows(m))throw Error('Choose a valid column and row.');
   let e={id:uid(),kind,x,y};
   if(kind==='pc'||kind==='npc'){
    e.ref=dialog.querySelector('#staging-'+kind).value;if(!e.ref)throw Error('Choose an existing '+kind.toUpperCase()+'.');
   }else{
    e.name=text(dialog.querySelector('#staging-name').value,100);if(!e.name)throw Error('Enter a name.');
    if(kind==='marker'){e.type=dialog.querySelector('#staging-marker-type').value;e.notes=text(dialog.querySelector('#staging-notes').value,8000)}
   }
   if(kind==='npc')e.visible=dialog.querySelector('#staging-npc-visible').checked;
   d.entries.push(e);editor.message='Draft entry added. Save the layout before placing tokens.';draw();
  }catch(e){message(e.message)}
 }
 function change(i,field,value){
  try{editable();const e=editor.draft.entries[i];if(!e)return;
   if(field==='x'||field==='y')e[field]=value===''?null:Number(value)-1;
   else if(field==='visible'&&e.kind==='npc')e.visible=value===true;
   else return;draw();
  }catch(e){message(e.message)}
 }
 function remove(i){try{editable();if(!Number.isInteger(i)||i<0||i>=editor.draft.entries.length)return;editor.draft.entries.splice(i,1);draw()}catch(e){message(e.message)}}
 function rebase(){
  try{const m=editable();if(!confirm('Revalidate these draft coordinates against the current map geometry? Review every position before saving.'))return;editor.draft.geometry=signature(m);draw()}catch(e){message(e.message)}
 }
 function commitLayouts(m,nexts,applyRows){
  const before={layout:m[KEY],hasLayout:Object.hasOwn(m,KEY),tokens:m.tokens,markers:m.dmMarkers,hasMarkers:Object.hasOwn(m,'dmMarkers')};
  const replacing=new Set(nexts.map(t=>t.scope));
  const all=layouts(m).filter(t=>!replacing.has(t.scope));m[KEY]=[...all,...nexts.map(copy)];
  if(applyRows){
   const tokenAdds=[],markerAdds=[];
   for(const {entry:e,name} of applyRows){
    if(e.kind==='marker'){
     const marker={id:uid(),type:e.type,x:e.x,y:e.y,title:text(name,100),notes:text(e.notes,8000),stagingEntryId:e.id};
     if(e.canonicalEncounter){marker.canonicalEncounter=e.canonicalEncounter;marker.scriptScene=e.scriptScene;marker.scriptField=e.scriptField;}
     markerAdds.push(marker);
    }
    else {
     const t={id:uid(),kind:e.kind,name:text(name,100),x:e.x,y:e.y,hp:'',condition:'',stagingEntryId:e.id};
     if(e.kind==='pc'||e.kind==='npc')t.ref=e.ref;
     if(e.kind==='monster'&&e.canonicalEncounter)t.canonicalEncounter=e.canonicalEncounter;
     if(e.kind!=='pc')t.showToPlayers=e.kind==='npc'&&e.visible===true;
     tokenAdds.push(t);
    }
   }
   if(tokenAdds.length)m.tokens=[...m.tokens,...tokenAdds];
   if(markerAdds.length)m.dmMarkers=[...dmMarkerList(m),...markerAdds];
  }
  if(!save()){
   if(before.hasLayout)m[KEY]=before.layout;else delete m[KEY];
   m.tokens=before.tokens;if(before.hasMarkers)m.dmMarkers=before.markers;else delete m.dmMarkers;
   throw Error('Browser save failed. No staging changes were committed; retry after resolving storage.');
  }
  // Nothing in history, fog, combat, sheets, story, or selection is changed.
 }
 function persist(m,next,applyRows){
  commitLayouts(m,[next],applyRows);
  editor.draft=copy(next);editor.original=JSON.stringify(next);render();editor.baseline=JSON.stringify(m);
 }
 function saveLayout(){
  try{const m=editable(),d=editor.draft;if(!d.entries.length&&!saved(m,editor.scope))throw Error('Add at least one entry.');
   if(d.geometry!==signature(m))throw Error('Map geometry changed; revalidate coordinates first.');
   if(isNpcScope(editor.scope)&&d.entries.some(e=>e.kind!=='npc'))throw Error('This layout accepts NPC entries only.');
   if(isEncounterScope(editor.scope)&&d.entries.some(e=>!['monster','marker'].includes(e.kind)))throw Error('This layout accepts enemies and DM markers only.');
   const r=records(),rows=plan(m,d.entries,r.pcs,r.npcs);
   // Occupied squares can be resolved later, but do not save invalid/missing/duplicate entries.
   if(rows.some(r=>r.status==='blocked'&&!r.reason.startsWith('Square overlaps')))throw Error('Correct blocked entries before saving.');
   persist(m,d,null);editor.message='Layout saved. No tokens have been placed.';draw();
  }catch(e){message(e.message)}
 }
 function apply(){
  try{const m=editable(),d=editor.draft;
   if(dirty()||!saved(m,editor.scope))throw Error('Save the layout before placement.');
   if(db.combat?.active)throw Error('Placement is disabled during active combat.');
   if(d.geometry!==signature(m))throw Error('Map geometry changed; review and save before placing.');
   if(isNpcScope(editor.scope)&&d.entries.some(e=>e.kind!=='npc'))throw Error('This layout accepts NPC entries only.');
   if(isEncounterScope(editor.scope)&&d.entries.some(e=>!['monster','marker'].includes(e.kind)))throw Error('This layout accepts enemies and DM markers only.');
   const r=records(),rows=plan(m,d.entries,r.pcs,r.npcs);
   if(!rows.length||rows.some(r=>r.status==='blocked'))throw Error('Resolve every blocked entry first. No tokens were changed.');
   const ready=rows.filter(r=>r.status==='ready');
   const condition=isNpcScope(editor.scope)&&d.entries.some(e=>Object.hasOwn(e,'canonicalNpc'))?NPC_SCENES[editor.scope.slice(4)]?.[3]:'';
   if(!confirm((isEncounterScope(editor.scope)?'DM-only placement. Optional creatures do not start or join combat; reveal or link them separately only when appropriate.\n\n':'')+(condition?'Only confirm if true in play: '+condition+'\n\n':'')+'Place '+ready.length+' new token(s)/DM marker(s) on '+m.name+'? '+(rows.length-ready.length)+' existing entries will stay exactly where they are. This layout cannot be applied twice.'+(mapVisionEnabled(m)?' Live vision will recalculate normally; explored fog remains unchanged.':'')))return;
   current();if(db.combat?.active)throw Error('Combat is now active.');
   // Recompute after confirmation to fail closed on stale state.
   const fresh=records(),checked=plan(m,d.entries,fresh.pcs,fresh.npcs);
   if(JSON.stringify(checked)!==JSON.stringify(rows))throw Error('Placement preview changed; review again.');
   persist(m,{...d,applied:true},ready);editor.message='Placement completed. Returning to this map will never reset tokens.';draw();
  }catch(e){message(e.message)}
 }
 function selectCell(e){
  if(!editor||editor.draft.applied)return;
  const box=e.currentTarget.getBoundingClientRect(),m=editor.map;
  const x=Math.floor((e.clientX-box.left)/box.width*mapCols(m)),y=Math.floor((e.clientY-box.top)/box.height*mapRows(m));
  if(x<0||y<0||x>=mapCols(m)||y>=mapRows(m))return;
  editor.dialog.querySelector('#staging-column').value=x+1;editor.dialog.querySelector('#staging-row').value=y+1;
 }
 function draw(){
  if(!editor)return;
  const m=editor.map,d=editor.draft,r=records(),locked=d.applied===true,rows=plan(m,d.entries,r.pcs,r.npcs),geometryChanged=d.geometry!==signature(m),blocked=rows.some(r=>r.status==='blocked');
  const suggested=canonicalRecipe(m,editor.scope,r.pcs),canSuggest=!!suggested&&!suggested.error&&!saved(m,editor.scope)&&!dirty()&&!d.entries.length&&!locked;
  const npcMode=isNpcScope(editor.scope),npcSuggested=npcMode?npcRecipe(m,editor.scope,r.npcs):null,canNpcSuggest=!!npcSuggested&&!npcSuggested.error&&!saved(m,editor.scope)&&!dirty()&&!d.entries.length&&!locked;
  const encounterMode=isEncounterScope(editor.scope),encounterSuggested=encounterMode?encounterRecipe(m,editor.scope,r.pcs):null,canEncounterSuggest=!!encounterSuggested&&!encounterSuggested.error&&!saved(m,editor.scope)&&!dirty()&&!d.entries.length&&!locked;
  const disabled=locked?' disabled':'', options=arr=>'<option value="">Choose…</option>'+arr.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name||'Unnamed')+'</option>').join('');
  const position=(x,y,span=1)=>'left:'+((x+span/2)/mapCols(m)*100)+'%;top:'+((y+span/2)/mapRows(m)*100)+'%;width:'+(span/mapCols(m)*100)+'%;height:'+(span/mapRows(m)*100)+'%';
  const existing=m.tokens.map(t=>'<span class="staging-existing" title="'+esc(tokenLabel(t))+' — existing" style="'+position(t.x,t.y,mapFootprint(t,m))+'"></span>').join('');
  const dots=rows.map((r,i)=>r.status==='existing'||!Number.isInteger(r.entry.x)||!Number.isInteger(r.entry.y)||r.entry.x<0||r.entry.y<0||r.entry.x>=mapCols(m)||r.entry.y>=mapRows(m)?'':'<span class="staging-dot '+r.status+'" title="'+esc(r.name)+'" style="'+position(r.entry.x,r.entry.y)+'">'+(i+1)+'</span>').join('');
  editor.dialog.innerHTML='<div class="staging-header"><div><h2 id="staging-title">Scene staging</h2><p>'+esc(m.name)+' · '+mapCols(m)+' × '+mapRows(m)+' grid · DM only</p></div><button type="button" class="btn secondary" onclick="SHStaging.close()">Close</button></div>'+
   (editor.runnerContextKey?'<p class="staging-note">Editing '+esc(scopes(m).find(s=>s.id===editor.scope)?.name||editor.scope)+' · Close to return to the unified scene review.</p>':
   '<label>Staging scene<select id="staging-scope" onchange="SHStaging.setScope(this.value)">'+scopes(m).map(s=>'<option value="'+esc(s.id)+'" '+(s.id===editor.scope?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label><button type="button" class="btn secondary small" onclick="SHStaging.switchLayer()">'+(npcMode||encounterMode?'Switch to player / manual staging':'Switch to NPC &amp; merchant staging')+'</button>'+(!encounterMode?'<button type="button" class="btn secondary small" onclick="SHStaging.switchEncounter()">Switch to encounter &amp; secret staging</button>':''))+
   '<p class="staging-note">Preview and save starting positions without moving live tokens. Placement adds missing entries once; it never resets the map, reveals fog, starts combat or assigns a story map.</p>'+
   (suggested?'<div class="staging-note"><b>Suggested player starting positions</b><p>'+esc(suggested.note)+'</p>'+(suggested.error?'<p>'+esc(suggested.error)+'</p>':canSuggest?'<button type="button" class="btn secondary" onclick="SHStaging.loadSuggested()">Load suggested player positions</button>':'<p>Existing or edited layout protected; suggestions will not replace it.</p>')+'</div>':'')+
   (npcMode?'<div class="staging-note"><b>Independent NPC and merchant staging</b><p>'+esc(npcSuggested?.note||'No named NPC has a reviewed starting position on this map and scene. Existing directory NPCs may be staged manually without assigning an identity to unnamed story characters.')+'</p>'+(npcSuggested?.missing?.length?'<p>Unavailable (not added automatically):</p><ul>'+npcSuggested.missing.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'')+(npcSuggested?.error?'<p>'+esc(npcSuggested.error)+'</p>':canNpcSuggest?'<button type="button" class="btn secondary" onclick="SHStaging.loadNpcSuggested()">Load suggested NPC positions</button>':npcSuggested?'<p>Existing or edited NPC layout protected; suggestions will not replace it.</p>':'')+'<p>Suggested NPCs start DM-only. Check Visible on individual entries to show them when fog permits. Existing tokens and player layouts are not changed.</p></div>':'')+
   (encounterMode?'<div class="staging-note"><b>Independent encounter and secret staging</b><p>'+esc(encounterSuggested?.note||'No reviewed physical encounter aids for this map and scene. Add private markers manually if needed; narrative-only scenes need no invented objects.')+'</p>'+(encounterSuggested?.error?'<p>'+esc(encounterSuggested.error)+'</p>':canEncounterSuggest?(encounterSuggested.entries.length?'<button type="button" class="btn secondary" onclick="SHStaging.loadEncounterSuggested(false)">Load suggested clues &amp; hazards</button>':'')+(encounterSuggested.monsters.length?'<button type="button" class="btn secondary" onclick="SHStaging.loadEncounterSuggested(true)">Load suggestions with optional enemies ('+encounterSuggested.monsters.length+')</button>':'')+(encounterSuggested.unavailable?'<p>Optional creature preparation unavailable: review planned encounter and party size.</p>':''):encounterSuggested?'<p>Existing or edited encounter layout protected; suggestions will not replace it.</p>':'')+'<p>All markers and creatures are DM-only. Choose optional creatures before placement or add them later with existing tactical tools; this layout locks after placement. No initiative, loot, discovery, or outcome is recorded.</p></div>':'')+
   '<div class="staging-workspace"><div><div id="staging-grid" role="img" aria-label="DM staging preview: numbered planned positions, outlined existing tokens" style="width:min(100%,'+(64*mapCols(m)/mapRows(m)).toFixed(3)+'dvh);aspect-ratio:'+mapCols(m)+'/'+mapRows(m)+';--staging-cols:'+mapCols(m)+';--staging-rows:'+mapRows(m)+'"><div class="map-backdrop">'+mapCustomBackground(m,'dm')+'</div><div class="staging-grid-lines"></div>'+existing+dots+'</div><small>Outline = existing token · Number = planned entry · Red = blocked. Click the preview to choose a new entry’s square, or enter coordinates.</small></div>'+
   '<div class="staging-add"><label>Column<input id="staging-column" type="number" min="1" max="'+mapCols(m)+'" value="1"'+disabled+'></label><label>Row<input id="staging-row" type="number" min="1" max="'+mapRows(m)+'" value="1"'+disabled+'></label>'+
   (npcMode||encounterMode?'':'<label>Existing PC<select id="staging-pc"'+disabled+'>'+options(r.pcs.filter(p=>!['Retired','Deceased','Away'].includes(p.status)))+'</select></label><button class="btn secondary" type="button" onclick="SHStaging.add(\'pc\')"'+disabled+'>Add PC to layout</button>')+
   (encounterMode?'':'<label>Existing NPC<select id="staging-npc"'+disabled+'>'+options(r.npcs)+'</select></label><label class="staging-check"><input type="checkbox" id="staging-npc-visible"'+disabled+'> NPC visible when fog permits</label><button class="btn secondary" type="button" onclick="SHStaging.add(\'npc\')"'+disabled+'>Add NPC to layout</button>')+
   (npcMode?'':'<label>Enemy / object name<input id="staging-name" maxlength="100"'+disabled+'></label><button class="btn secondary" type="button" onclick="SHStaging.add(\'monster\')"'+disabled+'>Add hidden enemy token</button><label>Private marker category<select id="staging-marker-type"'+disabled+'>'+Object.entries(markerTypes).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>Private marker notes<textarea id="staging-notes" maxlength="8000" rows="2"'+disabled+'></textarea></label><button class="btn secondary" type="button" onclick="SHStaging.add(\'marker\')"'+disabled+'>Add DM-only marker</button>')+'</div></div>'+
   '<h3>Planned positions ('+rows.length+')</h3><div class="staging-list">'+(rows.map((r,i)=>'<div class="staging-row"><div><b>'+ (i+1)+'. '+esc(r.name)+'</b><small>'+esc(r.entry.kind)+' · '+(r.entry.kind==='pc'?'PC':r.entry.kind==='npc'&&r.entry.visible?'Visible when revealed':'Private')+' · '+esc(r.reason)+'</small></div><label>Col<input aria-label="Column for entry '+(i+1)+'" type="number" min="1" max="'+mapCols(m)+'" value="'+(Number.isInteger(r.entry.x)?r.entry.x+1:'')+'" onchange="SHStaging.change('+i+',\'x\',this.value)"'+disabled+'></label><label>Row<input aria-label="Row for entry '+(i+1)+'" type="number" min="1" max="'+mapRows(m)+'" value="'+(Number.isInteger(r.entry.y)?r.entry.y+1:'')+'" onchange="SHStaging.change('+i+',\'y\',this.value)"'+disabled+'></label>'+(r.entry.kind==='npc'?'<label class="staging-check"><input aria-label="NPC visibility for entry '+(i+1)+'" type="checkbox" '+(r.entry.visible?'checked':'')+' onchange="SHStaging.change('+i+',\'visible\',this.checked)"'+disabled+'> Visible</label>':'')+'<button class="btn small danger" aria-label="Remove entry '+(i+1)+'" onclick="SHStaging.remove('+i+')"'+disabled+'>Remove</button></div>').join('')||'<p>No starting positions saved for this scene.</p>')+'</div>'+
   (geometryChanged?'<p class="staging-note">Map geometry changed. Review all positions before placement.</p><button class="btn secondary" onclick="SHStaging.rebase()"'+disabled+'>Revalidate geometry</button>':'')+
   '<p id="staging-message" role="status">'+esc(editor.message||(locked?'Already placed — this layout is locked.':db.combat?.active?'Active combat: placement disabled.':''))+'</p><div class="staging-actions"><button type="button" class="btn secondary" onclick="SHStaging.saveLayout()"'+(locked||!dirty()||(!rows.length&&!saved(m,editor.scope))||geometryChanged?' disabled':'')+'>Save layout</button><button type="button" class="btn" onclick="SHStaging.apply()"'+(locked||dirty()||!saved(m,editor.scope)||!rows.length||blocked||geometryChanged||db.combat?.active?' disabled':'')+'>Confirm placement</button></div>';
  editor.dialog.querySelector('#staging-grid').addEventListener('click',selectCell);
 }
 // Phase 5E: Runner-native, transient review of the existing independent
 // layouts. The target is never made active or shared by this workflow.
 let runner=null;
 const layerDefs=[
  {key:'players',title:'Players & manual entries',prefix:''},
  {key:'etheria',title:'Etheria — additional player position',prefix:'etheria:'},
  {key:'npcs',title:'Scene NPCs',prefix:'npc:'},
  {key:'encounters',title:'Encounters, clues & hazards',prefix:'encounter:'},
  {key:'merchants',title:'Optional map-default merchants',prefix:'npc:',mapDefault:true},
  {key:'mapEncounter',title:'Optional map-default encounter aids',prefix:'encounter:',mapDefault:true},
  {key:'mapManual',title:'Optional saved map-default entries',prefix:'',mapDefault:true}
 ];
 function runnerContext(){
  if(page!=='runner'&&!dm())return null;
  let ctx;
  if(christmasIntroSelection!==null){
   const item=christmasIntroDescriptors().find(i=>i.id===christmasIntroSelection);if(!item)return null;
   const hero=HEROES.findIndex((_,i)=>canonicalIdentity(item.pc,i));
   ctx={scope:'intro:'+item.id,title:item.title,optional:true,assigned:'',suggested:item.id==='gathering'?ART.home[0]:hero>=0?ART[SOLOS[hero][0]][0]:''};
  }else{
  const i=adventurePreviewIndex;if(!ADVENTURE_ONE_SCENES[i])return null;
  const assigned=adventureRunnerMapId(i),manual=adventureRunnerHasMapOverride(i);
  ctx={scope:adventureSceneId(i),title:ADVENTURE_ONE_SCENES[i],assigned,manual,optional:i===0&&!manual&&!assigned,suggested:i===0&&!manual&&!assigned?ART.home[0]:''};
  }
  if(page==='runner')return ctx;
  const m=currentMap();
  if(!m)return null;
  if(ctx.assigned?ctx.assigned!==m.id:!ctx.optional||!(ctx.suggested===m.id||layouts(m).some(l=>[ctx.scope,'npc:'+ctx.scope,'encounter:'+ctx.scope].includes(l?.scope))))return null;
  return {...ctx,assigned:m.id,fromMap:true};
 }
 const runnerMaps=()=>Array.isArray(db.maps?.scenes)?db.maps.scenes:[];
 function runnerMap(id){const matches=runnerMaps().filter(m=>m.id===id);return matches.length===1?matches[0]:null}
 function runnerOptions(ctx){
  if(ctx.assigned)return [ctx.assigned];
  if(!ctx.optional)return [];
  return ctx.scope.startsWith('intro:')?runnerMaps().map(m=>m.id):[ART.home[0]].filter(id=>runnerMap(id));
 }
 function runnerControl(label='Review scene staging'){
  const ctx=runnerContext();if(!ctx)return '';
  const m=runnerMap(ctx.assigned);
  const status=ctx.assigned?m?m.name:'Assigned map unavailable':ctx.optional?'Narrative scene · map optional':'No map assigned';
  return '<div class="runner-staging-control"><button type="button" class="btn secondary" onclick="SHStaging.runnerOpen()">'+esc(label)+'</button>'+batchControl()+'<small class="muted">'+esc(status)+'</small></div>';
 }
 function runnerLayer(m,ctx,def,includeEnemies){
  const scope=def.prefix+(def.mapDefault?'map':ctx.scope),r=records();
  const recipe=['players','mapManual','etheria'].includes(def.key)?canonicalRecipe(m,scope,r.pcs):
   def.key==='encounters'||def.key==='mapEncounter'?encounterRecipe(m,scope,r.pcs):npcRecipe(m,scope,r.npcs);
  const matches=layouts(m).filter(l=>l?.scope===scope),old=matches[0];
  if((def.mapDefault||def.key==='etheria')&&!recipe&&!old)return null;
  const layer={key:def.key,title:def.title,scope,saved:!!old,locked:old?.applied===true,entries:[],note:recipe?.note||'',missing:old?[]:recipe?.missing||[],condition:'',error:'',rows:[],image:'',enemyCount:0,enemyUnavailable:false,optional:!!def.mapDefault};
  if(def.key==='mapEncounter'&&old&&ctx.scope.startsWith('a1-scene-')){
   const i=ADVENTURE_ONE_SCENES.findIndex((_,i)=>adventureSceneId(i)===ctx.scope);
   if(mapEnemyLayer(m,i)===old){layer.optional=false;layer.title='Scene enemies (DM-only)';}
   else if(entriesValid(old.entries)&&old.entries.length&&old.entries.every(e=>e.kind==='monster'&&['mites','guardian'].includes(OPTIONAL_ENCOUNTERS[e.canonicalEncounter]?.group)))return null;
  }
  if(matches.length>1){layer.error='Multiple saved layouts for this scope. Existing preparation is protected.';return layer}
  if(old){
   if(!entriesValid(old.entries)){layer.error='Saved layout is not recognized. No changes made.';return layer}
   layer.entries=copy(old.entries);
   if(layer.locked){layer.rows=plan(m,layer.entries,r.pcs,r.npcs);return layer;}
   if(old.geometry!==signature(m))layer.error='Saved geometry changed. Review in the layer editor.';
   if((isNpcScope(scope)&&layer.entries.some(e=>e.kind!=='npc'))||(isEncounterScope(scope)&&layer.entries.some(e=>!['monster','marker'].includes(e.kind))))layer.error='Saved layout contains entries outside its layer.';
   if(isNpcScope(scope)&&layer.entries.some(e=>Object.hasOwn(e,'canonicalNpc')))layer.condition=NPC_SCENES[ctx.scope]?.[3]||'';
  }else if(recipe){
   layer.error=recipe.error||'';
   layer.image=recipe.image||'';
   layer.condition=recipe.conditional||'';
   layer.enemyCount=recipe.monsters?.length||0;layer.enemyUnavailable=!!recipe.unavailable;
   // Stable preview IDs are transient; replace with normal IDs when saved.
   if(!layer.error)layer.entries=[...(recipe.entries||[]),...(includeEnemies?recipe.monsters||[]:[])].map((e,i)=>({id:'runner-preview:'+scope+':'+i,...e}));
  }
  if(def.key==='etheria')layer.condition='Confirm Etheria’s selected position is clear on the artwork and her player is present.';
  if(layer.entries.length&&!layer.error)layer.rows=plan(m,layer.entries,r.pcs,r.npcs);
  return layer;
 }
 function runnerModel(m,ctx,selected,includeEnemies){
  const layers=layerDefs.map(d=>runnerLayer(m,ctx,d,includeEnemies===true?d.key==='encounters':!!includeEnemies?.[d.key])).filter(Boolean);
  const chosen=layers.filter(l=>selected.has(l.key)&&!l.locked);
  const entries=[],association={};
  // The same canonical bakery NPC can appear in the welcome and optional
  // merchant layer at the exact same coordinates. Combine only identical
  // entries; differing identities/coordinates remain blocked by plan().
  const byContent=new Map();
  for(const l of chosen){
   if(l.error||!l.entries.length)continue;
   for(const e of l.entries){
    const {id,...rest}=e,content=JSON.stringify(rest);
    const shared=byContent.get(content);
    if(shared&&shared.layer!==l.key){association[l.key+':'+id]=shared.entry.id;continue}
    byContent.set(content,{entry:e,layer:l.key});entries.push(e);association[l.key+':'+id]=e.id;
   }
  }
  const r=records(),rows=plan(m,entries,r.pcs,r.npcs);
  return {layers,chosen:chosen.map(l=>l.key),association,rows,
   blocked:chosen.some(l=>l.error||!l.entries.length)||rows.some(r=>r.status==='blocked'),
   unsaved:chosen.filter(l=>!l.saved).map(l=>l.key),combat:!!db.combat?.active};
 }
 // Disposable, read-only DM projection of the current scene's saved layouts.
 // Never emit a pin for a locked/deleted entry, stale geometry or other scene.
 function readiness(m){
  if(!dm()||currentMap()!==m)return null;
  try{return sceneReadiness(m,runnerContext())}catch(_){return {pins:[],placed:0,unplaced:0,review:1}}
 }
 function sceneReadiness(m,ctx){
  try{
   if(!ctx)return null;
   const all=runnerModel(m,ctx,new Set(),{}).layers.filter(l=>!l.optional);
   const chosen=new Set(all.filter(l=>l.saved&&!l.locked&&!l.error&&l.entries.length&&!l.condition).map(l=>l.key));
   const combined=runnerModel(m,ctx,chosen,{}),pins=[],counts={placed:0,unplaced:0,review:0};
   for(const l of all){
    if(l.error){counts.review++;continue}
    if(!l.saved){if(l.entries.length||l.missing.length)counts.review++;continue}
    for(const r of l.rows){
     const joined=combined.rows.find(x=>x.entry.id===combined.association[l.key+':'+r.entry.id]);
     const row=joined||r;
     if(r.status==='existing'){counts.placed++;continue}
     if(l.locked||row.status!=='ready'){counts.review++;continue}
     counts.unplaced++;
     pins.push({id:l.key+':'+r.entry.id,name:r.name,entry:r.entry,scope:l.scope,condition:l.condition});
     if(l.condition)counts.review++;
    }
   }
   return {ctx,pins, ...counts};
  }catch(_){return {pins:[],placed:0,unplaced:0,review:1};}
 }
 // Guided view projects the existing readiness model; never assigns or places a map.
 function guidedReview(){
  if(page!=='runner')return null;
  try{
  const ctx=runnerContext();if(!ctx)return null;
  let m=runnerMap(ctx.assigned);
  if(!ctx.assigned&&ctx.optional){
   const possible=runnerOptions(ctx).map(runnerMap).filter(Boolean);
   const prepared=possible.filter(m=>layouts(m).some(l=>[ctx.scope,'npc:'+ctx.scope,'encounter:'+ctx.scope].includes(l?.scope)));
   if(prepared.length===1)m=prepared[0];
   else if(prepared.length===0)m=possible.find(m=>m.id===ctx.suggested);
  }
  if(!m)return {message:ctx.assigned?'Assigned map unavailable':ctx.optional?'Optional map — choose in placement review':'No map assigned'};
  const r=sceneReadiness(m,ctx);
  return {mapId:m.id,name:m.name,optional:!ctx.assigned,placed:r.placed,unplaced:r.unplaced,review:r.review};
  }catch(_){return {message:'Saved staging requires review; no data changed'}}
 }
 function mapReadinessControl(m){
  const r=readiness(m);if(!r)return '';
  return '<button type="button" class="btn secondary small" data-map-readiness onclick="SHStaging.runnerOpen()" title="Review current scene; no automatic changes">Scene readiness · '+r.unplaced+' unplaced'+(r.review?' · '+r.review+' review':'')+'</button>';
 }
 function sceneMarkerVisible(m,marker){
  if(!marker.stagingEntryId)return true;
  try{
   const ctx=runnerContext();if(!ctx||!ctx.fromMap||ctx.assigned!==m.id)return true;
   const owners=layouts(m).filter(l=>l.scope?.startsWith('encounter:a1-scene-')&&Array.isArray(l.entries)&&l.entries.some(e=>e.id===marker.stagingEntryId&&e.kind==='marker'));
   return owners.length!==1||owners[0].scope==='encounter:'+ctx.scope;
  }catch(_){return true}
 }
 function preparedPin(m,id){return readiness(m)?.pins.find(p=>p.id===id)||null}
 function preparedPins(m){
  if(!dm()||mapState().fogTool!=='off')return '';
  const r=readiness(m);if(!r?.pins.length)return '';
  const groups=new Map();
  return '<div class="sh-map-activity-layer sh-prepared-layer" aria-label="DM prepared positions">'+r.pins.map(p=>{
   const e=p.entry,k=e.x+':'+e.y,n=groups.get(k)??(dmMarkerList(m).some(t=>t.x===e.x&&t.y===e.y)?1:0);groups.set(k,n+1);
   const icon={pc:'P',npc:'N',monster:'⚔',marker:e.type}[e.kind]||'?';
   return '<button type="button" class="sh-map-activity sh-prepared-pin" data-map-prepared="'+esc(p.id)+'" aria-label="Prepared placement: '+esc(p.name)+'" style="left:'+((e.x+.5)/mapCols(m)*100)+'%;top:'+((e.y+.5)/mapRows(m)*100)+'%;margin-left:'+(n*19)+'px"><span aria-hidden="true">'+esc(icon)+'</span></button>';
  }).join('')+'</div>';
 }
 function runnerCurrent(){
  if(!runner||JSON.stringify(runnerContext())!==runner.contextKey)throw Error('The Runner scene or map assignment changed. Close and reopen staging.');
  if(!runner.mapId||!runnerOptions(runner.ctx).includes(runner.mapId)||runnerMap(runner.mapId)!==runner.map||JSON.stringify(runner.map)!==runner.baseline)throw Error('The map or its saved data changed. Close and reopen staging.');
  if(!scopes(runner.map).some(s=>s.id===runner.ctx.scope))throw Error('The selected map no longer supports this scene scope.');
  return runner.map;
 }
 function runnerMessage(msg){if(!runner)return;runner.message=msg;const node=runner.dialog.querySelector('#runner-staging-message');if(node)node.textContent=msg}
 function runnerClose(){
  if(!runner)return;
  const d=runner.dialog,refresh=runner.changed&&(runner.ctx.fromMap&&dm()||page==='runner'&&root.SHGuided?.isActive());runner=null;d.close();d.remove();if(refresh)render();
 }
 function runnerChoose(id){
  if(!runner)return;
  try{
   if(JSON.stringify(runnerContext())!==runner.contextKey)throw Error('The Runner scene changed. Close and reopen staging.');
   if(id&&!runnerOptions(runner.ctx).includes(id))throw Error('Map choice is not available for this scene.');
   if(runner.ctx.assigned&&id!==runner.ctx.assigned)throw Error('The saved map assignment is protected.');
   runner.mapId=id;runner.map=runnerMap(id);runner.baseline=JSON.stringify(runner.map);runner.includeEnemies={};runner.selected=new Set();runner.message='';
   if(runner.map){
    const layers=runnerModel(runner.map,runner.ctx,runner.selected,false).layers;
    for(const l of layers)if(!l.locked&&!l.error&&l.entries.length&&!l.optional&&!l.condition&&!l.missing.length)runner.selected.add(l.key);
   }
   runnerDraw();
  }catch(e){
   runner.selected=new Set();runner.modelKey='';
   if(!runner.dialog.querySelector('#runner-staging-message'))runner.dialog.innerHTML='<div class="staging-header"><h2 id="runner-staging-title">Scene staging review</h2><button type="button" class="btn secondary" onclick="SHStaging.runnerClose()">Close</button></div><p id="runner-staging-message" role="status"></p>';
   runnerMessage(e.message);
  }
 }
 function runnerOpen(preselected=''){
  if((page!=='runner'&&!dm())||editor||runner||batch)return;
  if(page==='runner'&&adventureRunnerPreserveStatus()==='failed'){alert('The current script draft could not be saved. Resolve storage before staging.');return}
  const ctx=runnerContext();if(!ctx)return;
  const d=document.createElement('dialog');d.id='runner-staging-dialog';d.className='map-staging-dialog runner-staging-dialog';d.setAttribute('aria-labelledby','runner-staging-title');
  d.addEventListener('cancel',e=>{e.preventDefault();runnerClose()});(document.fullscreenElement||document.body).append(d);
  runner={ctx,contextKey:JSON.stringify(ctx),dialog:d,mapId:'',map:null,baseline:'',selected:new Set(),includeEnemies:{},message:'',modelKey:''};
  try{runnerChoose(ctx.assigned|| (runnerOptions(ctx).includes(preselected)?preselected:''));d.showModal()}
  catch(e){runnerClose();alert(e.message)}
 }
 function runnerToggle(key,on){
  try{
   const m=runnerCurrent(),l=runnerModel(m,runner.ctx,runner.selected,runner.includeEnemies).layers.find(l=>l.key===key);
   if(!l||l.locked||(on&&(l.error||!l.entries.length)))throw Error('This layer cannot be selected.');
   if(on)runner.selected.add(key);else runner.selected.delete(key);
   runner.message='';runnerDraw();
  }catch(e){runnerMessage(e.message)}
 }
 function runnerEnemies(key,on){
  try{
   const m=runnerCurrent(),def=layerDefs.find(d=>d.key===key),l=def&&runnerLayer(m,runner.ctx,def,false);
   if(!l||l.saved||!l.enemyCount)throw Error('Optional creatures are unavailable or the layout is already saved.');
   runner.includeEnemies[key]=on===true;
   if(!runnerLayer(m,runner.ctx,def,runner.includeEnemies[key]).entries.length)runner.selected.delete(key);
   runner.message='';runnerDraw();
  }catch(e){runnerMessage(e.message)}
 }
 function runnerFresh(){
  const m=runnerCurrent(),model=runnerModel(m,runner.ctx,runner.selected,runner.includeEnemies);
  if(JSON.stringify(model)!==runner.modelKey)throw Error('Readiness changed since preview. Close and reopen to review again.');
  if(!model.chosen.length||model.blocked)throw Error('Select at least one unblocked layer. Review or deselect blocked entries.');
  return {m,model};
 }
 function runnerSave(){
  try{
   const {m,model}=runnerFresh();if(!model.unsaved.length)throw Error('Selected layouts are already saved.');
   const changed=model.layers.filter(l=>model.unsaved.includes(l.key));
   for(const l of changed){
    const img=runner.dialog.querySelector('#runner-staging-grid .map-custom-image');
    if(!img||!img.complete||img.naturalWidth!==1024||img.naturalHeight!==1536||img.getAttribute('src')!==l.image)throw Error('Approved artwork is not ready. Wait for the map image or reopen staging.');
   }
   const next=changed.map(l=>({scope:l.scope,geometry:signature(m),entries:l.entries.map(e=>({...e,id:uid()})),applied:false}));
   commitLayouts(m,next,null);
   runner.changed=true;runner.baseline=JSON.stringify(m);runner.message='Selected layouts saved. No tokens or markers placed. Confirm placement separately.';runnerDraw();
  }catch(e){runnerMessage(e.message)}
 }
 function runnerApply(){
  try{
   const {m,model}=runnerFresh();
   if(model.unsaved.length)throw Error('Save the selected layouts before placement.');
   if(model.combat)throw Error('Placement is disabled during active combat.');
   const chosen=model.layers.filter(l=>model.chosen.includes(l.key)),ready=model.rows.filter(r=>r.status==='ready');
   const conditions=chosen.map(l=>l.condition).filter(Boolean);
   const missing=chosen.flatMap(l=>l.missing);
   if(!confirm('Place '+ready.length+' missing token(s)/DM marker(s) on '+m.name+'? '+(model.rows.length-ready.length)+' existing entries stay exactly where they are. Selected layouts will lock. No initiative, visibility, rewards or story outcomes will change.'+(conditions.length?'\n\nOnly confirm if true in play: '+conditions.join(' · '):'')+(missing.length?'\n\nUnavailable entries will be omitted: '+missing.join('; '):'')+(mapVisionEnabled(m)?'\nLive vision recalculates normally; explored fog remains unchanged.':'')))return;
   const fresh=runnerFresh();if(fresh.model.combat)throw Error('Combat is now active.');
   const next=chosen.map(l=>({...copy(saved(m,l.scope)),applied:true}));
   commitLayouts(m,next,ready);
   runner.changed=true;runner.baseline=JSON.stringify(m);runner.selected.clear();
   runner.message='Placement completed. Existing positions and other maps were preserved. Applied layers are locked.';runnerDraw();
  }catch(e){runnerMessage(e.message)}
 }
 function runnerEdit(key){
  try{
   const m=runnerCurrent(),l=runnerModel(m,runner.ctx,runner.selected,runner.includeEnemies).layers.find(l=>l.key===key);
   if(!l||l.locked||layouts(m).filter(x=>x?.scope===l.scope).length>1)throw Error('This layer is locked or unavailable.');
   const ctxKey=runner.contextKey,mapId=runner.mapId,draft=initialDraft(m,l.scope);
   runnerClose();
   editor={map:m,baseline:JSON.stringify(m),scope:l.scope,draft,original:JSON.stringify(draft),message:'',dialog:createDialog(),runnerContextKey:ctxKey,runnerMapId:mapId};
   draw();editor.dialog.showModal();
  }catch(e){if(editor){close(true);alert(e.message)}else runnerMessage(e.message)}
 }
 function runnerDraw(){
  if(!runner)return;
  const {ctx,dialog,map:m}=runner;
  const options=runnerOptions(ctx);
  const mapChoice=ctx.optional&&!ctx.fromMap?'<label>Optional preparation map<select id="runner-staging-map" onchange="SHStaging.runnerChoose(this.value)"><option value="">Narrative only — no map</option>'+options.map(id=>{const a=runnerMap(id);return a?'<option value="'+esc(id)+'" '+(id===runner.mapId?'selected':'')+'>'+esc(a.name+(id===ctx.suggested?' (reviewed stand-in)':''))+'</option>':''}).join('')+'</select></label>':'';
  const header='<div class="staging-header"><div><h2 id="runner-staging-title">Scene staging review</h2><p>'+esc(ctx.title)+' · DM only</p></div><button type="button" class="btn secondary" onclick="SHStaging.runnerClose()">Close</button></div>'+mapChoice;
  if(!m){dialog.innerHTML=header+'<p class="staging-note">'+esc(ctx.assigned?'Assigned map unavailable; your choice is preserved.':ctx.optional?'This scene is narrative-first. Choose an optional map only to prepare tokens; no map assignment is saved.':'No map assigned. The saved narrative choice is preserved.')+'</p><p id="runner-staging-message" role="status">'+esc(runner.message)+'</p>';runner.modelKey='';return}
  const model=runnerModel(m,ctx,runner.selected,runner.includeEnemies);runner.modelKey=JSON.stringify(model);
  const pos=(x,y,n=1)=>'left:'+((x+n/2)/mapCols(m)*100)+'%;top:'+((y+n/2)/mapRows(m)*100)+'%;width:'+(n/mapCols(m)*100)+'%;height:'+(n/mapRows(m)*100)+'%';
  const existing=(m.tokens||[]).map(t=>'<span class="staging-existing" title="'+esc(tokenLabel(t))+' — existing" style="'+pos(t.x,t.y,mapFootprint(t,m))+'"></span>').join('');
  const dots=model.rows.map((r,i)=>r.status==='existing'||!Number.isInteger(r.entry.x)||!Number.isInteger(r.entry.y)||r.entry.x<0||r.entry.y<0||r.entry.x>=mapCols(m)||r.entry.y>=mapRows(m)?'':'<span class="staging-dot '+r.status+'" title="'+esc(r.name)+'" style="'+pos(r.entry.x,r.entry.y)+'">'+(i+1)+'</span>').join('');
  const ready=model.rows.filter(r=>r.status==='ready').length,kept=model.rows.filter(r=>r.status==='existing').length,blocked=model.rows.filter(r=>r.status==='blocked').length;
  const panels=model.layers.map(l=>{
   const selected=runner.selected.has(l.key)&&!l.locked;
   const rs=l.entries.map(e=>{const id=model.association[l.key+':'+e.id];return model.rows.find(r=>r.entry.id===id)||l.rows.find(r=>r.entry.id===e.id)});
   const count=rs.filter(r=>r?.status==='blocked').length;
   const unverified=l.locked?l.rows.filter(r=>r.status!=='existing').length:0;
   const status=l.locked?'Placed · locked'+(unverified?' · '+unverified+' not verified; no replacement':''):l.error?'Needs review':!l.entries.length?l.saved?'Saved empty layout':'No reviewed entries':count?'Needs review':l.saved?'Saved · not placed':'Suggested · not saved';
   return '<section class="runner-staging-layer" data-layer="'+l.key+'"><div class="staging-header"><label class="staging-check"><input type="checkbox" aria-label="Select '+esc(l.title)+'" '+(selected?'checked ':'')+(l.locked||(!selected&&(l.error||!l.entries.length))?'disabled ':'')+'onchange="SHStaging.runnerToggle(&quot;'+l.key+'&quot;,this.checked)"> <b>'+esc(l.title)+'</b></label><small>'+esc(status)+'</small></div>'+
    (l.note?'<p>'+esc(l.note)+'</p>':'')+(l.error?'<p class="staging-note">'+esc(l.error)+'</p>':'')+
    (l.condition?'<p class="staging-note">Optional — select only if true in play: '+esc(l.condition)+'</p>':'')+
    (l.missing.length?'<p class="staging-note">Unavailable; selecting this layer stages eligible entries only: '+esc(l.missing.join('; '))+'</p>':'')+
    (l.enemyCount?'<label class="staging-check"><input type="checkbox" aria-label="Include optional enemies" '+(runner.includeEnemies[l.key]?'checked ':'')+'onchange="SHStaging.runnerEnemies(&quot;'+l.key+'&quot;,this.checked)"> Include '+l.enemyCount+' optional hidden creature(s)</label><small>Does not add combatants. Choose before saving; applied layers cannot be repeated.</small>':'')+
    (l.enemyUnavailable?'<small>Optional creatures unavailable; review planned encounter and party size.</small>':'')+
    (l.entries.length?'<details><summary>'+l.entries.length+' planned entr'+(l.entries.length===1?'y':'ies')+(count?' · '+count+' blocked':'')+'</summary><ul>'+l.entries.map((e,i)=>{const r=rs[i];return '<li>'+esc(r?.name||label(e,records().pcs,records().npcs))+' — '+esc(l.locked?(r?.status==='existing'?'Locked · existing':'Locked · not verified; no replacement'):r?.reason||'Review required')+' ('+esc(String(e.x+1))+', '+esc(String(e.y+1))+')'+(e.kind==='monster'||e.kind==='marker'||e.kind==='npc'&&!e.visible?' · private':'')+'</li>'}).join('')+'</ul></details>':'')+
    (!l.locked?'<button type="button" class="btn secondary small" onclick="SHStaging.runnerEdit(&quot;'+l.key+'&quot;)">Edit '+esc(l.title.toLowerCase())+'</button>':'')+'</section>';
  }).join('');
  dialog.innerHTML=header+'<p>'+esc(m.name)+' · '+mapCols(m)+' × '+mapRows(m)+' grid'+(ctx.optional?' · Optional preview only':ctx.manual?' · Manual assignment preserved':'')+'</p>'+
   '<p class="staging-note">Select complete layers. Saving stores only new layouts; confirmation adds missing entries once. The active or shared map, existing positions and story progress never change automatically.</p>'+
   '<div class="runner-staging-workspace"><div><div id="runner-staging-grid" role="img" aria-label="Private combined staging preview" style="width:min(100%,'+(58*mapCols(m)/mapRows(m)).toFixed(3)+'dvh);aspect-ratio:'+mapCols(m)+'/'+mapRows(m)+';--staging-cols:'+mapCols(m)+';--staging-rows:'+mapRows(m)+'"><div class="map-backdrop">'+mapCustomBackground(m,'dm')+'</div><div class="staging-grid-lines"></div>'+existing+dots+'</div><small>Outline = existing token · Number = selected planned entry · Red = blocked. Coordinates of existing tokens never change.</small>'+
   '<p id="runner-staging-counts" class="staging-note">'+ready+' to add · '+kept+' existing preserved · '+blocked+' blocked</p>'+
   '<ol class="runner-staging-positions">'+model.rows.map(r=>'<li>'+esc(r.name)+' — '+esc(r.reason)+'</li>').join('')+'</ol></div><div class="runner-staging-layers">'+panels+'</div></div>'+
   '<p id="runner-staging-message" role="status">'+esc(runner.message||(model.combat?'Active combat: placement disabled.':model.blocked?'Resolve blocked entries in their layer editor, or deselect that layer.':''))+'</p>'+
   '<div class="staging-actions"><button type="button" class="btn secondary" onclick="SHStaging.runnerSave()" '+(!model.unsaved.length||model.blocked?'disabled':'')+'>Save selected layouts</button><button type="button" class="btn" onclick="SHStaging.runnerApply()" '+(!model.chosen.length||model.unsaved.length||model.blocked||model.combat?'disabled':'')+'>Confirm selected placement</button></div>';
 }

 // Pre-session bulk preparation for the seventh hero only. The same reviewed
 // recipes and map collision rules are used by individual scene staging.
 let batch=null;
 function batchControl(){
  return page==='runner'&&root.SHSeventhHero?.active(records().pcs)?
   '<button type="button" class="btn secondary" onclick="SHStaging.batchOpen()">Prepare Etheria’s maps</button>':'';
 }
 function batchTargets(pc){
  // The gathering is the default first party placement on Home Hive. The solo
  // is narrative-first; its optional layout is saved independently.
  function intro(scope,title){
   const prepared=runnerMaps().filter(m=>layouts(m).some(l=>l?.scope===scope||l?.scope==='etheria:'+scope));
   return {scope:scope==='intro:gathering'?'etheria:'+scope:scope,base:scope,title,mapId:prepared.length===1?prepared[0].id:prepared.length===0?ART.home[0]:'',error:prepared.length>1?'Multiple prepared maps; choose manually.':''};
  }
  return [intro('intro:gathering','The Seven Heroes Gather'),intro('intro:hero:'+pc.id,'Etheria — The Lantern That Would Not Fade'),
   ...ADVENTURE_ONE_SCENES.map((title,i)=>{const scope=adventureSceneId(i),id=adventureRunnerMapId(i)||(!i&&!adventureRunnerHasMapOverride(i)?ART.home[0]:'');return {scope:'etheria:'+scope,base:scope,title:'Scene '+(i+1)+' — '+title,mapId:id,error:id?'':'No map assigned; narrative choice preserved.'}})];
 }
 function batchModel(){
  const r=records(),pc=canonicalRecord(r.pcs,6);
  if(!pc||root.SHSeventhHero?.active(r.pcs)!==pc)throw Error('Finish and review Etheria’s Mothkin Cleric character sheet first.');
  const groups=new Map(),skipped=[];
  for(const target of batchTargets(pc)){
   const m=runnerMap(target.mapId);
   if(target.error||!m){skipped.push({...target,reason:target.error||'Assigned map unavailable or ambiguous.'});continue}
   if(!groups.has(m.id))groups.set(m.id,{id:m.id,name:m.name,rows:[],image:'',token:null,existing:null,issue:''});
   const g=groups.get(m.id),scope=target.scope;
   const row={...target,status:'review',reason:'',entry:null,saved:false,locked:false};g.rows.push(row);
   // A solo saved layout can be user-authored; never replace any prior layout.
   const matches=layouts(m).filter(l=>l?.scope===scope);
   const recipe=canonicalRecipe(m,scope,r.pcs);
   if(!recipe||recipe.error){row.reason=recipe?.error||'No reviewed start for this map.';continue}
   g.image=recipe.image;
   if(matches.length>1){row.reason='Multiple saved layouts; protected.';continue}
   const old=matches[0];
   if(old){row.saved=true;row.locked=old.applied===true;
    if(old.geometry!==signature(m)||!entriesValid(old.entries)||old.entries.length!==1||old.entries[0].kind!=='pc'||old.entries[0].ref!==pc.id){row.reason='Existing layout requires individual review; protected.';continue}
   }
   const entry=old?copy(old.entries[0]):{id:'batch-preview:'+scope,...recipe.entries[0]};
   if(!entry||entry.kind!=='pc'||entry.ref!==pc.id){row.reason='No unique Etheria start; protected.';continue}
   // Check the intended tile even if Etheria already has a token elsewhere.
   // Do not treat another hero, future planned scene NPC, hazard creature or
   // fog wall as a safe new start.
   const without={...m,tokens:(m.tokens||[]).filter(t=>!(t.kind==='pc'&&t.ref===pc.id))};
   const p=plan(without,[{...entry,canonicalHero:6}],r.pcs,r.npcs)[0];
   const other=layouts(m).filter(l=>l.scope!==scope&&[target.base,'npc:'+target.base,'encounter:'+target.base,'map','npc:map','encounter:map'].includes(l.scope)&&entriesValid(l.entries))
    .some(l=>l.entries.some(e=>e.kind!=='marker'&&!(e.kind==='pc'&&e.ref===pc.id)&&e.x===entry.x&&e.y===entry.y));
   if(p.status!=='ready'||other){row.reason=other?'Square reserved by another prepared entry.':p.reason;continue}
   row.entry=entry;row.status=old?'saved':'ready';row.reason=old?'Saved layout preserved.':'New reviewed layout.';
  }
  for(const g of groups.values()){
   const m=runnerMap(g.id),tokens=(m.tokens||[]).filter(t=>t.kind==='pc'&&(t.ref===pc.id||heroKey(t.name)===heroKey(pc.name)));
   if(tokens.length===1&&tokens[0].ref===pc.id){g.existing={id:tokens[0].id,x:tokens[0].x,y:tokens[0].y};continue}
   if(tokens.length){g.issue='Ambiguous existing Etheria token; no new token or layout will be added here.';continue}
   if(g.rows.some(row=>row.locked)){g.issue='A previously placed layout has no matching token; review manually, no replacement.';continue}
   const first=g.rows.find(row=>row.entry&&['ready','saved'].includes(row.status));
   if(first)g.token={scope:first.scope,x:first.entry.x,y:first.entry.y};
  }
  return {pcId:pc.id,groups:[...groups.values()],skipped};
 }
 function batchKey(){
  return JSON.stringify([page,db.maps,db.pcs,db.christmasSceneMaps,db.combat?.active,db.combat?.participants]);
 }
 function batchClose(){
  if(!batch)return;
  const d=batch.dialog;batch=null;d.close();d.remove();
 }
 function batchMessage(msg){const el=batch?.dialog.querySelector('#etheria-batch-message');if(el)el.textContent=msg}
 function batchOpen(){
  if(page!=='runner'||runner||editor||batch)return;
  if(adventureRunnerPreserveStatus()==='failed'){alert('The current draft could not be saved. Resolve storage first.');return}
  if(db.combat?.active||db.combat?.participants?.length){alert('Finish or clear the prepared combat before bulk map preparation.');return}
  try{
   const model=batchModel(),d=document.createElement('dialog');d.id='etheria-batch-dialog';d.className='map-staging-dialog runner-staging-dialog';d.setAttribute('aria-labelledby','etheria-batch-title');
   d.addEventListener('cancel',e=>{e.preventDefault();batchClose()});(document.fullscreenElement||document.body).append(d);
   batch={dialog:d,model,modelKey:JSON.stringify(model),key:batchKey()};
   const eligible=g=>!g.issue&&(g.token||g.rows.some(r=>r.status==='ready'));
   const position=(m,x,y,n=1)=>'left:'+((x+n/2)/mapCols(m)*100)+'%;top:'+((y+n/2)/mapRows(m)*100)+'%;width:'+(n/mapCols(m)*100)+'%;height:'+(n/mapRows(m)*100)+'%';
   const panels=model.groups.map((g,i)=>{
    const m=runnerMap(g.id),can=eligible(g),rows=g.rows;
    const dots=rows.map((r,j)=>r.entry?'<span class="staging-dot ready" title="'+esc(r.title)+'" style="'+position(m,r.entry.x,r.entry.y)+'">'+(j+1)+'</span>':'').join('');
    return '<section class="runner-staging-layer" data-etheria-map="'+i+'"><div class="staging-header"><label class="staging-check"><input type="checkbox" data-batch-map="'+i+'" '+(can?'checked':'disabled')+'> <b>'+esc(g.name)+'</b></label><small>'+esc(g.existing?'Existing token stays in place':g.token?'One missing token to add':'No automatic token placement')+'</small></div>'+
     (g.issue?'<p class="staging-note">'+esc(g.issue)+'</p>':'')+
     (g.image?'<div class="staging-workspace"><div style="position:relative;width:min(100%,520px);aspect-ratio:'+mapCols(m)+'/'+mapRows(m)+';--staging-cols:'+mapCols(m)+';--staging-rows:'+mapRows(m)+';overflow:hidden;background:#e9e6d9"><div class="map-backdrop">'+mapCustomBackground(m,'dm')+'</div><div class="staging-grid-lines"></div>'+ (m.tokens||[]).map(t=>'<span class="staging-existing" title="'+esc(tokenLabel(t))+'" style="'+position(m,t.x,t.y,mapFootprint(t,m))+'"></span>').join('')+dots+'</div><div><ol>'+rows.map(r=>'<li>'+esc(r.title)+' — '+esc(r.entry?'('+String(r.entry.x+1)+', '+String(r.entry.y+1)+') · '+r.reason:r.reason)+'</li>').join('')+'</ol></div></div>':'<ul>'+rows.map(r=>'<li>'+esc(r.title+' — '+r.reason)+'</li>').join('')+'</ul>')+'</section>';
   }).join('');
   d.innerHTML='<div class="staging-header"><div><h2 id="etheria-batch-title">Prepare Etheria’s maps</h2><p>Pre-session · DM only</p></div><button class="btn secondary" type="button" onclick="SHStaging.batchClose()">Close</button></div>'+
    '<p>Review each selected map. Save missing scene layouts and add at most one Etheria token per map at its first reviewed start. Existing tokens, fog, map assignments, layouts and campaign progress stay unchanged. Narrative-only scenes remain optional; repeated scenes never move her automatically.</p>'+
    panels+(model.skipped.length?'<section class="staging-note"><b>Manual review / narrative only</b><ul>'+model.skipped.map(r=>'<li>'+esc(r.title+' — '+r.reason)+'</li>').join('')+'</ul></section>':'')+
    '<label class="staging-check"><input type="checkbox" id="etheria-batch-reviewed"> I reviewed the selected maps and clear starting squares.</label><p id="etheria-batch-message" role="status"></p><div class="staging-actions"><button type="button" class="btn" onclick="SHStaging.batchApply()" '+(model.groups.some(eligible)?'':'disabled')+'>Confirm Etheria’s map preparation</button></div>';
   d.showModal();
  }catch(e){batchClose();alert(e.message)}
 }
 function batchApply(){
  let before=[];
  try{
   if(!batch||page!=='runner'||batch.key!==batchKey()||batch.modelKey!==JSON.stringify(batchModel()))throw Error('Map, roster or scene assignments changed. Close and reopen preparation.');
   if(db.combat?.active||db.combat?.participants?.length)throw Error('Finish or clear prepared combat first.');
   if(!batch.dialog.querySelector('#etheria-batch-reviewed').checked)throw Error('Review the selected artwork and confirm the review first.');
   const picks=batch.model.groups.filter((g,i)=>{const el=batch.dialog.querySelector('[data-batch-map="'+i+'"]');return el?.checked&&!el.disabled&&!g.issue});
   if(!picks.length)throw Error('Select at least one eligible map.');
   for(const g of picks){
    const i=batch.model.groups.indexOf(g),img=batch.dialog.querySelector('[data-etheria-map="'+i+'"] .map-custom-image');
    if(!img||!img.complete||img.naturalWidth!==1024||img.naturalHeight!==1536||img.getAttribute('src')!==g.image)throw Error('Approved artwork is not ready for '+g.name+'. Wait or deselect it.');
   }
   const count=picks.reduce((n,g)=>n+g.rows.filter(r=>r.status==='ready').length,0),tokens=picks.filter(g=>g.token).length;
   if(!count&&!tokens)throw Error('No new preparation is required.');
   if(!confirm('Save '+count+' Etheria scene layout(s) and add '+tokens+' missing Etheria token(s) on the selected maps? Existing data and tokens will remain unchanged.'))return;
   if(batch.key!==batchKey()||batch.modelKey!==JSON.stringify(batchModel()))throw Error('Preparation changed after review. Reopen and review.');
   // One normal campaign save, with complete field rollback if it fails.
   for(const g of picks){
    const m=runnerMap(g.id),rows=g.rows.filter(r=>r.status==='ready');
    before.push({m,hasLayout:Object.hasOwn(m,KEY),layout:m[KEY],tokens:m.tokens});
    const next=rows.map(row=>({scope:row.scope,geometry:signature(m),entries:[{...row.entry,id:uid()}],applied:false}));
    if(next.length)m[KEY]=[...layouts(m),...next];
    if(g.token){
     const l=next.find(l=>l.scope===g.token.scope)||saved(m,g.token.scope),e=l.entries[0];
     m.tokens=[...m.tokens,{id:uid(),kind:'pc',ref:batch.model.pcId,name:'Etheria',x:e.x,y:e.y,hp:'',condition:'',stagingEntryId:e.id}];
     // Keep previously saved layouts byte-for-byte unchanged.
     if(next.includes(l))l.applied=true;
    }
   }
   if(!save())throw Error('Browser save failed. No map preparation was committed.');
   before=[];batchClose();render();toast('Etheria: '+count+' layouts saved, '+tokens+' missing map tokens placed. Review skipped maps separately.');
  }catch(e){
   for(const b of before){if(b.hasLayout)b.m[KEY]=b.layout;else delete b.m[KEY];b.m.tokens=b.tokens}
   batchMessage(e.message);
  }
 }

 // Prevent the pre-existing map arrow-key handler / fullscreen Esc from acting
 // while the modal is being edited, even if the focused element is a button.
 document.addEventListener('keydown',e=>{
  if(!editor||!editor.dialog.open)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}
  else if(e.key.startsWith('Arrow')&& !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))e.stopImmediatePropagation();
 },true);
 root.SHStaging={batchControl,batchOpen,batchClose,batchApply,guidedReview,sceneMarkerVisible,mapReadinessControl,preparedPin,preparedPins,launchEnemyPlan,optionalBattlePlan,combatPlacementIssue,combatLinkIssue,runnerControl,runnerOpen,runnerClose,runnerChoose,runnerToggle,runnerEnemies,runnerSave,runnerApply,runnerEdit,open,close,setScope,switchLayer,switchEncounter,loadSuggested,loadNpcSuggested,loadEncounterSuggested,add,change,remove,rebase,saveLayout,apply,
  control:()=>'<button class="btn secondary small" type="button" onclick="SHStaging.open()">Scene staging</button>'};
})(window);
