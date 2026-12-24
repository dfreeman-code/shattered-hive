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
  ['mister potts','Beetlekin','Paladin'],['jawshua red hawk','Antfolk','Fighter']
 ];
 const ART={
  home:['home-hive-orthographic-v1','home-hive-approved-top-down','home-hive'],
  roots:['frosted-root-tunnels-orthographic-v1','frosted-root-tunnels-top-down','frosted-root-tunnels'],
  market:['mushroom-market-orthographic-v1','mushroom-market-top-down','mushroom-market'],
  tree:['caper-tree-base-orthographic-v1','enchanted-christmas-tree-top-down','enchanted-christmas-tree'],
  berry:['caper-frozen-berry-orthographic-v1','frozen-berry-clearing-top-down','frozen-berry-clearing'],
  doors:['caper-glass-doors-orthographic-v1','three-glass-doors-top-down','three-glass-doors'],
  maze:['caper-gift-maze-orthographic-v1','great-gift-pile-maze-top-down','great-gift-pile-maze'],
  shrine:['caper-starlight-shrine-orthographic-v1','starlight-root-shrine-top-down','starlight-root-shrine']
 };
 const block=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>[x+i%w,y+Math.floor(i/w)]);
 const plaza=block(18,37,3,2),treePath=block(17,38,3,2),shrinePath=block(19,33,2,3);
 const SOLOS=[
  ['roots',[[6,9]],'Optional archive stand-in: dry floor of the upper-left root chamber. The Forbidden Thread needs no map.'],
  ['market',[[17,28]],'Optional market stand-in: clear path south of the lantern court. The meltwater crossing remains narration.'],
  ['tree',[[32,18]],'Optional ornament stand-in: clear trail below the giant bell. The patron scene remains narration.'],
  ['home',[[34,23]],'Optional workshop stand-in: path by Crafter’s Circle, not inside a building.'],
  ['home',[[10,34]],'Optional dry-grass encounter stand-in: path beside the Provision Storehouse.'],
  ['roots',[[8,55]],'Optional frozen-root crossing stand-in: dry southern approach before the stairs.']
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
 function canonicalRecipe(m,scope,pcs){
  let recipe,indices=HEROES.map((_,i)=>i),isSolo=false;
  if(scope==='intro:gathering')recipe=['home',plaza,'Optional gathering: south approach to the Heartroot Plaza; leave the individual introductions behind.'];
  else if(scope.startsWith('intro:hero:')){
   const id=scope.slice('intro:hero:'.length),pc=pcs.find(p=>p.id===id),i=HEROES.findIndex((_,i)=>canonicalIdentity(pc,i));
   if(i<0)return null;indices=[i];recipe=SOLOS[i];isSolo=true;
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
 const records=()=>({pcs:db.pcs||[],npcs:db.npcs||[]});
 function scopes(m){
  return [{id:'map',name:'Map default (not a story assignment)'},
   ...christmasIntroDescriptors().map(i=>({id:'intro:'+i.id,name:i.title+' (manual map choice)'})),
   ...ADVENTURE_ONE_SCENES.map((name,i)=>({id:adventureSceneId(i),name:'Scene '+(i+1)+' — '+name,map:adventureRunnerMapId(i),optional:i===0&&!adventureRunnerHasMapOverride(i)&&!adventureRunnerMapId(i)&&m.id===ART.home[0]})).filter(s=>s.map===m.id||s.optional).map(s=>s.optional?{...s,name:s.name+' (optional narrative map)'}:s)];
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
   if(!norm(name)||(e.kind==='marker'&&!Object.hasOwn(markerTypes,e.type))){invalid('Missing name or marker category');continue}
   const identity=e.kind+':'+(linked?e.ref:e.kind==='marker'?e.type+':'+norm(name):norm(name));
   if(seen.has(identity)){invalid('Duplicate planned identity');continue}seen.add(identity);
   if(!Number.isInteger(e.x)||!Number.isInteger(e.y)||e.x<0||e.y<0||e.x>=mapCols(m)||e.y>=mapRows(m)){invalid('Outside playable grid');continue}
   const existing=e.kind==='marker'?markers.find(t=>t.stagingEntryId===e.id||(t.type===e.type&&norm(t.title)===norm(name))):
    (m.tokens||[]).find(t=>t.stagingEntryId===e.id||(t.kind===e.kind&&(linked?t.ref===e.ref||(!t.ref&&(e.kind==='pc'?heroKey(t.name)===heroKey(name):norm(t.name)===norm(name))):norm(t.name)===norm(name))));
   if(existing){row.status='existing';row.reason='Already on map — keep current position';continue}
   if(e.kind==='pc'&&Object.hasOwn(e,'canonicalHero')&&(m.tokens||[]).some(t=>t.kind==='pc'&&t.ref&&t.ref!==e.ref&&heroKey(t.name)===heroKey(name))){invalid('Same hero name is linked to a different record; review existing token');continue}
   if(e.kind!=='marker'){
    if(Object.hasOwn(e,'canonicalHero')&&mapWallCells(m).includes(e.y*mapCols(m)+e.x)){invalid('Starting square is a fog wall; choose a clear square');continue}
    const collision=occupied.some(t=>{const n=mapFootprint(t,m);return e.x>=t.x&&e.x<t.x+n&&e.y>=t.y&&e.y<t.y+n});
    if(collision){invalid('Square overlaps a token or planned token');continue}
    // Wall cells and DM guide markers are different: only actual tokens occupy a square.
    occupied.push({kind:e.kind,x:e.x,y:e.y});
    if(Object.hasOwn(e,'canonicalHero')&&mapVisionEnabled(m))row.reason='Ready to add — live vision recalculates after confirmation';
    else if(Object.hasOwn(e,'canonicalHero')&&Array.isArray(m.revealed)&&!m.revealed.includes(e.y*mapCols(m)+e.x))row.reason='Ready to add — hidden by current fog';
   }
  }
  return rows;
 }
 function dm(){return page==='maps'&&mapState().viewMode==='dm'}
 function current(){
  if(!editor||!dm()||currentMap()!==editor.map||JSON.stringify(editor.map)!==editor.baseline||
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
  const d=editor.dialog;editor=null;d.close();d.remove();
 }
 function setScope(scope){
  if(!editor)return;
  try{const m=current();if(!scopes(m).some(s=>s.id===scope))throw Error('Unknown scene');
   if(dirty()&&!confirm('Discard unsaved staging edits before switching scene?')){draw();return}
   const draft=initialDraft(m,scope);editor.scope=scope;editor.draft=draft;editor.original=JSON.stringify(draft);editor.message='';draw();
  }catch(e){message(e.message)}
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
 function add(kind){
  try{
   const m=editable(),d=editor.draft,dialog=editor.dialog;if(d.entries.length>=MAX)throw Error('Layout limit: '+MAX+' entries.');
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
 function persist(m,next,applyRows){
  const before={layout:m[KEY],hasLayout:Object.hasOwn(m,KEY),tokens:m.tokens,markers:m.dmMarkers,hasMarkers:Object.hasOwn(m,'dmMarkers')};
  const all=layouts(m).filter(t=>t.scope!==next.scope);m[KEY]=[...all,copy(next)];
  if(applyRows){
   const tokenAdds=[],markerAdds=[];
   for(const {entry:e,name} of applyRows){
    if(e.kind==='marker')markerAdds.push({id:uid(),type:e.type,x:e.x,y:e.y,title:text(name,100),notes:text(e.notes,8000),stagingEntryId:e.id});
    else {
     const t={id:uid(),kind:e.kind,name:text(name,100),x:e.x,y:e.y,hp:'',condition:'',stagingEntryId:e.id};
     if(e.kind==='pc'||e.kind==='npc')t.ref=e.ref;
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
  editor.draft=copy(next);editor.original=JSON.stringify(next);render();editor.baseline=JSON.stringify(m);
 }
 function saveLayout(){
  try{const m=editable(),d=editor.draft;if(!d.entries.length&&!saved(m,editor.scope))throw Error('Add at least one entry.');
   if(d.geometry!==signature(m))throw Error('Map geometry changed; revalidate coordinates first.');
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
   const r=records(),rows=plan(m,d.entries,r.pcs,r.npcs);
   if(!rows.length||rows.some(r=>r.status==='blocked'))throw Error('Resolve every blocked entry first. No tokens were changed.');
   const ready=rows.filter(r=>r.status==='ready');
   if(!confirm('Place '+ready.length+' new token(s)/DM marker(s) on '+m.name+'? '+(rows.length-ready.length)+' existing entries will stay exactly where they are. This layout cannot be applied twice.'+(mapVisionEnabled(m)?' Live vision will recalculate normally; explored fog remains unchanged.':'')))return;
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
  const disabled=locked?' disabled':'', options=arr=>'<option value="">Choose…</option>'+arr.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name||'Unnamed')+'</option>').join('');
  const position=(x,y,span=1)=>'left:'+((x+span/2)/mapCols(m)*100)+'%;top:'+((y+span/2)/mapRows(m)*100)+'%;width:'+(span/mapCols(m)*100)+'%;height:'+(span/mapRows(m)*100)+'%';
  const existing=m.tokens.map(t=>'<span class="staging-existing" title="'+esc(tokenLabel(t))+' — existing" style="'+position(t.x,t.y,mapFootprint(t,m))+'"></span>').join('');
  const dots=rows.map((r,i)=>r.status==='existing'||!Number.isInteger(r.entry.x)||!Number.isInteger(r.entry.y)||r.entry.x<0||r.entry.y<0||r.entry.x>=mapCols(m)||r.entry.y>=mapRows(m)?'':'<span class="staging-dot '+r.status+'" title="'+esc(r.name)+'" style="'+position(r.entry.x,r.entry.y)+'">'+(i+1)+'</span>').join('');
  editor.dialog.innerHTML='<div class="staging-header"><div><h2 id="staging-title">Scene staging</h2><p>'+esc(m.name)+' · '+mapCols(m)+' × '+mapRows(m)+' grid · DM only</p></div><button type="button" class="btn secondary" onclick="SHStaging.close()">Close</button></div>'+
   '<label>Staging scene<select id="staging-scope" onchange="SHStaging.setScope(this.value)">'+scopes(m).map(s=>'<option value="'+esc(s.id)+'" '+(s.id===editor.scope?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>'+
   '<p class="staging-note">Preview and save starting positions without moving live tokens. Placement adds missing entries once; it never resets the map, reveals fog, starts combat or assigns a story map.</p>'+
   (suggested?'<div class="staging-note"><b>Suggested player starting positions</b><p>'+esc(suggested.note)+'</p>'+(suggested.error?'<p>'+esc(suggested.error)+'</p>':canSuggest?'<button type="button" class="btn secondary" onclick="SHStaging.loadSuggested()">Load suggested player positions</button>':'<p>Existing or edited layout protected; suggestions will not replace it.</p>')+'</div>':'')+
   '<div class="staging-workspace"><div><div id="staging-grid" role="img" aria-label="DM staging preview: numbered planned positions, outlined existing tokens" style="width:min(100%,'+(64*mapCols(m)/mapRows(m)).toFixed(3)+'dvh);aspect-ratio:'+mapCols(m)+'/'+mapRows(m)+';--staging-cols:'+mapCols(m)+';--staging-rows:'+mapRows(m)+'"><div class="map-backdrop">'+mapCustomBackground(m,'dm')+'</div><div class="staging-grid-lines"></div>'+existing+dots+'</div><small>Outline = existing token · Number = planned entry · Red = blocked. Click the preview to choose a new entry’s square, or enter coordinates.</small></div>'+
   '<div class="staging-add"><label>Column<input id="staging-column" type="number" min="1" max="'+mapCols(m)+'" value="1"'+disabled+'></label><label>Row<input id="staging-row" type="number" min="1" max="'+mapRows(m)+'" value="1"'+disabled+'></label>'+
   '<label>Existing PC<select id="staging-pc"'+disabled+'>'+options(r.pcs.filter(p=>!['Retired','Deceased','Away'].includes(p.status)))+'</select></label><button class="btn secondary" type="button" onclick="SHStaging.add(\'pc\')"'+disabled+'>Add PC to layout</button>'+
   '<label>Existing NPC<select id="staging-npc"'+disabled+'>'+options(r.npcs)+'</select></label><label class="staging-check"><input type="checkbox" id="staging-npc-visible"'+disabled+'> NPC visible when fog permits</label><button class="btn secondary" type="button" onclick="SHStaging.add(\'npc\')"'+disabled+'>Add NPC to layout</button>'+
   '<label>Enemy / object name<input id="staging-name" maxlength="100"'+disabled+'></label><button class="btn secondary" type="button" onclick="SHStaging.add(\'monster\')"'+disabled+'>Add hidden enemy token</button><label>Private marker category<select id="staging-marker-type"'+disabled+'>'+Object.entries(markerTypes).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>Private marker notes<textarea id="staging-notes" maxlength="8000" rows="2"'+disabled+'></textarea></label><button class="btn secondary" type="button" onclick="SHStaging.add(\'marker\')"'+disabled+'>Add DM-only marker</button></div></div>'+
   '<h3>Planned positions ('+rows.length+')</h3><div class="staging-list">'+(rows.map((r,i)=>'<div class="staging-row"><div><b>'+ (i+1)+'. '+esc(r.name)+'</b><small>'+esc(r.entry.kind)+' · '+(r.entry.kind==='pc'?'PC':r.entry.kind==='npc'&&r.entry.visible?'Visible when revealed':'Private')+' · '+esc(r.reason)+'</small></div><label>Col<input aria-label="Column for entry '+(i+1)+'" type="number" min="1" max="'+mapCols(m)+'" value="'+(Number.isInteger(r.entry.x)?r.entry.x+1:'')+'" onchange="SHStaging.change('+i+',\'x\',this.value)"'+disabled+'></label><label>Row<input aria-label="Row for entry '+(i+1)+'" type="number" min="1" max="'+mapRows(m)+'" value="'+(Number.isInteger(r.entry.y)?r.entry.y+1:'')+'" onchange="SHStaging.change('+i+',\'y\',this.value)"'+disabled+'></label>'+(r.entry.kind==='npc'?'<label class="staging-check"><input aria-label="NPC visibility for entry '+(i+1)+'" type="checkbox" '+(r.entry.visible?'checked':'')+' onchange="SHStaging.change('+i+',\'visible\',this.checked)"'+disabled+'> Visible</label>':'')+'<button class="btn small danger" aria-label="Remove entry '+(i+1)+'" onclick="SHStaging.remove('+i+')"'+disabled+'>Remove</button></div>').join('')||'<p>No starting positions saved for this scene.</p>')+'</div>'+
   (geometryChanged?'<p class="staging-note">Map geometry changed. Review all positions before placement.</p><button class="btn secondary" onclick="SHStaging.rebase()"'+disabled+'>Revalidate geometry</button>':'')+
   '<p id="staging-message" role="status">'+esc(editor.message||(locked?'Already placed — this layout is locked.':db.combat?.active?'Active combat: placement disabled.':''))+'</p><div class="staging-actions"><button type="button" class="btn secondary" onclick="SHStaging.saveLayout()"'+(locked||!dirty()||(!rows.length&&!saved(m,editor.scope))||geometryChanged?' disabled':'')+'>Save layout</button><button type="button" class="btn" onclick="SHStaging.apply()"'+(locked||dirty()||!saved(m,editor.scope)||!rows.length||blocked||geometryChanged||db.combat?.active?' disabled':'')+'>Confirm placement</button></div>';
  editor.dialog.querySelector('#staging-grid').addEventListener('click',selectCell);
 }
 // Prevent the pre-existing map arrow-key handler / fullscreen Esc from acting
 // while the modal is being edited, even if the focused element is a button.
 document.addEventListener('keydown',e=>{
  if(!editor||!editor.dialog.open)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}
  else if(e.key.startsWith('Arrow')&& !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))e.stopImmediatePropagation();
 },true);
 root.SHStaging={open,close,setScope,loadSuggested,add,change,remove,rebase,saveLayout,apply,
  control:()=>'<button class="btn secondary small" type="button" onclick="SHStaging.open()">Scene staging</button>'};
})(window);
