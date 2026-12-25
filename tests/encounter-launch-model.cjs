'use strict';
// Pure model / transactional guard check. The separate Playwright test exercises
// the real DOM, application persistence, map rendering and TV projection.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const constants=['CHRISTMAS_PREP_ENCOUNTERS','CHRISTMAS_LEGACY_ENCOUNTERS','CHRISTMAS_COMBAT_RUN_CARDS','CHRISTMAS_DM_GUIDES'].map(k=>html.match(new RegExp('^const '+k+'=.*;$','m'))[0]).join('\n');
const sb={console,document:{addEventListener(){}},structuredClone,window:null};sb.window=sb;vm.createContext(sb);
vm.runInContext(constants+`
const clone=x=>JSON.parse(JSON.stringify(x));let counter=0;const uid=()=>String(++counter);
const ADVENTURE_ONE_SCENES=Array.from({length:10},(_,i)=>'Scene '+(i+1));
const adventureSceneId=i=>'a1-scene-'+String(i+1).padStart(2,'0');
const christmasEncounterReference=r=>r;
let page='maps',adventurePreviewIndex=3,christmasIntroSelection=null,combatInitiativeTvVisible=false,fail=false;
const m={id:'caper-frozen-berry-orthographic-v1',asset:'frozen-berry-clearing-top-down',cols:40,rows:60,tokens:[],dmMarkers:[],fogWalls:[],revealed:[0,1],playerShared:true};
let db={pcs:Array.from({length:6},(_,i)=>({id:'p'+i,name:'Hero '+i,status:'Active'})),npcs:[],encounters:clone(CHRISTMAS_PREP_ENCOUNTERS),combat:{name:'QA',active:false,round:1,turn:0,participants:[],history:[]}};
const ms={viewMode:'dm',fogTool:'off',scenes:[m]},mapState=()=>ms,currentMap=()=>m,adventureRunnerMapId=()=>m.id;
const mapCols=m=>m.cols,mapRows=m=>m.rows,mapWorldArt=()=>null,mapWallCells=m=>m.fogWalls,dmMarkerList=m=>m.dmMarkers,mapFootprint=()=>1,mapVisionEnabled=()=>false;
const christmasActivePartySize=()=>db.pcs.length,christmasCombatPreset=k=>({ac:12,hp:k==='mite'?7:32,init:k==='mite'?2:-1});
const combatNewPC=p=>({id:uid(),pcId:p.id,name:p.name,kind:'PC',hp:9,maxHp:9,ac:13,init:0,conditions:[]});
const turnAssistWritable=()=>true,turnAssistState=()=>null,mapAvailable=m=>m.playerShared;
const save=()=>!fail,goto=p=>{page=p},toast=()=>{};
let message={textContent:''};const dialog={open:false,remove(){},querySelector(s){return s==='[data-launch-message]'?message:{checked:true}},querySelectorAll(){return [{value:'mite-1'},{value:'mite-2'}]}};
m.tokens=[{id:'mite1',kind:'monster',name:'Snow-Tuft Mite 1',canonicalEncounter:'mite-1',x:12,y:25,hp:5,condition:'Keep',showToPlayers:false}];
`,sb);
vm.runInContext(fs.readFileSync('assets/scene-staging.js','utf8'),sb);
// Test-only instrumentation exposes private functions without adding a public
// mutation endpoint to the production module.
let src=fs.readFileSync('assets/encounter-launch.js','utf8');
src=src.replace('root.SHEncounterLaunch={','root.qa={build,stage,setReview:r=>{review=r}};root.SHEncounterLaunch={');vm.runInContext(src,sb);
const run=code=>vm.runInContext(code,sb);
const before=run('JSON.stringify(db)'),beforeMap=run('JSON.stringify(m)');
const p=JSON.parse(run("JSON.stringify(qa.build(m,3,['mite-1','mite-2']))"));assert.equal(p.enemies[0].hp,5);assert.equal(p.enemies[0].tokenId,'mite1');assert.deepEqual([p.enemies[1].x,p.enemies[1].y],[32,32]);assert.equal(run('JSON.stringify(db)'),before);assert.equal(run('JSON.stringify(m)'),beforeMap);
run("m.fogWalls=[32*40+32]");assert.throws(()=>run("qa.build(m,3,['mite-1','mite-2'])"),/fog wall/);run('m.fogWalls=[]');
run("m.tokens.push({id:'duplicate',kind:'monster',name:'Snow-Tuft Mite 1',x:0,y:0})");assert.throws(()=>run("qa.build(m,3,['mite-1'])"),/Multiple existing tokens/);run('m.tokens.pop()');
run("qa.setReview({dialog,m,i:3,baseline:JSON.stringify(db)});fail=true;qa.stage()");assert.match(run('message.textContent'),/restored/);assert.equal(run('JSON.stringify(db)'),before);assert.equal(run('JSON.stringify(m)'),beforeMap);
run('fail=false;qa.stage()');assert.equal(run('db.combat.active'),false);assert.equal(run('db.combat.participants.length'),8);assert.equal(run('page'),'combat');assert.equal(run('m.tokens.length'),2);assert.equal(run('m.tokens[0].hp'),5);assert.equal(run('m.tokens[0].x'),12);assert.equal(run('m.tokens[0].condition'),'Keep');assert.equal(run('m.tokens[1].showToPlayers'),true);assert.equal(run('JSON.stringify(m.revealed)'),'[0,1]');assert.equal(run('combatInitiativeTvVisible'),true);
run("page='maps'");assert.throws(()=>run("qa.build(m,3,['mite-1'])"),/occupied/);
console.log('PASS: real staging recipe + launch model, read-only preview, exact reuse, walls and duplicate guards, atomic rollback, staged combat and fog preservation');
