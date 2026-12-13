// A self-contained animated short for the studio. The static landscape is
// painted once. The balloon envelopes, birds and reflected light move with time.
export function createFilm(canvas) {
  const W=1600,H=900
  canvas.width=W; canvas.height=H
  const still=document.createElement('canvas')
  still.width=W; still.height=H
  let ctx=still.getContext('2d')
  let seed=7832
  const random=()=> (seed = seed * 16807 % 2147483647)/2147483647
  const range=(a,b)=>a+(b-a)*random()
  function gradient(x,y,u,v,...colors) {
    const g=ctx.createLinearGradient(x,y,u,v)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  const sky=(y,h,...colors)=>gradient(0,y,0,h,...colors)
  function path(d, fill, stroke, width=1) {
    const p=new Path2D(d)
    if (fill) {ctx.fillStyle=fill;ctx.fill(p)}
    if (stroke) {ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke(p)}
  }
  function disc(x,y,r,color) {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=color;ctx.fill()
  }
  function glow(x,y,r,color) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color); g.addColorStop(1,'#ffae7000')
    disc(x,y,r,g)
  }
  function box(x,y,w,h,color) {
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
  }
  box(0,0,W,H,sky(0,530,'#7868ad','#c082b4','#ff9e94','#ffbc88','#ffdc90'))
  glow(590,440,620,'#ffcc72f0')
  for(let i=0;i<80;i++) disc(range(0,W),range(0,330),range(.5,2),'#fffadf9c')
  // High cirrus clouds lit from below.
  for (let i=0;i<34;i++) {
    const x=range(-240,W), y=range(55,410), w=range(50,420), h=w*range(.025,.085)
    ctx.save();ctx.translate(x,y);ctx.scale(w/300,h/20)
    const cloud='M0 7 Q38 3 56 -4 Q77 -13 101 -7 Q151 -31 181 -14 Q196 -8 209 -8 Q222 -8 236 -4 L310 0 Q207 11 0 7'
    path(cloud,sky(-22,8,'#ad629532','#ffafb35a','#ffda9da1'))
    path('M-38 9L282 5L195 8Z','#ffdeae99')
    ctx.restore()
  }
  glow(574,412,280,'#ffe698ef')
  glow(574,412,130,'#fff8bee8')
  disc(574,412,77,'#fffad5')

  function pine(x,y,h,color) {
    const w=h*range(.095,.185)
    box(x-w*.044,y-h,w*.088,h,color)
    let d='M'+x+' '+(y-h)
    for(let i=1;i<=11;i++) {
      const dy=i/12
      d+=' L'+(x-w*dy*range(.7,1.28))+' '+(y-h*(1-dy))+' l'+w*dy*.62+' '+(-h*.03)
    }
    for(let i=11;i>0;i--) {
      const dy=i/12
      d+=' L'+(x+w*dy*.3)+' '+(y-h*(1-dy))+' l'+w*dy*range(.4,.96)+' 0'
    }
    path(d+'Z',color)
  }
  function ridge(knots,base,top,bottom,rough,trees=0) {
    const points=[]
    let noise=0
    for(let n=1;n<knots.length;n++) {
      const [x,y]=knots[n-1],[u,v]=knots[n]
      for (let dx=0;dx<u-x;dx+=3) {
        noise=noise*.86+range(-rough,rough)
        points.push([x+dx,y+(v-y)*dx/(u-x)+noise])
      }
    }
    const minY=Math.min(...knots.map(k=>k[1]))
    path('M'+points.map(p=>p.join(' ')).join('L')+'L'+knots.at(-1)[0]+' '+base+'H'+knots[0][0]+'Z',sky(minY,base,top,bottom))
    if(trees) for(const [x,y] of points) if(random()<.72) pine(x,y+4,range(.12,1)*trees,top)
  }
  ridge([[-4,370],[140,407],[300,361],[431,438],[491,410],[560,456],[728,384],[785,418],[943,348],[1150,442],[1400,330],[1610,300]],620,'#df8582','#ffc481',3.5)
  ridge([[-5,269],[130,384],[181,377],[296,452],[345,444],[528,512],[734,465],[786,469],[949,413],[1063,428],[1254,331],[1335,347],[1492,270],[1610,292]],632,'#bc6686','#ffab85',3.6)
  ridge([[-5,370],[216,453],[282,510],[310,505],[455,530],[591,576],[770,514],[876,541],[1113,450],[1222,458],[1400,353],[1430,358],[1610,245]],635,'#835087','#ee8681',3.4,10)
  glow(574,486,348,'#ffb663bf')
  ridge([[-4,438],[112,445],[320,526],[525,572],[683,601],[706,607],[906,558],[1132,511],[1346,443],[1466,385],[1610,378]],635,'#654582','#be708a',2.3,16)
  // Lake and sun path.
  box(0,614,W,H-614,sky(614,H,'#ffbd8d','#ec8c91','#9e6d9d','#51477c'))
  for (let i=0;i<2000;i++){
    const y=range(615,858),x=range(0,W)
    box(x,y,range(4,110),range(.6,2.7),random()>.56?'#77427624':'#ffe19b46')
  }
  for(let i=0;i<150;i++){
    const y=range(615,830)
    box(534+range(-.55,.55)*(y-518),y,range(10,86),range(1,4),'#fff7b0b0')
  }
  ridge([[-6,491],[163,563],[325,590],[439,627],[547,642]],647,'#513a74','#825182',1.8,28)
  ridge([[785,665],[880,624],[1020,602],[1135,584],[1323,527],[1400,529],[1610,465]],666,'#493570','#835083',1.7,30)
  ridge([[-5,510],[100,543],[170,619],[292,652],[389,680],[425,700]],701,'#342859','#53366e',3,44)
  ridge([[874,720],[1005,701],[1103,654],[1170,654],[1284,609],[1445,582],[1610,518]],721,'#332958','#573468',2,46)
  ridge([[-5,583],[196,714],[420,765],[673,878],[855,904],[923,856],[1090,774],[1356,678],[1460,613],[1610,582]],915,'#211e43','#261b3a',4,80)
  for (let i=0;i<130;i++) {
    const x=range(-20,1630), q=Math.abs(x-799)/800
    pine(x,range(905,1070)-170*q*q,range(64,145)+q**6*range(40,310),'#171733')
  }
  for (const [x,h] of [[31,511],[89,415],[187,352],[256,275],[1342,258],[1452,387],[1543,481],[1602,556]]) pine(x,918,h,'#191934')
  // Fine film grain.
  const img=ctx.getImageData(0,0,W,H)
  for (let i=0;i<img.data.length;i+=4) {
    const noise=(random()+random()-1)*12
    for(let j=0;j<3;j++) img.data[i+j]+=noise
  }
  ctx.putImageData(img,0,0)
  ctx=canvas.getContext('2d')
  function balloon(x,y,s,rotation,palette) {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(rotation)
    const [a,b,c]=palette
    const shape='M0 -138C-84 -138 -126 -86 -126 -21C-126 46 -59 86 -32 132Q0 139 32 132C59 86 126 46 126 -21C126 -86 84 -138 0 -138Z'
    path(shape,a)
    for (const side of [-1,1]) {
      ctx.save();ctx.scale(side,1)
      path('M0 -138C47 -138 76 -92 76 -21C76 48 44 84 20 134L6 134C18 89 27 50 27 -21C27 -92 17 -138 0 -138Z',b)
      path('M0 -138C70 -138 119 -90 119 -21C119 43 58 92 30 133L25 133C49 82 103 44 103 -21C103 -90 60 -138 0 -138Z',b)
      path('M0 -138C58 -138 90 -90 90 -21C90 43 51 92 22 133L20 133C46 82 76 44 76 -21C76 -90 47 -138 0 -138Z','#8b283333')
      ctx.restore()
    }
    path(shape,gradient(-115,-48,101,21,'#fffcb4c9','#ff962b26','#ad234b21','#551844ab','#261840b5'))
    path(shape,sky(0,136,'#32154900','#36153941','#32123bd8'))
    path('M-43 115Q0 122 43 115L31 135L-31 135Z',c)
    for (const i of [-1,1]) path('M'+(28*i)+' 131L'+(13*i)+' 165M'+(13*i)+' 131L'+(8*i)+' 165',null,c,2.6)
    box(-16,161,32,6,c)
    path('M-15 167H15L12 185H-12Z',c)
    box(-10,169,4,11,'#ba6849')
    ctx.restore()
  }
  const red=['#ed4d36','#ffcc74','#3f203e'], violet=['#93416a','#f29a73','#44204a']
  return function render(t) {
    ctx.drawImage(still,0,0)
    for (let i=1;i<=26;i++) {
      box(548+Math.cos(i*561)*55,618+i*5.8,11+Math.sin(t*2+i)*10,2,'#fffedaac')
    }
    balloon(326+1.8*t,382-1.4*t+Math.sin(t*.35)*9,.29,.12,violet)
    balloon(951-t,414-t*.66+Math.cos(.31*t)*4,.16,-.04,violet)
    balloon(1156-3*t,273+.5*t+12*Math.sin(t*.36),.95,-.05+.04*Math.cos(t*.25),red)
    for(let i=0;i<6;i++){
      const x=(410+i*52+17*t)%1680, y=209+Math.sin(i*6.9)*26-Math.sin(t*.5+i)*4
      ctx.save();ctx.translate(x,y-8*i);ctx.scale(.75+.3*Math.sin(i*31),.8)
      const dy=7+Math.sin(6*t+i)*6
      path('M-18 -'+dy+' Q-5 -7 0 0 Q7 -6 18 -'+dy+' Q9 -1 0 4 Q-7 -2 -18 -'+dy,'#5e3b57')
      ctx.restore()
    }
  }
}
