const builtInSongs=[
 {score:demo,title:demo.title,artist:demo.artist},
 {title:'Coffee',artist:'Josh Woodward',duration:174.4},
 {score:afterglow,title:afterglow.title,artist:afterglow.artist}
];
function studioLink(input){
 let url;
 try{url=new URL(input)}catch{return null}
 if(url.origin!==location.origin||url.username||url.password)return null;
 if(url.pathname==='/playlist/studio')return builtInSongs.map(item=>({...item}));
 if(url.pathname==='/song/coffee')return [{...builtInSongs[1]}];
 return null;
}
async function readAudioList(url,req){
 const response=await fetch(url,{signal:AbortSignal.any([req.signal,AbortSignal.timeout(12000)]),credentials:'omit'});
 if(!response.ok)throw Error('Unable to open this audio playlist.');
 const lines=(await response.text()).split(/\r?\n/);
 const rows=[];let label='';
 for(const raw of lines){
  const line=raw.trim();
  if(line.startsWith('#EXTINF:'))label=line.slice(line.indexOf(',')+1);
  if(!line||line.startsWith('#'))continue;
  const ref=parseMedia(new URL(line,response.url).href);
  if(ref?.type==='audio'){
   const name=label||decodeURIComponent(new URL(ref.url).pathname.split('/').pop()).replace(/\.[^.]+$/,'').replace(/_/g,' ');
   rows.push({...splitTitle(name),audio:{url:ref.url,direct:true}});
  }
  label='';
 }
 if(!rows.length)throw Error('Use an M3U playlist with direct HTTPS audio links.');
 return rows;
}
const studioQueue=builtInSongs.map(item=>({...item}));
let selected=0,customQueue=false;
function drawQueue(){
 const list=$('#queueRows');list.replaceChildren();
 studioQueue.forEach((row,i)=>{
  const b=make('button','queueRow');b.setAttribute('aria-current',String(i===selected));
  const label=make('span');label.append(make('strong','',row.title||(row.video?'YouTube recording':row.list?'YouTube playlist':'Spotify track')),make('small','',row.unavailable?'Playback unavailable':row.artist||row.id||row.video||''));
  b.append(make('span','qnum',i===selected?'●':String(i+1).padStart(2,'0')),label);b.onclick=()=>selectTrack(i,true);list.append(b);
 });
 $('#queueCount').textContent=studioQueue.length+(studioQueue.length===1?' song':' songs');
 $('#prevSong').disabled=selected<=0;$('#nextSong').disabled=selected>=studioQueue.length-1;
}
function useAudio(row){
 if(row.file){localUrl=URL.createObjectURL(row.file);media.src=localUrl;$('#audioStatus').textContent=row.file.name+' · Local audio'}
 else if(row.audio?.direct){media.src=row.audio.url;$('#audioStatus').textContent='Direct audio'}
 else if(row.audio){media.src=row.audio.url;const credit=make('a','','Recording and license');credit.href=row.audio.page;credit.target='_blank';credit.rel='noopener';$('#audioStatus').replaceChildren(row.artist+' · '+row.audio.license+(row.audio.transcoded?' · MP3 adaptation':'')+' · ',credit)}
 else if(!row.score){$('#audioStatus').textContent='Link a YouTube recording or attach audio to play these lyrics.'}
 refreshControls();
}
let selectionVersion=0;
let sheetRequest=0;
// Pin verified recording identities for ambiguous label uploads. The text is fetched live.
const videoSheets={
 DK_UsATwoxI:{title:'Nazm Nazm',artist:'Arko',alternateVideo:"9-C8o392SRw",recordId:33194494},
 F_Kflq6ZFp0:{title:'Kaley Sheshe',artist:'Addy Nagar',alternateVideo:"kZJGg3H76zA",recordId:7107533},
 Fqr8ahO7M1c:{title:'Busy',artist:'Parmish Verma, Sultaan',alternateVideo:"XEOUSm_GsLU",recordId:36929632},
 Umqb9KENgmk:{title:'Tum Hi Ho',artist:'Arijit Singh, Mithoon'},
 '3pz_bHeZLkg':{title:'Apna Bana Le',artist:'Sachin-Jigar, Arijit Singh'},
 g6fnFALEseI:{title:'Kesariya',artist:'Pritam, Arijit Singh'}
};
function splitTitle(title,channel=''){
 const chunks=title.replace(/[\u200e\u200f\u202a-\u202e]/g,'').split(/\s*\|\s*/);
 const first=chunks.shift();
 const quoted=first.match(/^["“]([^"”]+)["”]/);
 const clean=quoted?.[1]||lyricTitle(first.replace(/\s*[(\[][^)\]]*(?:official|lyrics?|visualizer|audio|video|hd|4k)[^)\]]*[)\]]/ig,''))
  .replace(/\s+(?:official (?:music )?video|lyrical video|full video song|official audio|lyrics video)$/i,'').trim();
 const parts=clean.split(/\s+[-–—]\s+/);
 const author=channel.replace(/(?: - Topic|VEVO)$/i,'').trim();
 const label=/^(?:t[- ]?series|sonymusicindia|zeemusiccompany|yrf|saregamamusic|tipsofficial|tipsmusic|speedrecords|desimusicfactory|atlanticrecords)$/i.test(author.replace(/\s/g,''));
 if(parts.length>1){
  const right=parts.slice(1).join(' - ');
  const artistLast=lyricKey(right)===lyricKey(author)||label||/\bofficial (?:music )?video\b.*\s[-–—]\s/i.test(first);
  const artist=artistLast?right:parts[0],name=artistLast?parts[0]:right;
  return {title:name.trim(),artist:artist.trim(),alternate:{title:artist,artist:name}};
 }
 const credits=chunks.reverse().filter(c=>!/(?:official|music video|lyrical|full song|lyrics)/i.test(c));
 const artists=lyricCredits([label?'':author,...credits.slice(0,4)].filter(Boolean)).filter(x=>x.length<=120).slice(0,10);
 return {title:clean.replace(/\s*:\s*(?:full|official|lyrical|video).*$/i,''),artist:artists[0]||'',artists};
}
async function browserSearch(fields){
 const response=await fetch('https://lrclib.net/api/search?'+new URLSearchParams(fields),{signal:AbortSignal.timeout(6500)});
 if(!response.ok)throw Error('Lyrics service is temporarily unavailable.');
 return response.json();
}
function sheetKey(row){
 return 'verseform.sheet.'+(row.id||row.originalVideo||row.recordId||[row.title,row.artist,row.duration].join('|'));
}
function rememberedSheet(row){
 try{return localStorage.getItem(sheetKey(row))}catch{return null}
}
async function fetchSheet(id,req){
 if(!/^\d{1,14}$/.test(id))throw Error('Invalid lyric record.');
 try{return await api('/api/record?id='+id,req)}
 catch(error){
  if(req.signal.aborted)throw error;
  const response=await fetch('https://lrclib.net/api/get/'+id,{signal:AbortSignal.any([req.signal,AbortSignal.timeout(7000)]),credentials:'omit'});
  if(!response.ok)throw error;
  return lyricRecord(await response.json());
 }
}
async function chooseSheet(row,req){
 const artists=row.artists?.length?row.artists:lyricCredits([row.artist||'']);
 const track={title:row.title,artists,duration:row.duration||0};
 const saved=rememberedSheet(row);
 if(saved&&/^\d+$/.test(saved)){
  const prior=await fetchSheet(saved,req).catch(()=>null);
  if(prior?.timed||prior?.plain)return prior;
 }
 let selectedRecord=null;
 if(row.recordId){
  selectedRecord=await fetchSheet(row.recordId,req).catch(()=>null);
  if(selectedRecord?.timed)return selectedRecord;
 }
 const params=new URLSearchParams({title:track.title,duration:track.duration});
 artists.forEach(a=>params.append('artist',a));
 let found,reason;
 if(artists.length){
  try{found=await api('/api/lyrics?'+params,req)}
  catch(err){reason=err}
  if(found?.timed||found?.instrumental)return found;
  if(req.signal.aborted)return;
  if(!found&&!/No matching|busy/i.test(reason?.message||'')){
   try{found=await lookupSheets(track,browserSearch)}catch{}
  }
 }
 if(!found&&!selectedRecord&&row.alternate&&row.originalVideo){
  const alt=row.alternate;
  const query=new URLSearchParams({title:alt.title,artist:alt.artist});
  const match=await api('/api/lyrics?'+query,req).catch(()=>null);
  if(match?.timed||match?.plain){
   Object.assign(row,alt);row.artists=[alt.artist];drawQueue();return match;
  }
 }
 if(!found&&!selectedRecord&&(!artists.length||row.originalVideo)){
  const hits=await api('/api/search?q='+encodeURIComponent(lyricTitle(row.title)),req);
  const exact=hits.filter(h=>lyricKey(lyricTitle(h.title))===lyricKey(lyricTitle(row.title)));
  const seconds=videoClock?.getDuration()||row.duration;
  const plausible=exact.filter(h=>!seconds||Math.abs(h.duration-seconds)<=5);
  if(plausible.length&&new Set(plausible.map(h=>lyricKey(h.artist))).size===1&&(!artists.length||seconds)){
   return fetchSheet(plausible[0].id,req);
  }
  if(exact.length)throw Error('Several recordings are possible. Pick the artist and version with Find lyrics.');
 }
 if(found||selectedRecord)return found||selectedRecord;
 throw reason||Error('No matching lyrics found for this recording.');
}
async function loadSheet(row,req,version){
 const request=++sheetRequest;
 const valid=()=>request===sheetRequest&&version===selectionVersion&&!req.signal.aborted;
 try{
  const record=row.record||await chooseSheet(row,req);
  if(!valid())return;
  row.record=record;
  if(!row.artist||row.artists?.length>1&&row.originalVideo){row.artist=record.artist;drawQueue()}
  showRecord(record,{title:row.title,artists:[row.artist]},row.id||null,true);
 }catch(err){
  if(!valid())return;
  const note=err.name==='TimeoutError'?'Lyrics lookup timed out. Try again.':err.message;
  renderSong({...song,kind:'missing',message:row.title,cues:[],note},true);
  const retry=make('button','soft','Retry lyrics');
  retry.onclick=()=>{retry.disabled=true;retry.textContent='Looking up lyrics…';loadSheet(row,req,version)};
  sheet.append(retry);
 }
}
$('#matchSheet').onclick=()=>{
 const row=studioQueue[selected],version=selectionVersion;
 showModal('Find lyrics for this song');
 const input=make('input','setupInput'),button=make('button','accent','Search'),results=make('div');
 input.ariaLabel='Song and artist';input.value=lyricTitle(row.title||'');
 const find=async()=>{
  const query=input.value.trim();if(query.length<2)return;
  button.disabled=true;results.textContent='Looking for recordings…';
  try{
   const hits=await api('/api/search?q='+encodeURIComponent(query),{signal:AbortSignal.timeout(16000)});
   results.textContent=hits.length?'':'No matches. Try the song title without the film or album name.';
   for(const hit of hits){
    const entry=make('button','result');
    entry.append(make('strong','',hit.title+' · '+hit.artist),make('small','',[hit.timed?'Timed':'Plain',time(hit.duration*1000),hit.album].filter(Boolean).join(' · ')));
    entry.onclick=async()=>{
     const request=++sheetRequest;
     try{
      const record=await fetchSheet(hit.id,{signal:AbortSignal.timeout(16000)});
      if(request!==sheetRequest||version!==selectionVersion||!dialog.open||!entry.isConnected)return;
      try{localStorage.setItem(sheetKey(row),String(hit.id))}catch{}
      row.record=record;
      if(row.score&&!row.score.source)delete row.score;
      showRecord(record,{title:row.title||hit.title,artists:[row.artist||hit.artist]},row.id||null,true);
      dialog.close();
     }catch(err){entry.textContent=err.message+' Click to retry.'}
    };
    const play=make('button','soft','Play with YouTube');
   play.onclick=()=>playSearchHit(hit);
   results.append(entry,play);
   }
  }catch(err){results.textContent=err.message}
  finally{button.disabled=false}
 };
 button.onclick=find;input.onkeydown=e=>{if(e.key==='Enter'&&!button.disabled)find()};
 modalBody.append(input,button,results);input.focus();find();
};
function playSearchHit(hit){
 dialog.close();
 importTracks([{title:hit.title,artist:hit.artist,recordId:hit.id,duration:hit.duration,searchVideo:true}]);
}
function sourceUnavailable(row){
 if(studioQueue[selected]!==row)return;
 row.unavailable=true;drawQueue();refreshControls();
 $('#audioStatus').textContent=row.originalVideo?'YouTube could not play this recording here. Link another version or attach audio.':'No playable recording matched. Link a recording or attach audio.';
 if(row.choices?.length){
  const choose=make('button','soft','Choose a YouTube match');
  choose.onclick=chooseVideo;
  $('#audioStatus').replaceChildren('Choose another version of this song. ',choose);
 }
 if(row.continuous&&selected+1<studioQueue.length){selectTrack(selected+1,true,true);return}
 if(row.id&&!row.choices?.length){
  $('#audioStatus').textContent=row.title?'No automatic YouTube match. Use Find YouTube recording to choose a version.':'Could not identify this Spotify song. Search by title and artist.';
 }
}
async function nextRecording(row,play){
 if(row.originalVideo&&row.title&&row.artist&&!row.candidates&&studioQueue[selected]===row){
  if(row.alternateVideo&&row.alternateVideo!==row.originalVideo){
   row.candidates=[];
   row.video=row.alternateVideo;
   return connectVideo(row.video,row,play);
  }
  const token=videoRequest;
  $('#audioStatus').textContent='Checking for another recording…';
  const query=new URLSearchParams({title:row.title,artist:row.artist});
  const result=await api('/api/video?'+query,{signal:AbortSignal.timeout(12000)}).catch(()=>null);
  if(token!==videoRequest||row.file||studioQueue[selected]!==row)return;
  row.candidates=(result?.videos||[]).map(v=>v.id).filter(id=>id!==row.originalVideo);
 }

 if(studioQueue[selected]!==row)return;
 const id=row.candidates?.shift();
 if(!id){sourceUnavailable(row);return}
 row.video=id;connectVideo(id,row,play);
}
function prepareNextVideo(){
 const next=studioQueue[selected+1];
 if(!next?.id||!next.title||!next.artist||next.video||next.file||next.pendingVideo)return;
 const params=new URLSearchParams({title:next.title,artist:next.artist,duration:next.duration||0});
 next.pendingVideo=api('/api/video?'+params,{signal:AbortSignal.timeout(20000)}).catch(()=>null);
}
async function selectTrack(i,play=false,continuous=false){
 const row=studioQueue[i];if(!row)return;
 const version=++selectionVersion,req=startRequest();
 const current=()=>version===selectionVersion&&!req.signal.aborted;
 selected=i;if(row.originalVideo&&!row.video)delete row.candidates;row.continuous=continuous;if(!row.video&&row.originalVideo&&!row.file)row.video=row.originalVideo;row.unavailable=false;drawQueue();feedback('');
 if(row.score){
  renderSong(row.score);
  if(row.video&&!row.file){await connectVideo(row.video,row,play);return}
  if(row.file||row.audio)useAudio(row);
  else if(row.score.source&&!hasAudio()){media.src=row.score.source;refreshControls()}
  if(play&&hasAudio())await toggleSound();return;
 }
 renderSong({title:row.title||'Finding recording…',artist:row.artist||'',kind:'loading',cues:[],duration:0,message:row.title||'Finding recording…'});
 try{
  if(row.list){connectVideo(null,row,play);return}
  if(row.video&&Object.hasOwn(videoSheets,row.video)&&!row.recordId)Object.assign(row,videoSheets[row.video]);
  if(row.video&&!row.title){
   connectVideo(row.video,row,play);
   const info=await api('/api/video-info?id='+row.video,req).catch(()=>null);
   if(!current()||row.title)return;
   if(info)Object.assign(row,splitTitle(info.title,info.artist));
   else{
    renderSong({...song,kind:'missing',message:'Song details unavailable',note:'The video did not supply a title. Choose Find lyrics to search by artist and song.'},true);
    return;
   }
  }else if(row.id&&!row.artist){
   const info=await api('/api/track?id='+row.id,req);if(!current())return;
   Object.assign(row,{title:info.title,artist:info.artists.join(', '),artists:info.artists,duration:info.duration});
  }
  drawQueue();
  renderSong({title:row.title,artist:row.artist,kind:'loading',cues:[],duration:1000*(row.duration||0),message:row.title},true);
  loadSheet(row,req,version);
  if(row.file||row.audio){useAudio(row);if(play)await toggleSound();return}
  if(row.unavailable)return;
  if(row.video){if($('#videoPanel').hidden&&!row.unavailable)connectVideo(row.video,row,play);return}
  $('#audioStatus').textContent='Searching YouTube for '+row.title+'…';
  const params=new URLSearchParams({title:row.title,artist:row.artist,duration:row.duration||0});
  const token=videoRequest;
  const stillWaiting=()=>current()&&token===videoRequest&&!row.video&&!row.file;
  const prepared=row.pendingVideo;
  delete row.pendingVideo;
  const videos=(async()=>await prepared||(current()?api('/api/video?'+params,req).catch(()=>null):null))();
  const open=(!row.id&&!row.searchVideo)?api('/api/stage-audio?'+params,req).catch(()=>null):null;
  if(open){
   const audio=await open;
   if(!stillWaiting())return;
   if(audio?.url){
    row.audio=audio;useAudio(row);
    videos.then(data=>{row.candidates=(data?.videos||[]).map(v=>v.id);row.choices=data?.choices||[]});
    if(play)await toggleSound();return;
   }
  }
  const result=await videos;
  if(!stillWaiting())return;
  row.choices=result?.choices||[];
  row.candidates=(result?.videos||[]).map(v=>v.id).slice(0,3);
  if(row.candidates.length){nextRecording(row,play);return}
  if((row.id||row.searchVideo)&&row.choices.length){
   sourceUnavailable(row);
   if(current()&&!dialog.open)chooseVideo();
   return;
  }
  if(row.id||open){sourceUnavailable(row);return}
  const match=await api('/api/stage-audio?'+params,req).catch(()=>null);
  if(!stillWaiting())return;
  if(match?.url){row.audio=match;useAudio(row);if(play)await toggleSound()}
  else sourceUnavailable(row);
 }catch(e){if(current()){missing(row.title||'Track unavailable',row.artist||'',row.id,e.message);feedback(e.message);sourceUnavailable(row)}}
}
function videoMetadata(row,data){
 if(!data?.title||row.title||studioQueue[selected]!==row)return;
 Object.assign(row,splitTitle(data.title,data.author||''));drawQueue();
 const req={signal:controller.signal,number:requestNumber};
 loadSheet(row,req,selectionVersion);
}
function importVideoPlaylist(ids,row){
 if(!ids.length||studioQueue[selected]!==row||!row.list)return;
 const rows=ids.map(video=>({video,originalVideo:video,artist:''}));
 Object.assign(row,{video:ids[0],originalVideo:ids[0],list:null});
 studioQueue.splice(selected+1,0,...rows.slice(1));drawQueue();
}
window.addEventListener('sourcefailed',()=>{
 const row=studioQueue[selected];if(!row.audio||row.file)return;
 const direct=row.audio.direct;row.audio=null;clearAudio();if(direct)sourceUnavailable(row);else if(row.candidates)nextRecording(row,true);
});
function importTracks(rows,replace=false,playlist=null){
 if(!rows.length)return;
 if(!customQueue||replace){studioQueue.length=0;customQueue=true}
 if(replace||playlist){
  const info=$('#playlistInfo');
  info.replaceChildren();info.hidden=!playlist;
  if(playlist){
   info.append(make('span','',playlist.name+' · '+rows.length+' tracks · YouTube'));
   if(playlist.possiblyPartial){
    const more=make('button','soft','Import full list');
    more.onclick=()=>playlistOptions(playlist.id);
    info.append(make('small','','Spotify may have shared only part of this playlist.'),more);
   }
  }
 }
 const first=studioQueue.length;studioQueue.push(...rows);selectTrack(first,true,Boolean(playlist));
 let cursor=1;
 async function fetchNames(){
  while(cursor<rows.length){
   const row=rows[cursor++];if(!studioQueue.includes(row))return;
   if(row.title||!row.id)continue;
   try{
    const r=await fetch('/api/track?id='+row.id,{signal:AbortSignal.timeout(28000)});if(!r.ok)continue;
    const meta=await r.json();Object.assign(row,{title:meta.title,artist:meta.artists.join(', '),artists:meta.artists,duration:meta.duration});drawQueue();
   }catch{}
  }
 }
 for(let i=0;i<2;i++)fetchNames();
}
function queueLinks(value){
 const refs=value.replace(/\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g,'$1').trim().split(/\s+/).map(parseMedia);
 if(refs.some(ref=>!ref||!['track','video'].includes(ref.type)))return [];
 return refs.map(ref=>ref.type==='track'?ref:{video:ref.id,originalVideo:ref.id,artist:'',...(videoSheets[ref.id]||{})});
}
$('#query').addEventListener('paste',e=>{
 const rows=queueLinks(e.clipboardData?.getData('text')||'');
 if(rows.length<2)return;
 e.preventDefault();$('#query').value='';importTracks(rows);
});
function copiedTracks(replace=false){
 showModal('Add tracks in order');
 modalBody.append(make('p','','Paste YouTube and Spotify song links together, one per line.'));
 const input=make('textarea');input.ariaLabel='Track links';input.placeholder='One YouTube or Spotify song link per line';
 const submit=make('button','accent','Add to queue'),note=make('p');
 submit.onclick=()=>{const links=queueLinks(input.value);if(!links.length){note.textContent='Use individual YouTube or Spotify song links.';return}
 dialog.close();importTracks(links,replace===true,replace===true?{name:'Imported playlist'}:null)};
 modalBody.append(input,submit,note);input.focus();
}
async function playlistImport(id,req){
 feedback('Reading Spotify playlist for YouTube playback…');
 try{
  const data=await api('/api/playlist?id='+id,req);
  if(req.number!==requestNumber)return;
  if(data.tracks?.length){
   importTracks(data.tracks,true,{id,name:data.name||'Spotify playlist',possiblyPartial:data.possiblyPartial});
   return;
  }
 }catch{if(req.number!==requestNumber)return}
 feedback('');playlistOptions(id);
}
async function playlistOptions(id){
 showModal('Import playlist for YouTube');
 modalBody.append(make('p','','For a private or incomplete playlist, paste the song links from Spotify desktop or authorize access to your playlist. Each song will play through YouTube.'));
 const paste=make('button','accent','Paste track list');paste.onclick=()=>copiedTracks(true);modalBody.append(paste);
 const d=make('details');d.append(make('summary','','Connect a Spotify app'));
 const input=make('input','setupInput');input.placeholder='Spotify public client ID';input.ariaLabel=input.placeholder;
 const auth=make('button','soft','Authorize playlist import'),error=make('p');
 auth.onclick=()=>beginSpotifyImport(input.value.trim(),id).catch(e=>error.textContent=e.message);
 d.append(make('p','','Registered redirect URI: '+redirectUri),input,auth,error);modalBody.append(d);
 try{const {clientId}=await (await fetch('/api/spotify-client')).json();if(clientId){input.value=clientId;d.open=true}}catch{}
}
$('#lookup').onsubmit=async e=>{
 e.preventDefault();const input=$('#query').value.trim();if(!input)return;
 const req=startRequest();feedback('');
 try{
  const rowsFromLinks=queueLinks(input);if(rowsFromLinks.length){importTracks(rowsFromLinks);return}
  const local=studioLink(input);
  if(local){importTracks(local,true);return}
  const url=spotifyUrl(input);
  if(url&&/\.m3u$/i.test(url.pathname)){
   const rows=await readAudioList(url.href,req);
   if(req.number===requestNumber)importTracks(rows,true);return;
  }
  let ref=parseMedia(input);if(!ref&&isShort(input))ref=await api('/api/resolve?url='+encodeURIComponent(input),req);
  if(req.number!==requestNumber)return;
  if(ref?.type==='video'){importTracks([{video:ref.id,originalVideo:ref.id,artist:''}]);return}
  if(ref?.type==='videoPlaylist'){importTracks([{list:ref.id,artist:''}],true);return}
  if(ref?.type==='audio'){
   const file=decodeURIComponent(new URL(ref.url).pathname.split('/').pop()).replace(/\.[^.]+$/,'').replace(/_/g,' ');
   importTracks([{...splitTitle(file),audio:{url:ref.url,direct:true}}]);return
  }
  if(ref?.type==='playlist'){await playlistImport(ref.id,req);return}
  if(ref?.type==='track'){importTracks([ref]);return}
  if(ref||/^https?:|^spotify:/i.test(input))throw Error('Enter a Spotify or YouTube link, direct audio URL, M3U playlist, or song title.');
  feedback('Searching songs and lyrics…');const rows=await api('/api/search?q='+encodeURIComponent(input),req);if(req.number!==requestNumber)return;
  if(!rows.length){feedback('No recordings found. Try another title or artist.');return}
  feedback('');showModal('Choose a song');modalBody.append(make('p','','Select a song to find its YouTube recording and load the lyrics together.'));for(const r of rows){const b=make('button','result');b.append(make('strong','',r.title),make('small','',[r.artist,r.album,time(1000*r.duration),r.timed?'Timed lyrics':'Estimated timing'].filter(Boolean).join(' · ')));b.onclick=()=>playSearchHit(r);modalBody.append(b)}
 }catch(err){if(req.number===requestNumber)feedback(err.message)}
};
window.addEventListener('stagefile',e=>{if(studioQueue[selected]){studioQueue[selected].file=e.detail;studioQueue[selected].video=null;studioQueue[selected].unavailable=false;drawQueue()}});
window.addEventListener('stageended',()=>{if(selected+1<studioQueue.length)selectTrack(selected+1,true,true)});
window.addEventListener('stageedit',e=>{
 const row=studioQueue[selected];if(!row)return;
 sheetRequest++;
 const oldSource=row.score?.source;
 row.score={...e.detail,source:oldSource};renderSong(row.score,true);
});
$('#prevSong').onclick=()=>selectTrack(selected-1,true);$('#nextSong').onclick=()=>selectTrack(selected+1,true);
$('#pasteTracks').onclick=copiedTracks;$('#restart').onclick=()=>{const i=studioQueue.findIndex(r=>r.score===demo);if(i>=0)selectTrack(i,true);else importTracks([{score:demo,title:demo.title,artist:demo.artist}])};
$('#guide').onclick=()=>{showModal('Playing the lyric stage');modalBody.append(make('p','','Press Play sound for a studio original. Tap a lyric line to seek, or expand the stage for fullscreen.'),make('p','','Paste a YouTube song or playlist, Spotify link, or direct audio URL. For audio files, use an Artist - Title filename to find lyrics. Spotify links supply song details only. Verseform finds a YouTube recording for each track and follows its playback time. You can also link one yourself or attach audio. Untimed lyrics use estimated cues.'),make('p','','Add songs or import playlist tracks to build a queue. When a recording ends, the next song loads. If playback pauses, press Play sound.'))};
$('#videoPick').onclick=chooseVideo;$('#videoDelay').onchange=e=>{const delay=Math.max(-300,Math.min(300,Number(e.target.value)||0));e.target.value=delay;const row=studioQueue[selected];if(row.video)try{localStorage.setItem('verseform.delay.'+row.video,String(delay))}catch{}
 if(videoClock){syncVideoDuration();updatePosition(videoTime())}};
function linkedQueue(hash){
 if(!hash.startsWith('#queue='))return null;
 const ids=hash.slice(7).split(',');
 if(ids.length>100||ids.some(id=>!/^[-\w]{11}$/.test(id)))return null;
 return queueLinks(ids.map(id=>'https://youtu.be/'+id).join(' '));
}
const opened=linkedQueue(location.hash)||studioLink(location.href);
if(opened)importTracks(opened,true);
drawQueue();finishSpotifyImport().then(rows=>{if(rows)importTracks(rows,true,{name:'Spotify playlist'})}).catch(e=>feedback(e.message));
