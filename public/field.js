// A stack of projected ribbons, sampled against the same clock as the lyric cues.
{
 const canvas=$('#field'),ctx=canvas.getContext('2d');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let frameId=0,last=0;
 function draw(now=0){
  cancelAnimationFrame(frameId);frameId=0;
  if(!canvas.clientWidth||!ctx)return;
  const moving=running&&!reduce.matches&&!poster.classList.contains('noMotion');
  if(moving)frameId=requestAnimationFrame(draw);
  if(moving&&now-last<32)return;last=now;
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,1.75);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const signal=poster.dataset.scene==='signal',phase=(reduce.matches?0:position/1000)*.32+Math.max(0,lineIndex)*.14;
  const color=signal?scenes[5].paper[ink]:getComputedStyle(poster).getPropertyValue('--pigment').trim();
  ctx.strokeStyle=color;ctx.lineWidth=signal?1.65:1;
  const strands=signal?112:28;
  for(let j=0;j<strands;j++){
   let k=j/(strands-1);ctx.beginPath();ctx.globalAlpha=signal?.22+.62*Math.sin(k*Math.PI):.14;
   for(let i=0;i<=100;i++){
    const u=i/100,z=u*5.2+phase*.32;
    const x=w*(-.07+1.17*u)+Math.sin(z*1.55+k*3.2+phase)*w*.062;
    const mid=h*(.64-.24*Math.sin(z-.45)+.13*Math.sin(z*1.8+phase*.35));
    const y=mid+(k-.5)*h*(.2+.25*Math.sin(z+.9)) + Math.sin(k*3.65+z*2.15+phase*.5)*h*.12;
    i?ctx.lineTo(x,y):ctx.moveTo(x,y);
   }ctx.stroke();
  }ctx.globalAlpha=1;
 }
 new ResizeObserver(()=>draw()).observe(canvas);
 new MutationObserver(()=>draw()).observe(poster,{attributes:true,attributeFilter:['class','data-scene','data-ink','data-pose']});
 $('#seek').addEventListener('input',()=>draw());reduce.addEventListener('change',()=>draw());draw();
}
