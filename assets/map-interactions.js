/* DM-only map interaction cues. Read current records at hover time; no campaign writes.
   Festival pins are transient overlays on approved Home Hive artwork, not saved tokens. */
(function(root){
'use strict';
const GAME_DEFS=[
 {id:'needle',name:'Pine-Needle Toss',symbol:'🎯',heading:'PINE-NEEDLE TOSS',x:14,y:74.5,location:'Training Grounds',npc:'vesper-maribel'},
 {id:'dance',name:'Firefly Lantern Dance',symbol:'✧',heading:'FIREFLY LANTERN DANCE',x:65,y:60.3,location:'Heartroot Plaza approach',npc:'vesper-maribel'},
 {id:'honeycake',name:'Honeycake Tasting',symbol:'♨',x:30,y:53,location:'Market Row',npc:'vesper-bramble'}
];
const MONSTERS={
 'mite-1':{card:'mites',scene:3,id:'caper-encounter-mites'},
 'mite-2':{card:'mites',scene:3,id:'caper-encounter-mites'},
 guardian:{card:'guardian',scene:6,id:'caper-encounter-guardian'},
 ribbon:{card:'ribbons',scene:null},
 'ribbon-2':{card:'ribbon-seven',scene:5},
 'flea-1':{card:'frost-fleas',scene:2},'flea-2':{card:'frost-fleas',scene:2},'flea-3':{card:'frost-fleas',scene:2}
};
const fields=['readAloud','npcDialogue','checks','choices','encounters','clues','rewards','dmNotes','music'];
const escText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unique=(rows,id)=>{const found=(Array.isArray(rows)?rows:[]).filter(r=>r?.id===id);return found.length===1?found[0]:null};
const activeNpc=id=>unique(db.npcs,id);
const validScene=i=>Number.isInteger(i)&&i>=0&&i<ADVENTURE_ONE_SCENES.length;
// Only saved, current-script game rules. Empty/edited-out activities never resurrect old drafts.
function gameInfo(game,scene){
 if(game.heading){
  const line=String(scene.checks||'').split('\n').find(v=>v.trim().toUpperCase().startsWith(game.heading+':'));
  return line?line.slice(line.indexOf(':')+1).trim():'';
 }
 const notes=String(scene.dmNotes||'');
 return /honeycake tasting is roleplay only/i.test(notes)?'Roleplay only — no mandatory roll.': '';
}
function homeArtPoint(m,x,y){
 if(m.id!=='home-hive-orthographic-v1'||m.asset!=='home-hive-approved-top-down'||m.imageData||m.worldRedesignEnabled!==false)return null;
 const core=mapTerritoryCore(m)||{left:0,top:0,width:100,height:100};
 const width=m.territoryV1?.originalCols||mapCols(m),height=m.territoryV1?.originalRows||mapRows(m);
 const center=mapArtCenter(m);
 // Only the reviewed core geometry, including the app's known widening/territory transforms.
 if((center?m.wideSidesV1.originalCols:width)!==40||height!==60||m.verticalJourneyV1||
    (m.territoryV1&&!mapTerritoryCore(m))||(m.wideSidesV1&&!center))return null;
 return {x:core.left+((center?center.left+x*center.width/100:x)*core.width/100),y:core.top+y*core.height/100};
}
function games(m){
 if(m.id!=='home-hive-orthographic-v1'||adventurePreviewIndex!==0||adventureRunnerMapId(0)&&adventureRunnerMapId(0)!==m.id)return [];
 // The introductory festival is optional and map-based; never modify the saved scene.
 const scene=adventureRunnerScene(0);
 return GAME_DEFS.flatMap(game=>{
  const rules=gameInfo(game,scene),point=homeArtPoint(m,game.x,game.y);
  return rules&&point?[{...game,...point,rules}]:[];
 });
}
function pins(m){
 if(mapState().viewMode==='player')return '';
 const list=games(m);
 if(!list.length)return '';
 return '<div class="sh-map-activity-layer" aria-label="DM festival activities">'+list.map(g=>
  '<button type="button" class="sh-map-activity" data-map-activity="'+g.id+'" aria-label="'+escText(g.name)+' — DM interaction" style="left:'+g.x+'%;top:'+g.y+'%"><span aria-hidden="true">'+g.symbol+'</span><span class="sh-map-activity-label">'+escText(g.name)+'</span></button>').join('')+'</div>';
}
const rows=(title,sections,actions=[])=>({title,sections:sections.filter(x=>x[1]!==undefined&&x[1]!==null&&String(x[1]).trim()),actions});
const npcAction=n=>({label:'Open NPC: '+n.name,run:()=>edit('npcs',n.id)});
const shopFor=n=>{
 const matches=(root.SHMerchants?.model?.SHOPS||[]).filter(s=>s.npcId===n.id);
 return matches.length===1?matches[0]:null;
};
const shopAction=s=>({label:'Visit shop: '+s.name,run:()=>root.SHMerchants.open(s.id)});
const openScene=(i,field)=>({label:'Open Scene '+(i+1)+' — '+ADVENTURE_ONE_SCENES[i],run:()=>{
 // A navigation link only: no preparation, placement, session or progress writes.
 christmasIntroSelection=null;adventurePreviewIndex=i;adventureSpotlight=fields.includes(field)?field:'all';adventureReadMode=true;goto('runner');
}});
const encounterAction=e=>({label:'Open encounter: '+e.name,run:()=>edit('encounters',e.id)});
function recordActionsForScene(i){
 return validScene(i)?christmasSceneEncounterIds(i).map(id=>unique(db.encounters,id)).filter(Boolean).map(encounterAction):[];
}
function cardSections(card){
 return card?[['Encounter',card.title],['When it happens',card.trigger],['Stats / checks',card.units],['Alternatives',card.alternatives],['Scaling',card.scaling],['Outcome guidance',card.outcomes]]:[];
}
function info(m,kind,id){
 if(kind==='prepared'){
  const pin=root.SHStaging?.preparedPin(m,id);if(!pin)return null;
  const e=pin.entry,actions=[{label:'Review & place scene',run:()=>root.SHStaging.runnerOpen()}];
  const section=[['Status','Prepared position only — not yet placed.'],['Grid',(e.x+1)+', '+(e.y+1)],['Condition',pin.condition]];
  if(e.kind==='marker'){
   const i=e.scriptScene,field=e.scriptField,linked=validScene(i)&&fields.includes(field);
   section.push(['DM notes',e.notes],['Current script reference',linked?adventureRunnerScene(i)[field]:'']);
   if(linked)actions.push(openScene(i,field),...recordActionsForScene(i));
   const launch=e.type==='E'&&root.SHEncounterLaunch?.action(m,i);if(launch)actions.push(launch);
  }else if(e.kind==='monster'){
   const def=Object.hasOwn(MONSTERS,e.canonicalEncounter)?MONSTERS[e.canonicalEncounter]:null;
   const card=def&&CHRISTMAS_COMBAT_RUN_CARDS.find(c=>c.id===def.card),enc=def?.id&&unique(db.encounters,def.id);
   section.push(...cardSections(card),['Encounter notes',enc?.notes]);
   if(enc)actions.push(encounterAction(enc));
   const launch=def&&root.SHEncounterLaunch?.action(m,def.scene);if(launch)actions.push(launch);
   if(validScene(def?.scene))actions.push(openScene(def.scene,'encounters'));
  }else if(e.kind==='npc'){
   const n=activeNpc(e.ref),shop=n&&shopFor(n);
   if(n){section.push(['Role',n.role],['Notes',n.notes]);actions.push(npcAction(n));if(shop)actions.push(shopAction(shop));}
   const i=adventurePreviewIndex;
   if(christmasIntroSelection===null&&validScene(i)){section.push(['Current dialogue',adventureRunnerScene(i).npcDialogue]);actions.push(openScene(i,'npcDialogue'))}
  }
  return rows(pin.name,section,actions);
 }
 if(kind==='activity'){
  const g=games(m).find(x=>x.id===id);if(!g)return null;
  const n=activeNpc(g.npc),actions=[openScene(0,g.id==='honeycake'?'npcDialogue':'checks')];
  if(n)actions.unshift(npcAction(n));
  const shop=g.id==='honeycake'&&n?shopFor(n):null;
  if(shop)actions.push(shopAction(shop));
  const reference=g.id==='honeycake'?'Bramble Crust — village baker': 'Mayor Maribel Dotsworth — festival reference; specific game host not named in the approved script.';
  return rows(g.name,[['Location',g.location],['NPC reference',n?reference:'NPC record not available; DM choose an appropriate host.'],['Rules',g.rules],
   ['Reward',g.id==='honeycake'?'Honeycake tasting and friendly roleplay. No purchase or reward is recorded automatically.':'See the current game rules above; resolve the result manually.'],
   ['DM note','Optional Starfall Eve activity; resolve at the table. No charge, roll or reward is applied by this panel.']],actions);
 }
 if(kind==='marker'){
  const marker=unique(dmMarkerList(m),id);if(!marker)return null;
  const i=marker.scriptScene,field=marker.scriptField,linked=validScene(i)&&fields.includes(field);
  const script=linked?String(adventureRunnerScene(i)[field]||''):'';
  const actions=validScene(i)?[openScene(i,linked?field:'all'),...recordActionsForScene(i)]:[];
  const launch=marker.type==='E'&&root.SHEncounterLaunch?.action(m,i);if(launch)actions.unshift(launch);
  return rows(marker.title||'DM map marker',[['Type',DM_MARKER_TYPES[marker.type]?.label||'Marker'],['DM notes',marker.notes],
   ['Linked script',linked?ADVENTURE_ONE_SCENES[i]+' · '+field:'No scene field linked'],['Current script reference',script]],actions);
 }
 const t=unique(m.tokens,id);if(!t||t.kind==='pc')return null;
 if(t.kind==='npc'){
  const n=activeNpc(t.ref);
  if(!n)return rows(tokenLabel(t),[['NPC record','Not linked to a unique active NPC record.'],['Note',t.condition]]);
  const shop=shopFor(n),actions=[npcAction(n)];if(shop)actions.push(shopAction(shop));
  const savedScopes=(Array.isArray(m.sceneStagingV1)?m.sceneStagingV1:[]).filter(l=>typeof l.scope==='string'&&l.scope.startsWith('npc:')&&Array.isArray(l.entries)&&l.entries.some(e=>e.ref===n.id));
  const currentScope=christmasIntroSelection!==null?'npc:intro:'+christmasIntroSelection:'npc:'+adventureSceneId(adventurePreviewIndex);
  const current=savedScopes.filter(l=>l.scope===currentScope),original=savedScopes.filter(l=>l.entries.some(e=>e.id===t.stagingEntryId&&e.ref===n.id));
  const scope=current.length===1?current[0].scope:original.length===1?original[0].scope:'';
  const match=/^npc:a1-scene-(\d\d)$/.exec(scope),i=match?Number(match[1])-1:null;
  const dialogue=validScene(i)?String(adventureRunnerScene(i).npcDialogue||''):'';
  if(validScene(i))actions.push(openScene(i,'npcDialogue'));
  else if(scope==='npc:intro:gathering'){
   actions.push({label:'Open The Six Heroes Gather',run:()=>{christmasIntroSelection='gathering';adventurePreviewIndex=0;adventureReadMode=true;adventureSpotlight='npcDialogue';goto('runner')}});
  }
  if(n.id==='vesper-bramble'&&games(m).some(g=>g.id==='honeycake')&&!validScene(i))actions.push(openScene(0,'npcDialogue'));
  return rows(n.name,[['Role',n.role],['Location',n.location],['Relationship',n.relationship],['Notes',n.notes],['DM secret',n.secret],['Shop',shop?.name],['Scene dialogue reference',dialogue]],actions);
 }
 if(t.kind==='monster'){
  const key=t.canonicalEncounter,def=key==='ribbon'&&adventurePreviewIndex===5&&christmasOptionalBattleCard(5)?{card:'ribbon-seven',scene:5}:Object.hasOwn(MONSTERS,key)?MONSTERS[key]:null;
  const card=def?CHRISTMAS_COMBAT_RUN_CARDS.find(c=>c.id===def.card):null;
  const enc=def?.id?unique(db.encounters,def.id):null;
  const i=def?.scene,actions=[];
  if(enc)actions.push(encounterAction(enc));
  const launch=card&&root.SHEncounterLaunch?.action(m,i);if(launch)actions.unshift(launch);
  if(validScene(i))actions.push(openScene(i,'encounters'));
  if(t.combatantId&&unique(db.combat?.participants,t.combatantId))actions.push({label:'Open Combat Tracker',run:()=>goto('combat')});
  return rows(tokenLabel(t),[['Type',card?.tag||'Monster token'],['HP (map token)',t.hp],['Condition',t.condition],
   ...cardSections(card),['Encounter notes',enc?.notes],
   ...(!card?[['Reference','No reviewed encounter is linked to this token. Use its actual record or the Combat Tracker; no match is inferred by name.']]:[])],actions);
 }
 return null;
}
function activityControls(m){
 if(mapState().viewMode==='player')return '';
 const list=games(m);return list.length?'<div class="map-world-entry" style="flex-wrap:wrap"><strong>Festival activities</strong>'+list.map(g=>'<button type="button" class="btn small secondary" data-map-activity="'+g.id+'">'+escText(g.name)+'</button>').join('')+'</div>':'';
}
function selectedButton(t){
 return t&&t.kind!=='pc'&&mapState().viewMode!=='player'?'<button type="button" class="btn small secondary" data-map-selected-interaction="'+escText(t.id)+'">Interaction details</button>':'';
}
let popup=null,anchor=null,delay=null,sticky=false,skipFocus=false;
function clearTimer(){if(delay!==null){clearTimeout(delay);delay=null}}
function close(){clearTimer();if(popup){popup.remove();popup=null}anchor=null;sticky=false}
function eligible(){
 try{return page==='maps'&&mapState().viewMode!=='player'&&mapState().fogTool==='off'&&!mapDrag&&!mapInspectDrag&&!mapInspectPanMode&&!mapTacticalEnabled()}catch(_){return false}
}
function descriptor(el){
 if(!el||!el.isConnected)return null;
 if(el.dataset.mapPrepared)return ['prepared',el.dataset.mapPrepared];
 if(el.dataset.mapActivity)return ['activity',el.dataset.mapActivity];
 if(el.dataset.dmMarker)return ['marker',el.dataset.dmMarker];
 if(el.dataset.token)return ['token',el.dataset.token];
 if(el.dataset.mapSelectedInteraction)return ['token',el.dataset.mapSelectedInteraction];
 return null;
}
const target=e=>e.target?.closest?.('[data-map-prepared],[data-map-activity],#map-board [data-dm-marker],#map-board [data-token],[data-map-selected-interaction]');
function node(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e}
function position(){
 if(!popup||!anchor?.isConnected||!eligible()){close();return}
 const r=anchor.getBoundingClientRect(),gap=9,p=popup.getBoundingClientRect();
 const left=r.right+gap+p.width<=innerWidth-8?r.right+gap:Math.max(8,r.left-p.width-gap);
 popup.style.left=Math.max(8,Math.min(innerWidth-p.width-8,left))+'px';
 popup.style.top=Math.max(8,Math.min(innerHeight-p.height-8,r.top))+'px';
}
function open(el,pin=false,focus=false){
 clearTimer();if(!eligible())return close();
 const desc=descriptor(el);if(!desc)return close();
 const m=currentMap(),data=info(m,...desc);if(!data)return close();
 if(anchor===el&&popup){sticky=sticky||pin;if(focus)popup.querySelector('button')?.focus();return}
 close();anchor=el;sticky=pin;
 popup=node('section','sh-map-interaction-popup');
 popup.id='sh-map-interaction-popup';popup.setAttribute('role','dialog');popup.setAttribute('aria-label','DM interaction: '+data.title);
 const head=node('div','sh-map-interaction-head'),h=node('strong','',data.title),dismiss=node('button','btn small secondary','Close');
 dismiss.type='button';dismiss.addEventListener('click',()=>{const prev=anchor;close();if(prev?.isConnected){skipFocus=true;prev.focus();skipFocus=false}});head.append(h,dismiss);popup.append(head,node('p','muted','DM reference only'));
 for(const [title,value] of data.sections){
  const block=node('div','sh-map-interaction-section');
  block.append(node('strong','',title),node('p','',String(value)));popup.append(block);
 }
 const actions=node('div','sh-map-interaction-actions');
 for(const action of data.actions){const b=node('button','btn small secondary',action.label);b.type='button';b.addEventListener('click',()=>{
  if(!eligible()||currentMap()!==m){close();return}
  const fresh=info(m,...desc),next=fresh?.actions.find(x=>x.label===action.label);
  close();if(next)next.run();
 });actions.append(b)}
 if(actions.childNodes.length)popup.append(actions);
 (document.fullscreenElement||document.body).append(popup);position();
 if(focus)popup.querySelector('button')?.focus();
}
function deferClose(){clearTimer();if(!sticky)delay=setTimeout(close,280)}
document.addEventListener('pointerover',e=>{
 if(popup?.contains(e.target)){clearTimer();return}
 const el=target(e);if(!el||el.contains(e.relatedTarget)||sticky)return;
 open(el);
});
document.addEventListener('pointerout',e=>{
 if(popup?.contains(e.target)){if(!popup.contains(e.relatedTarget)&&!anchor?.contains(e.relatedTarget))deferClose();return}
 const el=target(e);if(el&&el===anchor&&!el.contains(e.relatedTarget)&&!popup?.contains(e.relatedTarget))deferClose();
});
document.addEventListener('focusin',e=>{
 if(skipFocus)return;
 if(popup?.contains(e.target)){clearTimer();return}
 const el=target(e);if(el&&!sticky)open(el);
});
document.addEventListener('focusout',e=>{
 if((anchor?.contains(e.target)||popup?.contains(e.target))&&!anchor?.contains(e.relatedTarget)&&!popup?.contains(e.relatedTarget))deferClose();
});
document.addEventListener('click',e=>{
 const el=target(e);
 if(el&&(el.dataset.mapPrepared||el.dataset.mapActivity||el.dataset.mapSelectedInteraction)){
  if(!eligible())return;
  e.preventDefault();e.stopImmediatePropagation();open(el,true,e.detail===0);return
 }
 if(popup&&!popup.contains(e.target)&&el!==anchor)close();
},true);
document.addEventListener('pointerdown',e=>{
 if(popup&&!popup.contains(e.target)&&!target(e)?.dataset.mapPrepared&&!target(e)?.dataset.mapActivity&&!target(e)?.dataset.mapSelectedInteraction)close();
},true);
document.addEventListener('keydown',e=>{
 if(popup&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
 const el=target(e);if(el&&e.key.toLowerCase()==='i'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();e.stopImmediatePropagation();open(el,true,true)}
},true);
document.addEventListener('scroll',e=>{if(popup&&!popup.contains(e.target))close()},true);
window.addEventListener('resize',close);document.addEventListener('fullscreenchange',close);
root.SHMapInteractions={pins,selectedButton,activityControls,close};
})(window);
