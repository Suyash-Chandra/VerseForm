let videoClock=null,videoRequest=0,videoApiPromise=null;
function loadVideoApi(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(!videoApiPromise)videoApiPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  const fail=event=>{clearTimeout(timer);script.remove();videoApiPromise=null;reject(Error('YouTube could not load.'))};
  const timer=setTimeout(fail,15000);
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT)};
  script.src='https://www.youtube.com/iframe_api';script.onerror=fail;document.head.append(script);
 });return videoApiPromise;
}
function removeVideo(){
 videoRequest++;const old=videoClock;videoClock=null;old?.destroy();$('#videoPanel').hidden=true;$('#videoSlot').replaceChildren();
}
function syncVideoDuration(){
 const seconds=videoClock?.getDuration();
 if(!(seconds>0))return;
 song.duration=Math.max(1,Math.round((seconds-Number($('#videoDelay').value||0))*1000));
 $('#end').textContent=time(song.duration);$('#seek').max=song.duration;
}
let startWatch;
function playVideoSound(player){
 clearTimeout(startWatch);
 const before=player.getCurrentTime();
 $('#audioStatus').textContent='Starting YouTube…';
 startWatch=setTimeout(()=>{
  if(videoClock!==player||player.getPlayerState()===1||player.getCurrentTime()>before+.25)return;
  const status=$('#audioStatus'),row=studioQueue[selected];
  status.textContent='Playback hasn’t started. Press play inside YouTube or attach audio. ';
  if(row.alternateVideo&&row.video!==row.alternateVideo){
   const alternate=make('button','soft','Try alternate release');
   alternate.onclick=()=>{
    if(videoClock!==player)return;
    row.candidates=[];row.video=row.alternateVideo;
    connectVideo(row.video,row,true);
   };
   status.append(alternate);
  }
 },8500);

 if(media.volume>0)player.unMute();
 player.setVolume(Math.round(media.volume*100));player.playVideo();
}
function videoTime(){return Math.max(0,(videoClock.getCurrentTime()||0)-Number($('#videoDelay').value||0))*1000}
async function connectVideo(id,row,play=false){
 clearAudio();const token=videoRequest;
 $('#videoPanel').hidden=false;$('#videoDelay').value=0;
 try{$('#videoDelay').value=Number(localStorage.getItem('verseform.delay.'+id))||0}catch{}
 $('#audioStatus').textContent='Loading YouTube source…';
 try{
  const Y=await loadVideoApi();if(token!==videoRequest)return;
  const slot=make('div');$('#videoSlot').replaceChildren(slot);
  const active=()=>token===videoRequest;
  let resolved=false;
  const timeout=setTimeout(()=>{if(active()&&!resolved)fail()},18000);
  const fail=event=>{
   if(!active())return;
   clearTimeout(timeout);removeVideo();setRunning(false);row.video=null;
   if(event?.data===153){sourceUnavailable(row);$('#audioStatus').textContent='YouTube needs a site referrer. Open Verseform in a full browser tab or attach audio.';return}
   nextRecording(row,play);
  };
  function start(player){
   resolved=true;clearTimeout(timeout);
   videoMetadata(row,player.getVideoData?.());
   player.setVolume(Math.round(media.volume*100));syncVideoDuration();updatePosition(videoTime());refreshControls();
   $('#audioStatus').textContent='YouTube connected · Press Play sound.';
   const rect=player.getIframe().getBoundingClientRect();
   if(play&&Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0)>=rect.height/2)playVideoSound(player);
  }
  const player=new Y.Player(slot,{width:'100%',height:'210',...(id?{videoId:id}:{}),playerVars:{origin:location.origin,playsinline:1},events:{
   onReady:()=>{if(!active())return;videoClock=player;
    if(row.list){player.cuePlaylist({listType:'playlist',list:row.list,index:0});return}
    start(player);
   },
   onStateChange:e=>{
    if(!active()||!videoClock)return;
    if(row.list){
     const ids=player.getPlaylist()||[];
     if(!ids.length)return;
     importVideoPlaylist(ids,row);
     connectVideo(row.video,row,play);return;
    }
    if(e.data===1){
     clearTimeout(startWatch);prepareNextVideo();
     $('#audioStatus').textContent=id===row.alternateVideo?'Playing alternate release via YouTube':'Playing via YouTube';
     videoMetadata(row,player.getVideoData?.());
    }
    if(e.data===2&&player.getCurrentTime()>0){clearTimeout(startWatch);$('#audioStatus').textContent='Paused · YouTube'}
    syncVideoDuration();
    updatePosition(videoTime());setRunning(e.data===1);if(e.data===0)window.dispatchEvent(new Event('stageended'))},
   onAutoplayBlocked:()=>{if(active())$('#audioStatus').textContent='Press Play sound to start this recording.'},onError:fail
  }});
 }catch{if(token===videoRequest){removeVideo();refreshControls();sourceUnavailable(row)}}
}
function chooseVideo(){
 const row=studioQueue[selected];showModal('YouTube recordings');
 const results=make('div'),query=make('input','setupInput'),search=make('button','accent','Search YouTube');
 query.ariaLabel='Song and artist';query.value=[row.title,row.artist].filter(Boolean).join(' ');
 const use=id=>{
  if(studioQueue[selected]!==row)return;
  dialog.close();row.video=id;row.unavailable=false;row.file=null;row.audio=null;row.candidates=[];
  drawQueue();connectVideo(id,row,true);
 };
 function render(items){
  results.replaceChildren();
  if(!items.length)results.append(make('p','','No matching video found. Try a shorter song title and artist.'));
  for(const item of items){
   const option=make('button','result');
   option.append(make('strong','',item.title),make('small','',[item.channel,item.duration?time(item.duration*1000):'',item.id===row.video?'Current recording':''].filter(Boolean).join(' · ')));
   option.onclick=()=>use(item.id);results.append(option);
  }
 }
 const find=async()=>{
  if(search.disabled)return;
  const input=query.value.trim();
  if(!input)return;
  const same=input===[row.title,row.artist].filter(Boolean).join(' ');
  const params=new URLSearchParams(same&&row.artist?{title:row.title,artist:row.artist,duration:row.duration||0}:{q:input});
  search.disabled=true;results.textContent='Finding YouTube recordings…';
  try{
   const data=await api('/api/video?'+params,{signal:AbortSignal.timeout(22000)});
   if(!results.isConnected||!dialog.open||studioQueue[selected]!==row)return;
   row.choices=data.choices||[];render(row.choices);
  }catch{results.textContent='YouTube search is unavailable. Try again shortly.'}
  finally{search.disabled=false}
 };
 search.onclick=find;query.onkeydown=e=>{if(e.key==='Enter')find()};
 const manual=make('details'),field=make('input','setupInput'),btn=make('button','soft','Use recording'),msg=make('p');
 field.placeholder='YouTube video URL';field.ariaLabel=field.placeholder;
 btn.onclick=()=>{const ref=parseMedia(field.value);if(ref?.type!=='video'){msg.textContent='Enter a YouTube video URL.';return}use(ref.id)};
 manual.append(make('summary','','Paste a specific link'),field,btn,msg);
 modalBody.append(query,search,results,manual);
 if(row.choices?.length)render(row.choices);else find();
}
