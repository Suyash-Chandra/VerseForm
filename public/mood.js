const moodProfiles=[
 ['Warm romance',3,1,32,['ishq','pyaar','pyar','love','kiss','darling','beloved','lover','mohabbat','kesariya','प्यार','मोहब्बत','इश्क']],
 ['Late-night haze',1,0,30,['midnight','alone','lonely','tears','broken','heartbreak','miss you','tanha','dard','दर्द']],
 ['Heavy rhythm',4,0,86,['rap','trap','bass','drill','cypher','808','mic','bars']],
 ['Acoustic warmth',3,0,24,['acoustic','unplugged','folk','lullaby','piano','sukoon','सुकून']],
 ['Electric rush',0,1,80,['lights','dance','disco','remix','rave','neon','club','party','synth']],
 ['Golden hour',2,0,59,['sun','afterglow','sunrise','bright','sunshine','light','morning','dream','roshni','रोशनी']]
];
function detectMood(track){
 const norm=s=>' '+s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ')+' ';
 const title=norm(track.title),words=norm(track.cues.map(c=>c.text).join(' ')),f=track.features||{};
 const scores=moodProfiles.map(p=>p[4].reduce((n,w)=>n+4*Number(title.includes(' '+w+' '))+Number(words.includes(' '+w+' ')),0));
 if(f.acousticness>.55)scores[3]+=5;
 if(f.speechiness>.17&&f.danceability>.45)scores[2]+=7;
 if(f.energy>.68&&(f.danceability>.48||f.tempo>125))scores[4]+=5;
 if(f.energy<.45&&f.valence<.4)scores[1]+=4;
 if(f.valence>.62&&f.speechiness<.15)scores[5]+=3;
 const max=Math.max(...scores);
 if(max)return moodProfiles[scores.indexOf(max)].slice(0,4);
 let hash=0;for(const ch of title+track.artist)hash=(hash*31+ch.codePointAt(0))>>>0;
 return ['Track variation',hash%5,hash%3,35+hash%35];
}
