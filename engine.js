// Front Mates — moteur de règles (partagé par la page et les tests)
(function(){

const N=9,D4=[[1,0],[-1,0],[0,1],[0,-1]],DG=[[1,1],[1,-1],[-1,1],[-1,-1]];
const CH={
  poisson:{n:'Le poisson',k:'Fac/add',obl:0,rem:0,ab:'Nager en diagonale',d:'Après son mouvement de base, peut en plus se déplacer de 1 case en diagonale.'},
  golem:{n:'Le golem',k:'Fac/add',obl:0,rem:0,ab:'Pétrifier',d:"Peut en plus choisir un personnage ennemi qui ne pourra pas être joué au prochain tour. Si, à la fin de son action, un de ses alliés est adjacent à cet ennemi, il peut aussi jouer cet allié."},
  ange:{n:"L'ange",k:'Obl/add',obl:1,rem:0,ab:'Bannir une case',d:"Doit choisir une case interdite à l'ennemi au prochain tour (ni passage, ni arrivée), jamais une case de roi. Peut aussi bouger."},
  villageois:{n:'Le villageois',k:'Fac/add',obl:0,rem:0,ab:'Se téléporter',d:'En plus de son mouvement de base, peut se téléporter sur n\'importe quelle case adjacente à un allié.'},
  hyene:{n:'La hyène',k:'Fac/rem',obl:0,rem:1,ab:'Bondir de 2',d:"Au choix : son mouvement de base de 1 case, ou un bond d'exactement 2 cases en ligne droite (la case du milieu doit être libre)."},
  bouffon:{n:'Le bouffon',k:'Fac/add',obl:0,rem:0,ab:'Déplacer le roi',d:'Peut en plus déplacer son roi de 1 case, vers une case adjacente à un allié.'},
  doudou:{n:'Le doudou',k:'Fac/rem',obl:0,rem:1,ab:'Échanger',d:'Au lieu de bouger, échange sa place avec un allié (hors roi), puis cet allié est joué tout de suite.'},
  infirmiere:{n:"L'infirmière",k:'Fac/add',obl:0,rem:0,ab:'Déplacer un allié isolé',d:"Après son mouvement de base, peut en plus déplacer de 1 case un allié, ou elle-même, qui n'est adjacent à personne (ni allié, ni ennemi)."},
  sorciere:{n:'La sorcière',k:'Obl/add',obl:1,rem:0,ab:'Jeter un sort',d:'Doit, si possible, déplacer de 1 case un ennemi situé à exactement 2 cases en ligne droite. Peut aussi bouger.'},
  conquerant:{n:'Le conquérant',k:'Obl/rem',obl:1,rem:1,ab:'Conquérir',d:"Au lieu de bouger, doit se déplacer sur n'importe quelle case vide du plateau."},
  photographe:{n:'La photographe',k:'Fac/add',obl:0,rem:0,ab:'Flash',d:"Peut en plus étourdir un ennemi adjacent (il ne pourra pas être joué au prochain tour), puis se rendre sur une case libre adjacente à cet ennemi."},
  zombie:{n:'Le zombie',k:'Fac/rem',obl:0,rem:1,ab:'Tombes',d:"Au lieu de bouger, laisse une tombe sur sa case, en creuse une autre sur une case libre non adjacente à un ennemi, puis disparaît. Au début de ton tour suivant, les deux tombes sont retirées et tu choisis sur laquelle il réapparaît. Les tombes sont infranchissables."},
  druide:{n:'Le druide',k:'Fac/rem',obl:0,rem:1,ab:'Pas de côté',d:"Au lieu de bouger, fait se déplacer en diagonale un allié adjacent, puis cet allié est joué tout de suite."},
  chevalier:{n:'Le chevalier',k:'Fac/rem',obl:0,rem:1,ab:'Protéger',d:"Au lieu de bouger, protège les 4 cases autour de lui. Si, à la fin du tour adverse, un ennemi est sur une case protégée, tu peux déplacer le roi adverse de 1 case, puis un de tes alliés ou ton roi de 1 case."},
  barde:{n:'Le barde',k:'Obl/add',obl:1,rem:0,ab:'Rassembler',d:"Doit, si possible, faire venir à côté de lui un allié qui n'est pas adjacent mais n'en est qu'à 1 pas. Peut aussi bouger."}
};
let QUIET=false;
// cartes : 9 lignes de haut (rangée 9) en bas (rangée 1), symétriques par rotation de 180°
// . normale  # trou  = pont  A case allié  K case roi  P portail (relié à la case opposée)  T tour de guet  E case élan
const MAPS=[
  {id:'classic',rows:['.........','.........','.........','..A...K..','.........','..K...A..','.........','.........','.........']},
  {id:'river',rows:['.........','.........','.........','.K..E..A.','#=##=##=#','.A..E..K.','.........','.........','.........']},
  {id:'portals',rows:['.........','.........','.P.....P.','.........','A..#K#..A','.........','.P.....P.','.........','.........']},
  {id:'crater',rows:['.........','.........','..K...A..','...###...','.E.#T#.E.','...###...','..A...K..','.........','.........']},
  {id:'ramparts',rows:['.........','.........','##.#E#.##','......A..','.K..T..K.','..A......','##.#E#.##','.........','.........']}
].map(m=>{const t=m.rows.join('');return {...m,t,sp:Object.fromEntries([...t].map((x,i)=>[i,x]).filter(([,x])=>/[AKPTE]/.test(x)))}});
// carte de la partie en cours : fixée à chaque entrée du moteur (use)
let MP=MAPS[0],CUR=null;
const use=s=>{MP=MAPS[s&&s.map|0]||MAPS[0];CUR=s};
// tombes du zombie : infranchissables pour tout le monde
const tomb=i=>!!(CUR&&CUR.zb&&CUR.zb.length&&CUR.zb.some(z=>z.cells.includes(i)));
const onB=(r,c)=>r>=0&&r<N&&c>=0&&c<N;
const hole=(r,c)=>MP.t[r*N+c]==='#';
const inB=(r,c)=>onB(r,c)&&!hole(r,c)&&!tomb(r*N+c);
const sq=(r,c)=>'ABCDEFGHI'[c]+(N-r);
const tile=(s,r,c)=>(MAPS[s&&s.map|0]||MAPS[0]).t[r*N+c];
const at=(s,r,c)=>s.pc.find(q=>q.r===r&&q.c===c);
const byId=(s,id)=>s.pc.find(q=>q.id===id);
const king=(s,o)=>s.pc.find(q=>q.t==='roi'&&q.o===o);
const man=(a,b)=>Math.abs(a.r-b.r)+Math.abs(a.c-b.c);
const home=(o,r)=>o===0?r>=N-2:r<2;
const nbrs=(s,r,c)=>D4.map(d=>at(s,r+d[0],c+d[1])).filter(Boolean);

function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function newGame(m,ex){
  const d=shuffle(Object.keys(CH));
  // mode expert : 2 jetons retirés, puis sélection à tour de rôle (les Noirs choisissent en premier) jusqu'à 4 chacun
  // en ligne : les deux joueurs votent d'abord pour le mode (normal ou expert)
  if(ex==='vote')return {...newGame(m),vote:[-1,-1],hand:[[],[]],out:[],pend:[],step:{k:'vote'},log:[['votes',{}]]};
  if(ex)return {...newGame(m),ex:1,pool:d.slice(2),hand:[[],[]],out:d.slice(0,2),pend:[],turn:1,step:{k:'draft'},log:[['draft',{}]]};
  // on retire tous les personnages sauf 8, puis 4 pour chaque joueur
  return {map:m>=0&&m<MAPS.length?m:0,zb:[],prot:[[],[]],kb:-1,pc:[],hand:[d.slice(-8,-4),d.slice(-4)],out:d.slice(0,-8),cap:[0,0],kp:[0,0],turn:0,pend:[0,1],step:{k:'deploy'},ban:[[],[]],blk:[[],[]],played:[],combo:false,kmv:0,tmv:0,stack:[],tq:[],win:-1,nid:1,log:[['shuffle',{}]]};
}
function clone(s){return {...s,pc:s.pc.map(q=>({...q})),hand:s.hand.map(h=>h.slice()),cap:s.cap.slice(),kp:s.kp.slice(),pend:s.pend.slice(),ban:s.ban.map(b=>b.slice()),blk:s.blk.map(b=>b.slice()),played:s.played.slice(),stack:s.stack.map(x=>({...x})),tq:s.tq.slice(),step:{...s.step},pool:s.pool?s.pool.slice():undefined,zb:(s.zb||[]).map(z=>({...z,p:{...z.p},cells:z.cells.slice()})),prot:(s.prot||[[],[]]).map(x=>x.slice())}}
// journal : entrées [clé, paramètres], traduites à l'affichage
function lg(s,k,v){if(!QUIET)s.log=[[k,v||{}],...s.log].slice(0,40)}

// actions possibles d'un personnage selon son état d'activation f {mv,ab}
function pieceActs(s,P,f,m){
  use(s);
  const p=P.o,o=1-p,t=CH[P.t],out=[],bn=s.ban[p];
  const ok=(r,c)=>inB(r,c)&&!bn.includes(r*N+c);
  const enter=(r,c)=>{if(!ok(r,c))return false;const q=at(s,r,c);return !q||(q.o!==p&&q.t==='roi')};
  if(!f.mv&&!(t.obl&&t.rem)&&!(t.rem&&f.ab))
    for(const[dr,dc]of D4)if(enter(P.r+dr,P.c+dc))out.push({a:'mv',r:P.r+dr,c:P.c+dc});
  const ab=[];
  if(!f.ab&&!(t.rem&&f.mv)){
    const mine=s.pc.filter(q=>q.o===p&&q.t!=='roi'&&q.id!==P.id), foes=s.pc.filter(q=>q.o===o&&q.t!=='roi');
    switch(P.t){
      case 'poisson':if(f.mv)for(const[dr,dc]of DG)if(enter(P.r+dr,P.c+dc))ab.push({a:'dg',r:P.r+dr,c:P.c+dc});break;
      case 'golem':for(const q of(m==='lite'?foes.slice(0,1):foes))ab.push({a:'gol',id:q.id});break;
      case 'ange':{
        let cells=[];const K=king(s,p);
        if(m==='ai'&&K){for(const[dr,dc]of D4)if(inB(K.r+dr,K.c+dc))cells.push((K.r+dr)*N+K.c+dc)}
        if(!cells.length)for(let i=0;i<N*N;i++)cells.push(i);
        cells=cells.filter(i=>inB(Math.floor(i/N),i%N)).filter(i=>{const q=at(s,Math.floor(i/N),i%N);return !(q&&q.t==='roi')});
        if(m==='lite')cells=cells.slice(0,1);
        for(const i of cells)ab.push({a:'ban',r:Math.floor(i/N),c:i%N});break}
      case 'villageois':
        for(let r=0;r<N;r++)for(let c=0;c<N;c++){
          if(!ok(r,c)||at(s,r,c))continue;
          const nb=nbrs(s,r,c);
          if(nb.some(q=>q.o===p&&q.id!==P.id))ab.push({a:'tp',r,c});
        }break;
      case 'hyene':for(const[dr,dc]of D4){const mr=P.r+dr,mc=P.c+dc;if(((onB(mr,mc)&&hole(mr,mc))||(ok(mr,mc)&&!at(s,mr,mc)))&&enter(P.r+2*dr,P.c+2*dc))ab.push({a:'hy',r:P.r+2*dr,c:P.c+2*dc})}break;
      case 'bouffon':{const K=king(s,p);if(K)for(const[dr,dc]of D4){const r=K.r+dr,c=K.c+dc;if(enter(r,c)&&!s.ban[o].includes(r*N+c)&&nbrs(s,r,c).some(q=>q.o===p&&q.t!=='roi'))ab.push({a:'bf',r,c})}break}
      case 'doudou':for(const q of mine)if(!s.blk[p].includes(q.id)&&!s.played.includes(q.id)&&ok(q.r,q.c)&&ok(P.r,P.c))ab.push({a:'sw',id:q.id});break;
      case 'infirmiere':if(f.mv)for(const q of[P,...mine]){if(nbrs(s,q.r,q.c).length)continue;for(const[dr,dc]of D4)if(enter(q.r+dr,q.c+dc))ab.push({a:'nu',id:q.id,r:q.r+dr,c:q.c+dc})}break;
      case 'sorciere':for(const q of foes){
        if(!((q.r===P.r&&Math.abs(q.c-P.c)===2)||(q.c===P.c&&Math.abs(q.r-P.r)===2)))continue;
        for(const[dr,dc]of D4){const r=q.r+dr,c=q.c+dc;if(inB(r,c)&&!at(s,r,c))ab.push({a:'wi',id:q.id,r,c})}
      }break;
      case 'conquerant':{
        const ek=king(s,o),mk=king(s,p);let L=[];
        for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(ok(r,c)&&!at(s,r,c))L.push({r,c});
        if(m==='ai'){const near=L.filter(x=>(ek&&man(x,ek)<=2)||(mk&&man(x,mk)===1));if(near.length)L=near}
        if(m==='lite')L=L.slice(0,1);
        for(const x of L)ab.push({a:'cq',r:x.r,c:x.c});break}
      case 'photographe':for(const q of foes){
        if(man(q,P)!==1)continue;
        for(const[dr,dc]of D4){const r=q.r+dr,c=q.c+dc;if(ok(r,c)&&!at(s,r,c))ab.push({a:'ph',id:q.id,r,c})}
      }break;
      case 'zombie':{
        const ek=king(s,o);let L=[];
        for(let r=0;r<N;r++)for(let c=0;c<N;c++){if(!ok(r,c)||at(s,r,c))continue;if(nbrs(s,r,c).some(q=>q.o===o))continue;L.push({r,c})}
        if(m==='ai'&&ek){const near=L.filter(x=>man(x,ek)<=3);if(near.length)L=near}
        if(m==='lite')L=L.slice(0,1);
        for(const x of L)ab.push({a:'zt',r:x.r,c:x.c});break}
      case 'druide':for(const q of mine){
        if(man(q,P)!==1||s.blk[p].includes(q.id)||s.played.includes(q.id))continue;
        for(const[dr,dc]of DG)if(enter(q.r+dr,q.c+dc))ab.push({a:'dr',id:q.id,r:q.r+dr,c:q.c+dc});
      }break;
      case 'chevalier':ab.push({a:'kv',r:P.r,c:P.c});break;
      case 'barde':for(const q of mine){
        if(man(q,P)===1)continue;
        for(const[dr,dc]of D4){const r=q.r+dr,c=q.c+dc;if(ok(r,c)&&!at(s,r,c)&&man({r,c},P)===1)ab.push({a:'bd',id:q.id,r,c})}
      }break;
    }
  }
  out.push(...ab);
  if((f.mv||f.ab)&&!(t.obl&&ab.length))out.push({a:'end'});
  return out;
}
const F0={mv:0,ab:0};
function legal(s,m){
  use(s);
  if(s.win>=0)return[];
  const L=[];
  if(s.step.k==='vote')return[];
  if(s.step.k==='draft')return s.pool.map(t=>({a:'pick',t}));
  if(s.pend.length){
    const p=s.pend[0],first=!s.kp[p];
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(inB(r,c)&&!at(s,r,c)&&(!first||home(p,r))&&!s.ban[1-p].includes(r*N+c)&&!boxed(s,{r,c}))L.push({a:'king',r,c});
    return L;
  }
  const p=s.turn,st=s.step;
  if(st.k==='deploy'){
    // placement : sur une case libre de ses deux rangées de départ, sans jouer le personnage
    const free=(r,c)=>inB(r,c)&&!at(s,r,c);
    let cells=[];
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(home(p,r)&&free(r,c))cells.push([r,c]);
    if(!cells.length)for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(free(r,c))cells.push([r,c]);
    if(m==='ai'){const K=king(s,p),ek=king(s,1-p);if(K){const near=cells.filter(([r,c])=>Math.abs(K.r-r)+Math.abs(K.c-c)<=3);if(near.length)cells=near}}
    if(m==='lite')cells=cells.slice(0,1);
    for(const t of new Set(s.hand[p]))for(const[r,c]of cells)L.push({a:'dep',t,r,c});
    return L;
  }
  if(st.k==='select'){
    for(const q of s.pc)if(q.o===p&&q.t!=='roi'&&!s.blk[p].includes(q.id)&&!s.played.includes(q.id)&&pieceActs(s,q,F0,'lite').length)L.push({a:'sel',id:q.id});
    if(!L.length)L.push({a:'pass'});
    L.push(...freeActs(s,m));
    return L;
  }
  if(st.k==='kend')return[...freeActs(s,m),{a:'kskip'}];
  if(st.k==='elan')return[...elSteps(s,byId(s,st.id)),{a:'eskip'}];
  if(st.k==='zomb'){const z=(s.zb||[]).find(z=>z.o===p);return z?z.cells.map(i=>({a:'zr',r:Math.floor(i/N),c:i%N})):[{a:'zr',r:-1,c:-1}]}
  if(st.k==='kn1'){const K=king(s,1-p);if(K)for(const[dr,dc]of D4){const r=K.r+dr,c=K.c+dc;if(inB(r,c)&&!at(s,r,c))L.push({a:'kk',r,c})}L.push({a:'kn1skip'});return L}
  if(st.k==='kn2'){for(const q of s.pc){if(q.o!==p)continue;for(const[dr,dc]of D4){const r=q.r+dr,c=q.c+dc;if(!inB(r,c)||s.ban[p].includes(r*N+c))continue;const x=at(s,r,c);if(!x||(x.o!==p&&x.t==='roi'))L.push({a:'ka',id:q.id,r,c})}}L.push({a:'kn2skip'});return L}
  if(st.k==='act')return pieceActs(s,byId(s,st.id),st,m);
  if(st.k==='combo')return[{a:'combo'},{a:'skip'}];
  if(st.k==='gbonus')return[...st.ids.map(id=>({a:'gb',id})),{a:'gskip'}];
  if(st.k==='kcell')return kSteps(s);
  if(st.k==='acell')return[...st.ids.map(id=>({a:'ap',id})),{a:'apskip'}];
  return L;
}
function capture(s,p,K){
  s.pc=s.pc.filter(q=>q!==K);s.cap[p]++;
  lg(s,'cap',{p,n:s.cap[p]});
  if(s.cap[p]>=WIN){s.win=p;lg(s,'win',{p})}
  else s.pend.push(K.o);
}
function moveTo(s,P,r,c){const q=at(s,r,c);if(q&&q!==P)capture(s,P.o,q);P.r=r;P.c=c}
function startAct(s,id){s.played.push(id);s.step={k:'act',id,mv:0,ab:0}}
// cases stratégiques : déclenchées quand un personnage du joueur actif y arrive
// à l'arrivée : case allié et case élan (en file), portail (immédiat) ; cases roi et tours agissent par contrôle
function land(s,Q){
  if(!Q||Q.o!==s.turn||Q.t==='roi')return;
  const x=MP.sp[Q.r*N+Q.c];
  if(x==='A'||x==='E')s.tq.push({k:x,id:Q.id});
  if(x==='P'){const r=N-1-Q.r,c=N-1-Q.c;if(inB(r,c)&&!at(s,r,c)&&!s.ban[Q.o].includes(r*N+c)){lg(s,'pt',{t:Q.t,sq:sq(r,c)});Q.r=r;Q.c=c}}
}
// case contrôlée = un de ses personnages est dessus
const ctrl=(s,p,x)=>s.pc.some(q=>q.o===p&&q.t!=='roi'&&MP.sp[q.r*N+q.c]===x);
// déplacement libre du roi : une fois par tour tant qu'on contrôle une case roi, hors action de personnage,
// seulement si le roi est adjacent à un allié OU si la case d'arrivée est adjacente à un allié
function kFree(s){
  const p=s.turn,K=king(s,p);
  if(s.kmv||!K||!ctrl(s,p,'K'))return[];
  const ally=(r,c)=>nbrs(s,r,c).some(q=>q.o===p&&q.t!=='roi');
  const near=ally(K.r,K.c);
  return kSteps(s).filter(a=>near||ally(a.r,a.c)).map(a=>({a:'kf',r:a.r,c:a.c}));
}
// tour de guet : une fois par tour, bannir une case pour l'adversaire (jamais une case de roi)
function tFree(s,m){
  if(s.tmv||!ctrl(s,s.turn,'T'))return[];
  const p=s.turn,o=1-p,K=king(s,p);let cells=[];
  if(m==='ai'&&K)for(const[dr,dc]of D4)if(onB(K.r+dr,K.c+dc))cells.push((K.r+dr)*N+K.c+dc);
  if(!cells.length)for(let i=0;i<N*N;i++)cells.push(i);
  cells=cells.filter(i=>{const r=Math.floor(i/N),c=i%N;if(!inB(r,c)||s.ban[o].includes(i))return false;const q=at(s,r,c);return !(q&&q.t==='roi')});
  if(m==='lite')cells=cells.slice(0,1);
  return cells.map(i=>({a:'tb',r:Math.floor(i/N),c:i%N}));
}
const freeActs=(s,m)=>[...kFree(s),...tFree(s,m)];
// case élan : le personnage arrivé peut faire tout de suite 1 pas de base en plus
function elSteps(s,P){
  const p=P.o,L=[];
  for(const[dr,dc]of D4){const r=P.r+dr,c=P.c+dc;if(!inB(r,c)||s.ban[p].includes(r*N+c))continue;const q=at(s,r,c);if(!q||(q.o!==p&&q.t==='roi'))L.push({a:'el',r,c})}
  return L;
}
function kSteps(s){const p=s.turn,K=king(s,p),L=[];if(K)for(const[dr,dc]of D4){const r=K.r+dr,c=K.c+dc;if(!inB(r,c)||s.ban[p].includes(r*N+c))continue;const q=at(s,r,c);if(!q||(q.o!==p&&q.t==='roi'))L.push({a:'km',r,c})}return L}
function aIds(s,from){return s.pc.filter(q=>q.o===s.turn&&q.t!=='roi'&&q.id!==from&&!s.played.includes(q.id)&&!s.blk[s.turn].includes(q.id)&&pieceActs(s,q,F0,'lite').length).map(q=>q.id)}
function nextTrig(s){
  while(s.tq.length&&s.win<0){
    const t=s.tq.shift();
    if(t.k==='E'){const P=byId(s,t.id);if(P&&elSteps(s,P).length){s.stack.push(s.step);s.step={k:'elan',id:t.id};return true}}
    else{const ids=aIds(s,t.id);if(ids.length){s.stack.push(s.step);s.step={k:'acell',id:t.id,ids};return true}}
  }
  s.tq=[];return false;
}
function post(s){if(s.win>=0)return;if(nextTrig(s))return;autoFin(s)}
function resume(s){s.step=s.stack.pop();post(s)}
function done(s){if(s.stack.length)resume(s);else endTurn(s)}
function autoFin(s){
  if(s.win>=0||s.step.k!=='act')return;
  const A=pieceActs(s,byId(s,s.step.id),s.step,'lite');
  if(!A.length||(A.length===1&&A[0].a==='end'))finish(s);
}
function finish(s){
  const st=s.step,P=byId(s,st.id);
  if(P&&P.t==='golem'&&st.tgt){
    const E=byId(s,st.tgt),ids=E?nbrs(s,E.r,E.c).filter(q=>q.o===P.o&&q.t!=='roi'&&q.id!==P.id&&!s.played.includes(q.id)&&!s.blk[P.o].includes(q.id)&&pieceActs(s,q,F0,'lite').length).map(q=>q.id):[];
    if(ids.length){s.step={k:'gbonus',id:P.id,ids};return}
  }
  comboCheck(s,P);
}
function comboCheck(s,P){
  if(!s.combo&&P){
    const al=nbrs(s,P.r,P.c).filter(q=>q.o===P.o);
    if(al.length===1&&al[0].t!=='roi'&&!s.played.includes(al[0].id)&&!s.blk[P.o].includes(al[0].id)&&pieceActs(s,al[0],F0,'lite').length){s.step={k:'combo',id:al[0].id};return}
  }
  done(s);
}
// fin de tour : si le roi peut encore bouger grâce à une case roi, on le propose d'abord
function endTurn(s){if(freeActs(s,'lite').length){s.step={k:'kend'};return}realEnd(s)}
function realEnd(s){
  const p=s.turn,k=1-p;s.ban[p]=[];s.blk[p]=[];s.turn=1-p;s.played=[];s.combo=false;s.stack=[];s.tq=[];s.kmv=0;s.tmv=0;
  // chevalier : fin du tour adverse, un ennemi sur une case protégée donne le bonus à son propriétaire
  if(!s.prot)s.prot=[[],[]];
  if(s.prot[k].length){if(s.pc.some(q=>q.o===p&&s.prot[k].includes(q.r*N+q.c))){s.kb=k;lg(s,'kh',{p:k})}s.prot[k]=[]}
  s.step=startStep(s);
}
// début de tour : bonus du chevalier, puis retour du zombie, puis le jeu normal
function startStep(s){
  const p=s.turn;
  if(s.kb===p)return {k:'kn1'};
  if((s.zb||[]).some(z=>z.o===p))return {k:'zomb'};
  return {k:s.hand[p].length?'deploy':'select'};
}
// enfermement : un roi dont les 4 cases en croix sont toutes bloquées (bord, trou, tombe, n'importe quelle pièce) meurt
function boxed(s,K){return D4.every(([dr,dc])=>{const r=K.r+dr,c=K.c+dc;return !inB(r,c)||!!at(s,r,c)})}
function apply(s0,a){
  const actor=a.a==='king'?s0.pend[0]:s0.turn;
  const s=apply0(s0,a);
  if(s.win<0){
    use(s);
    const dead=[0,1].filter(o=>{const K=king(s,o);return K&&boxed(s,K)});
    if(dead.length){
      const w=dead.length===2?actor:1-dead[0];
      for(const o of dead)lg(s,'enc',{p:o});
      s.cap[w]++;s.win=w;lg(s,'win',{p:w});
    }
  }
  return s;
}
function apply0(s0,a){
  use(s0);
  const s=clone(s0),p=s.turn,o=1-p;CUR=s;
  switch(a.a){
    case 'pick':{
      s.pool.splice(s.pool.indexOf(a.t),1);s.hand[p].push(a.t);lg(s,'pick',{p,t:a.t});
      if(s.hand[0].length>=4&&s.hand[1].length>=4){s.out=s.out.concat(s.pool);s.pool=[];s.pend=[0,1];s.turn=0;s.step={k:'deploy'}}
      else s.turn=o;
      return s}
    case 'king':{const w=s.pend.shift();s.pc.push({id:s.nid++,t:'roi',o:w,r:a.r,c:a.c});s.kp[w]++;lg(s,'king',{p:w,x:s.kp[w]>1,sq:sq(a.r,a.c)});return s}
    case 'pass':lg(s,'pass',{p});endTurn(s);return s;
    case 'dep':{
      s.hand[p].splice(s.hand[p].indexOf(a.t),1);const id=s.nid++;s.pc.push({id,t:a.t,o:p,r:a.r,c:a.c});lg(s,'dep',{p,t:a.t,sq:sq(a.r,a.c)});
      // placement à tour de rôle ; quand tout est posé, les Blancs commencent la partie
      if(!s.hand[0].length&&!s.hand[1].length){s.turn=0;s.step={k:'select'}}
      else if(s.hand[o].length)s.turn=o;
      return s}
    case 'sel':lg(s,'sel',{p,t:byId(s,a.id).t});startAct(s,a.id);post(s);return s;
    case 'combo':s.combo=true;lg(s,'combo',{t:byId(s,s.step.id).t});startAct(s,s.step.id);post(s);return s;
    case 'skip':done(s);return s;
    case 'gb':lg(s,'gb',{t:byId(s,a.id).t});startAct(s,a.id);post(s);return s;
    case 'ap':lg(s,'ap',{t:byId(s,a.id).t});startAct(s,a.id);post(s);return s;
    case 'apskip':resume(s);return s;
    case 'km':lg(s,'km',{p,sq:sq(a.r,a.c)});moveTo(s,king(s,p),a.r,a.c);resume(s);return s;
    case 'gskip':comboCheck(s,byId(s,s.step.id));return s;
    case 'kf':case 'tb':{
      if(a.a==='kf'){s.kmv=1;lg(s,'kf',{p,sq:sq(a.r,a.c)});moveTo(s,king(s,p),a.r,a.c)}
      else{s.tmv=1;s.ban[o].push(a.r*N+a.c);lg(s,'tb',{p,sq:sq(a.r,a.c)})}
      if(s.step.k==='kend'&&s.win<0&&!freeActs(s,'lite').length)realEnd(s);
      return s}
    case 'el':{const P=byId(s,s.step.id);lg(s,'el',{t:P.t,sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);resume(s);return s}
    case 'eskip':resume(s);return s;
    case 'kskip':realEnd(s);return s;
    case 'zr':{const i=s.zb.findIndex(z=>z.o===p);if(i>=0){const z=s.zb[i];s.zb.splice(i,1);if(a.r>=0){s.pc.push({...z.p,r:a.r,c:a.c});lg(s,'zr',{sq:sq(a.r,a.c)})}}s.step=startStep(s);return s}
    case 'kk':{const K=king(s,o);K.r=a.r;K.c=a.c;lg(s,'kk',{sq:sq(a.r,a.c)});s.step={k:'kn2'};return s}
    case 'kn1skip':s.step={k:'kn2'};return s;
    case 'ka':{const q=byId(s,a.id);lg(s,'ka',{t:q.t,sq:sq(a.r,a.c)});moveTo(s,q,a.r,a.c);s.kb=-1;if(s.win<0)s.step=startStep(s);return s}
    case 'kn2skip':s.kb=-1;s.step=startStep(s);return s;
    case 'end':finish(s);return s;
  }
  const st=s.step,P=byId(s,st.id);
  switch(a.a){
    case 'mv':lg(s,'mv',{t:P.t,sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);st.mv=1;break;
    case 'dg':lg(s,'dg',{sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);st.ab=1;break;
    case 'hy':lg(s,'hy',{sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);st.ab=1;break;
    case 'tp':lg(s,'tp',{sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);st.ab=1;break;
    case 'bf':lg(s,'bf',{sq:sq(a.r,a.c)});moveTo(s,king(s,p),a.r,a.c);st.ab=1;break;
    case 'gol':s.blk[o].push(a.id);st.ab=1;st.tgt=a.id;lg(s,'gol',{t:byId(s,a.id).t});break;
    case 'ban':s.ban[o].push(a.r*N+a.c);st.ab=1;lg(s,'ban',{sq:sq(a.r,a.c)});break;
    case 'nu':case 'wi':{const q=byId(s,a.id);q.r=a.r;q.c=a.c;st.ab=1;land(s,q);lg(s,a.a,{t:q.t,sq:sq(a.r,a.c)});break}
    case 'cq':lg(s,'cq',{sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);st.ab=1;break;
    case 'ph':{const q=byId(s,a.id);if(!s.blk[o].includes(q.id))s.blk[o].push(q.id);lg(s,'ph',{t:q.t,sq:sq(a.r,a.c)});moveTo(s,P,a.r,a.c);land(s,P);st.ab=1;break}
    case 'zt':{const c0=P.r*N+P.c;s.zb.push({o:p,p:{...P},cells:[c0,a.r*N+a.c]});s.pc=s.pc.filter(q=>q!==P);lg(s,'zt',{a:sq(P.r,P.c),sq:sq(a.r,a.c)});st.ab=1;finish(s);return s}
    case 'kv':s.prot[p]=D4.map(([dr,dc])=>[P.r+dr,P.c+dc]).filter(([r,c])=>inB(r,c)).map(([r,c])=>r*N+c);lg(s,'kv',{});st.ab=1;break;
    case 'bd':{const q=byId(s,a.id);lg(s,'bd',{t:q.t,sq:sq(a.r,a.c)});moveTo(s,q,a.r,a.c);land(s,q);st.ab=1;break}
    case 'dr':{const q=byId(s,a.id);lg(s,'dr',{t:q.t,sq:sq(a.r,a.c)});moveTo(s,q,a.r,a.c);land(s,q);s.played.push(q.id);s.step={k:'act',id:q.id,mv:0,ab:0};post(s);return s}
    case 'sw':{const q=byId(s,a.id);[P.r,q.r]=[q.r,P.r];[P.c,q.c]=[q.c,P.c];lg(s,'sw',{t:q.t});land(s,P);land(s,q);s.played.push(q.id);s.step={k:'act',id:q.id,mv:0,ab:0};post(s);return s}
  }
  post(s);
  return s;
}

// ---------- IA ----------
function key(s){const st=s.step;return s.turn+st.k+(st.id||0)+'.'+(st.mv|0)+(st.ab|0)+'|'+s.pc.map(q=>q.id+':'+q.r+q.c).join(',')+'|'+s.ban.join(';')+'|'+s.blk.join(';')+'|'+s.played.join(',')+(s.combo?1:0)+(s.kmv?1:0)+(s.tmv?1:0)+'|'+JSON.stringify(s.zb||[])+(s.prot||[]).join(';')+s.kb+s.cap+s.pend+(s.pool||[]).join('')+s.hand.map(h=>h.join('')).join('/')+JSON.stringify(s.stack)}
function kingCell(s,o){
  use(s);
  const first=!s.kp[o];
  if(first){const r=o?0:N-1,c=3+Math.floor(Math.random()*3);return at(s,r,c)?legal(s,'ai')[0]:{r,c}}
  const foes=s.pc.filter(q=>q.o!==o&&q.t!=='roi'),mine=s.pc.filter(q=>q.o===o&&q.t!=='roi');
  let best=null,bv=-1e9;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){
    if(!inB(r,c)||at(s,r,c)||boxed(s,{r,c}))continue;
    const x={r,c},dmin=foes.length?Math.min(...foes.map(q=>man(q,x))):6;
    const v=Math.min(dmin,4)*4+mine.filter(q=>man(q,x)===1).length*2-mine.reduce((t,q)=>t+man(q,x),0)*.2+Math.random();
    if(v>bv){bv=v;best=x}
  }
  return best;
}
function outcomes(s0,p,limit){
  const res=[],seen=new Set([key(s0)]),stack=[[s0,[]]];let n=0;
  while(stack.length&&n<limit){
    const[s,path]=stack.pop();n++;
    if(s.win>=0||(s.turn!==p&&!s.pend.length)){res.push({s,path});continue}
    let acts;
    if(s.pend.length&&s.pend[0]!==p){const c=kingCell(s,s.pend[0]);acts=[{a:'king',r:c.r,c:c.c,auto:1}]}
    else acts=legal(s,'ai');
    for(const a of acts){const t=apply(s,a),k=key(t);if(seen.has(k))continue;seen.add(k);stack.push([t,path.concat(a)])}
  }
  return res;
}
function threat(s0,q,limit){
  const base=s0.cap[q],seen=new Set(),stack=[s0];let n=0;
  while(stack.length&&n<limit){
    const s=stack.pop();n++;
    if(s.win>=0||s.pend.length||s.turn!==q)continue;
    for(const a of legal(s,'lite')){const t=apply(s,a);if(t.cap[q]>base)return true;const k=key(t);if(!seen.has(k)){seen.add(k);stack.push(t)}}
  }
  return false;
}
function evalS(s,p){
  const o=1-p;
  if(s.win===p)return 1e6;if(s.win===o)return -1e6;
  let v=(s.cap[p]-s.cap[o])*1000;
  const mk=king(s,p),ek=king(s,o);
  for(const q of s.pc){
    if(q.t==='roi')continue;
    if(q.o===p){if(ek)v-=man(q,ek)*5;if(mk)v-=Math.max(0,man(q,mk)-3)*2}
    else if(mk)v+=Math.min(man(q,mk),6)*4;
  }
  const open=K=>D4.filter(([dr,dc])=>inB(K.r+dr,K.c+dc)&&!at(s,K.r+dr,K.c+dc)).length;
  if(mk)v-=open(mk)*3;
  if(ek)v+=open(ek)*2;
  // enfermement : un roi avec une seule sortie est en danger
  if(mk&&open(mk)<=1)v-=60;
  if(ek&&open(ek)<=1)v+=40;
  return v;
}
// choix de l'IA en mode expert : les personnages les plus forts d'abord, avec un peu de hasard
const RANK=['conquerant','golem','chevalier','doudou','hyene','villageois','bouffon','druide','photographe','sorciere','ange','zombie','barde','infirmiere','poisson'];
function decide(s){
  use(s);
  if(s.step.k==='draft'){const L=s.pool.slice().sort((a,b)=>RANK.indexOf(a)-RANK.indexOf(b)+(Math.random()-.5)*4);return[{a:'pick',t:L[0]}]}
  const p=s.turn;QUIET=true;
  try{
    const outs=outcomes(s,p,16000);
    if(!outs.length)return[legal(s,'ai')[0]];
    for(const x of outs)x.v=evalS(x.s,p)+Math.random()*4;
    outs.sort((a,b)=>b.v-a.v);
    const top=outs.slice(0,24);
    for(const x of top)if(x.s.win<0&&threat(x.s,1-p,2500))x.v-=900;
    top.sort((a,b)=>b.v-a.v);
    return top[0].path;
  }finally{QUIET=false}
}

// une seule capture du roi suffit pour gagner
const WIN=1;
// vote du mode : même vote = ce mode ; votes différents = tirage au sort (r dans [0,1[)
function voteRes(s,r){if(s.step.k!=='vote'||s.vote[0]<0||s.vote[1]<0)return s;const ex=s.vote[0]===s.vote[1]?s.vote[0]:(r<0.5?1:0);const g=newGame(s.map,ex?1:0);lg(g,'vote',{v:s.vote.slice(),ex});return g}
function vote(s,p,v,r){const n=clone(s);n.vote[p]=v;return voteRes(n,r)}
const API={vote,voteRes,WIN,N,D4,CH,MAPS,tile,inB,sq,at,byId,king,man,home,nbrs,newGame,clone,legal,apply,pieceActs,kingCell,decide,F0};
if(typeof window!=='undefined')window.FM=API;
if(typeof module!=='undefined')module.exports=API;
})();
