'use strict';
const fps=24, frames=300, cut=96, sampleRate=16000;
const samples=new Float32Array(frames/fps*sampleRate);
const events=[
  [0.37,1.05,520,.6],[1.08,1.6,436,.42],
  [2.5,2.7,131,.24],[2.72,3.06,155,.38],[3.06,3.37,177,.49],[3.38,3.98,190,.57],
  [4,4.18,734,.7],[4.22,4.33,488,.4],
  [5.22,6.45,196,.25],[5.66,7.2,220,.34],
  [7.75,8.32,323,.37],[8.48,9.08,370,.21],
  [10.5,11.33,529,.32],[11.45,11.93,472,.22]
];
for(let n=0;n<samples.length;n++) {
  const time=n/sampleRate;
  let value=.022*Math.sin(time*362)+.008*Math.sin(time*5373);
  for(const [start,end,hz,gain] of events){
    if(time<start||time>=end)continue;
    const dt=time-start, length=end-start, envelope=Math.min(dt/.025,1)*Math.min((length-dt)/.085,1)*(0.72+0.28*Math.cos(2*Math.PI*(hz/16)*dt));
    value+=gain*envelope*(Math.sin(2*Math.PI*hz*dt)+.24*Math.sin(2*Math.PI*(hz*2.43)*dt)+.07*Math.sin(2*Math.PI*(hz*5.53)*dt));
  }
  samples[n]=Math.min(1,Math.max(-1,value));
}
const peaks=new Float32Array(1500);
for(let i=0;i<peaks.length;i++){
  const end=Math.floor((i+1)*samples.length/peaks.length);
  for(let n=Math.floor(i*samples.length/peaks.length);n<end;n++)peaks[i]=Math.max(peaks[i],Math.abs(samples[n]));
}
function makeFramePainter(canvas){
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}), w=canvas.width, h=canvas.height;
  const rect=(x,y,dw,dh,ink)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,dw,dh);};
  function polygon(ink,coords){ctx.beginPath();for(let i=0;i<coords.length;i+=2) i===0?ctx.moveTo(coords[i],coords[i+1]):ctx.lineTo(coords[i],coords[i+1]);ctx.closePath();ctx.fillStyle=ink;ctx.fill();}
  function line(ink,thickness,coords){ctx.beginPath();for(let i=0;i<coords.length;i+=2)i===0?ctx.moveTo(coords[i],coords[i+1]):ctx.lineTo(coords[i],coords[i+1]);ctx.strokeStyle=ink;ctx.lineWidth=thickness;ctx.stroke();}
  function ramp(x1,y1,x2,y2,...stops){const g=ctx.createLinearGradient(x1,y1,x2,y2);for(const [at,ink] of stops)g.addColorStop(at,ink);return g;}
  function glow(cx,cy,r,ink){const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,ink);g.addColorStop(1,'#0000');rect(cx-r,cy-r,r*2,r*2,g);}
  let seed=126719;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const grain=new OffscreenCanvas(w,h), gc=grain.getContext('2d',{willReadFrequently:true});
  const grains=gc.createImageData(w,h);
  for(let i=0;i<grains.data.length;i+=4){const k=random()>0.5?255:0;grains.data[i]=grains.data[i+1]=grains.data[i+2]=k;grains.data[i+3]=Math.floor(random()*29);}
  gc.putImageData(grains,0,0);
  const drips=Array.from({length:110},()=>[random()*990,random()*555,random()*23+8,random()]);
  const skyline=Array.from({length:16},(_,i)=>[i*68-34,26+random()*62,294-random()*59,random()]);
  const waves=Array.from({length:270},()=>[random()*1000,310+random()*240,random()*40,random()]);
  function harbor(t){
    rect(0,0,w,330,ramp(0,0,0,330,[0,'#111924'],[.55,'#3d5361'],[1,'#a2826b']));
    glow(797,235,180,'#d6a87e9e');
    polygon('#32434e',[0,257,140,190,233,215,385,163,520,230,667,217,795,255,960,228,960,340,0,340]);
    for(const [x,width,y,lit] of skyline){rect(x,y,width,330-y,'#1c2d38');rect(x+2,y-3,width-4,3,'#3b4d57');if(lit>.44)rect(x+8,y+20,5,4,'#c99c73');}
    rect(0,310,w,230,ramp(0,310,0,540,[0,'#334750'],[.55,'#24313a'],[1,'#101820']));
    for(const [x,y,sz,lit] of waves){const move=Math.sin(t*4+x*.03)*7;rect(x+move,y,sz*(y/540),y>490?2:1,lit>.77?'#b1a48f48':'#536b776b');if(lit>.93)rect(726+x%132+move,y,sz*.55,1,'#bd98708c');}
  }
  function ferry(t,local){
    ctx.save();ctx.translate(208+local*17,288+Math.sin(t*2.2)*3);
    polygon('#131e29',[-133,9,-89,32,79,49,324,47,372,9,386,-13,124,2]);
    polygon('#304551',[-120,11,1,13,84,25,341,15,312,42,62,41,-73,33]);
    polygon('#683a32',[-77,31,49,37,331,27,312,42,62,41,-55,39]);
    polygon('#899793',[-71,3,-52,-21,-24,-67,153,-68,185,-30,262,-25,282,12,2,21]);
    polygon('#c3baa2',[-18,-66,154,-67,145,-53,-21,-52]);
    polygon('#3d555b',[-12,-52,146,-54,165,-25,-33,-24]);
    for(let j=0;j<8;j++){const x=-5+j*21;polygon(j===3?'#f5c583':'#bbab80',[x,-48,x+13,-48,x+16,-30,x-4,-30]);}
    polygon('#222b32',[59,-69,68,-91,91,-94,96,-69]);
    line('#8c9186',3,[192,-28,207,-115,210,-28]);line('#98968a',2,[194,-97,224,-97]);
    glow(208,-108,19,'#ffc87bb7');rect(205,-110,6,5,'#ffe3a0');
    for(let j=0;j<7;j++)rect(-38+j*45,-10,20,11,j>4?'#bdaa79':'#425d61');
    line('#a9a28d',2,[268,-1,294,-17,344,-16,375,-10]);
    line('#55747c',2,[-101,44,-45,47,108,49,268,44,362,42]);ctx.restore();
  }
  function cabin(t,local){
    rect(0,0,w,h,ramp(0,0,w,h,[0,'#161921'],[.47,'#4b433a'],[1,'#161e27']));
    polygon('#384b57',[0,38,286,96,297,399,0,457]);
    polygon('#6b8188',[0,59,257,111,257,360,0,412]);
    for(const [x,y,sz,lit] of waves.slice(0,85))rect(x*.24,y*.65,sz*.4,2,lit>.65?'#93a4a5':'#506873');
    line('#161f25',19,[0,59,257,111,257,364,0,412]);line('#22232a',8,[117,83,117,389]);
    polygon('#2d2622',[278,0,740,0,774,540,293,540]);
    polygon('#9c7850',[340,0,674,30,698,540,348,540]);
    polygon(ramp(350,0,692,0,[0,'#99815d'],[.45,'#49382c'],[.82,'#82613e'],[1,'#52402f']),[355,0,661,38,682,540,366,540]);
    for(let j=0;j<10;j++)line('#20191232',2,[363+j*29,15+j*2,385+j*30,531]);
    rect(575,211,28,90,'#312821');rect(578,215,20,82,'#8b795d');glow(588,252,53,'#e5bb7c50');
    const turn=Math.max(0,Math.min(1,local*4));ctx.save();ctx.translate(589,265);ctx.rotate(-turn*.63);rect(-8,-6,57,12,'#37373a');rect(-8,-6,49,4,'#d4b883');ctx.restore();
    polygon('#11181f',[794,29,960,5,960,540,819,540]);rect(841,127,65,109,'#2f3b40');
    glow(828,88,139,'#cf9c4873');rect(818,78,24,17,'#f1c17e');
    polygon('#121419b8',[0,491,392,434,960,460,960,540,0,540]);
    if(local>1.08){const x=30+Math.min(310,local*53);polygon('#15232fc9',[x,416,x+27,335,x+79,305,x+155,326,x+222,501,x+13,540]);}
  }
  return function drawFrame(frame){
    ctx.reset();
    const t=frame/fps, cabinStart=cut/fps;
    if(t<cabinStart){
      harbor(t);ferry(t,t);
      polygon('#181d23',[0,414,122,420,179,453,299,494,355,540,0,540]);
      line('#4a4b49',3,[0,420,119,426,178,459,296,500]);
      const x=122-t*2;rect(x,293,13,152,'#1a2127');rect(x-4,288,21,9,'#302f2c');
    }else if(t<7.7){cabin(t,t-cabinStart);}
    else{harbor(t);ferry(t,9.5+(t-7.7)*1.25);polygon('#151f26',[700,540,762,467,869,460,960,406,960,540]);}
    for(const [x,y,h,alpha] of drips){const px=(x+t*(43+alpha*25))%w, py=(y+t*(88+alpha*100))%canvas.height;if(t<cabinStart||t>=7.7||px<250)line(alpha>.64?'#deecf045':'#d2dbe126',1,[px,py,px-7,py+h]);}
    ctx.drawImage(grain,0,0);
  };
}
