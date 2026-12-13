// These mappings identify lyric editions released by the artist or their label.
const releases=[
 ['Nazm Nazm',['Arko'],'9-C8o392SRw'],
 ['Kaley Sheshe',['Addy Nagar'],'kZJGg3H76zA'],
 ['Busy',['Parmish Verma'],'XEOUSm_GsLU'],
 ['Blinding Lights',['The Weeknd'],'o6ytLPKscrU'],
 ['Kesariya',['Pritam','Arijit Singh'],'g6fnFALEseI'],
 ['Tum Hi Ho',['Arijit Singh','Mithoon'],'Umqb9KENgmk'],
 ['Anti-Hero',['Taylor Swift'],'XqN2qFvY64U'],
 ['Birds of a Feather',['Billie Eilish'],'d5gf9dXbPi0'],
 ['Shape of You',['Ed Sheeran'],'_dK2tDK9grQ'],
 ['Cruel Summer',['Taylor Swift'],'uRPXPpzdMuI'],
 ['Levitating',['Dua Lipa'],'WHuBW3qKm9g'],
 ['Tum Kya Mile',['Pritam','Arijit Singh','Shreya Ghoshal'],'mHdneo9_yLM'],
 ['Apna Bana Le',['Sachin-Jigar','Arijit Singh'],'3pz_bHeZLkg']
];
function releaseMatch(title,artist){
 const a=' '+standard(artist)+' ';
 return releases.find(r=>baseTitle(r[0])===baseTitle(title)&&r[1].some(name=>a.includes(' '+standard(name)+' ')));
}
const knownLabels=new Set(['sonymusicindiavevo','sonymusicindia','tseries','zeemusiccompany','saregamamusic','yrf','tips official','tipsmusic','taylorswift','theweeknd','billieeilish','edsheeran','dualipa'].map(k=>k.replace(/ /g,'')));
async function verifyVideo(id,title,artists){
 if(!/^[\w-]{11}$/.test(id))return null;
 const u='https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id);
 const r=await getRemote(u,6500);if(!r.ok)return null;
 const v=await r.json(),name=standard(v.title),handle=(v.author_url||'').split('/').pop().replace(/^@/,'').toLowerCase();
 const credited=artists.split(/\s*(?:,|&|;)\s*/).map(standard);
 const byArtist=credited.some(a=>a&&[a.replace(/ /g,''),a.replace(/ /g,'')+'vevo'].includes(handle));
 if(!byArtist&&!knownLabels.has(handle))return null;
 if(!(' '+name+' ').includes(' '+baseTitle(title)+' '))return null;
 if(!byArtist&&!credited.some(a=>a&&(' '+name+' ').includes(' '+a+' ')))return null;
 const variants=name.match(/\b(?:cover|remix|slowed|sped up|live|acoustic|unplugged)\b/g)||[];
 if(variants.some(word=>!(' '+standard(title)+' ').includes(' '+word+' ')))return null;
 return {id,title:v.title,channel:v.author_name};
}
async function catalogVideos(title,artist,env){
 const hit=releaseMatch(title,artist);
 const matches=hit?[{id:hit[2],title:hit[0],channel:hit[1].join(', ')}]:[];
 if(hit)return matches;
 const ids=new Set();
 if(env?.YOUTUBE_API_KEY){
  const params=new URLSearchParams({part:'snippet',type:'video',videoEmbeddable:'true',videoSyndicated:'true',maxResults:'5',q:title+' '+artist+' official audio',key:env.YOUTUBE_API_KEY});
  try{const r=await getRemote('https://www.googleapis.com/youtube/v3/search?'+params,7500);if(r.ok)for(const x of (await r.json()).items||[])if(x.id?.videoId)ids.add(x.id.videoId)}catch{}
 }
 // Match the recording even when the video has no embedded lyrics.
 try{
  const params=new URLSearchParams({s:artist.split(',')[0].trim(),t:title});
  const r=await getRemote('https://www.theaudiodb.com/api/v1/json/123/searchtrack.php?'+params,6000);
  if(r.ok)for(const t of (await r.json()).track||[]){if(baseTitle(t.strTrack||'')!==baseTitle(title)||!((' '+standard(artist)+' ').includes(' '+standard(t.strArtist)+' ')))continue;const ref=parseMedia(t.strMusicVid||'');if(ref?.type==='video')ids.add(ref.id)}
 }catch{}
 const checked=await Promise.allSettled([...ids].slice(0,5).map(id=>verifyVideo(id,title,artist)));
 for(const entry of checked){
  if(entry.status==='fulfilled'&&entry.value&&!matches.some(m=>m.id===entry.value.id))matches.push(entry.value);
 }
 return matches;
}

// Only read public result metadata. Playback stays in the embedded player.
function searchRows(html){
 const marker='var ytInitialData = ';
 const start=html.indexOf(marker);
 if(start<0)return [];
 const end=html.indexOf(';</script>',start);
 if(end<0)return [];
 const data=JSON.parse(html.slice(start+marker.length,end));
 const sections=data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents||[];
 return sections.flatMap(s=>s.itemSectionRenderer?.contents||[]).map(x=>x.videoRenderer).filter(Boolean).slice(0,24);
}
function matchVideo(row,title,artist,duration){
 const id=row.videoId;
 if(!/^[\w-]{11}$/.test(id)||row.upcomingEventData)return null;
 const label=row.title?.runs?.map(r=>r.text).join('')||row.title?.simpleText;
 const channel=row.ownerText?.runs?.[0]?.text||row.shortBylineText?.runs?.[0]?.text;
 const length=row.lengthText?.simpleText;
 if(!label||!channel||!/^\d{1,3}(:\d\d){1,2}$/.test(length))return null;
 const seconds=length.split(':').reduce((n,x)=>60*n+Number(x),0);
 const delta=duration?Math.abs(seconds-duration):0;
 if(seconds<20||delta>Math.max(65,duration*.3)||(!duration&&seconds>1200))return null;
 const name=lyricKey(label),owner=lyricKey(channel),track=lyricKey(lyricTitle(title));
 const has=(a,b)=>b&&(' '+a+' ').includes(' '+b+' ');
 if(!has(name,track))return null;
 const artists=lyricCredits([artist]).map(lyricKey).filter(Boolean);
 const byArtist=artists.some(a=>[a,a+' topic',a+' vevo'].some(n=>n.replaceAll(' ','')===owner.replaceAll(' ','')));
 const credited=artists.some(a=>has(name,a));
 if(!byArtist&&!credited)return null;
 const variants=name.match(/\b(?:vocals? only|acapella|a cappella|without music|cover|remix|karaoke|instrumental|sped up|slowed|reverb|tutorial|reaction|mashup|teaser|trailer|shorts|playlist|medley|lofi|lo fi|reprise|live|acoustic|unplugged|translation|8d)\b/g)||[];
 if(variants.some(v=>!has(track,v)&&!artists.some(a=>has(a,v))))return null;
 const verified=row.ownerBadges?.some(b=>b.metadataBadgeRenderer?.style?.includes('VERIFIED'));
 const labelChannel=knownLabels.has(owner.replaceAll(' ',''));
 const auto=Boolean((byArtist||labelChannel||verified&&credited&&/\bofficial\b/.test(name))&&delta<=40);
 const score=(byArtist?60:labelChannel?42:verified?18:0)+(name===track?14:0)+(delta<=4&&duration?32:0)-delta+(auto?100:0);
 return {id,title:label,channel,duration:seconds,auto,score};
}
async function youtubeRows(query){
 const params=new URLSearchParams({search_query:query});
 const response=await getRemote('https://www.youtube.com/results?'+params,12500);
 if(!response.ok)throw Error('Video search unavailable');
 return searchRows(await response.text());
}
async function manualVideos(query){
 const rows=await youtubeRows(query);
 return rows.filter(r=>/^[\w-]{11}$/.test(r.videoId)&&r.lengthText?.simpleText&&!r.upcomingEventData).slice(0,10).map(r=>({
  id:r.videoId,title:r.title?.runs?.map(t=>t.text).join('')||r.title?.simpleText,
  channel:r.ownerText?.runs?.[0]?.text||'YouTube',
  duration:r.lengthText.simpleText.split(':').reduce((n,x)=>n*60+Number(x),0)
 }));
}
async function discoverVideos(title,artist,duration){
 const lead=artist.split(/,|;| feat\.? | ft\.? /i)[0].trim();
 return (await youtubeRows(lyricTitle(title)+' '+lead)).map(r=>matchVideo(r,title,artist,duration)).filter(Boolean).sort((a,b)=>b.score-a.score);
}
async function findVideo(title,artist,env,duration=0){
 let clean=lyricTitle(title).replace(/\s*\(\s*&[^)]+\)$/,'');
 const parts=clean.split(/\s+[-–—]\s+/);
 if(parts.length>1&&lyricCredits([artist]).some(a=>lyricKey(a)===lyricKey(parts.at(-1))))clean=parts.slice(0,-1).join(' - ');
 const [catalog,results]=await Promise.all([
  catalogVideos(clean,artist,env).catch(()=>[]),
  discoverVideos(clean,artist,duration).catch(()=>[])
 ]);
 const choices=new Map(results.map(x=>[x.id,x]));
 for(const video of catalog){
  const hit=choices.get(video.id);
  if(hit)hit.auto=true;
  else choices.set(video.id,{...video,auto:true,score:130});
 }
 return [...choices.values()].sort((a,b)=>Number(b.auto)-Number(a.auto)||b.score-a.score).slice(0,8);
}
