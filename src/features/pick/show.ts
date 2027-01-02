// 같은 학생의 모습과 이름표는 한 묶음으로 움직인다. 연출 난수는 추첨 이후에만 사용한다.
import { labelOf, shuffle, type Rnd } from '../../core/roster';
import type { Student } from '../../core/types';
import { candidates, remaining, games, type PickState, type Game, type Style } from './logic';

export function contestants(s: PickState, present: string[]) {
  const all = candidates(s, present);
  const left = s.mode === 'once' ? remaining(s, all) : [];
  return left.length ? left : all;
}

export interface Player {
  badge: string;
  name: string;
  animal: number;
  row: number;
  // 구간 경계에서 각 주자의 진행 거리
  path: number[];
}
export interface Show {
  game: Game;
  players: Player[];
  winner: number;
  rival: number;
  duration: number;
  visits: number[];
  rows: number;
  slots: number[][];
  exchanges: Exchange[][];
}

export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

export function planShow(style: Style, previous: Game | undefined, pool: string[], id: string,
  roster: Student[], random: Rnd = Math.random): Show | null {
  const n = pool.length;
  if (style === 'quick' || n < 2 || !pool.includes(id)) return null;
  const students = roster.filter(s => pool.includes(s.id)).sort((a,b) => a.no - b.no);
  if (students.length !== n || new Set(students.map(s => s.no)).size !== n) return null;
  const choices = games.filter(g => g !== previous);
  const game = style === 'mix' ? choices[Math.floor(random() * choices.length)] : style;
  const winner = students.findIndex(s => s.id === id);
  const animals = shuffle(Array.from({ length: 15 }, (_, i) => i), random);
  // 핀볼은 한 열에 최대 세 공이 교차한다.
  const rows = chase(game) ? n : Math.min(n,Math.max(5,Math.ceil(n/3)));
  const players: Player[] = students.map((s,i) => ({
    badge: String(s.no), animal: animals[i % animals.length], row: i % rows, path: [],
    name: students.some(other => other !== s && labelOf(other) === labelOf(s))
      ? s.no + ' ' + labelOf(s) : labelOf(s),
  }));
  const others = shuffle(players.map((_, i) => i).filter(i => i !== winner), random);
  const visits = [others[1] ?? winner, others[0], others[2] ?? winner, others[3] ?? others[0], winner];
  const duration = Math.min(game === 'ufo' ? 6400 : game === 'pin' ? 7800 : 8700,
    n === 2 ? 5400 : n <= 5 ? 6700 : n <= 9 ? 7800 : 8700);
  const common = {game, players, winner, rows, duration, visits};
  if (chase(game)) return { ...common, ...prepareChase(players, winner, random) };
  const lanes = shuffle(Array.from({length: rows}, (_,i) => i).filter(i => i !== winner%rows), random);
  const rivalRow = lanes[0];
  const leaders = [ -1, lanes[1] ?? winner%rows, lanes[2] ?? rivalRow, lanes[3] ?? lanes[1] ?? winner%rows,
    rivalRow, lanes[1] ?? rivalRow, winner%rows ];
  let rival = rivalRow;
  // 때로는 중간 무리에서 치고 나온다. 출발 위치와 특정 구간의 꼴찌가 당첨을 예고하지 않는다.
  const lateBurst = random() < .62;
  const surgeAt = lateBurst ? 2 : 1;
  for (let row=0; row<rows; row++) {
    const order = players.flatMap((p,i) => p.row === row ? [i] : []);
    const passAt = 2 + Math.floor(random()*2);
    // 한 구간에 이웃한 둘만 추월할 수 있다. 1~2구간에 선정된 주자를 뒤쪽으로 보낸다.
    for (let k=0; k<=6; k++) {
      const at = order.indexOf(winner);
      let swap = -1;
      if (at >= 0) {
        if (k===2 && !lateBurst && at===2) swap=1;
        if ((k===2 || k===3) && at<Math.min(surgeAt,order.length-1)) swap=at;
        if ((k===6 || (k===5 && at===2)) && at>0) swap=at-1;
      } else if (order.length>1 && (k===passAt || (k===5 && row===rivalRow))) {
        swap = Math.floor(random()*(order.length-1));
      }
      if (swap >= 0) [order[swap],order[swap+1]] = [order[swap+1],order[swap]];
      if (row===rivalRow && k===4) rival=order[0];
      for (const [place,i] of order.entries()) {
        let x = [.66, .335, .01][place];
        if (k>0) {
          x = [.637,.316,.005][place]+random()*(place ? .02 : .071);
          if (!place && leaders[k]===row) x=[0,.80,.85,.825,.905,.789,1][k];
          if (k===3 && i===winner) x=lateBurst ? .013 : .316;
          if (k===4 && i===winner) x=lateBurst ? .046 : .323;
          if (k===5 && i===winner) x=place ? .388 : .533;
          if (k===5 && i===rival) x=place ? .30 : .616;
          if (k===6 && !place && i!==winner) x=.689+random()*.13;
        }
        players[i].path.push(x);
      }
    }
  }
  return { ...common, rival, slots:[], exchanges:[] };
}

// 한 명당 하나의 레인. 순위와 중계 화면은 같은 전진 거리(0~1)를 사용한다.
// 각 구간에서 선두권에 한 명씩 합류해도 함께 달리는 주자는 화면 위치를 유지한다.
export function chase(game: Game) {
  return game === 'run' || game === 'duck' || game === 'car';
}

// 마지막 구간 전에는 당첨자와 무관하게 전원이 화면에 등장한다.
// 이전 선두는 유지하고 한 구간에 최대 네 자리를 시차를 두고 교체한다.
function chaseOrders(n:number, winner:number, random:Rnd) {
  const all=Array.from({length:n},(_,i)=>i);
  const orders=[shuffle(all,random)];
  const unseen=new Set(orders[0].slice(5));
  const stages=Math.max(4,Math.ceil(unseen.size/4));
  const counts=shuffle(Array.from({length:stages},(_,k)=>Math.floor((unseen.size+k)/stages)),random);
  const leaders=new Set([orders[0][0]]);
  for(let k=1;k<=stages+1;k++){
    const prev=orders[k-1];
    const top=prev.slice(0,5), back=prev.slice(5);
    const last=k===stages+1;
    const fresh=shuffle(back.filter(i=>unseen.has(i)),random);
    if(k===1 && n>=9){
      const deep=prev[n-2];
      fresh.splice(fresh.indexOf(deep),1);
      fresh.unshift(deep);
    }
    const incoming=last ? [] : fresh.slice(0,counts[k-1]);
    if(last && back.includes(winner))incoming.push(winner);
    const capacity=Math.min(back.length, n>=10 ? 3 : 2);
    const target=Math.max(incoming.length,capacity-(capacity>1 && random()<.38 ? 1 : 0));
    const returns=shuffle(back.filter(i=>!unseen.has(i) && !incoming.includes(i)),random);
    incoming.push(...returns.slice(0,target-incoming.length));
    incoming.forEach(i=>unseen.delete(i));

    // 기존 선두를 한 구간 더 보여 줘 추월당하는 순간도 보이게 한다.
    const keep=[top[0]];
    if(last && top.includes(winner) && winner!==top[0])keep.push(winner);
    const rest=shuffle(top.filter(i=>!keep.includes(i) && !(k===1 && incoming.length>0 && top.length===5 && i===top[4])),random);
    keep.push(...rest.slice(0,top.length-incoming.length-keep.length));
    const group=shuffle([...keep,...incoming],random);
    const first=last ? winner : (group.find(i=>!leaders.has(i)) ?? group.find(i=>i!==top[0])!);
    leaders.add(first);
    const tail=shuffle(all.filter(i=>!group.includes(i)),random);
    orders.push([first,...group.filter(i=>i!==first),...tail]);
  }
  return orders;
}

// 진행 거리는 계속 증가한다. 카메라에서만 선두의 간격을 확대한다.
export function cameraGap(gap:number) {
  const squared=Math.max(0,gap)**2;
  return .49*squared/(squared+.0095**2);
}

interface Exchange {
  incoming:number;
  outgoing:number;
  from:number;
  phase:number;
}

function prepareChase(players:Player[],winner:number,random:Rnd) {
  const orders=chaseOrders(players.length,winner,random);
  const slots:number[][]=[];
  const exchanges:Exchange[][]=[];
  players.forEach(p=>p.path.push(0));
  orders.forEach((order,k)=>{
    const top=order.slice(0,5);
    const prior=orders[k-1] ?? order;
    const incoming=top.filter(i=>!prior.slice(0,5).includes(i));
    const outgoing=prior.slice(0,5).reverse().filter(i=>!top.includes(i));
    // 한 번에 한 자리씩 교체한다. 연속으로 남아 있는 학생의 세로 위치는 고정한다.
    const passes=incoming.map((i,j)=>({
      incoming:i, outgoing:outgoing[j], from:prior.indexOf(i)+1,
      phase:incoming.length===1 ? .38 : .50+(j-(incoming.length-1)/2)*(incoming.length===4 ? .16 : .195),
    }));
    exchanges.push(passes);
    slots.push(k===0 ? top.slice().sort((a,b)=>a-b) : slots[k-1].map(i=>
      passes.find(p=>p.outgoing===i)?.incoming ?? i));
    order.forEach((i,rank)=>{
      const gap=rank<5 ? [0,.029,.044,.057,.071][rank]
        : .091+.041*(rank-5)/Math.max(1,order.length-6);
      players[i].path.push((k+1-gap*3)/orders.length);
    });
  });
  return {rival:orders[Math.round(orders.length*2/3)-1][0],slots,exchanges};
}

function chaseFrame(show:Show, progress:number) {
  const legs=show.slots.length;
  const t=clamp(progress), u=t*legs;
  const k=Math.min(legs-1,Math.floor(u)), f=u-k;
  const passes=show.exchanges[k];
  const points=show.players.map((p,i)=>{
    // 구간 수와 관계없이 같은 속도 곡선을 사용한다.
    const from=(k/legs-p.path[k])*legs/6, to=((k+1)/legs-p.path[k+1])*legs/6;
    const change=passes.find(a=>a.incoming===i || a.outgoing===i);
    let gap=from+(to-from)*ease(f);
    if(change){
      // 두 학생이 같은 시각에 5·6위 경계를 통과한다. 앞뒤 구간은 매끄럽게 이어진다.
      const at=change.phase, edge=.040;
      gap=f<at ? from+(edge-from)*ease(f/at) : edge+(to-edge)*ease((f-at)/(1-at));
    }
    // 2·3등이 동시에 달려들어도 왕관이 잠깐 엉뚱한 주자에게 넘어가지 않게 한다.
    // 직전 선두와 새 선두가 만날 때 두 주자만 경합한다.
    if(k>0 && ((from===0)!==(to===0))){
      const meet=.61+.04*Math.sin(k*3.97), neck=.009;
      const start=change?.phase ?? 0;
      if(f>=start) {
        const initial=change ? .040 : from;
        gap=f<meet ? initial+(neck-initial)*ease((f-start)/(meet-start))
          : neck+(to-neck)*ease((f-meet)/(1-meet));
      }
    }
    return {i,row:i,x:t-gap*6/legs,dodge:0};
  });
  const order=points.slice().sort((a,b)=>b.x-a.x || a.i-b.i).map(p=>p.i);
  const focus=order.slice(0,5);
  const lanes=show.slots[Math.max(0,k-1)].map(old=>{
    const change=passes.find(a=>a.outgoing===old);
    if(!change)return {i:old,entrance:1};
    const i=focus.includes(change.incoming) ? change.incoming : old;
    return {i,entrance:ease(Math.abs(f-change.phase)/.117)};
  });
  // 하단에는 대표 추월 한 건을 한 구간 동안 유지한다. 양쪽 모두 실제 현재 등수로 표시한다.
  const pass=[...passes,...(show.exchanges[k-1] ?? [])].find(a=>
    focus.includes(a.incoming) && !focus.includes(a.outgoing)) ?? null;
  return {points,pass,lead:progress<=0 ? -1 : order[0],lanes,order};
}

// 같은 줄의 두 주자가 가까워지면 서로 다른 쪽으로 살짝 비켜 간다.
// 교차 중에 순위로 방향을 바꾸면 순간이동하므로, 학생의 원래 자리로 방향을 고정한다.
export function raceFrame(show: Show, progress: number) {
  if (chase(show.game)) return chaseFrame(show,progress);
  const u = clamp(progress)*6;
  const k = Math.min(5,Math.floor(u)), phase = u-k;
  // 같은 줄은 같이 움직이되, 줄마다 가속 시점을 조금씩 엇갈리게 한다.
  const fractions = Array.from({ length: show.rows }, (_,r) =>
    ease(phase + .116 * Math.sin(phase*Math.PI) * Math.sin(r*2.35 + k*1.94)));
  const points = show.players.map((p,i) => ({
    i, row:p.row, x:p.path[k]+(p.path[k+1]-p.path[k])*fractions[p.row], dodge:0,
  }));
  for (const a of points) {
    for (const b of points) {
      if (a.row!==b.row || a.i>=b.i) continue;
      const amount = ease((.307-Math.abs(a.x-b.x))/.084);
      if (amount>Math.abs(a.dodge)) a.dodge=-amount;
      if (amount>Math.abs(b.dodge)) b.dodge=amount;
    }
  }
  const lead = points.reduce((a,b) => b.x>a.x ? b : a);
  return { points, pass:null, lanes:[], order:[], lead: progress<.025 ? -1 : lead.i };
}

// 경주마다 새로 만든다. 같은 방향의 연속 추월은 한 번에 읽도록 합산한다.
export class RankHighlights {
  private previous: number[] = [];
  private moves: { delta: number; at: number }[] = [];

  update(order: number[], now: number, pass: Exchange | null = null) {
    const ranks: number[] = [];
    order.forEach((i,rank) => { ranks[i]=rank; });
    const changes = ranks.map((rank,i) => {
      const step = (this.previous[i] ?? rank)-rank;
      const last = this.moves[i];
      if (step) {
        const combine = last && now-last.at<440 && last.delta*step>0;
        this.moves[i] = {delta:step+(combine ? last.delta : 0), at:now};
      }
      const move = this.moves[i];
      const age = move ? now-move.at : Infinity;
      const lifetime = rank===0 ? 770 : 610;
      // 대표 추월은 중간에 한 번 더 밀렸다가 올라와도 자막과 같은 기준 순위를 쓴다.
      const origin = i===pass?.incoming ? pass.from : i===pass?.outgoing ? 5 : null;
      const delta = origin===null ? move?.delta : origin-(rank+1);
      return { delta:age<lifetime ? delta : 0, age, opacity:ease((lifetime-age)/125) };
    });
    this.previous = ranks;
    return changes;
  }
}
