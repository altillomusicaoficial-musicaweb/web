/* Plano de práctica original. El mismo reloj dibuja la vista previa y el vídeo exportado. */
function paisaje(ctx,t){
  ctx.save();
  ctx.scale(ctx.canvas.width/1280,ctx.canvas.height/720);
  const {sin,cos,PI}=Math, tau=2*PI;
  function circle(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();}
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
  function shape(c,pts){
    ctx.fillStyle=c;ctx.beginPath();pts.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.fill();
  }
  const sky=ctx.createLinearGradient(0,0,0,500);
  sky.addColorStop(0,'#684d77');sky.addColorStop(.42,'#eb816e');sky.addColorStop(1,'#ffcb78');
  rect(0,0,1280,720,sky);
  const sunX=852-t*4;
  circle(sunX,256+t*4,160,'#ffcf7725');circle(sunX,256+t*4,135,'#ffd57e44');circle(sunX,256+t*4,117,'#ffebae');
  for(let n=0;n<17;n++){
    const x=(n*283+t*(4+n%3))%1650-220,y=62+(n*37)%244,w=35+(n*41)%206;
    shape('#ffe29740',[[x,y],[x+w*.64,y-6],[x+w,y],[x+w*.55,y+2]]);
  }
  for(const [shift,y,color,amp] of [[6,342,'#b06160',49],[12,380,'#854b60',53],[20,423,'#533f5a',72]]){
    const points=[[-40,552]];
    for(let i=-1;i<45;i++){
      const x=i*31;
      points.push([x,y+amp*(sin((x+t*shift)/194+shift)*.65+cos((x+t*shift)/74)*.25+sin(i*12.7+shift)*.25)]);
    }
    shape(color,[...points,[1400,552]]);
  }
  const sea=ctx.createLinearGradient(0,443,0,720);
  sea.addColorStop(0,'#df8a6c');sea.addColorStop(1,'#494968');rect(0,462,1280,258,sea);
  for(let i=0;i<195;i++){
    const y=471+i*1.3,dx=sin(i*74.12)*(35+(y-460)*.44),w=12+24*(.5+.5*sin(i*8+t*4));
    rect(sunX+dx-w/2,y,w,1.8,'#ffca85a8');
    rect((i*116.3+t*5)%1300,y,w*1.6,1.2,'#fcc7aa77');
  }
  shape('#31334a',[[0,320],[118,394],[197,429],[320,490],[492,539],[0,599]]);
  shape('#32344b',[[1280,294],[1187,377],[1095,423],[990,506],[1280,554]]);
  // Viaducto y tren con ventanas iluminadas.
  const ink='#19273b';
  rect(0,416,1280,20,ink);
  for(let x=-100;x<1340;x+=210){
    ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(x,433);ctx.lineTo(x+210,433);ctx.lineTo(x+210,580);
    ctx.lineTo(x+189,580);ctx.lineTo(x+189,526);ctx.bezierCurveTo(x+189,418,x+21,418,x+21,526);
    ctx.lineTo(x+21,580);ctx.lineTo(x,580);ctx.fill();rect(x-25,578,51,6,ink);
    for(let k=0;k<12;k++)rect(x-19+sin(k+t*3)*6,590+k*6,39-2*k,3,'#212b4670');
  }
  for(let i=0;i<5;i++){
    const x=t*161-i*139-32;
    rect(x,385,132,27,'#273046');rect(x,383,131,5,'#b53f38');rect(x-9,407,144,6,ink);
    rect(x+10,412,16,5,ink);rect(x+105,412,16,5,ink);
    for(let j=0;j<7;j++)rect(x+6+17*j,390,11,11,(i+j)%4?'#ffda88':'#9b715e');
    if(!i){shape(ink,[[x+120,383],[x+131,383],[x+148,412],[x+120,412]]);circle(x+141,403,3,'#fff6b8');}
  }
  for(let i=0;i<9;i++){
    const x=88+i*43+t*39,y=164+sin(i*3.1+t*.65)*16+i*7,h=sin(t*5+i)*8;
    ctx.strokeStyle='#352e41';ctx.lineWidth=2.7;
    ctx.beginPath();ctx.moveTo(x-14,y-h);ctx.quadraticCurveTo(x-4,y-h/2,x,y+4);ctx.quadraticCurveTo(x+5,y-h/2,x+14,y-h);ctx.stroke();
  }
  for(let i=0;i<80;i++){
    const x=i*18-(t*12)%18,y=620+82*sin(x/325-.5),h=45+sin(i*4.4)*28;
    rect(x,y,25,220,ink);
    for(let j=0;j<3;j++)shape(ink,[[x-18,y-j*13+2],[x,y-h*.63-j*13],[x+18,y-j*13+2]]);
  }
  shape('#121f32',[[0,540],[210,651],[416,691],[680,716],[960,635],[1280,582],[1280,720],[0,720]]);
  ctx.restore();
}
