/* Etheria: opt-in character preparation. Never creates a PC or replaces an
   existing sheet/draft automatically. Scope is the imported Mothkin hero. */
(function(root){
'use strict';
const norm=x=>String(x||'').trim().toLowerCase();
const identity=p=>!!p&&norm(p.name)==='etheria'&&norm(p.species)==='mothkin';
const active=(pcs=[])=>{
 const matches=pcs.filter(identity);
 const p=matches.length===1?matches[0]:null;
 return p&&typeof p.id==='string'&&p.id&&pcs.filter(x=>x?.id===p.id).length===1&&!['retired','deceased','away'].includes(norm(p.status))?p:null;
};
const imported=p=>identity(p)&&norm(p.bugHero?.name)==='etheria'&&p.bugHero?.bug==='Moth'&&norm(p.bugHero?.power)==='healing others';
const suggestion={cls:'Cleric',bg:'Hermit',role:'Healer and magical support',priority:'WIS, CON, DEX',origin:'Healer; Medicine and Religion; Herbalism Kit',features:'Level 1: Spellcasting and Thaumaturge Divine Order. Two level-1 slots, four prepared spells, four cantrips. Life Domain is a future level-3 choice.',gear:'Light armor under beautiful robes; quarterstaff and holy-symbol pendant; healing supplies.',opening:'The Lantern That Would Not Fade — an injured traveler, a strange translated message and an invitation to Hearthhollow'};
const scores={STR:8,DEX:14,CON:14,INT:12,WIS:17,CHA:10};
function intro(){
 return {
 readAloud:'THE LANTERN THAT WOULD NOT FADE — DISCOVERY\nSnowflakes drift around a sheltered root hollow, where amber lanterns glow like tiny suns. Etheria’s dark wings catch the light in ribbons of blue and orange. Beside a frost-covered leaf, a small traveler sits with a scraped leg, trying to relight a lantern. A strip of bark slips from their pouch, marked with several curious scripts. “Oh! Hello. I was hoping to reach the festival before the bells…”\n\nEtheria, what would you like to do?\n\nAFTER THE PLAYER RESPONDS — THE MESSAGE\nThe traveler points to the strip of bark. One line reads simply, “Follow the bell toward Hearthhollow.” Beside it, six tiny silver marks glimmer, then fade. A distant bell rings through the winter roots.\n\nWHEN READY — INVITATION\nThe traveler smiles. “Whatever you decide, there is room for you at the celebration. The warm lights are just beyond those roots.” What does Etheria do?',
 dmNotes:'5–7 minutes; narrative-first. Etheria is a curious Mothkin healer who wants to find belonging and love. Her fear of being out of place is an optional personal theme, never a mechanical fear effect. The traveler is a temporary unnamed roleplay NPC, not an automatically acquired companion. Let her choose whether to offer help, read the bark, converse or leave. Do not require a spell slot; a bandage or kind word works. If she decides to use healing magic, record expenditure only during actual play. Allow a brief player-described reaction to meeting other moths; no social rejection is predetermined. At the gathering, give her a full introduction alongside all other heroes.',
 npcDialogue:'Traveler: “The path was icy and I slipped. I can manage, but this lantern keeps going out.”\nIf offered help: “Thank you. You have a gentle way about you.”\nIf she asks about the writing: “Someone gave me that at the crossroads. I only know the words about the bell.”\nIf she declines: “That’s all right. You’re welcome at the festival, too.”',
 checks:'No roll required to see the traveler, read the simple invitation, notice the six marks or reach Hearthhollow. Optional Medicine DC 10 to tend the scrape; History or Religion DC 11 to recognize that the signs echo an old festival motif, without knowing their origin. Failure offers the same invitation and visible marks, with no harm or lost clue. Her language knowledge may guide descriptions; do not grant additional fluency or a secret translation automatically.',
 encounters:'Noncombat rescue and mystery. No mandatory initiative, damage, expenditure, or healing. Creative alternatives and an invitation to Hearthhollow remain available.',
 clues:'Public invitation to Hearthhollow; optional six silver marks and an unusual bell. The sixfold motif remains unchanged; it is not a count of adventurers or proof of Vesper’s identity. The player decides whether to share the observation.',
 choices:'Help the traveler with first aid or magic, study the bark, ask questions, invite someone else to help, head toward the bell, or choose another approach. Do not presume she retains the bark, heals the traveler, or accepts companionship.',
 music:'Gentle winter wind; soft healing-glow cue only if appropriate; distant sleigh bells leading toward Hearthhollow. No automatic sound playback.',
 rewards:'Personal spotlight and invitation to Hearthhollow. No automatic item, XP, romance, relationship, discovery, or recorded session event.'
 };
}
function seven(pcs=db.pcs){return !!active(pcs)&&pcCount(pcs)===7}
function pcCount(pcs){return pcs.filter(p=>!['retired','deceased','away'].includes(norm(p.status))).length}
function adaptGathering(script){
 const next={...script};
 // Only adapt a newly composed fallback. The original six-player text and any
 // stored private draft are never rewritten. Six lights/sparks stay six.
 next.readAloud=next.readAloud.replace('Six small figures','Seven small figures').replace('SIX ENTRANCES','SEVEN ENTRANCES');
 next.dmNotes+='\nETHERIA ENTRANCE: From the lantern-lit root path comes a Mothkin healer with dark orange-banded wings and a staff. Ask what the others notice first; do not presume the traveler was helped or the message acquired.';
 next.encounters=next.encounters.replace('Six individual entrances','Seven individual entrances');
 next.clues+='\nETHERIA — optional private message and six marks; share only if her player chooses.';
 next.rewards=next.rewards.replace('all six regardless','all seven regardless');
 return next;
}
function gatheringNotice(){
 if(!seven()||christmasIntroSelection!=='gathering'||!db.christmasPrologueDraft?.scenes?.gathering)return '';
 return '<section class="card gameplay-inline" aria-label="Seventh hero gathering cue"><h3>Etheria joins the gathering</h3><p>Preserved private gathering draft. Give Etheria an equal entrance from the lantern-lit root path. Ask what the other heroes notice; do not assume she helped the traveler or acquired the message. When reading player headcounts, welcome all seven heroes. The six lights, six sparks and other sixfold clues remain unchanged. Nothing is rewritten or recorded by this cue.</p></section>';
}
function blank(pc){
 if(!imported(pc)||active(db.pcs)!==pc||Number(pc.level||1)!==1||pc.subclass||!['','Unassigned','Cleric'].includes(pc.class||'')||!['','Hermit'].includes(pc.background||''))return false;
 if(['hp','maxHp','ac','constitution'].some(k=>pc[k]!==undefined&&pc[k]!==null&&pc[k]!==''))return false;
 const sh=db.sheets?.[pc.id];if(!sh)return true;
 const d=defaultSheet(pc),keys=Object.keys(d);
 return Object.keys(sh).length===keys.length&&keys.every(k=>Object.hasOwn(sh,k)&&JSON.stringify(sh[k])===JSON.stringify(d[k]));
}
function apply(id){
 const pc=db.pcs.find(p=>p.id===id);if(!pc||!blank(pc)){alert('Etheria has existing or ambiguous character data. Review it manually; nothing was overwritten.');return false}
 if(!confirm('Apply Etheria’s approved level-1 Cleric / Hermit proposal? Only her blank character sheet is initialized; all other heroes, original answers, maps and campaign progress are preserved.'))return false;
 const before=clone(pc),had=Object.hasOwn(db,'sheets'),old=db.sheets;
 const sh={...defaultSheet(pc),scores:{...scores},saves:['WIS','CHA'],skills:['Medicine','Religion','History','Insight'],spellAbility:'WIS',spellSlots:{1:2},
 currentHp:10,maxHp:10,ac:14,speed:30,
 languages:'Garden Tongue (Common), Elvish, Gnomish (suggested starting languages; DM may change them)',
 spellPrepared:'Cantrips (4, including Thaumaturge bonus): Guidance, Light, Sacred Flame, Spare the Dying.\nPrepared level-1 spells (4): Bless, Cure Wounds, Healing Word, Sanctuary.\nTwo level-1 slots per Long Rest. Wisdom spell attack +5; spell save DC 13. No subclass features until level 3.',
 features:'Cleric level 1 (2024): Spellcasting; Divine Order — Thaumaturge (one additional Cleric cantrip; add Wisdom modifier +3 to Intelligence (Arcana or Religion) checks). Hermit origin: Healer feat (Battle Medic uses a Healer’s Kit and the target’s Hit Point Die; reroll 1 on healing dice granted by a spell or Battle Medic). Medicine and Religion; Herbalism Kit. Standard array +2 WIS, +1 CON. Future Life Domain at level 3, not yet granted.\nMothkin campaign homebrew: Moonlit Wings (30-ft flying speed; end each turn supported; no medium or heavy armor), Night Eyes (60-ft darkvision).',
 inventory:'Cleric class equipment option B: 110 GP. Purchases: studded leather 45 GP, holy symbol (amber lantern pendant) 5 GP, Priest’s Pack 33 GP, Healer’s Kit 5 GP, robe 1 GP. 89 GP spent; 21 GP remains.\nHermit option A: quarterstaff, Herbalism Kit, bedroll, philosophy book, lamp, 3 flasks of oil, traveler’s clothes, 16 GP.\nTotal starting currency: 37 GP (37 AM / 3700 seeds in Evergarden; initialize purse separately after review).\nQuarterstaff and robes are styled to match the character artwork. The staff is a mundane quarterstaff; pendant is the holy symbol. No free magic item or bonus weapon damage.',
 attacks:'Quarterstaff: +1 to hit, 1d6−1 bludgeoning (one-handed) or 1d8−1 (two-handed), minimum 0. Sacred Flame: target Dexterity save DC 13, 1d8 radiant damage on failure. Healing Word and Cure Wounds are healing spells, not attacks.',
 proficiencies:'Cleric: Wisdom and Charisma saves; light and medium armor, shields, simple weapons. Flight requires avoiding medium and heavy armor. Hermit: Medicine, Religion and Herbalism Kit. Cleric choices: History and Insight.',
 speciesNotes:'Mothkin — black/orange wings, iridescent blue detail, beautiful robes. Fear and dream are roleplay only. Languages beyond the starting choices need DM approval; no automatic translation of secrets.'
 };
 Object.assign(pc,{class:'Cleric',background:'Hermit',hp:10,maxHp:10,ac:14,constitution:2});
 db.sheets={...old,[id]:sh};
 if(save()===false){for(const k of Object.keys(pc))delete pc[k];Object.assign(pc,before);if(had)db.sheets=old;else delete db.sheets;return false}
 render();toast('Etheria’s Level 1 sheet prepared. Review her opening purse separately.');return true;
}
function saveIntro(id){
 const pc=db.pcs.find(p=>p.id===id);if(!pc||active(db.pcs)!==pc)return false;
 const key='hero:'+id,had=Object.hasOwn(db,'christmasPrologueDraft'),old=db.christmasPrologueDraft;
 if(old?.scenes?.[key]){alert('Existing Etheria introduction preserved.');return false}
 if(old&&(!old.scenes||typeof old.scenes!=='object'||Array.isArray(old.scenes))){alert('Existing prologue draft needs review; unchanged.');return false}
 if(!confirm('Save Etheria’s suggested DM-only introduction? No actual gameplay is recorded.'))return false;
 db.christmasPrologueDraft={...old,scenes:{...old?.scenes,[key]:intro()}};
 if(save()===false){if(had)db.christmasPrologueDraft=old;else delete db.christmasPrologueDraft;return false}
 render();toast('Etheria’s introduction saved.');return true;
}
function preview(pc){
 if(!imported(pc))return '';
 const key='hero:'+pc.id;
 return '<section class="hero-wizard-draft" aria-label="Etheria Cleric build"><h4>Etheria — approved Level 1 Mothkin Cleric proposal</h4><p>STR 8 · DEX 14 · CON 14 · INT 12 · WIS 17 · CHA 10. 10 HP · AC 14 · 2 spell slots · spell DC 13. Hermit / Healer / Thaumaturge. Light armor, quarterstaff, pendant, healing supplies. Starting currency 37 AM. Life Domain is a future choice. Review languages with the player.</p><div class="actions"><button type="button" class="btn secondary" data-etheria-apply onclick="SHSeventhHero.apply('+esc(JSON.stringify(pc.id))+')" '+(blank(pc)?'':'disabled')+'>Apply approved Etheria sheet</button><button type="button" class="btn secondary" data-etheria-intro onclick="SHSeventhHero.saveIntro('+esc(JSON.stringify(pc.id))+')" '+(db.christmasPrologueDraft?.scenes?.[key]?'disabled':'')+'>Save suggested solo introduction</button></div><p class="muted">Existing sheet and saved solo draft are protected. The original Bug Hero answers remain intact.</p></section>';
}
root.SHSeventhHero={identity,active,imported,suggestion,intro,seven,adaptGathering,gatheringNotice,apply,saveIntro,preview};
})(window);
