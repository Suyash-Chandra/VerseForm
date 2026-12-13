const scenes=[
 {key:'chrome',name:'Chrome Bloom',paper:['#dfff52','#a8d5ff','#ffb76c'],inks:['Acid','Ice','Apricot']},
 {key:'noir',name:'Night Signal',paper:['#ffb1d1','#a6f4dc','#eadfa1'],inks:['Rose','Mint','Parchment']},
 {key:'solar',name:'Solar Type',paper:['#ffe2bc','#c7a3ff','#ceeeaa'],inks:['Ember','Violet','Moss']},
 {key:'dusk',name:'Velvet Dusk',paper:['#db946e','#cd849d','#9981b6'],inks:['Copper','Rosewood','Twilight']},
 {key:'bass',name:'Bass Cabinet',paper:['#4665dc','#a83444','#347c64'],inks:['Ultramarine','Oxblood','Jade']}
];
const demoLines=['We bloom in the afterglow.','Neon folds around the room.','Our shadows drift across the blue.','The skyline hums a softer tune.','We hold the light between our hands.','Till morning finds us here again.'];
const afterglow={title:'Afterglow',artist:'Verseform',duration:30000,cues:demoLines.map((text,i)=>({text,at:i*5000})),kind:'demo',source:'/sound/afterglow.mp3'};
const demo={title:'Night Transmission',artist:'Verseform',kind:'demo',source:'/sound/night-transmission.mp3',duration:32000,cues:['Last train home.','Static on the line.','I leave the city humming.','Your window catches mine.','Two streets from the river.','One light left on.','I turn the key slowly.','The night keeps singing.'].map((text,i)=>({text,at:i*4000}))};
scenes.push({key:'signal',name:'Redshift',paper:['#ff4935','#9ddcff','#a8ff87'],inks:['Vermilion','Glacier','Phosphor']});
let song=demo,scene=0,ink=0,lineIndex=-2,position=0,running=false,lastTick=0,animation=0,requestNumber=0,controller=null;
const media=new Audio();media.preload='metadata';media.volume=.85;
let autoMood=true,localUrl='';
const poster=$('#poster'),words=$('#words'),sheet=$('#sheetlines'),dialog=$('#dialog');
const time=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
const feedback=message=>{$('#feedback').textContent=message};
const make=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el};
function chooseScene(index,inkIndex=0){
 scene=index;ink=inkIndex;const design=scenes[scene];poster.dataset.scene=design.key;poster.dataset.ink=ink;
 $('#object').src='/art/'+(design.key==='signal'?'noir':design.key)+'.webp';$('#plate').textContent=design.name.toUpperCase();
 [...$('#scenes').children].forEach((button,i)=>{button.setAttribute('aria-pressed',i===scene);button.querySelector('.indicator').textContent=i===scene?'✓':''});
 $('#inks').replaceChildren(...design.paper.map((color,i)=>{const button=make('button','swatch');button.style.background=color;button.title=button.ariaLabel=design.inks[i]+' ink';button.setAttribute('aria-pressed',i===ink);button.onclick=()=>{artMode(false);chooseScene(scene,i)};return button}));
 paintWords();
}
scenes.forEach((d,i)=>{
 const button=make('button','sceneBtn'),img=make('img','thumb');img.src='/art/'+(d.key==='signal'?'redshift':d.key)+'.webp';img.alt='';img.style.background=['#cbe940','#35202c','#4d1e22','#643d53','#4665dc'][i];
 button.append(img,make('span','name',d.name),make('span','indicator'));button.onclick=()=>{artMode(false);chooseScene(i)};$('#scenes').append(button);
});
function fitWords(){
 if(!words.clientWidth)return;
 const design=poster.dataset.scene,w=poster.clientWidth;
 const base=Math.min(w*(design==='chrome'?.137:design==='noir'?.097:.105),poster.clientHeight*.32);
 let font=base;words.style.fontSize=font+'px';
 for(let pass=0;pass<4;pass++){
  const rows=[...words.children];if(!rows.length)return;
  const widest=Math.max(...rows.map(el=>el.scrollWidth)),high=rows.reduce((a,el)=>a+el.offsetHeight,0);
  const ratio=Math.min(words.clientWidth/Math.max(1,widest),words.clientHeight/Math.max(1,high));
  if(ratio>=.997)break;font=Math.max(10,font*ratio*.985);words.style.fontSize=font+'px';
 }
}
function paintWords(){
 $('#cueMeter').textContent=song.cues.length?String(Math.max(1,lineIndex+1)).padStart(2,'0')+' / '+String(song.cues.length).padStart(2,'0'):'';
 let text=song.cues[lineIndex]?.text||song.message||(song.cues.length?'Instrumental intro':'Finding lyrics…');
 const tokens=text.trim().split(/\s+/),groups=[];
 const maxChars=Math.max(9,Math.ceil(text.length/(text.length>33?3:2)));
 let current=[];
 for(const token of tokens){if(current.length&&[...current,token].join(' ').length>maxChars&&groups.length<3){groups.push(current);current=[]}current.push(token)}
 if(current.length)groups.push(current);
 words.replaceChildren();let order=0;
 for(const [i,group] of groups.entries()){
  const row=make('span','wordrow'+(i===groups.length-1?' emphasis':''));group.forEach((t,j)=>{if(j)row.append(' ');const span=make('span','token',t);span.style.setProperty('--n',order++);row.append(span)});words.append(row);
 }
 poster.dataset.pose=String(Math.abs(lineIndex)%2);fitWords();words.classList.remove('anim');void words.offsetWidth;words.classList.add('anim');
}
function updatePosition(value,force=false){
 position=Math.max(0,Math.min(song.duration,Math.round(value)));
 $('#seek').value=position;$('#seek').style.setProperty('--fill',(song.duration?100*position/song.duration:0)+'%');$('#elapsed').textContent=time(position);
 const index=song.cues.findLastIndex(c=>c.at<=position);
 if(!force&&index===lineIndex)return;
 sheet.children[lineIndex]?.removeAttribute('aria-current');lineIndex=index;paintWords();
 const row=sheet.children[index];if(!row)return;
 row.setAttribute('aria-current','true');const dy=row.getBoundingClientRect().top-sheet.getBoundingClientRect().top;
 if(dy<0||dy+row.offsetHeight>sheet.clientHeight)sheet.scrollTop+=dy-12;
}
function hasAudio(){return !!videoClock||media.hasAttribute('src')}
function refreshControls(){
 const label=hasAudio()?(running?'Pause sound':'Play sound'):'Find recording';
 const b=$('#play');b.innerHTML=icon(hasAudio()?(running?'pause':'play'):'link');b.append(make('span','',label));b.ariaLabel=label;
 b.disabled=song.kind==='loading'&&!hasAudio();
 $('#animateOnly').hidden=hasAudio()||!song.cues.length;$('#animateOnly').textContent=running?'Pause lyric animation':'Animate lyrics';$('#volumeWrap').hidden=!hasAudio();
}
function setRunning(on){
 running=Boolean(on&&(hasAudio()||song.cues.length));cancelAnimationFrame(animation);lastTick=performance.now();
 if(!on&&!media.paused)media.pause();refreshControls();poster.classList.toggle('still',!running);
 if(running)animation=requestAnimationFrame(tick);
}
function tick(now){
 if(!running)return;updatePosition(videoClock?videoTime():hasAudio()?media.currentTime*1000:position+now-lastTick);lastTick=now;
 if(!hasAudio()&&position>=song.duration)setRunning(false);else animation=requestAnimationFrame(tick);
}
function jump(ms){
 if(videoClock)videoClock.seekTo(Math.max(0,ms/1000+Number($('#videoDelay').value||0)),true);
 else if(hasAudio()&&Number.isFinite(media.duration))media.currentTime=Math.min(media.duration,ms/1000);
 updatePosition(ms);
}
function clearAudio(){
 removeVideo();
 setRunning(false);media.removeAttribute('src');media.load();
 if(localUrl){URL.revokeObjectURL(localUrl);localUrl=''}
 $('#audioStatus').textContent='';$('#file').value='';
}
async function toggleSound(){
 if(videoClock){if(videoClock.getPlayerState()===1)videoClock.pauseVideo();else playVideoSound(videoClock);return}
 if(!hasAudio()){chooseVideo();return}
 if(!media.paused){setRunning(false);return}
 if(media.ended||(song.duration>0&&position>=song.duration))jump(0);
 try{await media.play()}catch(e){if(e.name!=='AbortError')$('#audioStatus').textContent='Press Play sound to start playback in this browser.'}
}
function artMode(auto){
 autoMood=auto;$('#autoArt').setAttribute('aria-pressed',String(auto));$('#autoArt').textContent=auto?'Auto mood':'Use auto mood';if(!auto)$('#moodNote').textContent='Manual art direction';
}
function autoScene(){
 if(!autoMood||song.kind==='loading')return;
 const [label,style,color,speed]=song.source===demo.source?['Night drive',5,0,55]:detectMood(song);chooseScene(style,color);
 $('#intensity').value=speed;setSpeed(speed);$('#moodNote').textContent=label+' · '+(song.source===demo.source?'Original art direction':label==='Track variation'?'No clear mood cues':song.features?'Track features + lyric cues':'Title + lyric cues');
}
function setSpeed(amount){
 poster.style.setProperty('--speed',String(50/Math.max(1,amount)));poster.classList.toggle('noMotion',amount===0);$('#intensity').setAttribute('aria-valuetext',amount+'%');
}
function renderSong(next,keepPlayback=false){
 if(!keepPlayback)clearAudio();song={...next};lineIndex=-2;
 if(song.kind==='demo'){media.src=song.source;$('#audioStatus').textContent=song.source===demo.source?'Original audio · Spoken vocal':'Original audio · Instrumental'}
 sheet.replaceChildren();sheet.scrollTop=0;
 $('#track').textContent=song.title;$('#artist').textContent=song.artist+(song.kind==='demo'?' · Original study':'');
 $('#citation').textContent=[song.title,song.artist].filter(Boolean).join(' / ');
 $('#timing').textContent=({demo:'Original study',timed:'Timed lyrics',plain:'Estimated timing',custom:'Custom scene',instrumental:'Instrumental',loading:'Loading',missing:'Lyrics unavailable'})[song.kind];
 $('#count').textContent=song.cues.length?song.cues.length+' lines':'';
 $('#provider').textContent=song.provider?'Lyrics via '+song.provider:song.record?'Lyrics via LRCLIB':song.kind==='demo'?'Words by Verseform':song.kind==='custom'?'Your lyric sheet':'';
 $('#listen').hidden=true;$('#listen').removeAttribute('href');
 $('#restart').hidden=song.kind==='demo';$('#end').textContent=time(song.duration);
 $('#seek').max=Math.max(1,song.duration);
 for(const selector of ['#seek','#prev','#next'])$(selector).disabled=!song.cues.length;
 for(const [i,cue] of song.cues.entries()){
  const b=make('button','line');b.append(make('span','timecode',song.kind==='plain'?String(i+1).padStart(2,'0'):time(cue.at)),make('span','',cue.text));b.onclick=()=>jump(cue.at);sheet.append(b);
 }
 if(!song.cues.length)sheet.append(make('p','empty',song.note||'Looking up this recording.'));
 updatePosition(keepPlayback&&hasAudio()?(videoClock?videoTime():media.currentTime*1000):song.cues[0]?.at||0,true);refreshControls();autoScene();
}
function timeline(record){
 const cues=[],offset=Number(record.timed?.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1]||0);
 for(const line of (record.timed||'').split(/\r?\n/)){
  const stamps=[...line.matchAll(/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)];
  const text=line.replace(/\[[^\]]*\]|<\d{1,3}:\d{2}(?:\.\d+)?>/g,'').trim();if(!text)continue;
  for(const m of stamps)cues.push({text,at:Math.max(0,(+m[1]*60 + +m[2])*1000+Number((m[3]||'').padEnd(3,'0'))-offset)});
 }
 cues.sort((a,b)=>a.at-b.at);
 if(cues.length){
  const merged=[];for(const cue of cues){const last=merged.at(-1);if(last?.at===cue.at){if(last.text!==cue.text)last.text+=' / '+cue.text}else merged.push(cue)}
  return {kind:'timed',cues:merged,duration:Math.max(Math.round(record.duration*1000)||0,merged.at(-1).at+2500)};
 }
 const lines=(record.plain||'').split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
 if(lines.length)return {kind:'plain',cues:lines.map((text,i)=>({text,at:i*4500})),duration:lines.length*4500};
 return {kind:record.instrumental?'instrumental':'missing',cues:[],duration:0,message:record.instrumental?'Instrumental.':'Lyrics unavailable.',note:record.instrumental?'This recording is listed as instrumental.':'The catalog has no lyric lines for this recording.'};
}
function showRecord(record,track,spotify,keepPlayback=false){
 const data=timeline(record);
 if(keepPlayback){
  const seconds=videoClock?videoClock.getDuration()-Number($('#videoDelay').value||0):media.duration;
  if(hasAudio()&&Number.isFinite(seconds)&&seconds>0){
   data.duration=Math.round(seconds*1000);
   if(data.kind==='plain')data.cues.forEach((cue,i)=>cue.at=Math.round(i*data.duration/data.cues.length));
  }
 }
 renderSong({...data,title:track?.title||record.title,artist:track?.artists?.join(', ')||record.artist,spotify,provider:record.provider,record:record.id},keepPlayback);
 feedback('');
 if(spotify){
  const generation=requestNumber;
  fetch('/api/features?id='+spotify,{signal:AbortSignal.timeout(16000)}).then(r=>r.ok?r.json():null).then(features=>{
   if(features&&generation===requestNumber&&song.spotify===spotify){song.features=features;autoScene()}
  }).catch(()=>{});
 }
}
function startRequest(){
 controller?.abort();controller=new AbortController();requestNumber++;return {number:requestNumber,signal:controller.signal};
}
async function api(path,ctx){
 const res=await fetch(path,{signal:AbortSignal.any([ctx.signal,AbortSignal.timeout(34000)])});
 if(!res.headers.get('content-type')?.includes('application/json')){
  throw Error('Music API unavailable (HTTP '+res.status+'). Please try again shortly.');
 }
 let data;
 try{data=await res.json()}catch{throw Error('The music service returned an invalid response. Please retry.')}
 if(!res.ok)throw new Error(data?.error||'The request failed. Try again.');
 return data;
}
function missing(title,artist,spotify,reason){
 renderSong({title,artist,spotify,kind:'missing',cues:[],duration:0,message:'Lyrics unavailable.',note:reason+' Search by song title and artist to choose a different listing.'});
}
async function findTrack(input,ctx){
 let id=parseTrack(input);if(!id){if(!isShort(input))throw Error('Use a Spotify song link, or type a song title and artist.');id=(await api('/api/resolve?url='+encodeURIComponent(input),ctx)).id}
 if(ctx.number!==requestNumber)return;
 renderSong({title:'Looking up song…',artist:'',kind:'loading',cues:[],duration:0});feedback('Identifying the track…');
 let track;
 try{
  track=await api('/api/track?id='+id,ctx);if(ctx.number!==requestNumber)return;
  renderSong({title:track.title,artist:track.artists.join(', '),spotify:id,kind:'loading',cues:[],duration:0});feedback('Finding lyrics for '+track.title+'…');
  const query=new URLSearchParams({title:track.title,duration:track.duration||0});track.artists.forEach(a=>query.append('artist',a));
  const result=await api('/api/lyrics?'+query,ctx);if(ctx.number===requestNumber)showRecord(result,track,id);
 }catch(error){if(ctx.number!==requestNumber)return;missing(track?.title||'Track lookup',track?.artists.join(', ')||'',id,error.message);if(track)$('#query').value=track.title+' '+track.artists[0];feedback(error.message)}
}
const modalBody=$('#dialogBody');
function showModal(title){modalBody.replaceChildren(make('h2','',title));modalBody.firstChild.id='dialogTitle';dialog.setAttribute('aria-labelledby','dialogTitle');if(!dialog.open)dialog.showModal()}
async function search(input,ctx){
 feedback('Searching the lyric catalog…');const rows=await api('/api/search?q='+encodeURIComponent(input),ctx);if(ctx.number!==requestNumber)return;
 if(!rows.length){feedback('No results. Try the title and artist without the album name.');return}
 feedback('');showModal('Choose a recording');
 for(const row of rows){
  const b=make('button','result');b.append(make('strong','',row.title),make('small','',[row.artist,row.album,time(row.duration*1000)].filter(Boolean).join(' · ')));
  b.onclick=async()=>{dialog.close();const next=startRequest();feedback('Loading lyrics…');try{const r=await api('/api/record?id='+row.id,next);if(next.number===requestNumber)showRecord(r,null,null)}catch(e){if(next.number===requestNumber)feedback(e.message)}};modalBody.append(b);
 }
}
$('#lookup').onsubmit=async e=>{
 e.preventDefault();const input=$('#query').value.trim();if(!input)return;const ctx=startRequest();
 try{
  if(parseTrack(input)||isShort(input)||/^https?:|spotify[.:]|open\.spotify/i.test(input))await findTrack(input,ctx);
  else await search(input,ctx);
 }catch(err){if(ctx.number===requestNumber)feedback(err.name==='TimeoutError'?'The catalog timed out. Please retry.':err.message)}
};
$('#play').onclick=toggleSound;
$('#animateOnly').onclick=()=>{if(position>=song.duration)jump(song.cues[0]?.at||0);setRunning(!running)};
$('#prev').onclick=()=>{if(song.cues.length)jump(song.cues[Math.max(0,lineIndex-1)].at)};
$('#next').onclick=()=>jump(song.cues[Math.min(song.cues.length-1,lineIndex+1)].at);
$('#seek').oninput=e=>jump(Number(e.target.value));
$('#volume').oninput=e=>{media.volume=Number(e.target.value);if(videoClock&&media.volume>0)videoClock.unMute();videoClock?.setVolume(media.volume*100)};
media.onplaying=()=>{if(!media.paused)setRunning(true)};
media.onpause=()=>{if(!videoClock&&media.paused)setRunning(false)};
media.onended=()=>{updatePosition(song.duration);setRunning(false);window.dispatchEvent(new Event('stageended'))};
media.onerror=()=>{if(media.hasAttribute('src')&&!videoClock){setRunning(false);$('#audioStatus').textContent='Audio playback failed.';window.dispatchEvent(new Event('sourcefailed'))}};
media.onloadedmetadata=()=>{
 if(!hasAudio()||!Number.isFinite(media.duration)||media.duration<=0)return;
 song.duration=Math.round(media.duration*1000);$('#end').textContent=time(song.duration);$('#seek').max=song.duration;$('#seek').disabled=false;
 if(song.kind==='plain'){
  song.cues=song.cues.map((cue,i)=>({...cue,at:Math.round(song.duration*i/song.cues.length)}));
  [...sheet.children].forEach((b,i)=>{b.onclick=()=>jump(song.cues[i].at)});$('#timing').textContent='Estimated timing';
 }
};
$('#localPick').onclick=()=>$('#file').click();
$('#file').onchange=()=>{
 const file=$('#file').files[0];if(!file)return;
 window.dispatchEvent(new CustomEvent('stagefile',{detail:file}));clearAudio();localUrl=URL.createObjectURL(file);media.src=localUrl;$('#audioStatus').textContent=file.name+' · Local audio';
 updatePosition(0,true);refreshControls();toggleSound();
};
$('#autoArt').onclick=()=>{artMode(!autoMood);autoScene()};
dialog.addEventListener('close',()=>{if(dialog.classList.contains('listening')){modalBody.replaceChildren();dialog.classList.remove('listening')}});
$('#restart').onclick=()=>{startRequest();feedback('');$('#query').value='';renderSong(demo)};
$('#guide').onclick=()=>{showModal('Studio guide');const content=make('div','guidecopy');content.innerHTML='<p><strong>Find your song.</strong> Paste a Spotify track link or search by title and artist. Verseform uses LRCLIB for the lyric sheet.</p><p><strong>Run the poster.</strong> Timed lyrics follow the recording’s published timestamps. Untimed lyrics use a reading pace. Select any line to jump to it.</p><p><strong>Listen on Spotify.</strong> Use Spotify player to hear the recording. For audio with animated lyrics, choose your own copy of the song. Your file stays on your device.</p><p><strong>Change the artwork.</strong> Auto mood picks a scene, ink and motion speed from track features and lyric cues. Select a scene to override it.</p>';modalBody.append(content)};
$('#edit').onclick=()=>{
 showModal('Edit lyric sheet');const note=make('p','','Enter one line per cue. Optional timestamps use [mm:ss.xx].'),area=make('textarea'),error=make('p'),apply=make('button','accent','Apply lyrics');
 area.ariaLabel='Scene lyrics';area.maxLength=60000;area.value=song.cues.map(c=>'['+time(c.at)+'.'+String(c.at%1000).padStart(3,'0')+'] '+c.text).join('\n');
 apply.onclick=()=>{const rows=area.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!rows.length||rows.length>500){error.textContent='Enter 1–500 lines.';return}
  let prev=-1;const cues=[];for(const row of rows){const m=row.match(/^\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]\s*(.+)$/);
   if(!m&&row.startsWith('[')){error.textContent='Use [minutes:seconds] before each timed line.';return}
   const at=m?(+m[1]*60+ +m[2])*1000+Number((m[3]||'').padEnd(3,'0')):prev<0?0:prev+4500;
   if(at<=prev){error.textContent='Each timestamp must follow the previous one.';return}cues.push({at,text:m?m[4]:row});prev=at}
  startRequest();feedback('');window.dispatchEvent(new CustomEvent('stageedit',{detail:{title:song.title,artist:song.artist,kind:'custom',cues,duration:Math.max(song.duration,prev+4500)}}));dialog.close();
 };error.setAttribute('role','status');modalBody.append(note,area,error,apply);
};
$('#close').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
const frame=$('#frame');
$('#expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(frame.classList.contains('expanded'))frame.classList.remove('expanded');else if(videoClock&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(frame.requestFullscreen)await frame.requestFullscreen();else frame.classList.add('expanded')}catch{frame.classList.toggle('expanded')}expandLabel()};
function expandLabel(){$('#expand').ariaLabel=document.fullscreenElement||frame.classList.contains('expanded')?'Exit expanded poster':'Expand poster'}
document.addEventListener('fullscreenchange',expandLabel);document.addEventListener('keydown',e=>{if(e.key==='Escape'){frame.classList.remove('expanded');expandLabel()}});
poster.onpointermove=e=>{if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=poster.getBoundingClientRect();poster.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*17+'px');poster.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*12+'px')};
poster.onpointerleave=()=>{poster.style.setProperty('--mx','0px');poster.style.setProperty('--my','0px')};
new ResizeObserver(fitWords).observe(poster);document.fonts.ready.then(fitWords);renderSong(demo);

$('#intensity').oninput=e=>{artMode(false);setSpeed(Number(e.target.value))};
