const starterQueue=[
 {type:'video',id:'o6ytLPKscrU',title:'Blinding Lights',artist:'The Weeknd'},
 {type:'video',id:'g6fnFALEseI',title:'Kesariya',artist:'Pritam, Arijit Singh'},
 {type:'video',id:'XqN2qFvY64U',title:'Anti-Hero',artist:'Taylor Swift'},
 {type:'video',id:'_dK2tDK9grQ',title:'Shape of You',artist:'Ed Sheeran'}
];
let queue=starterQueue.map(x=>({...x})),at=0,roomVisible=true,epoch=0,activeScope=null,yt=null,ytLoader=null;
let inPlaylist=null,sessionHasQueue=false;
const roomStatus=text=>{$('#watchStatus').textContent=text};
const action=(label,handler)=>{const b=make('button','',label);b.onclick=handler;$('#roomActions').append(b)};
function redrawQueue(){
 $('#queueCount').textContent=inPlaylist?'Playlist':queue.length+' songs';
 const rows=$('#queueRows');rows.replaceChildren();
 if(inPlaylist){rows.append(make('p','empty','Browse and select songs in the embedded playlist.'));return}
 queue.forEach((item,i)=>{
  const b=make('button','queueRow');b.setAttribute('aria-current',String(at===i));
  const desc=make('span');desc.append(make('strong','',item.title||(item.type==='video'?'Linked lyric video':'Spotify track')),make('small','',item.note||item.artist||item.id));
  b.append(make('span','qnum',i===at?'▶':String(i+1).padStart(2,'0')),desc);b.onclick=()=>selectSong(i,true,false);rows.append(b);
 });
 $('#backSong').disabled=at<1;$('#forwardSong').disabled=at>=queue.length-1;
}
function clearScreen(){
 ++epoch;activeScope?.abort();activeScope=new AbortController();
 if(yt){try{yt.destroy()}catch{}yt=null}
 $('#screen').replaceChildren();$('#screen').classList.remove('spotify-screen');$('#roomActions').replaceChildren();roomStatus('');
 return epoch;
}
function current(n){return n===epoch&&roomVisible}
function notice(title,body){
 const el=make('div','notice');el.append(make('strong','',title),make('p','',body));$('#screen').replaceChildren(el);
}
function ytAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(ytLoader)return ytLoader;
 ytLoader=new Promise((resolve,reject)=>{
  const s=document.createElement('script');let timer;
  const fail=()=>{clearTimeout(timer);s.remove();ytLoader=null;reject(Error('YouTube controls did not load.'))};
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT)};
  s.src='https://www.youtube.com/iframe_api';s.onerror=fail;timer=setTimeout(fail,18000);document.head.append(s);
 });return ytLoader;
}
function iframe(src,title){
 const f=make('iframe');f.title=title;f.referrerPolicy='strict-origin-when-cross-origin';
 f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write';f.allowFullscreen=true;f.src=src;$('#screen').replaceChildren(f);return f;
}
function showCover(item,vid,n){
 const cover=make('button','video-cover');
 cover.setAttribute('aria-label','Play '+(item.title||'lyric video'));
 const art=make('img');art.alt='';art.src='https://i.ytimg.com/vi/'+vid+'/maxresdefault.jpg';
 art.onerror=()=>art.remove();
 const words=make('span','cover-copy');words.append(make('small','','VERSEFORM   /   LISTENING ROOM'),make('strong','',item.title||'Lyric video'),make('span','cover-play','▶   Play lyric video'));
 cover.append(art,words);cover.onclick=()=>showVideo(vid,n,true);$('#screen').replaceChildren(cover);
}
function showVideo(id,n,play,isList=false,continuous=false){
 const params=new URLSearchParams({playsinline:'1',enablejsapi:'1',origin:location.origin,autoplay:play?'1':'0',rel:'0'});
 if(isList){params.set('listType','playlist');params.set('list',id)}
 const f=iframe('https://www.youtube.com/embed/'+(isList?'videoseries':id)+'?'+params,isList?'YouTube playlist':'Lyric video player');
 f.id='verseform-video';$('#sourceName').textContent='YouTube';roomStatus('Press Play in the video if your browser pauses playback.');
 ytAPI().then(Y=>{
  if(!current(n))return;
  yt=new Y.Player(f,{events:{
   onStateChange:e=>{if(!current(n))return;if(e.data===1)roomStatus('');if(!isList&&e.data===0){if(at+1<queue.length)selectSong(at+1,true,true);else roomStatus('End of queue. Choose a song to listen again.');}},
   onAutoplayBlocked:()=>{if(current(n))roomStatus('Press Play in the video to start listening.')},
   onError:e=>{if(!current(n))return;roomStatus('YouTube could not play this video here ('+e.data+'). Choose another song or link a different lyric video.');if(!isList){queue[at].note='Video unavailable in this player';redrawQueue();if(continuous&&at+1<queue.length)selectSong(at+1,true,true);else action('Link another lyric video',()=>videoDialog(true));}}
  }});
 }).catch(()=>{if(current(n))roomStatus('Use the video controls to play, and Next song to continue.')});
}
function setMode(watch){
 roomVisible=watch;$('#listeningRoom').hidden=!watch;$('#studioWork').hidden=watch;
 $('#watchTab').setAttribute('aria-pressed',String(watch));$('#studioTab').setAttribute('aria-pressed',String(!watch));
 $('#inputLabel').textContent=watch?'Song or playlist':'Find a song';$('#submit').textContent=watch?'Load':'Find lyrics';
 $('#query').placeholder=watch?'Paste a Spotify song or playlist link':'Paste a song link or search title + artist';
 $('#tagline').textContent=watch?'Play songs with their official lyric videos.':'Turn a song into a moving poster.';
 if(watch)setRunning(false);else clearScreen();
}
async function getRoomJson(path,signal){
 const r=await fetch(path,{signal:AbortSignal.any([signal,AbortSignal.timeout(32000)])});
 const d=await r.json();if(!r.ok)throw Error(d.error||'The music catalog is unavailable.');return d;
}
function openStudio(item){
 setMode(false);if(item?.type==='track'){$('#query').value='https://open.spotify.com/track/'+item.id;findTrack($('#query').value,startRequest())}
}
async function selectSong(index,play=false,skipMissing=false){
 if(!queue[index])return;
 inPlaylist=null;setMode(true);const n=clearScreen();at=index;const item=queue[index];redrawQueue();
 const title=()=>{
  $('#nowTitle').textContent=item.title||(item.type==='video'?'Linked lyric video':'Loading song…');$('#nowArtist').textContent=item.artist||'';
  const [,style,color]=detectMood({title:item.title||'',artist:item.artist||'',features:item.features,cues:[]});
  $('#listeningRoom').style.setProperty('--room-ink',scenes[style].paper[color]);
  $('#listeningRoom').style.setProperty('--room-art',"url('/art/"+scenes[style].key+".webp')");
 };
 title();$('#sourceName').textContent='Lyric video';const sig=activeScope.signal;
 try{
  if(item.type==='track'&&!item.features){
   getRoomJson('/api/features?id='+item.id,sig).then(features=>{if(features&&current(n)){item.features=features;title()}}).catch(()=>{});
  }
  if(item.type==='track'&&!item.artist){
   notice('Finding your song','Looking up the recording.');const meta=await getRoomJson('/api/track?id='+item.id,sig);if(!current(n))return;
   item.title=meta.title;item.artist=meta.artists.join(', ');title();redrawQueue();
  }
  if(item.type==='video'&&!item.title){
   getRoomJson('/api/video-info?id='+item.id,sig).then(v=>{if(current(n)){Object.assign(item,v);title();redrawQueue()}}).catch(()=>{});
  }
  let vid=item.videoId||(item.type==='video'?item.id:null);
  if(!vid){
   notice('Finding a lyric video',item.title);const data=await getRoomJson('/api/video?'+new URLSearchParams({title:item.title,artist:item.artist}),sig);if(!current(n))return;
   vid=data.video?.id;if(vid)item.videoId=vid;
  }
  if(!vid){
   item.note='No matched lyric video';redrawQueue();
   if(skipMissing&&at+1<queue.length){return selectSong(at+1,true,true)}
   notice('No matched lyric video',item.title+' · '+item.artist);
   roomStatus('Link the artist’s lyric video to play this recording with words, or listen to the audio here.');
   action('Link lyric video',()=>videoDialog(true));
   if(item.type==='track')action('Play Spotify audio',()=>{clearScreen();$('#sourceName').textContent='Spotify audio';$('#screen').classList.add('spotify-screen');iframe('https://open.spotify.com/embed/track/'+item.id+'?theme=0','Spotify audio');roomStatus('Spotify audio playback. This player does not include synchronized words.');action('Back to lyric videos',()=>selectSong(at,false,false))});
  }else{
   item.note='';redrawQueue();if(play)showVideo(vid,n,true,false,skipMissing);else showCover(item,vid,n);
  }
  if(item.type==='track')action('Open poster studio',()=>openStudio(item));
 }catch(e){if(current(n)){item.note='Song lookup unavailable';redrawQueue();if(skipMissing&&at+1<queue.length)return selectSong(at+1,true,true);notice('Could not load this song',e.message);action('Retry',()=>selectSong(at,true));action('Link lyric video',()=>videoDialog(true));}}
}
function importRows(rows,replace=false){
 if(!rows.length)return;
 if(replace||!sessionHasQueue)queue=[];sessionHasQueue=true;inPlaylist=null;
 for(const row of rows){
  const known=row.type==='video'&&starterQueue.find(s=>s.id===row.id);
  if(known){row.title=known.title;row.artist=known.artist}
 }
 const first=queue.length;queue.push(...rows);selectSong(first,true,false);
 let cursor=1;
 async function fillNames(){
  while(cursor<rows.length&&queue.includes(rows[cursor])){
   const row=rows[cursor++];if(row.title)continue;
   try{
    const path=row.type==='video'?'/api/video-info?id=':'/api/track?id=';
    const data=await getRoomJson(path+row.id,AbortSignal.timeout(26000));
    row.title=data.title;row.artist=data.artist||data.artists?.join(', ');if(!inPlaylist)redrawQueue();
   }catch{}
  }
 }
 for(let i=0;i<2;i++)fillNames();
}
function videoDialog(replace){
 showModal(replace?'Link this lyric video':'Add a video');
 modalBody.append(make('p','','Paste the YouTube link to the artist’s or label’s lyric video. The video supplies both sound and words.'));
 const field=make('input','setupInput');field.placeholder='YouTube video URL';field.ariaLabel='YouTube video URL';
 const b=make('button','accent',replace?'Use this video':'Add to queue'),err=make('p');
 b.onclick=()=>{const ref=parseMedia(field.value);if(ref?.type!=='video'){err.textContent='Enter a YouTube video link.';return}
  dialog.close();if(replace){queue[at].videoId=ref.id;queue[at].note='';selectSong(at,true)}else importRows([ref])};
 modalBody.append(field,b,err);field.focus();
}
function bulkDialog(){
 showModal('Paste playlist tracks');
 modalBody.append(make('p','','On Spotify desktop, select the tracks in your playlist and copy them. Paste the links here in playlist order. You can also paste YouTube lyric video links.'));
 const field=make('textarea');field.ariaLabel='Track links';field.placeholder='One song link per line';
 const b=make('button','accent','Load lyric queue'),err=make('p');
 b.onclick=()=>{const raw=field.value.trim().split(/\s+/).filter(Boolean);const refs=raw.map(parseMedia);
  if(!refs.length||refs.some(x=>!x||!['track','video'].includes(x.type))){err.textContent='Use individual Spotify track or YouTube video links. Paste a playlist URL in the main search field.';return}
  dialog.close();importRows(refs,Boolean(inPlaylist))};
 modalBody.append(field,b,err);field.focus();
}
async function connectionDialog(id){
 showModal('Import playlist tracks');
 modalBody.append(make('p','','Spotify requires a registered app and account authorization to read a playlist. You can also paste copied track links without connecting.'));
 const paste=make('button','accent','Paste track list');paste.onclick=bulkDialog;modalBody.append(paste);
 const details=make('details');details.append(make('summary','','Connect a Spotify developer app'));
 const hint=make('p','dialogHint','Register this exact redirect URI in your Spotify app: '+redirectUri);
 const field=make('input','setupInput');field.placeholder='Spotify app public client ID';field.ariaLabel='Public client ID';
 const connect=make('button','accent','Authorize read-only import'),err=make('p');
 connect.onclick=()=>beginSpotifyImport(field.value.trim(),id).catch(e=>{err.textContent=e.message});
 details.append(hint,field,connect,err);modalBody.append(details);
 try{const r=await fetch('/api/spotify-client'),v=await r.json();if(v.clientId&&!field.value){field.value=v.clientId;details.open=true}}catch{}
}
function openPlaylist(ref){
 setMode(true);const n=clearScreen();inPlaylist=ref;redrawQueue();$('#backSong').disabled=$('#forwardSong').disabled=true;
 const spotify=ref.type==='playlist';$('#nowTitle').textContent=spotify?'Spotify playlist':'Video playlist';$('#nowArtist').textContent='Browse songs inside the player';
 if(spotify){
  $('#sourceName').textContent='Spotify playlist';$('#screen').classList.add('spotify-screen');iframe('https://open.spotify.com/embed/playlist/'+ref.id+'?theme=0','Browse and play Spotify playlist');
  roomStatus('Play and browse here. To play lyric videos in playlist order, import the track list.');
  action('Import for lyric videos',()=>connectionDialog(ref.id));action('Paste copied tracks',bulkDialog);
 }else showVideo(ref.id,n,false,true);
}
const studioSubmit=$('#lookup').onsubmit;
$('#lookup').onsubmit=async e=>{
 const input=$('#query').value.trim(),direct=parseMedia(input);
 if(!roomVisible&&!(direct&&['playlist','videoPlaylist','video'].includes(direct.type)))return studioSubmit(e);
 e.preventDefault();if(!input)return;
 const ctx=startRequest();feedback('');
 try{
  let ref=direct;
  if(!ref&&isShort(input))ref=await getRoomJson('/api/resolve?url='+encodeURIComponent(input),ctx.signal);
  if(ctx.number!==requestNumber)return;
  if(ref){if(ref.type==='playlist'||ref.type==='videoPlaylist')openPlaylist(ref);else importRows([ref]);return}
  if(/^https?:|^spotify[.:]/i.test(input))throw Error('Paste a Spotify song or playlist, or a YouTube video or playlist.');
  feedback('Searching for recordings…');const rows=await getRoomJson('/api/search?q='+encodeURIComponent(input),ctx.signal);if(ctx.number!==requestNumber)return;
  feedback('');if(!rows.length){feedback('No matching recording. Try a song title and artist.');return}
  showModal('Choose a recording');for(const row of rows){const button=make('button','result');button.append(make('strong','',row.title),make('small','',row.artist+' · '+row.album));button.onclick=()=>{dialog.close();importRows([{type:'record',id:row.id,title:row.title,artist:row.artist}])};modalBody.append(button)}
 }catch(err){if(ctx.number===requestNumber)feedback(err.message)}
};
$('#watchTab').onclick=()=>{if(roomVisible)return;startRequest();feedback('');if(inPlaylist)openPlaylist(inPlaylist);else selectSong(at,false)};
$('#studioTab').onclick=()=>{if(!roomVisible)return;startRequest();feedback('');openStudio(null)};
$('#backSong').onclick=()=>selectSong(at-1,true);$('#forwardSong').onclick=()=>selectSong(at+1,true);
$('#pasteTracks').onclick=bulkDialog;$('#addVideo').onclick=()=>videoDialog(false);
const studioGuide=$('#guide').onclick;$('#guide').onclick=()=>{if(!roomVisible)return studioGuide();showModal('Listening in Verseform');modalBody.append(make('p','','Paste a Spotify song to look for the official lyric video. Press Play in the video. Its audio and words play together.'),make('p','','Load another song to add it to the queue. Pick any row to jump to it. When a lyric video ends, the next matched video plays.'),make('p','','Spotify playlists open with the native track browser. Use Import for lyric videos or paste copied track links to match songs in order. YouTube lyric-video playlists also play directly.'))};
selectSong(0,false);finishSpotifyImport().then(rows=>{if(rows)importRows(rows,true)}).catch(e=>feedback(e.message));
