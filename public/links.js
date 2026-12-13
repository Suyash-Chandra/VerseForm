function spotifyUrl(raw){
 try{const v=raw.trim(),u=new URL(/^[a-z][a-z0-9+.-]*:/i.test(v)?v:'https://'+v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null}catch{return null}
}
function parseTrack(raw){
 const uri=/^spotify:track:([A-Za-z0-9]{22})$/.exec(raw);
 if(uri)return uri[1];
 const u=spotifyUrl(raw);
 if(!u||u.hostname!=='open.spotify.com')return null;
 return /^\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?track\/([a-zA-Z0-9]{22})\/?$/.exec(u.pathname)?.[1]||null;
}
function isShort(raw){const u=spotifyUrl(raw);return !!u&&['spotify.link','spotify.app.link','spotify-alternate.app.link','spoti.fi'].includes(u.hostname)&&u.pathname.length>1}
function parseMedia(raw){
 const input=raw.trim(),track=parseTrack(input);
 if(track)return {type:'track',id:track};
 const uri=/^spotify:playlist:([a-zA-Z0-9]{22})$/.exec(input);
 if(uri)return {type:'playlist',id:uri[1]};
 const u=spotifyUrl(input);if(!u)return null;
 if(u.hostname==='open.spotify.com'){
  const m=/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:user\/[^/]+\/)?playlist\/([a-zA-Z0-9]{22})\/?$/i.exec(u.pathname);
  return m?{type:'playlist',id:m[1]}:null;
 }
 if(/\.(mp3|ogg|m4a|wav|flac|aac)$/i.test(u.pathname))return {type:'audio',url:u.href};
 if(!['youtu.be','www.youtube.com','youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com'].includes(u.hostname))return null;
 const list=u.searchParams.get('list');
 if(list&&/^[\w-]{10,100}$/.test(list)&&(u.pathname==='/playlist'||(u.pathname==='/watch'&&!list.startsWith('RD')&&!u.searchParams.has('start_radio'))))return {type:'videoPlaylist',id:list};
 const vid=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})\/?$/)?.[1];
 return /^[\w-]{11}$/.test(vid||'')?{type:'video',id:vid}:null;
}
