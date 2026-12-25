/* Evergarden Sound Studio: DM browser only. Separate device-local audio storage; no campaign storage or Spotify API. */
(() => {
  'use strict';
  const categories = ['music', 'ambience', 'effects'];
  const labels = {music:'Music', ambience:'Ambience', effects:'Effects'};
  const maxClips = 16, maxFile = 30 * 1024 * 1024, maxDecoded = 128 * 1024 * 1024;
  const tracks = new Map(), builtIns = new Map(), active = new Set(), gains = {};
  let catalogPromise, libraryList, libraryState;
  let context, stopGeneration = 0, busy = false, panel, status, list, count;
  const volumes = {music:0.40, ambience:0.50, effects:0.70};
  const storagePrefix = 'shattered-hive-audio-v1:';
  const databaseName = 'shattered-hive-sound-studio-v1';
  let databasePromise, restoration, storageState;
  const getPreference = (key, fallback) => {
    try { const value = localStorage.getItem(storagePrefix + key); return value === null ? fallback : JSON.parse(value); }
    catch { return fallback; }
  };
  function setPreference(key, value) {
    try { localStorage.setItem(storagePrefix + key, JSON.stringify(value)); }
    catch { say('Preference changed for this session only; browser settings storage is unavailable.'); }
  }
  function database() {
    if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('clips', {keyPath:'id'});
        request.onerror = () => reject(request.error);
        let blocked = false;
        request.onblocked = () => { blocked = true; reject(new Error('Audio storage is blocked by another tab.')); };
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) { db.close(); return; }
          db.onversionchange = () => { db.close(); databasePromise = null; };
          resolve(db);
        };
      } catch (error) { reject(error); }
    }).catch(error => { databasePromise = null; throw error; });
    return databasePromise;
  }
  async function transact(mode, work) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('clips', mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || new Error('Audio storage transaction cancelled.'));
      try { work(tx.objectStore('clips'), value => {result = value;}, tx); }
      catch (error) { tx.abort(); reject(error); }
    });
  }
  const readClips = () => transact('readonly', (store, done) => {
    const request = store.getAll(); request.onsuccess = () => done(request.result);
  });
  const recordFor = t => ({id:t.id,name:t.name,category:t.category,permission:t.permission,blob:t.blob,duration:t.duration,loop:t.loop,favorite:t.favorite});
  function storeNew(track) {
    return transact('readwrite', (store, done, tx) => {
      const request = store.getAll();
      request.onsuccess = () => {
        if (request.result.length >= maxClips || request.result.reduce((n,r)=>n+(r.blob?.size||0),0)+track.blob.size > maxDecoded) { tx.abort(); return; }
        store.add(recordFor(track));
      };
    });
  }
  function updateStored(track, patch) {
    return transact('readwrite', (store, done, tx) => {
      const request = store.get(track.id);
      request.onsuccess = () => {
        if (!request.result) { tx.abort(); return; }
        store.put({...request.result,...patch});
      };
    });
  }
  function removeStored(track) {
    return transact('readwrite', store => store.delete(track.id));
  }
  function showStorage(message) { storageState.textContent = message; }
  async function restoreClips() {
    if (restoration) return restoration;
    const button = panel.querySelector('#sh-sound-import button');
    button.disabled = true;
    restoration = (async () => {
      try {
        const records = await readClips();
        for (const r of records.slice(0,maxClips)) {
          if (!Number.isSafeInteger(r.id) || r.id<=0 || !(r.blob instanceof Blob) ||
            !r.blob.size || r.blob.size>maxFile || !categories.includes(r.category) ||
            typeof r.name!=='string' || typeof r.permission!=='string' ||
            !Number.isFinite(r.duration) || r.duration<=0) continue;
          tracks.set(r.id,{...r,loop:!!r.loop,favorite:!!r.favorite,saved:true,generation:0});
        }
        showStorage('Custom library loaded. Saved on this browser and device only.');
      } catch {
        showStorage('Audio storage unavailable. New imports may be session-only; existing saved files have not been deleted.');
      } finally { button.disabled = false; renderClips(); }
    })();
    return restoration;
  }
  async function changeCustom(track, patch) {
    if (track.saving) return;
    track.saving = true; renderClips();
    try {
      if (track.saved) await updateStored(track, patch);
      if (patch.category && patch.category !== track.category) stopClip(track.id);
      Object.assign(track, patch);
      if ('loop' in patch) for (const voice of activeFor(track.id)) voice.source.loop = track.loop;
    } catch { say('Change could not be saved. Previous settings retained; reopen after checking browser storage.'); }
    finally { track.saving = false; renderClips(); }
  }
  function favoriteButton(track, onToggle) {
    const button = el('button', track.favorite?'★ Favorite':'☆ Favorite', {type:'button',class:'btn small secondary','aria-label':'Favorite '+track.name,'aria-pressed':String(!!track.favorite)});
    button.disabled = !!track.saving;
    button.addEventListener('click', onToggle);
    return button;
  }
  const el = (tag, text, attributes = {}) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  };
  const say = text => {
    status.textContent = text;
    document.querySelectorAll('[data-scene-sound-status]').forEach(node=>node.textContent=text);
  };
  function audioContext() {
    if (!context) {
      const Constructor = window.AudioContext || window.webkitAudioContext;
      if (!Constructor) throw new Error('This browser does not support native audio.');
      context = new Constructor();
      for (const cat of categories) {
        const gain = context.createGain();
        gain.gain.value = volumes[cat];
        gain.connect(context.destination);
        gains[cat] = gain;
      }
    }
    return context;
  }
  const bytes = buffer => buffer.length * buffer.numberOfChannels * 4;
  const decodedBytes = () => [...tracks.values(), ...builtIns.values()].reduce((sum,t) => sum + (t.buffer ? bytes(t.buffer) : 0), 0);
  const knownTrack = t => tracks.get(t.id) === t || builtIns.get(t.id) === t;
  async function trackBuffer(track, audio) {
    if (track.buffer) return track.buffer;
    if (!track.pending) {
      track.pending = (async () => {
        let data;
        if (track.blob) data = await track.blob.arrayBuffer();
        else {
          const response = await fetch(track.url, {credentials:'same-origin'});
          if (!response.ok) throw new Error('Sound file unavailable. Try again later.');
          data = await response.arrayBuffer();
        }
        if (data.byteLength > maxFile) throw new Error('Sound file too large.');
        const buffer = await audio.decodeAudioData(data);
        if (!Number.isFinite(buffer.duration) || buffer.duration <= 0 || decodedBytes()+bytes(buffer)>maxDecoded) {
          throw new Error('Native audio memory limit reached. Reload the page to clear the cache.');
        }
        track.buffer = buffer;
        return buffer;
      })().finally(() => { track.pending = null; refreshCounts(); });
    }
    refreshCounts();
    return track.pending;
  }
  const activeFor = id => [...active].filter(voice => voice.id === id);
  function refreshCounts() {
    count.textContent = active.size + (active.size === 1 ? ' active sound' : ' active sounds');
    for (const row of [...list.children, ...(libraryList ? libraryList.children : [])]) {
      const n = activeFor(Number(row.dataset.clip)).length;
      const t = tracks.get(Number(row.dataset.clip)) || builtIns.get(Number(row.dataset.clip));
      row.querySelector('[data-voices]').textContent = n ? n + ' playing' : t?.pending ? 'Loading…' : 'Ready';
      row.querySelector('[data-stop]').disabled = !n && !t?.pending;
    }
    for (const root of document.querySelectorAll('[data-sh-scene-sound]')) {
      const total=root.querySelector('[data-scene-sound-count]');
      if(total)total.textContent=count.textContent;
      for(const row of root.querySelectorAll('[data-scene-clip]')){
        const track=builtIns.get(Number(row.dataset.sceneClip));
        const n=track?activeFor(track.id).length:0;
        row.querySelector('[data-scene-voices]').textContent=n?n+' playing':track?.pending?'Loading…':'Ready';
        row.querySelector('[data-scene-stop]').disabled=!n&&!track?.pending;
      }
    }
  }
  function dispose(voice, stop) {
    if (!active.delete(voice)) return;
    voice.source.onended = null;
    if (stop) { try { voice.source.stop(); } catch {} }
    try { voice.source.disconnect(); } catch {}
  }
  function stopClip(id) {
    const t = tracks.get(id) || builtIns.get(id); if (t) t.generation++;
    for (const voice of activeFor(id)) dispose(voice, true);
    refreshCounts();
  }
  function stopAll() {
    stopGeneration++;
    for (const voice of [...active]) dispose(voice, true);
    refreshCounts();
    say('Native sounds stopped. Spotify is controlled separately.');
  }
  async function play(track, isCurrent=()=>true) {
    const generation = stopGeneration, clipGeneration = track.generation;
    try {
      const audio = audioContext();
      // Called directly by the Play button; browsers may require a user gesture.
      if (audio.state !== 'running') await audio.resume();
      if (generation !== stopGeneration || clipGeneration !== track.generation || !knownTrack(track) || !isCurrent()) return;
      if (audio.state !== 'running') throw new Error('Audio is paused by the browser. Tap Play again.');
      const buffer = track.buffer || await trackBuffer(track, audio);
      if (generation !== stopGeneration || clipGeneration !== track.generation || !knownTrack(track) || !isCurrent()) return;
      if (audio.state !== 'running') throw new Error('Audio is paused by the browser. Tap Play again.');
      if (track.loop && activeFor(track.id).length) return;
      if (active.size >= 32) throw new Error('Too many simultaneous sounds. Stop a sound first.');
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.loop = track.loop;
      source.connect(gains[track.category]);
      const voice = {id:track.id, source};
      source.onended = () => { dispose(voice, false); refreshCounts(); };
      active.add(voice);
      try { source.start(); } catch (error) { dispose(voice, false); throw error; }
      refreshCounts();
      say('Playing ' + track.name + '.');
    } catch (error) {
      if (generation === stopGeneration && clipGeneration === track.generation && isCurrent()) say('Playback unavailable: ' + (error.message || 'try another audio file.'));
    }
  }
  function renderClips() {
    const fragment = document.createDocumentFragment();
    for (const track of [...tracks.values()].sort((a,b)=>Number(b.favorite)-Number(a.favorite))) {
      if (panel.querySelector('#sh-sound-custom-favorites').checked && !track.favorite) continue;
      const row = el('li', null, {'data-clip':track.id});
      const info = el('div');
      info.append(el('strong', track.name), el('small', labels[track.category] + ' · ' + track.duration.toFixed(1) + ' s · ' + track.permission + ' · ' + (track.saved ? 'Saved on device' : 'Session only — not saved')), el('small', '', {'data-voices':''}));
      const actions = el('div', null, {class:'sh-sound-actions'});
      const loopLabel = el('label', ' Loop');
      const loop = el('input', null, {type:'checkbox', 'aria-label':'Loop ' + track.name});
      loop.checked = track.loop;
      loop.disabled = !!track.saving;
      loop.addEventListener('change', () => changeCustom(track, {loop:loop.checked}));
      loopLabel.prepend(loop);
      const playButton = el('button', 'Play', {type:'button',class:'btn small','aria-label':'Play ' + track.name});
      playButton.disabled = !!track.saving;
      playButton.addEventListener('click', () => play(track));
      const stopButton = el('button', 'Stop', {type:'button',class:'btn small secondary','data-stop':'','aria-label':'Stop ' + track.name});
      stopButton.addEventListener('click', () => stopClip(track.id));
      const remove = el('button', 'Remove', {type:'button',class:'btn small secondary','aria-label':'Remove ' + track.name});
      remove.disabled = !!track.saving;
      remove.addEventListener('click', async () => {
        track.saving = true; stopClip(track.id); renderClips();
        try {
          if (track.saved) await removeStored(track);
          stopClip(track.id); tracks.delete(track.id); say('Removed ' + track.name + '.');
        } catch { say('Could not remove saved sound. It remains in your library.'); }
        finally { track.saving = false; renderClips(); }
      });
      const edit = el('details'), summary = el('summary','Edit name / channel');
      const editor = el('form');
      const nameLabel = el('label','Sound name'), name = el('input',null,{value:track.name,maxlength:'120',required:''});
      const categoryLabel = el('label','Channel'), select = el('select');
      for (const cat of categories) select.append(el('option',labels[cat],{value:cat}));
      select.value = track.category;
      const save = el('button','Save sound details',{type:'submit',class:'btn small'});
      name.disabled = select.disabled = save.disabled = !!track.saving;
      nameLabel.append(name); categoryLabel.append(select);
      editor.append(nameLabel,categoryLabel,save);
      editor.addEventListener('submit',event=>{
        event.preventDefault();
        if (name.value.trim() && categories.includes(select.value)) changeCustom(track,{name:name.value.trim(),category:select.value});
      });
      edit.append(summary,editor);
      actions.append(loopLabel, favoriteButton(track,()=>changeCustom(track,{favorite:!track.favorite})), playButton, stopButton, remove);
      info.append(edit); row.append(info, actions); fragment.append(row);
    }
    list.replaceChildren(fragment);
    const empty = panel.querySelector('#sh-sound-empty');
    empty.hidden = list.childElementCount > 0;
    empty.textContent = tracks.size ? 'No favorite custom sounds yet.' : 'No custom sounds loaded yet.';
    refreshCounts();
  }
  async function addFiles(form) {
    if (busy || !restoration) return;
    const files = [...form.elements.audioFiles.files];
    const category = form.elements.category.value;
    const permission = form.elements.permission.value.trim();
    if (!files.length || !categories.includes(category) || !permission || !form.elements.authorized.checked) {
      say('Select audio files, record their source/license and confirm permission first.'); return;
    }
    busy = true;
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    let added = 0, sessionOnly = 0;
    const failures = [];
    try {
      const audio = audioContext();
      for (const file of files) {
        if (tracks.size >= maxClips || file.size > maxFile || !file.size || [...tracks.values()].reduce((n,t)=>n+t.blob.size,0)+file.size>maxDecoded) {
          failures.push(file.name + ': clip/storage limit, empty file or file over 30 MB'); continue;
        }
        try {
          const buffer = await audio.decodeAudioData(await file.arrayBuffer());
          if (!Number.isFinite(buffer.duration) || buffer.duration <= 0 ||
              decodedBytes() + bytes(buffer) > maxDecoded) {
            throw new Error('decoded audio exceeds the session memory limit');
          }
          let id;
          do {
            const random = crypto.getRandomValues(new Uint32Array(2));
            id = (random[0] & 0x1fffff)*4294967296 + random[1];
          } while (!id || tracks.has(id));
          const track = {id,name:file.name.slice(0,120),category,permission,buffer,blob:file,duration:buffer.duration,loop:category !== 'effects',favorite:false,generation:0,saved:false};
          try { await storeNew(track); track.saved = true; }
          catch { sessionOnly++; }
          tracks.set(id,track);
          added++;
        } catch (error) { failures.push(file.name + ': ' + (error.message || 'unsupported audio')); }
      }
      form.elements.audioFiles.value = '';
      form.elements.authorized.checked = false;
      renderClips();
      say(added + ' sound(s) ready.' + (sessionOnly ? ' '+sessionOnly+' session-only: could not save to device. Keep the source files.' : '') + (failures.length ? ' Not added: ' + failures.join('; ') : ' Press Play to start.'));
    } catch (error) { say('Cannot load audio: ' + (error.message || 'unsupported browser')); }
    finally { busy = false; button.disabled = false; }
  }
  const categoryNames = {environment:'Environment & weather',creatures:'Insects & creatures',combat:'Combat',magic:'Magic & spells',exploration:'Exploration',christmas:'Christmas Caper'};
  function renderLibrary() {
    if (!libraryList) return;
    const query = panel.querySelector('#sh-sound-library-search').value.trim().toLowerCase();
    const category = panel.querySelector('#sh-sound-library-category').value;
    const fragment = document.createDocumentFragment();
    const favoritesOnly = panel.querySelector('#sh-sound-library-favorites').checked;
    let shown = 0;
    for (const track of [...builtIns.values()].sort((a,b)=>Number(b.favorite)-Number(a.favorite))) {
      if (favoritesOnly && !track.favorite || category !== 'all' && track.group !== category || query && !track.name.toLowerCase().includes(query)) continue;
      shown++;
      const row = el('li', null, {'data-clip':track.id});
      const info = el('div');
      info.append(el('strong',track.name),el('small',categoryNames[track.group]+' · '+labels[track.category]),el('small','',{'data-voices':''}));
      const actions = el('div',null,{class:'sh-sound-actions'});
      const loopLabel = el('label',' Loop');
      const loop = el('input',null,{type:'checkbox','aria-label':'Loop '+track.name});
      loop.checked=track.loop;
      loop.addEventListener('change',()=>{track.loop=loop.checked;for (const voice of activeFor(track.id)) voice.source.loop=track.loop;setPreference('loop:'+track.file,track.loop);});
      loopLabel.prepend(loop);
      const trigger = el('button','Play',{type:'button',class:'btn small','aria-label':'Play '+track.name});
      trigger.addEventListener('click',()=>play(track));
      const stop = el('button','Stop',{type:'button',class:'btn small secondary','data-stop':'','aria-label':'Stop '+track.name});
      stop.addEventListener('click',()=>stopClip(track.id));
      actions.append(loopLabel,favoriteButton(track,()=>{track.favorite=!track.favorite;setPreference('favorite:'+track.file,track.favorite);renderLibrary();}),trigger,stop);row.append(info,actions);fragment.append(row);
    }
    libraryList.replaceChildren(fragment);
    libraryState.textContent = shown+' of '+builtIns.size+' built-in sounds';
    refreshCounts();
  }
  function loadLibrary() {
    if (catalogPromise) return catalogPromise;
    libraryState.textContent='Loading sound library…';
    catalogPromise = (async()=>{
      const r=await fetch('assets/sounds/catalog.json',{credentials:'same-origin'});
      if(!r.ok) throw new Error('Sound catalog unavailable.');
      const data=await r.json();
      if(!Array.isArray(data.sounds)||data.sounds.length>100||!data.sounds.length) throw new Error('Invalid sound catalog.');
      const clean=new Map(), slugs=new Set();
      for(const item of data.sounds){
        if(!item || typeof item.name!=='string'||!item.name.trim()||!Object.hasOwn(categoryNames,item.group)||
          !categories.includes(item.category)||typeof item.file!=='string'||!/^[-a-z0-9]+\.mp3$/.test(item.file)||slugs.has(item.file)) throw new Error('Invalid sound catalog entry.');
        slugs.add(item.file);
        const id=-(clean.size+1);
        clean.set(id,{id,name:item.name,group:item.group,category:item.category,url:'assets/sounds/'+item.file,file:item.file,loop:getPreference('loop:'+item.file,item.category==='ambience')===true,favorite:getPreference('favorite:'+item.file,false)===true,generation:0});
      }
      for(const [id,track] of clean) builtIns.set(id,track);
      renderLibrary();
    })().catch(error=>{
      libraryState.textContent='Built-in sounds unavailable. Custom audio and Spotify shortcuts still work.';
      catalogPromise=null;
    });
    return catalogPromise;
  }
  // Curated, optional cues from the existing licensed/generated built-in catalog.
  // Stable filenames rather than catalog position, story edits or saved campaign fields.
  const sceneCues = {
    'intro:vismund cygnus':['underground-cavern','enchantment-shimmer','distant-sleigh-bells'],
    'intro:david':['mushroom-market','flowing-creek','rope-bridge-creak'],
    'intro:snoop bugg':['night-garden','enchantment-shimmer','starlight-reveal'],
    'intro:dr.newton sparknic':['crackling-hearth','secret-mechanism','enchantment-shimmer'],
    'intro:mister potts':['winter-wind','branch-snap','rope-bridge-creak'],
    'intro:jawshua red hawk':['flowing-creek','giant-footsteps','branch-snap'],
    'intro:etheria':['winter-wind','healing-glow','distant-sleigh-bells'],
    'gathering':['crackling-hearth','starfall-gathering-bell','starlight-reveal','distant-sleigh-bells'],
    'caper:0':['crackling-hearth','distant-sleigh-bells','enchantment-shimmer'],
    'caper:1':['winter-wind','tinsel-rustle','gift-ribbon-tear'],
    'caper:2':['winter-wind','giant-footsteps','ice-crack'],
    'caper:3':['winter-wind','frozen-berry-roll','ice-crack','tiny-creature-chirp'],
    'caper:4':['night-garden','enchantment-shimmer','secret-mechanism','creaking-door'],
    'caper:5':['winter-wind','gift-ribbon-tear','footsteps-on-leaves'],
    'caper:6':['underground-cavern','hollowroot-guardian','heavy-impact','healing-glow'],
    'caper:7':['underground-cavern','starlight-reveal','enchantment-shimmer'],
    'caper:8':['crackling-hearth','healing-glow','distant-sleigh-bells'],
    'caper:9':['night-garden','starlight-reveal','distant-sleigh-bells']
  };
  const genericIntro=['winter-wind','footsteps-on-leaves','distant-sleigh-bells'];
  const quickCombat=['sword-strike','shield-block','spear-thrust','spell-cast','arcane-spark','healing-glow'];
  function sceneCueRow(track,root){
    const row=el('div',null,{class:'sh-scene-cue','data-scene-clip':track.id,'data-scene-file':track.file});
    const playButton=el('button','▶ '+track.name,{type:'button',class:'btn small secondary','aria-label':'Play '+track.name});
    playButton.addEventListener('click',()=>play(track,()=>root.isConnected));
    const stop=el('button','Stop',{type:'button',class:'btn small secondary','data-scene-stop':'','aria-label':'Stop '+track.name});
    stop.addEventListener('click',()=>{stopClip(track.id);say('Stopped '+track.name+'.');});
    const state=el('small','Ready',{'data-scene-voices':'',class:'muted'});
    row.append(playButton,stop,state);
    return row;
  }
  function populateSceneSounds(root){
    if(!root.isConnected)return;
    const rows=root.querySelector('[data-scene-recommendations]');
    const combat=root.querySelector('[data-scene-combat]');
    rows.replaceChildren();combat.replaceChildren();
    if(!builtIns.size){
      rows.append(el('p','Sound catalog unavailable. Retry when ready.',{class:'muted'}));
      const retry=el('button','Retry sound catalog',{type:'button',class:'btn small secondary'});
      retry.addEventListener('click',()=>{rows.textContent='Loading sounds…';loadLibrary().then(()=>populateSceneSounds(root));});
      rows.append(retry);return;
    }
    const key=root.dataset.shSceneSound;
    const choices=Object.hasOwn(sceneCues,key)?sceneCues[key]:genericIntro;
    const add=(target,slugs)=>{
      for(const slug of slugs){
        const track=[...builtIns.values()].find(t=>t.file===slug+'.mp3');
        if(track)target.append(sceneCueRow(track,root));
        else target.append(el('small',slug.replaceAll('-',' ')+' unavailable',{class:'muted'}));
      }
    };
    add(rows,choices);
    add(combat,quickCombat.filter(x=>!choices.includes(x)));
    refreshCounts();
  }
  // Scene shortcuts are read-only external launch/search links. These mood
  // suggestions follow the current bundled Christmas Caper cue descriptions;
  // they do not create music records, open Spotify, or start audio.
  let sceneSpotifySource=()=>[];
  const sceneSpotifySearches={
    'intro:vismund cygnus':[['Quiet winter archive','mysterious cozy fantasy library instrumental chimes']],
    'intro:david':[['Playful market and stealth','playful fantasy market light strings instrumental']],
    'intro:snoop bugg':[['Shadowy magic and glass chimes','mysterious fantasy glass chimes low strings instrumental']],
    'intro:dr.newton sparknic':[['Whimsical clockwork workshop','whimsical clockwork fantasy workshop instrumental']],
    'intro:mister potts':[['Gentle heroic winter journey','gentle heroic winter fantasy instrumental chimes']],
    'intro:jawshua red hawk':[['Playful adventurous crossing','playful orchestral fantasy low brass light percussion instrumental']],
    'intro:etheria':[['Warm lanternlight and healing','gentle warm winter fantasy healing instrumental']],
    gathering:[['Warm winter village','cozy winter fantasy village fiddle bells instrumental'],['Quiet magical mystery','gentle mysterious fantasy chimes instrumental']],
    'caper:0':[['Warm Hearthhollow festival','gentle winter fantasy instrumental']],
    'caper:1':[['Curious winter investigation','whimsical winter fantasy mystery instrumental']],
    'caper:2':[['Snowy root-trail exploration','winter fantasy exploration gentle suspense instrumental'],['Optional skirmish music','playful fantasy skirmish light orchestral combat instrumental']],
    'caper:3':[['Frozen berry mischief','playful fantasy exploration instrumental'],['Optional mite battle music','mischievous fantasy pizzicato light battle instrumental']],
    'caper:4':[['Reflective door mystery','enchanted fantasy mysterious glass chimes instrumental']],
    'caper:5':[['Quiet sympathetic mystery','gentle emotional fantasy conversation instrumental'],['Optional wisp encounter music','whimsical fantasy magical encounter suspense instrumental']],
    'caper:6':[['Hollowroot mystery','mysterious fantasy forest ambient instrumental'],['Optional guardian battle music','dramatic forest guardian fantasy orchestral battle instrumental']],
    'caper:7':[['Starlight and memory','ethereal mysterious fantasy starlight ambient instrumental']],
    'caper:8':[['Warm hopeful festival','joyful gentle winter fantasy village instrumental']],
    'caper:9':[['Quiet winter farewell','peaceful wistful winter fantasy bells instrumental']]
  };
  const sceneSpotifyTargets={
    gathering:[['session','Session 1 — The Great Christmas Caper'],['location','Hearthhollow'],['general','The Six Heroes Gather'],['general','The Seven Heroes Gather']],
    'caper:0':[['session','Session 1 — The Great Christmas Caper'],['location','Hearthhollow']],
    'caper:1':[['session','Session 1 — The Great Christmas Caper']],
    'caper:2':[['npc','Luma'],['location','Enchanted Christmas Tree']],
    'caper:3':[['encounter','Christmas Caper — Frozen Berry Crossing'],['encounter','Christmas Caper — Hungry Snow-Tuft Mites'],['location','Frozen Berry Clearing']],
    'caper:4':[['encounter','Christmas Caper — Three Glass Doors'],['location','Three Glass Doors']],
    'caper:5':[['location','Great Gift Pile Maze']],
    'caper:6':[['encounter','Christmas Caper — Hollowroot Guardian'],['location','Starlight Root Shrine']],
    'caper:7':[['encounter','Christmas Caper — Hollowroot Guardian'],['location','Starlight Root Shrine']],
    'caper:8':[['session','Session 1 — The Great Christmas Caper'],['location','Hearthhollow']],
    'caper:9':[['session','Session 1 — The Great Christmas Caper']]
  };
  const spotifyTargetKey=value=>String(value??'').trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/^the\s+/,'');
  function sceneSpotifyMatch(cue,root){
    const key=root.dataset.shSceneSound,target=spotifyTargetKey(cue.target),category=spotifyTargetKey(cue.category);
    if(!target)return false;
    const direct=[root.dataset.sceneTitle,key];
    if(key.startsWith('intro:'))direct.push(key.slice(6));
    if(key==='gathering')direct.push('The Six Heroes Gather','The Seven Heroes Gather');
    if(key.startsWith('caper:'))direct.push('a1-scene-'+String(Number(key.slice(6))+1).padStart(2,'0'));
    if(direct.some(t=>spotifyTargetKey(t)===target))return true;
    return (sceneSpotifyTargets[key]||[]).some(([cat,name])=>cat===category&&spotifyTargetKey(name)===target);
  }
  function renderSceneSpotify(root){
    const section=el('section',null,{'data-scene-spotify':'','aria-label':'Spotify music for this scene'});
    const links=el('div',null,{class:'sh-scene-spotify-links'});
    const seen=new Set();
    const append=(cue,label,source)=>{
      const url=safeSpotifyLink(cue);if(!url||seen.has(url))return;
      seen.add(url);
      const search=new URL(url).pathname.startsWith('/search/');
      links.append(el('a',label+(search?' · search':'')+' ↗',{href:url,target:'_blank',rel:'noopener noreferrer',class:'btn small secondary','data-scene-spotify-source':source}));
    };
    // The existing source is musicActiveCues: archived records are never
    // used. A saved cue must explicitly target this scene or a reviewed
    // story-specific location/encounter/session. Never match by substring.
    let cues=[];
    try{cues=sceneSpotifySource()}catch{}
    for(const cue of Array.isArray(cues)?cues:[]){
      if(!cue||typeof cue!=='object'||!sceneSpotifyMatch(cue,root))continue;
      append(cue,String(cue.name||cue.track||'Saved Spotify cue'),'saved');
    }
    const suggestions=sceneSpotifySearches[root.dataset.shSceneSound]||[['Gentle winter fantasy','gentle winter fantasy instrumental']];
    // A search is a suggestion, not a claimed playlist or verified recording.
    if(!links.childElementCount){
      const [label,query]=suggestions[0];append({track:query},label,'suggestion');
    }
    for(const [label,query] of suggestions.slice(1))append({track:query},label,'suggestion');
    section.append(el('h5','Spotify music'),el('p','Opens in Spotify. Search suggestions let you choose a playlist; playback and volume stay in Spotify.',{class:'muted'}),links);
    root.append(section);
  }
  function renderSceneControls(){
    if(!panel)return;
    for(const root of document.querySelectorAll('[data-sh-scene-sound]')){
      if(root.dataset.soundMounted)return;
      root.dataset.soundMounted='true';
      const head=el('div',null,{class:'sh-scene-head'});
      const heading=el('h4','Scene sounds — '+root.dataset.sceneTitle);
      const total=el('strong',count.textContent,{'data-scene-sound-count':'','aria-live':'polite'});
      head.append(heading,total);
      const actions=el('div',null,{class:'sh-scene-actions'});
      const stop=el('button','Stop all native sounds',{type:'button',class:'btn small danger'});
      stop.addEventListener('click',stopAll);
      const studio=el('button','Open full Sound Studio',{type:'button',class:'btn small secondary'});
      studio.addEventListener('click',()=>document.getElementById('sh-sound-launch')?.click());
      actions.append(stop,studio);
      const statusLine=el('p','',{'data-scene-sound-status':'',role:'status',class:'muted'});
      const rows=el('div','Loading sounds…',{'data-scene-recommendations':'',class:'sh-scene-grid'});
      const details=el('details');
      details.append(el('summary','Combat & spell effects (optional)'),el('div',null,{'data-scene-combat':'',class:'sh-scene-grid'}));
      root.append(head,el('p','Manual cues only. Sounds already playing continue across scenes until stopped; use the mixer in Sound Studio.',{class:'muted'}),actions,statusLine,rows);
      renderSceneSpotify(root);
      root.append(details);
      if(builtIns.size)populateSceneSounds(root);
      else loadLibrary().then(()=>populateSceneSounds(root));
    }
  }
  function safeSpotifyLink(cue) {
    const raw = typeof cue.url === 'string' ? cue.url.trim() : '';
    if (raw) {
      try {
        const url = new URL(raw);
        if (url.protocol === 'https:' && url.hostname === 'open.spotify.com' && !url.port &&
            !url.username && !url.password && /^\/(?:intl-[a-z-]+\/)?(?:playlist|track|album)\/[A-Za-z0-9]+\/?$/.test(url.pathname)) {
          return url.href;
        }
      } catch {}
    }
    const query = [cue.track, cue.artist].filter(v => typeof v === 'string' && v.trim()).join(' ');
    return query ? 'https://open.spotify.com/search/' + encodeURIComponent(query) : null;
  }
  function renderSpotify(getCues) {
    const links = panel.querySelector('#sh-sound-spotify-links');
    const fragment = document.createDocumentFragment();
    const cues = getCues();
    for (const cue of Array.isArray(cues) ? cues : []) {
      if (!cue || typeof cue !== 'object') continue;
      const url = safeSpotifyLink(cue);
      if (!url) continue;
      fragment.append(el('a', cue.name || cue.track || 'Spotify cue', {href:url,target:'_blank',rel:'noopener noreferrer',class:'btn small secondary'}));
    }
    links.replaceChildren(fragment);
    panel.querySelector('#sh-sound-no-cues').hidden = links.childElementCount > 0;
  }
  function mount({getCues}) {
    if (panel) return;
    if(typeof getCues==='function')sceneSpotifySource=getCues;
    const header = document.querySelector('body > header .actions');
    if (!header) return;
    const stylesheet = el('style');
    stylesheet.textContent = `
      #sh-sound-studio{box-sizing:border-box;width:min(740px,calc(100% - 20px));max-width:calc(100% - 20px);max-height:90vh;overflow:auto;border:1px solid var(--line);border-radius:14px;padding:16px;background:var(--panel);color:var(--ink)}
      #sh-sound-studio::backdrop{background:#142c23a8}
      #sh-sound-studio h2,#sh-sound-studio h3{margin:0 0 8px}
      #sh-sound-studio p{margin:6px 0 12px}
      #sh-sound-studio section{border-top:1px solid var(--line);padding:12px 0}
      #sh-sound-studio .sh-sound-actions,#sh-sound-spotify-links{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      #sh-sound-studio .sh-sound-mixer{display:grid;grid-template-columns:repeat(auto-fit,minmax(126px,1fr));gap:12px}
      #sh-sound-studio .sh-sound-mixer label{display:grid;gap:4px}
      #sh-sound-studio .sh-sound-mixer input{width:100%;padding:0;min-width:0}
      #sh-sound-studio form{display:grid;gap:10px}
      #sh-sound-studio form label{display:grid;gap:4px}
      #sh-sound-studio form .sh-check{display:flex;align-items:flex-start;gap:7px}
      #sh-sound-studio input[type=checkbox]{width:auto;min-width:0}
      #sh-sound-studio form input:not([type=checkbox]),#sh-sound-studio select{max-width:100%;width:100%;min-width:0}
      #sh-sound-library{max-height:360px;overflow:auto;padding-right:4px!important}
      #sh-sound-studio ul{list-style:none;padding:0;margin:0;display:grid;gap:8px}
      #sh-sound-studio li{padding:10px;border:1px solid var(--line);border-radius:9px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;overflow-wrap:anywhere}
      #sh-sound-studio li>div:first-child{flex:1 1 200px;min-width:0}
      #sh-sound-studio small{display:block;color:var(--muted)}
      #sh-sound-studio button:disabled{opacity:.55;cursor:not-allowed}
      #sh-sound-status{overflow-wrap:anywhere}
      @media(max-width:480px){#sh-sound-studio .btn{min-height:42px}#sh-sound-studio .sh-sound-mixer{grid-template-columns:1fr}}
      .sh-scene-sounds{margin:10px 0;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--panel);min-width:0}
      .sh-scene-sounds h4{margin:0;font-size:1rem}
      .sh-scene-sounds p{margin:5px 0;font-size:.85rem}
      .sh-scene-head,.sh-scene-actions,.sh-scene-cue{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .sh-scene-head{justify-content:space-between}
      .sh-scene-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:6px;margin:8px 0}
      .sh-scene-cue{padding:5px;border:1px solid var(--line);border-radius:6px;min-width:0}
      .sh-scene-cue button:first-child{flex:1 1 100px;white-space:normal;text-align:left}
      .sh-scene-cue small{font-size:.72rem}
      [data-scene-spotify]{border-top:1px solid var(--line);padding-top:8px;margin:8px 0}
      [data-scene-spotify] h5{margin:0;font-size:.95rem}
      .sh-scene-spotify-links{display:flex;flex-direction:column;gap:6px;min-width:0}
      .sh-scene-spotify-links a{white-space:normal;overflow-wrap:anywhere;text-align:left;max-width:100%}
      .sh-scene-sounds details summary{cursor:pointer}
      @media print{#sh-sound-studio,.sh-scene-sounds{display:none!important}}
    `;
    document.head.append(stylesheet);
    panel = el('dialog', null, {id:'sh-sound-studio','aria-labelledby':'sh-sound-title'});
    panel.innerHTML = `
      <div class="headrow"><h2 id="sh-sound-title">♫ Evergarden Sound Studio</h2><button class="btn small secondary" type="button" id="sh-sound-close">Close</button></div>
      <p class="muted">DM-only · Native sounds play on this device. Closing this panel keeps them playing.</p>
      <div class="sh-sound-actions"><button class="btn danger" type="button" id="sh-sound-stop-all">Stop all native sounds</button><strong id="sh-sound-count">0 active sounds</strong></div>
      <p id="sh-sound-status" role="status" aria-live="polite">Ready. Add your own authorized audio files below.</p>
      <section><h3>Native mixer</h3><div class="sh-sound-mixer"></div></section>
      <section><h3>Built-in Evergarden sounds</h3>
      <div class="sh-sound-actions"><label>Category <select id="sh-sound-library-category"><option value="all">All categories</option><option value="environment">Environment &amp; weather</option><option value="creatures">Insects &amp; creatures</option><option value="combat">Combat</option><option value="magic">Magic &amp; spells</option><option value="exploration">Exploration</option><option value="christmas">Christmas Caper</option></select></label><label>Find sound <input type="search" id="sh-sound-library-search" placeholder="Search built-in sounds"></label><label><input type="checkbox" id="sh-sound-library-favorites"> Favorites only</label></div>
      <p id="sh-sound-library-state" role="status" class="muted">Open Sound Studio to load library.</p>
      <ul id="sh-sound-library" aria-label="Built-in sounds"></ul></section>
      <section><h3>Custom soundboard</h3><p id="sh-sound-storage" role="status" class="muted">Loading saved custom sounds…</p><label><input type="checkbox" id="sh-sound-custom-favorites"> Custom favorites only</label><p class="muted" id="sh-sound-empty">No sounds loaded yet.</p><ul id="sh-sound-clips"></ul>
      <details><summary>Add audio files</summary>
      <p class="muted">Use only audio you own or have permission to play. Saved files stay on this browser and device, not in campaign backups or cloud sync. Keep source copies; clearing browser data removes saved audio. Up to 16 clips, 30 MB per file, 128 MB stored and decoded limits.</p>
      <form id="sh-sound-import">
        <label>Audio files<input type="file" name="audioFiles" accept="audio/*,.wav,.mp3,.ogg,.m4a,.flac,.aac" multiple required></label>
        <label>Channel<select name="category"><option value="effects">Effects</option><option value="ambience">Ambience</option><option value="music">Music</option></select></label>
        <label>Source / creator / license<input name="permission" maxlength="240" placeholder="e.g. My own recording; CC0 source name" required></label>
        <label class="sh-check"><input name="authorized" type="checkbox" required>I own these files or have permission to play them.</label>
        <button type="submit" class="btn">Add to soundboard</button>
      </form></details></section>
      <section><h3>Spotify shortcuts</h3><p class="muted">Manual external links from your existing Music &amp; Ambience cues. Spotify playback and volume remain in Spotify. No streaming, account connection, automation or mixing with Spotify by this tool.</p>
      <p id="sh-sound-no-cues" class="muted">No valid Spotify cues yet. Add a playlist URL in Music &amp; Ambience.</p><div id="sh-sound-spotify-links"></div></section>
    `;
    document.body.append(panel);
    status = panel.querySelector('#sh-sound-status');
    list = panel.querySelector('#sh-sound-clips');
    count = panel.querySelector('#sh-sound-count');
    libraryList = panel.querySelector('#sh-sound-library');
    libraryState = panel.querySelector('#sh-sound-library-state');
    storageState = panel.querySelector('#sh-sound-storage');
    panel.querySelector('#sh-sound-custom-favorites').addEventListener('change',renderClips);
    panel.querySelector('#sh-sound-library-favorites').addEventListener('change',renderLibrary);
    panel.querySelector('#sh-sound-library-category').addEventListener('change',()=>{if(builtIns.size)renderLibrary();});
    panel.querySelector('#sh-sound-library-search').addEventListener('input',()=>{if(builtIns.size)renderLibrary();});
    for (const category of categories) {
      const preference = getPreference('volume:'+category,volumes[category]);
      if (typeof preference==='number' && preference>=0 && preference<=1) volumes[category]=preference;
      const label = el('label', labels[category]);
      const output = el('output', Math.round(volumes[category] * 100) + '%');
      const slider = el('input', null, {type:'range',min:'0',max:'100',value:String(Math.round(volumes[category] * 100)),'aria-label':labels[category] + ' volume'});
      slider.addEventListener('input', () => {
        volumes[category] = Number(slider.value) / 100;
        if (gains[category]) gains[category].gain.value = volumes[category];
        output.textContent = slider.value + '%';
        setPreference('volume:'+category,volumes[category]);
      });
      label.append(slider, output);
      panel.querySelector('.sh-sound-mixer').append(label);
    }
    panel.querySelector('#sh-sound-close').addEventListener('click', () => panel.close());
    panel.querySelector('#sh-sound-stop-all').addEventListener('click', stopAll);
    panel.querySelector('#sh-sound-import').addEventListener('submit', event => { event.preventDefault(); addFiles(event.currentTarget); });
    const launch = el('button', '♫ Sound Studio', {id:'sh-sound-launch',type:'button',class:'btn secondary small','aria-haspopup':'dialog','aria-controls':panel.id});
    launch.addEventListener('click', () => { renderSpotify(getCues); if (!panel.open) panel.showModal(); loadLibrary(); restoreClips(); });
    header.append(launch);
    // Do not restart audio on reload, navigation or browser history restoration.
    window.addEventListener('pagehide', () => { stopAll(); });
    renderClips();
    renderSceneControls();
  }
  window.SHSoundStudio = {mount,renderSceneControls};
})();
