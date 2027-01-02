import { clamp, ease, raceFrame, cameraGap, type RankHighlights, type Show } from './show';

const tau = Math.PI * 2;
const { sin, cos, min, max, abs } = Math;
type Ctx = CanvasRenderingContext2D;
export function paint(c: Ctx, sheets: Map<string, HTMLImageElement>, show: Show, t: number, highlights: RankHighlights) {
  const { game, players, winner, rows, rival } = show;
  const { width:w, height:h } = c.canvas;
  const n = players.length;
  const u = min(w, h * 1.78);
  const clock = t * show.duration / 1000;
  const car = game === 'car', pond = game === 'duck', pin = game === 'pin';
  const progress = clamp((t - (pin || game==='ufo' ? .095 : .137)) / (pin || game==='ufo' ? .825 : .795));
  const { points, lead, lanes, order, pass } = raceFrame(show, progress);
  const gradient = (top:string, bottom:string, y=0, end=h) => {
    const g = c.createLinearGradient(0, y, 0, end);
    g.addColorStop(0,top); g.addColorStop(1,bottom);
    return g;
  };
  const rect = (x:number,y:number,width:number,height:number,fill:string|CanvasGradient) => {
    c.fillStyle=fill; c.fillRect(x,y,width,height);
  };
  const oval = (x:number,y:number,rx:number,ry:number,color:string) => {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau); c.fillStyle=color; c.fill();
  };
  const box = (x:number,y:number,width:number,height:number,color:string,radius=height/2) => {
    c.beginPath(); c.roundRect(x-width/2,y-height/2,width,height,radius);
    c.fillStyle=color; c.fill();
  };
  const line = (x:number,y:number,a:number,b:number,color:string,weight:number) => {
    c.beginPath(); c.moveTo(x,y); c.lineTo(a,b); c.strokeStyle=color; c.lineWidth=weight; c.stroke();
  };
  const sprite = (file:string,i:number,x:number,y:number,d:number,angle=0) => {
    const image=sheets.get(file)!;
    const tile=image.naturalWidth/5;
    c.save(); c.translate(x,y); c.rotate(angle);
    c.drawImage(image,i%5*tile,Math.floor(i/5)*tile,tile,tile,-d/2,-d/2,d,d);
    c.restore();
  };
  const toy=(i:number,x:number,y:number,d:number,a=0)=>sprite('toys',i,x,y,d,a);
  const glow=(x:number,y:number,r:number) => {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#fff8b4'); g.addColorStop(.62,'#ffeb7380'); g.addColorStop(1,'#fff0a000');
    rect(x-r,y-r,2*r,2*r,g);
  };
  const sparkle=(x:number,y:number,r:number) => {
    for(let j=0;j<6;j++) {
      const a=j*tau/6+clock;
      toy(8,x+r*cos(a),y+r*sin(a),r*(.24+.06*cos(j+clock*9)),a);
    }
  };
  function font(size:number) {
    c.font='800 '+size+'px "CT NanumRound","Malgun Gothic",system-ui,sans-serif';
    c.textAlign='center'; c.textBaseline='middle';
  }
  // 이름표마다 실제 글꼴 너비를 계산한다. 좁은 창의 긴 이름은 두 줄로 나눈다.
  function label(i:number,anchor:number,y:number,limit:number,size:number,active=false,right=false,double=false) {
    const p=players[i];
    const letters=Array.from(p.name);
    let lines=[p.name];
    font(size);
    if (double && letters.length>3 && c.measureText(p.name).width>limit-size*.55) {
      const mid=Math.ceil(letters.length/2);
      lines=[letters.slice(0,mid).join(''),letters.slice(mid).join('')];
    }
    const width=max(...lines.map(s=>c.measureText(s).width));
    const em=min(size,size*limit/(width+size*.7));
    const l=min(limit,(width/size+.7)*em);
    const height=em*(lines.length+.37);
    const x=right?anchor-l/2:anchor;
    box(x,y+em*.104,l,height,'#17274845',em*.45);
    box(x,y,l,height,active?'#ffe05c':'#fffefa',em*.45);
    font(em); c.fillStyle=active?'#482709':'#142d45';
    lines.forEach((str,j)=>c.fillText(str,x,y+em*(j-(lines.length-1)/2+.04),l-em*.48));
  }
  function announce() {
    if (lead<0) return;
    const d=min(w*.039,h*.073);
    const y=.061*h;
    const x=w*.50;
    font(d*.69);
    const who=players[lead].name;
    const length=min(c.measureText(who).width,w*.273);
    const width=length+d*2.94;
    box(x,y+d*.065,width,d*1.25,'#18335536');
    box(x,y,width,d*1.25,'#173556');
    toy(8,x-width/2+d*.61,y,d*.97);
    font(d*.46); c.fillStyle='#ffe258';
    c.fillText(progress>=1?'도착':'선두',x-width/2+d*1.68,y+.04*d);
    font(d*.69); c.fillStyle='#fff';
    c.fillText(who,x+d*.90,y+.044*d,length+.02*d);
  }
  if (game==='ufo') {
    rect(0,0,w,h,gradient('#211947','#6852ae'));
    for (let i=0;i<82;i++) {
      const x=w*((i*.618)%1),y=h*((i*.263)%1);
      oval(x,y,u*.0015,u*.0015,'#fff8ce9c');
      if (i%8===0 && y>h*.13) toy(8,x,y,u*.026,i+.09*sin(clock));
    }
    for (let j=0;j<4;j++) oval(w*j*.33,h*1.05,w*.32,h*(.21+.11*sin(j*4)),'#433f88');
    const cols=min(n,max(w<h ? 4 : 5,Math.ceil(Math.sqrt(n*w/h)))), levels=Math.ceil(n/cols);
    const gap=min(.95*w/cols,h*.34);
    const rowH=h*.685/levels;
    const d=min(gap*.98,rowH*.956,h*.30);
    const spot=(i:number)=>{
      const row=Math.floor(i/cols),count=min(cols,n-row*cols);
      return [w/2+(i%cols-(count-1)/2)*gap,h*.606+(row-(levels-1)/2)*min(rowH,d*1.67)];
    };
    const phase=clamp(t/.78)*4;
    const at=min(3,Math.floor(phase));
    const [ax,ay]=spot(show.visits[at]),[bx,by]=spot(show.visits[at+1]);
    const slide=ease((phase-at-.24)/.76);
    const x=ax+(bx-ax)*slide,y=ay+(by-ay)*slide;
    const lift=ease((t-.79)/.18);
    const ship=min(.217*h,.22*w);
    const sy=.185*h+sin(8*clock)*ship*.025;
    const beam=c.createLinearGradient(x,sy,x,y);
    beam.addColorStop(0,'#76ffffd9'); beam.addColorStop(1,'#b4f9ec20');
    c.beginPath(); c.moveTo(x-ship*.16,sy); c.lineTo(x+ship*.16,sy);
    c.lineTo(x+d*.39,y+d*.32); c.lineTo(x-d*.39,y+d*.32); c.closePath(); c.fillStyle=beam; c.fill();
    oval(x,y+d*.32,d*.39,d*.086,'#abffdfb8');
    const draw=(i:number)=>{
      const [px,py]=spot(i);
      const rising=i===winner?lift:0;
      const cy=py+(sy+ship*.50-py)*rising;
      const selected=(px-x)**2+(py-y)**2<d*d*.07;
      oval(px,py+d*.336,d*.32,d*.062,'#20174d99');
      if(selected) glow(px,cy,d*.58);
      sprite('run10',players[i].animal,px,cy,d,.049*sin(clock*3+i));
      label(i,px,cy+.364*d,gap*.95,min(d*.201,u*.026),selected);
      if(rising>0) sparkle(px,cy,d*.5);
    };
    // 떠오르는 동안 다른 줄의 이름 위를 지나지 않게 나머지는 먼저 어둡게 한다.
    c.globalAlpha=1-ease((t-.765)/.035);
    players.forEach((_,i)=>{ if(i!==winner || t<.765) draw(i); });
    c.globalAlpha=1;
    if(t>=.765) draw(winner);
    toy(0,x,sy,ship,.052*sin(clock*6));
    return;
  }

  if(pin) {
    rect(0,0,w,h,gradient('#281956','#126a93'));
    const lane=min(.92*w/rows,h*.33);
    const col=(i:number)=>w/2+(i-(rows-1)/2)*lane;
    const left=col(0)-lane*.5;
    const top=h*.185;
    const depth=h*.652;
    const size=min(lane*.37,h*.103);
    for(const x of [left,w-left]){
      line(x,h*.133,x,h,'#100e40',u*.023);
      line(x,h*.133,x,h,'#53dccf',u*.009);
      for(let j=0;j<15;j++) oval(x,(.15+j*.06)*h,u*.0025,u*.0025,'#e9ffff');
    }
    for(let i=0;i<rows;i++){
      const x=col(i);
      for(let j=0;j<7;j++){
        const px=x+lane*(j%2===0?-.33:.33);
        const py=top+(j+.6)*depth/7;
        toy(2+(i+j)%2,px,py,min(size*.88,lane*.225));
      }
      oval(x,h*.919,lane*.375,h*.037,'#6cfdeb');
      oval(x,h*.923,lane*.352,h*.032,'#0e163e');
    }
    for(const a of points) {
      const k=abs(a.dodge);
      const angle=a.x*7*Math.PI;
      const diameter=size*(1-k*.26);
      const x=col(a.row)+lane*(.18*sin(angle)*(1-k)+.247*a.dodge);
      const y=top+depth*a.x-diameter*.26*abs(sin(2*angle));
      const lit=a.i===lead;
      if(lit) glow(x,y,diameter*1.2);
      oval(x,y+diameter*.16,diameter*.46,diameter*.34,'#170c4045');
      toy(10+players[a.i].animal%5,x,y,diameter);
      font(diameter*.387); c.fillStyle='#19294c'; c.fillText(players[a.i].badge,x,y,diameter*.49);
      label(a.i,x,y+diameter*.826,lane*(.602-.139*k),min(.022*u,diameter*.447),lit,false,true);
      if (a.x===1) sparkle(x,y,size*.78);
    }
    announce();
    return;
  }

  // 가로 화면은 오른쪽에, 세로 화면은 아래쪽에 고정된 전원 미니맵을 둔다.
  const narrow=w<h*1.15;
  const W=narrow ? w : w*.705, H=narrow ? h*.645 : h;
  const unit=min(W,H*1.6);
  const ink='#112d53', sun='#ffdf58', ice='#87f5ed';
  const title=(s:string,x:number,y:number,sz:number,color:string,limit=w)=>{
    font(sz); c.fillStyle=color; c.fillText(s,x,y+sz*.035,limit);
  };
  const shape=(color:string,...xy:number[])=>{
    c.beginPath(); c.moveTo(xy[0],xy[1]);
    for(let j=2;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1]);
    c.closePath(); c.fillStyle=color; c.fill();
  };
  const check=(x:number,y:number,side:number,cols:number,levels:number)=>{
    for(let a=0;a<cols;a++) for(let b=0;b<levels;b++)
      rect(x+a*side,y+b*side,side+.5,side+.5,(a+b)%2 ? '#fffdeb':ink);
  };
  const sheet=car?'car':pond?'duck':'run10';
  const trackColors=car?['#394b6d','#23365a']:pond?['#17acce','#69e3de']:['#db513e','#ff9863'];
  const sky=(wide:number,horizon:number,scroll:number)=>{
    rect(0,0,wide,horizon,gradient('#51b9f7','#dbf9ff',0,horizon));
    for(let j=0;j<8;j++){
      const x=wide*((j*.21+5.04-.56*scroll)%1.68-.2);
      toy(9,x,horizon*(.26+.16*sin(j*8)),wide*(.12+.032*cos(j)));
    }
    for(let row=0;row<2;row++)for(let j=0;j<9;j++){
      const x=wide*((j*.18+5.12-scroll*(.85+.63*row))%1.62-.22);
      oval(x,horizon*1.06,wide*.19,horizon*(.38+.093*sin(j*47)-row*.14),row?'#49bc8d':'#91db86');
    }
    for(let j=0;j<16;j++){
      const x=wide*((j*.08+5.12-scroll*2.62)%1.28-.12);
      toy(4+j%2,x,horizon*.83,min(wide*.106,horizon*(.45+.12*cos(j))));
    }
    rect(0,horizon*.93,wide,horizon*.07,'#eefbed');
    rect(0,horizon*.93,wide,horizon*.02,'#fff');
    for(let j=0;j<16;j++){
      const x=((j*.08+6.4-scroll*3.8)%1.28-.1)*wide;
      rect(x,horizon*.95,wide*.041,horizon*.043,car?'#ff5343':pond?'#298bbb':'#25aca2');
    }
  };
  // 정면 출발 카메라. 모든 동물의 발끝이 같은 선에 닿는다.
  const start=()=>{
    const horizon=.425*h;
    sky(w,horizon,0);
    rect(0,horizon,w,h-horizon,gradient(trackColors[0],trackColors[1],horizon,h));
    const launch=ease((t-.124)/.05);
    const base=h*(.61+.057*launch);
    const gap=min(.975*w/n,.18*h);
    const d=min(gap*1.22,.19*h)*(1+.07*launch);
    const cell=(i:number)=>w/2+gap*(i-n/2);
    for(let j=0;j<=n;j++){
      const dx=cell(j)-w/2;
      line(w/2+dx*.84,horizon,w/2+dx,h*.612,'#ffffef99',.0026*u);
    }
    for(let j=0;j<=n;j++)
      line(cell(j),h*.612,cell(j),h,'#ffffef99',.0026*u);
    rect(0,h*.612,w,u*.009,'#fffdf2');
    const size=min(.13*h,w*.105), y=.255*h;
    const active=t>.116;
    const banner=min(w*.81,size*6.8);
    for(const side of [-1,1]){
      const x=w/2+side*(banner*.5-size*.22);
      rect(x-size*.093,y,size*.186,horizon-y,ink);
      rect(x-size*.044,y,size*.088,horizon-y,ice);
    }
    box(w/2,y+size*.075,banner,size*1.29,'#255080',size*.29);
    box(w/2,y,banner,size*1.29,ink,size*.29);
    for(const side of [-1,1])check(w/2+side*(banner*.5-size*.68)-size*.36,y-size*.36,size*.18,4,4);
    title(active?'출발!':'준비!',w/2,y,size*.79,active?sun:'#fff');
    const ball=min(u*.011,h*.019);
    for(let j=-1;j<2;j++){
      const on=t>(j+1)*.039;
      oval(w/2+j*ball*2.65,y+size*.68,ball*1.22,ball*1.22,ink);
      oval(w/2+j*ball*2.65,y+size*.68,ball,ball,active?'#5af5af':on?'#ff7053':'#51657c');
    }
    for(let i=0;i<n;i++){
      const x=cell(i+.5), cy=base-d*.37;
      oval(x,base,gap*.38,d*.077,'#0a173241');
      sprite(sheet,players[i].animal,x,cy-d*(.035+.025*sin(i+clock*9))*launch,d);
      label(i,x,h*.76,gap*.968,min(.045*h,.245*gap),false,false,true);
      title(players[i].badge,x,h*.889,min(.062*h,gap*.43),'#fff');
    }
  };
  // 금색 테두리, 왕관과 거리 차이로 숫자를 읽기 전에도 첫 주자가 보인다.
  const crown=(cx:number,cy:number,d:number)=>{
    c.save(); c.translate(cx,cy); c.scale(d,d);
    c.beginPath(); c.moveTo(-.42,.31); c.lineTo(-.53,-.27);
    c.lineTo(-.21,-.065); c.lineTo(0,-.43); c.lineTo(.21,-.065);
    c.lineTo(.53,-.27); c.lineTo(.42,.31); c.closePath();
    c.lineJoin='round'; c.lineWidth=.112; c.strokeStyle=ink; c.stroke();
    c.fillStyle=gradient('#fff8a5','#ffb300',-.36,.35); c.fill();
    line(-.39,.18,.39,.18,'#fff6a8',.061);
    for(const side of [-1,0,1]){
      const px=side*.52, py=side===0?-.43:-.27;
      oval(px,py,.111,.111,ink); oval(px,py,.068,.068,'#ffda46');
    }
    shape('#ec4a39',0,-.144,.1,-.015,0,.109,-.1,-.015);
    c.restore();
  };
  const moves=progress>0 ? highlights.update(order,clock*1000,pass) : [];
  const leadMove=moves[lead];
  const overtaking=!!leadMove?.delta && progress<1;
  const up='#007258', down='#52419e';
  const arrow=(x:number,y:number,r:number,rising:boolean,color:string)=>{
    const a=rising?r:-r;
    shape(color,x,y-a,x+r*.94,y+a*.07,x+r*.4,y+a*.07,x+r*.4,y+a*.88,
      x-r*.4,y+a*.88,x-r*.4,y+a*.07,x-r*.94,y+a*.07);
  };
  // 한 줄의 표식은 항상 같은 학생을 가리킨다. 중계 중인 다섯 명은 민트색, 선두는 금색.
  const mini=()=>{
    const left=narrow?0:W, top=narrow?H:0, wide=w-left, high=h-top;
    const header=narrow?high*.158:high*.115;
    const cols=narrow ? min(3,Math.ceil(n/5)) : Math.ceil(n/24), across=wide/cols;
    const numRows=Math.ceil(n/cols);
    const rh=min((high-header-high*.033)/numRows,high*(narrow?.235:.115));
    const mark=min(.68*rh,.102*across);
    rect(left,top,wide,high,gradient('#173864','#102441',top,h));
    rect(left,top,narrow?wide:unit*.006,narrow?unit*.006:high,ice);
    const head=min(header*.435,wide*.066);
    const x0=left+wide*.06, y0=top+header*.51;
    check(x0,y0-head*.45,head*.3,4,3);
    c.textAlign='left';
    const caption='전체 '+n+'명';
    font(head);c.textAlign='left';c.fillStyle='#fff';c.fillText(caption,x0+head*1.62,y0+head*.05,wide*.39);
    if(narrow)title('50 m',left+wide*.894,y0,head,ice);
    for(let i=0;i<n;i++){
      const {badge,name,animal}=players[i];
      const x=left+Math.floor(i/numRows)*across;
      const y=top+header+(i%numRows+.5)*rh;
      const rank=order.indexOf(i);
      const lit=i===lead, chosen=rank<5;
      const tint=lit?sun:chosen?ice:'#9cb7d1';
      const bx=x+across*.083;
      const compact=cols>1 && across<rh*6;
      const mid=x+across*(compact?.558:.457), end=x+across*.802;
      if(lit)rect(x+across*.022,y-rh*.48,across*.956,rh*.96,'#ffe05c25');
      if(chosen)rect(x+across*.021,y-rh*.38,across*.01,rh*.76,tint);
      title(badge,bx,y,min(mark*.662,across*.067),tint);
      const nameWidth=mid-x-across*.17;
      const em=min(rh*.66,across*(compact ? .102 : .069));
      font(em);
      const halves=Array.from(name), at=Math.ceil(halves.length/2);
      const split=compact && c.measureText(name).width>nameWidth;
      const names=split?[halves.slice(0,at).join(''),halves.slice(at).join('')]:[name];
      const fs=min(em,split?rh*.41:rh*.66,nameWidth/max(...names.map(q=>Array.from(q).length)) * 1.06);
      font(fs); c.textAlign='left';c.fillStyle=lit?sun:'#fff';
      names.forEach((q,j)=>c.fillText(q,x+across*.143,y+fs*(j-(names.length-1)*.5+.043),nameWidth));
      const change=moves[i];
      if(change.delta && progress<1){
        c.save();c.globalAlpha*=change.opacity;
        arrow(mid+across*.016,y,min(across*.028,rh*.243),change.delta>0,change.delta>0?'#61ffd0':'#cbbfff');
        c.restore();
      }
      const startX=mid+across*.071;
      title((rank+1)+'위',x+across*.922,y,min(rh*.509,across*.067),lit?sun:chosen?ice:'#e3edff',across*.14);
      const pos=startX+(end-startX)*points[i].x;
      line(startX,y,end,y,'#ffffff2b',mark*.107);
      line(startX,y,pos,y,tint,mark*.131);
      line(end,y-mark*.42,end,y+mark*.42,'#c0d6ed73',mark*.083);
      const r=mark*(lit?.43:chosen?.349:.245);
      oval(pos,y,r,r,tint);
      if(chosen && !compact){
        oval(pos,y,r*.87,r*.87,ink);
        sprite('run10',animal,pos,y+mark*.052,r*2.28);
      }
      if(i%numRows!==numRows-1)line(x+across*.042,y+rh*.5,x+across*.96,y+rh*.5,'#d4e8ff1a',1);
    }
  };
  if(t<.159){start();return;}
  const first=points[lead].x;
  const surge=ease((progress-.666)/.137);
  const finish=ease((progress-.891)/.109);
  const side=.842+.009*sin(progress*11)-.008*finish;
  const zoom=6.26+surge*1.08;
  const at=(dist:number)=>W*(side+(dist-first)*zoom);
  const horizon=H*(.205-.019*surge+.011*sin(progress*9));
  const floor=H*(n>5 ? .897 : 1);
  const bottom=floor-.019*H, rh=(bottom-horizon)/lanes.length;
  const dy=(j:number)=>horizon+rh*(j+.5);
  c.save();
  c.beginPath();c.rect(0,0,W,H);c.clip();
  sky(W,horizon,progress);
  // 내야 관중과 깃발, 먼 산은 트랙보다 느리게 지나간다.
  for(let j=0;j<19;j++){
    const x=((j*.063+4.788-progress*3.34)%1.197-.095)*W;
    const d=min(unit*.069,horizon*.435);
    if(j%4===1){
      line(x,horizon*.92,x,horizon*.46,'#fff',d*.054);
      const yy=horizon*.46+.042*d*sin(j+clock*18);
      shape(j%3===1?sun:'#fd514a',x,yy,x+d*.64,yy+d*.12,x,yy+d*.35);
    } else sprite('run10',j%15,x,horizon*.849+d*.055*sin(clock*12+j),d);
  }
  rect(0,horizon*.928,W,horizon*.028,'#fff');
  rect(0,horizon,W,H,gradient(trackColors[0],trackColors[1],horizon,H));
  const scroll=first*zoom;
  for(let i=0;i<lanes.length;i++){
    const y=dy(i);
    if(i%2===0)rect(0,y-rh*.5,W,rh,'#fff2c314');
    if(car)c.setLineDash([unit*.055,unit*.032]);
    c.lineDashOffset=scroll*W;
    line(0,y+rh*.5,W,y+rh*.5,pond?'#dcfdff83':'#fffada97',unit*.003);
    if(car)c.setLineDash([]);
    for(let j=0;j<12;j++){
      const f=(j*.1+8.4+i*.061-scroll)%1.2;
      const x=W*(f-.1), yy=y+.4*rh*sin(i*491+j*42);
      if(pond){
        oval(x,yy,unit*.024,unit*.003,'#d3fffcbc');
        if(j%5===2)toy(6,x,y+rh*.42,min(rh*.36,unit*.056));
      } else {
        const len=(.025+.002*i)*unit;
        line(x,yy,x+len,yy,'#ffe4b231',unit*.0025);
        if(car && j%4===0) for(const dx of [0,.02])
          for(const dir of [-1,1])line(x+dx*unit,y,x+(dx-.017)*unit,y+dir*unit*.021,'#7de4de52',unit*.009);
      }
    }
  }
  for(let j=0;j<5;j++){
    const x=at(j*.2);
    if(x<0 || x>W) continue;
    rect(x,horizon,.004*unit,bottom-horizon,'#ffffff7d');
    if(j)title(j*10+'m',x+unit*.048,bottom-rh*.19,min(rh*.25,.032*unit),'#fff8d7c0');
  }
  const goal=at(1), tile=(bottom-horizon)/36;
  if(goal<W)check(goal,horizon,tile,2,36);
  rect(0,bottom,W,H-bottom,car?'#e15844':pond?'#229aaf':'#e0513d');
  for(let j=0;j<15;j++){
    const x=((j*.09+8.1-scroll)%1.35-.12)*W;
    rect(x,bottom,W*.045,H-bottom,'#fff6db');
  }
  const lineX=at(.418);
  if(!car&&!pond && lineX>0&&lineX<W){
    for(let j=0;j<lanes.length;j++)toy(7,lineX,dy(j)+rh*.21,min(.55*rh,.083*W));
  }
  for(const [j,actor] of lanes.entries()){
    const {i,entrance}=actor;
    const p=players[i], dist=points[i].x;
    const rank=order.indexOf(i)+1, lit=i===lead;
    const leg=show.slots.length;
    const afterLead=progress*leg-Math.round(leg*2/3);
    const slip=i===rival ? ease((afterLead+.028)/.288)*(1-ease((afterLead-.638)/.372)):0;
    const push=progress>.677 && progress<1 && i!==rival;
    const rocket=(push && (lit || rank===2 || (rank<5 && progress>.81))) || (moves[i].delta>=4 && moves[i].age<320 && !slip && progress<1);
    const size=min(rh*(1.035+j*.027+(lit?.139:0)),W*(lit?.174:.158));
    const x=W*(side-cameraGap((first-dist)*show.slots.length/6));
    const y=dy(j);
    const step=clock*(2.46+i*.018)+i*.731;
    const stride=sin(step*tau);
    const shadow=y+size*(car?.338:pond?.337:.352);
    const jump=game==='run'?max(0,1-((x-lineX)/(size*1.42))**2):0;
    const cy=y-size*.03+size*(pond?.045*sin(step*3):car?.012*stride:.023*stride)-size*.186*jump+slip*size*.11;
    c.save();
    c.globalAlpha=.74+.26*entrance;
    const change=moves[i], rising=change.delta>0;
    const accent=rising?up:down;
    const pulse=sin(Math.PI*clamp(change.age/310));
    if(change.delta && progress<1){
      c.save();
      c.globalAlpha*=change.opacity;
      const g=c.createLinearGradient(0,y,W,y);
      const tint=lit?'#ffdf58':rising?'#42f4ba':'#b8a9ff';
      g.addColorStop(0,tint+'00');
      g.addColorStop(.55,tint+(lit?'9c':'55'));
      g.addColorStop(1,tint+'15');
      rect(0,y-rh*.485,W,rh*.97,g);
      c.restore();
    }
    if(lit){
      rect(0,y-rh*.49,W,rh*.98,'#ffdb477a');
      for(const dir of [-1,1])line(0,y+dir*rh*.47,W,y+dir*rh*.47,'#ffed88',rh*.029);
      crown(min(.058*W,rh*.58),y,min(.066*W,rh*.67));
      c.save();
      c.beginPath();c.rect(0,y-rh*.493,W,rh*.986);c.clip();
      c.translate(x,y); c.scale(1,min(1,rh*.59/size));
      glow(0,0,size*(.84+.22*pulse));
      c.restore();
      if(overtaking && leadMove.age<430){
        const f=ease(leadMove.age/430);
        for(let b=0;b<10;b++){
          const a=tau*b/10, len=size*(.365+.199*f);
          const dl=size*(.16-.16*f);
          line(x+len*cos(a),cy+len*sin(a),x+(len+dl)*cos(a),cy+(len+dl)*sin(a),'#fff6ab',size*.037);
        }
      }
    }
    // 물보라와 가속 흔적을 각 주자의 움직임에 맞춘다.
    if(car||rocket)for(const l of [-1,0,1]){
      const len=size*(rocket?1.72:.87)*(.94+.063*sin(step*9+l));
      const yy=cy+size*(l*.077+.16);
      const g=c.createLinearGradient(x-len,yy,x,yy);
      g.addColorStop(0,'#7af6ff00');g.addColorStop(.78,rocket?'#ffde52':'#78f5ff');
      rect(x-len,yy,len,size*.048,g);
    }
    for(let a=0;a<(pond?11:5);a++){
      const f=(clock*2.4+a*.219)%1;
      const yy=shadow+(pond?.123*sin(a*13):-.195*f)*size;
      oval(x-(.2+.68*f)*size,yy,size*(.087-.069*f),size*(pond?.026:.047)*(1-f),pond?'#defbffe8':'#fff7e6a5');
    }
    oval(x,shadow,size*.36,size*.047,pond?'#055d8580':'#54201845');
    const frame=slip>.45?11:Math.floor(step*10)%10;
    const angle=pond?.081*sin(clock*5+i)+slip*.48:car?-slip*.28:slip*.26;
    sprite(pond?'duck':car?'car':'run'+frame,p.animal,x,cy,size,angle);
    if(slip>.23 || (lit && progress===1))sparkle(x,cy,size*.51);
    const e=min(rh*.373,W*.046);
    const margin=W*.014;
    const anchor=x-size*(car?.47:pond?.441:.382);
    const badge=min(e*1.12,W*.055);
    const available=max(e*1.31,anchor-margin-badge*1.13);
    const em=min(e,available/(Array.from(p.name).length+.83));
    font(em);
    const length=min(available,c.measureText(p.name).width+em*.76);
    const total=length+badge*1.13;
    const left=anchor-total;
    const tagH=max(badge*1.055,em*1.38);
    box(left+total/2,y+tagH*.092,total,tagH,'#141e4730',tagH*.36);
    box(left+total/2,y,total,tagH,lit?sun:'#fffdf6',tagH*.36);
    const bx=left+badge*.571;
    box(bx,y,badge*.933,badge*.933,lit || !change.delta || progress===1 ? ink : accent,badge*.323);
    title(lit?'1등':rank+'위',bx,y,badge*.477,lit?sun:'#fff',badge*.818);
    title(p.name,anchor-length*.5,y,em,ink,length*.96);
    if(change.delta && progress<1){
      // 숫자와 화살표는 이름표 반대편의 여백에 둬 긴 이름도 그대로 읽힌다.
      const height=min(rh*.415,W*.047)*(1+.105*pulse);
      const width=height*1.68;
      const ax=min(W-width*.5-W*.01,x+size*.44+width*.59);
      const ay=y+(rising?-1:1)*height*.18*ease(change.age/185);
      c.save();
      c.globalAlpha*=change.opacity;
      box(ax,ay+height*.065,width,height,'#1b285444');
      box(ax,ay,width,height,'#ffffff');
      box(ax,ay,width-height*.114,height*.886,lit?sun:accent);
      const color=lit?ink:'#fff';
      arrow(ax-width*.226,ay,height*.295,rising,color);
      title(String(abs(change.delta)),ax+width*.17,ay,height*.637,color,width*.47);
      c.restore();
    }
    if(lit)toy(8,x+size*.34,cy-size*.276,size*.303,.14*sin(clock*10));
    c.restore();
  }
  if(surge>0)for(let i=0;i<23;i++){
    const y=(.215+.757*((i*.618)%1))*H;
    const f=(clock*2.7+i*.23)%1;
    const a=W*(1.14-f*1.32);
    if(a<W*.18||a>W*.88)
      line(a,y,a+W*.085*surge,y,'#ffffff9c',unit*.003);
  }
  if(progress>=1){
    for(let k=0;k<55;k++){
      const x=W*((k*.618+.05*sin(k+clock*4))%1);
      const y=H*((k*.27+(t-.932)*4)%1);
      c.save();c.translate(x,y);c.rotate(clock*8+k);
      rect(0,0,unit*.009,unit*.019,[ice,sun,'#ff5673','#fff'][k%4]);c.restore();
    }
  }
  // 선두권에 합류하는 장면 중 한 구간에 한 쌍을 골라 이름과 실제 순위 변화를 중계한다.
  if(n>5){
    const strip=H-floor, y=floor+strip*.5;
    rect(0,floor,W,strip,'#112746');
    if(pass){
      const cell=(i:number,left:number,from:number,positive:boolean)=>{
        const tone=positive?'#78f8c7':'#d2bfff';
        const d=min(strip*.49,W*.038);
        const mid=left+W*.25;
        const now=order.indexOf(i)+1;
        const name=players[i].name;
        font(d);
        const nw=min(c.measureText(name).width,W*.216);
        const rx=min(d*5.3,W*.201);
        const base=mid-(nw+rx+d)*.5;
        arrow(base+d*.32,y,d*.39,positive,tone);
        title(name,base+d+nw/2,y,d,'#fff',nw);
        const x=base+d+nw;
        title(from+'위',x+rx*.248,y,d*.809,tone,rx*.369);
        const ax=x+rx*.532;
        line(ax-rx*.082,y,ax+rx*.087,y,tone,.076*d);
        line(ax+rx*.026,y-d*.19,ax+rx*.087,y,tone,.076*d);
        line(ax+rx*.026,y+d*.19,ax+rx*.087,y,tone,.076*d);
        title(now+'위',x+rx*.833,y,d,tone,rx*.35);
      };
      rect(0,floor,W*.5,strip,'#123e4b');
      rect(W*.5,floor,W*.5,strip,'#302c57');
      cell(pass.incoming,0,pass.from,true);
      cell(pass.outgoing,W*.5,5,false);
    }else{
      const radius=min(strip*.086,W*.007);
      const end=.93*W;
      line(.066*W,y,end,y,'#7184a0',radius);
      line(.066*W,y,W*(.066+.864*first),y,sun,radius);
      for(let k=0;k<=5;k++)oval((.066+.864*k/5)*W,y,radius,radius,first>=k/5?sun:'#abbed4');
      crown(W*(.066+.864*first),y,radius*4.6);
      check(end+.017*W,y-radius*1.65,radius*1.1,4,3);
    }
  }
  const full=progress>=1;
  const headline=full?'최종 1등':overtaking?'1등 교체!':'현재 1등';
  const d=min(H*.072,W*.058), y=H*.069;
  const pop=overtaking ? sin(Math.PI*clamp(leadMove.age/325)) : 0;
  const name=players[lead].name;
  font(d*.735);
  const nameWidth=min(W*.285,c.measureText(name).width);
  const prefix=d*2.87;
  const width=prefix+nameWidth+d*.73, center=W*.551;
  c.save();
  c.translate(center,y); c.scale(1+pop*.068,1+pop*.068);
  box(0,d*.076,width,d*1.22,'#1e467d64');
  box(0,0,width,d*1.22,sun);
  box((prefix-width)/2+d*.084,0,prefix,d*1.054,ink);
  crown(-width/2+d*.587,0,d*.604);
  title(headline,-width/2+d*1.885,0,d*.459,sun,d*1.86);
  title(name,prefix/2+d*.08,0,d*.735,ink,nameWidth+d*.03);
  c.restore();
  c.restore();
  mini();
  if(t<.196){
    const cut=ease((t-.159)/.037);
    const x=w*(cut*1.44-.23);
    shape(sun,x-.16*w,0,x+.21*w,0,x+.05*w,h,x-.31*w,h);
    shape('#fffde5',x-.1*w,0,x-.03*w,0,x-.19*w,h,x-.26*w,h);
  }
}
