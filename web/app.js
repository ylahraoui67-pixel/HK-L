'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paths = {
  academy:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14',
  challenges:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  visualizer:'M4 20V9m5 11V4m6 16v-7m5 7V7',
  playground:'M6 6l11 5M6 18l11-5M6 8v8 M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M8 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M23 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  benchmarks:'M3 4v16h18M6 15l5-6 4 3 6-8',
  play:'M6 4v16l13-8Z',pause:'M7 5h3v14H7zm7 0h3v14h-3z',step:'M5 5v14l10-7zM19 5v14',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7', plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  check:'M4 12l5 5L20 6', menu:'M3 6h18M3 12h18M3 18h18', close:'M5 5l14 14M5 19 19 5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01',
  chevron:'m6 9 6 6 6-6', shuffle:'M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 4-3h3l-3-3m3 3-3 3',
  account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c1-4 4-6 8-6s7 2 8 6', download:'M12 4v11m-5-5 5 5 5-5M4 20h16', upload:'M12 16V4m-5 5 5-5 5 5M4 20h16', trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  github:'M9 22v-4q-5 1-6-2m6 2q0-2 1-2C1 15 2 7 5 6Q4 4 5 2l4 2q3-1 6 0l4-2q1 2 0 4c3 1 4 9-5 10q1 1 1 3v3'
};
function icon(name,size=18) {
  const solid=['play','pause'].includes(name);
  return '<svg aria-hidden="true" focusable="false" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function button(id,label,symbol='',cls='',attrs='') {
  return '<button type="button" id="'+id+'" class="'+cls+'" '+attrs+'>'+(symbol?icon(symbol,16):'')+label+'</button>';
}
function select(id,label,ops,val=0) {
  return '<label class="field">'+label+'<span class="select"><select id="'+id+'">'+ops.map((o,i)=>'<option value="'+i+'" '+(i===val?'selected':'')+'>'+o+'</option>').join('')+'</select>'+icon('chevron',15)+'</span></label>';
}
// Darija text stays right-to-left; English terms and numbers inside it stay left-to-right.
const darija = text => esc(text).replace(/[A-Za-z0-9][A-Za-z0-9+\-.]*(?: [A-Za-z0-9][A-Za-z0-9+\-.]*)*/g, m=>'<bdi dir="ltr" lang="en">'+m+'</bdi>');
const num = (v,d) => Number(v).toFixed(d).replace('-','−');
const C0='#1d5fad', C1='#b35900';

function showHelp(title,content){
  $('guide').innerHTML='<div class="row spread"><h2 id="guideTitle">'+title+'</h2>'+button('closeGuide',icon('close'),'','square','aria-label="Close"')+'</div>'+content;
  $('closeGuide').onclick=()=>$('guide').close();
  $('guide').querySelectorAll('a').forEach(link=>link.onclick=()=>$('guide').close());
  $('guide').showModal();
}
function read(key,fallback){try{return JSON.parse(localStorage.getItem('hkl.'+key))??fallback}catch{return fallback}}
function save(key,val){try{localStorage.setItem('hkl.'+key,JSON.stringify(val))}catch{}}
const validIndex = i => Number.isInteger(i) && i>=0 && i<course.length;
const saved=read('solved',[]);
const done=new Set(Array.isArray(saved) ? saved.filter(validIndex) : []);
// Solve times by challenge ID, so an import can say when each one was solved.
const solvedAt=(v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{})(read('solvedAt',{}));
// Challenges saved in the signed-in account. Shown with local progress, never written into it.
const accountDone=new Set();
const isSolved=i=>done.has(i)||accountDone.has(i);
const solvedCount=()=>course.filter((_,i)=>isSolved(i)).length;
let lastLesson=validIndex(read('lesson',0)) ? read('lesson',0) : 0;
function visitLesson(i){lastLesson=i;save('lesson',i)}
// Resume at the last lesson opened, or at the next unsolved one after it.
function resumeIndex(){
  for(let k=0;k<course.length;k++){const i=(lastLesson+k)%course.length;if(!isSolved(i))return i}
  return lastLesson;
}

const nav={academy:'Academy',challenges:'Challenges',visualizer:'Visualizer',playground:'AI Playground',benchmarks:'Benchmarks',account:'Account'};
const models=['Neural network','Logistic regression','K-nearest neighbors','Linear regression'];
const algorithms=['Bubble sort','Selection sort','Insertion sort','Linear search','Binary search'];
const defaultLesson={playground:m=>[12,8,9,7][m],visualizer:m=>m>=3?3:2,benchmarks:()=>14};
function labTarget(i){const [page,mode]=course[i].lab.split('/');return {page,mode:+(mode||0)}}
function labHref(i){const t=labTarget(i);return '#'+t.page+'/'+t.mode+'/lesson-'+i}
function labName(i){
  const {page,mode}=labTarget(i);
  return page==='playground'?models[mode]:page==='visualizer'?algorithms[mode]:'FP32 vs FP64';
}

// The three stations of one lesson: read it, solve its challenge, run its experiment.
function steps(i,current){
  const solved=isSolved(i);
  const items=[
    ['lesson','#academy/'+i,'Read','Lesson '+(i+1)],
    ['challenge','#challenges/'+i,'Solve',solved?'Challenge solved':'Challenge '+(i+1)],
    ['lab',labHref(i),'Experiment',labName(i)]
  ];
  return '<nav class="steps" id="steps" aria-label="Lesson '+(i+1)+': '+esc(course[i].name)+'"><ol>'+items.map(([k,href,verb,detail],j)=>
    '<li class="'+(k===current?'now':'')+(k==='challenge'&&solved?' solved':'')+'"><a href="'+href+'"'+(k===current?' aria-current="step"':'')+'>'+
    '<span class="dot" aria-hidden="true">'+(k==='challenge'&&solved?icon('check',13):j+1)+'</span><span><b>'+verb+'</b><small>'+detail+'</small></span></a></li>').join('')+'</ol></nav>';
}
function labHead(name,sub,lesson,actions=''){
  return '<div class="head"><div class="headtext"><h1>'+name+'</h1><p>'+sub+'</p></div></div>'+
    '<div class="context"><p>Part of lesson '+(lesson+1)+', <a href="#academy/'+lesson+'">'+esc(course[lesson].name)+'</a></p>'+steps(lesson,'lab')+'</div>'+actions;
}
const reading=(label,id,cls='')=>'<div class="'+cls+'"><dt>'+label+'</dt><dd id="'+id+'">—</dd></div>';

let stop=()=>{},lab,currentPage='';
function sidebar(current) {
  const link=k=>'<a href="#'+k+'" '+(current===k?'aria-current="page"':'')+'>'+icon(k)+nav[k]+'</a>';
  const r=resumeIndex(),count=solvedCount(),all=count===course.length;
  $('side').innerHTML='<a id="brand" href="#academy"><svg class="mark" aria-hidden="true" viewBox="0 0 32 32" width="32" height="32"><rect x="1" y="1" width="30" height="30" rx="4" fill="#fbfcfa" stroke="#17232b" stroke-width="2"/><path d="M6 24H26M8 8V26" stroke="#17232b" stroke-width="1.6"/><path d="M9 23C15 23 14 10 25 9" fill="none" stroke="#b35900" stroke-width="2.4" stroke-linecap="round"/><circle cx="17" cy="16" r="2.6" fill="#f6d84c" stroke="#17232b" stroke-width="1.2"/></svg><span>HK-L<small>Academy</small></span></a>'+
    '<a id="resume" href="#academy/'+r+'"><span class="k">'+(all?'All challenges solved':'Continue with')+'</span><b>'+(r+1)+'. '+esc(course[r].name)+'</b>'+
    '<progress max="'+course.length+'" value="'+count+'" aria-label="Challenges solved"></progress><span class="k">'+count+' of '+course.length+' challenges solved</span></a>'+
    '<nav aria-label="Sections"><p class="group">Learn</p>'+link('academy')+link('challenges')+'<p class="group">Experiment</p>'+link('visualizer')+link('playground')+link('benchmarks')+'<p class="group">Your data</p>'+link('account')+'</nav>'+
    '<a class="github" href="https://github.com/ylahraoui67-pixel/HK-L" target="_blank" rel="noopener">'+icon('github')+'Source on GitHub</a>';
  $('side').querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>closeMenu(false)));
}
function closeMenu(refocus){
  if(!document.body.classList.contains('open'))return;
  document.body.classList.remove('open');
  $('menu')?.setAttribute('aria-expanded','false');
  if(refocus)$('menu')?.focus();
}
function route(){
  const previous=currentPage,focusedId=document.activeElement?.id;
  stop(); stop=()=>{}; onAccountChange=null;
  const [name,number,ctx]=location.hash.slice(1).split('/');
  const page=Object.hasOwn(nav,name)?name:'academy';
  const given=number!==undefined && number!=='' && validIndex(+number);
  let n=given?+number:0;
  if((page==='academy'||page==='challenges')&&!given)n=resumeIndex();
  const from=/^lesson-(\d+)$/.exec(ctx||'');
  if(from&&validIndex(+from[1]))visitLesson(+from[1]);
  if(page==='academy'||page==='challenges')visitLesson(n);
  currentPage=page;
  document.body.classList.remove('open');
  sidebar(page);
  $('top').innerHTML='<div class="row">'+button('menu',icon('menu'),'','square','aria-label="Open navigation" aria-controls="side" aria-expanded="false"')+'<span class="crumb">'+nav[page]+'</span></div>'+button('how','How HK-L works','help','quiet');
  $('menu').onclick=()=>{
    const open=document.body.classList.toggle('open');
    $('menu').setAttribute('aria-expanded',open);
    if(open)$('resume').focus();
  };
  $('how').onclick=()=>showHelp('How HK-L works','<p>Each lesson has three steps. Read the explanation in English and Darija, solve a one-line C challenge, then run the matching experiment. The step bar at the top of every page takes you between them.</p><p>All calculations run on this device in a C++ module compiled to WebAssembly. Progress is saved in this browser. When this copy runs with the HK-L service, the Account page can also keep it in an account you sign in to; nothing leaves this browser until you import it.</p><p><a href="#academy/0">Start from lesson 1</a></p>');
  $('guide').close();
  const lesson=page in defaultLesson ? (from&&validIndex(+from[1]) ? +from[1] : labTarget(lastLesson).page===page ? lastLesson : defaultLesson[page](n)) : n;
  if(page==='playground') playground(n<=3?n:0,lesson);
  if(page==='visualizer') visualizer(n<=4?n:0,lesson);
  if(page==='benchmarks') benchmarks(lesson);
  if(page==='academy'||page==='challenges') learn(page,n);
  if(page==='account') account(number||'');
  const heading=document.querySelector('h1');
  document.title=(page==='academy'||page==='challenges'?course[n].name+' · ':'')+nav[page]+' · HK-L';
  if(previous===page && focusedId && $(focusedId)) $(focusedId).focus();
  else if(previous) {heading.tabIndex=-1;heading.focus({preventScroll:true})}
  window.scrollTo(0,0);
}
window.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu(true)});
$('shell').addEventListener('pointerdown',e=>{if(!e.target.closest('#menu'))closeMenu(false)});
$('skip').onclick=()=>{const h=document.querySelector('main h1');if(h){h.tabIndex=-1;h.focus()}else $('main').focus()};

const datasets=['XOR','Circles','Linear split','Spirals'];
const rates=[.01,.03,.1,.2,.3,.5];
function playground(mode,lesson) {
  const deep=mode===0,knn=mode===2,line=mode===3;
  let h1=6,h2=4,epoch=0,history=[],points,holdout,active=false,raf=0,x=.62,y=.45,score=0;
  const controls=button('reset',icon('reset',17),'','square','aria-label="Reset model" title="Reset model"')+(knn?'':button('step','Step','step')+button('train','Train','play','primary'));
  const inputControls=select('model','Model',models,mode)+select('ds','Dataset',line?['Noisy line']:datasets,mode===1?2:0)+
    (deep?select('act','Activation',['Tanh','ReLU','Sigmoid']):'')+
    (knn?select('k','Neighbors (k)',[1,3,5,7,9,11,13,15],1):select('lr','Learning rate',rates.map(r=>r.toFixed(2)),3));
  const metric=line?'Test MAE':'Test accuracy';
  const bar='<div class="bench" role="group" aria-label="Training controls and results"><div class="row actions">'+controls+'</div><dl class="readings">'+
    reading(knn?'Training samples':'Epoch','epoch')+reading(line?'Training MSE (96)':'Training loss (96)','loss')+reading(line?'Held-out MSE (24)':'Held-out loss (24)','tloss')+reading(metric+' (24)','acc','key')+'</dl><span class="status" id="status" role="status"></span></div>';
  const legendCls='<div class="legend" aria-hidden="true"><span class="c0">Class 0</span><span class="c1">Class 1</span></div>';
  const left='<section class="panel netpanel"><div class="panelhead"><h2>'+(deep?'Network':knn?'Neighbor votes':line?'Fitted line':'Logistic model')+'</h2>'+
    (deep?'<div class="legend" aria-hidden="true"><span class="w1">Positive weight</span><span class="w0">Negative weight</span></div>':'')+'</div><div id="network"></div><div class="readout" id="readout"></div></section>';
  const right='<section class="panel decisionpanel"><div class="panelhead"><h2>'+(line?'Residuals':'Predictions')+'</h2>'+(line?'':legendCls)+'</div>'+
    '<div class="plotwrap"><canvas id="decision" width="580" height="580" role="img" tabindex="'+(line?-1:0)+'" aria-describedby="probe"></canvas></div><p id="probe"></p>'+
    '<details id="alt"><summary>Show this chart as text</summary><div id="chartText"></div></details></section>';
  $('main').innerHTML=labHead('AI Playground',knn?'Classify a point by a vote among its closest training points.':line?'Fit a straight line to a continuous target.':'Train a classifier and watch its decision boundary change.',lesson,bar)+
    '<div class="fields">'+inputControls+'</div><div class="plots">'+left+right+'</div>'+
    (deep?'<section class="panel inside"><div class="panelhead"><h2>Inside the network</h2><span class="note">Worked forward pass at the probe, and one gradient checked numerically</span></div><div class="insidebody"><div id="forward"></div><div id="gradcheck"></div></div></section>':'')+
    '<section class="panel"><div class="panelhead"><h2>Loss history</h2><div class="legend" aria-hidden="true"><span class="w1">Training, used for updates</span><span class="w0 dash">Held-out, never trained on</span></div></div><div id="curve"></div><p class="note curvenote" id="curveNote"></p></section>'+
    '<p class="below">'+button('guideLab','About this experiment','help','quiet')+'</p>';
  $('model').onchange=()=>{location.hash='playground/'+$('model').value+'/lesson-'+lesson};
  $('guideLab').onclick=()=>showHelp(models[mode],
    '<p>The chart shows 96 training examples. A separate set of 24 examples from the same generator measures test performance. '+(knn?'Votes use squared Euclidean distance. No weight updates are needed.':line?'Residual = prediction minus target. MAE is mean absolute error.':'The background shows the probability of class 1. Circles are class 0 and squares are class 1. Loss is mean binary cross-entropy with a probability floor of 10⁻¹².')+'</p><p>Training loss is measured on the 96 points that gradient descent uses. Held-out loss and the test metric use the other 24 points, which never change a weight. A falling training loss with a rising held-out loss is a sign of overfitting.</p><p>Changing the dataset or architecture resets the model. '+(knn?'':'Step runs one full batch. Train runs up to 2,000 epochs. The learning rate can change during training.')+'</p><p><a href="#academy/'+lesson+'">Back to lesson '+(lesson+1)+'</a></p>');
  const number=id=>+$(id).value;
  function toggle(run){
    active=run;cancelAnimationFrame(raf);
    if(!knn){$('train').innerHTML=icon(run?'pause':'play',16)+(run?'Pause':epoch>=2000?'Restart':'Train');$('train').setAttribute('aria-pressed',run)}
    $('status').textContent=knn?'Ready':run?'Training':epoch>=2000?'Complete after 2,000 epochs':epoch?'Paused':'Ready';
    $('status').classList.toggle('active',run);
    if(run) raf=requestAnimationFrame(tick);
  }
  function reset(){
    epoch=0;history=[];toggle(false);
    ({points,holdout}=splitSamples(mode,number('ds')));
    lab.reset(mode,h1,h2,deep?number('act'):0,knn?2*number('k')+1:3,42);
    points.forEach(p=>lab.add(...p));
    if(!knn)$('step').disabled=false;
    render();
  }
  function advance(n){
    const rate=rates[number('lr')];
    for(let i=0;i<n && epoch<2000;i++){lab.train(rate);epoch++}
    if(epoch>=2000){toggle(false);$('step').disabled=true}
    render();
  }
  let last=0;
  function tick(t){
    if(t-last>55){last=t;advance(4)}
    if(active)raf=requestAnimationFrame(tick);
  }
  $('reset').onclick=reset;
  for(const id of ['ds','act','k'])if($(id))$(id).onchange=reset;
  if(!knn){
    $('step').onclick=()=>{toggle(false);advance(1)};
    $('train').onclick=()=>{if(epoch>=2000)reset();toggle(!active)};
  }
  const canvas=$('decision'),ctx=canvas.getContext('2d');
  const grid=document.createElement('canvas');grid.width=grid.height=64;
  const gridctx=grid.getContext('2d');
  const paper=[250,251,248],tint=[[29,95,173],[179,89,0]];
  function field(){
    const im=gridctx.createImageData(64,64);
    for(let j=0;j<64;j++)for(let i=0;i<64;i++){
      const p=lab.predict((i+.5)/32-1,1-(j+.5)/32), offset=(j*64+i)*4;
      const q=Math.min(1,Math.abs(2*p-1)*1.6),rgb=tint[+(p>.5)];
      for(let c=0;c<3;c++)im.data[offset+c]=paper[c]+(rgb[c]-paper[c])*(.06+.26*q);
      im.data[offset+3]=255;
    }
    gridctx.putImageData(im,0,0);
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(grid,0,0,580,580);
  }
  const coord=v=>290+290*v;
  function mark(c,px,py,cls){
    c.fillStyle=cls?C1:C0;c.strokeStyle='#fbfcfa';c.lineWidth=2;c.beginPath();
    if(cls)c.rect(px-7,py-7,14,14);else c.arc(px,py,7.5,0,Math.PI*2);
    c.fill();c.stroke();
  }
  function plot(c,residual=false) {
    c.fillStyle='#fbfcfa';c.fillRect(0,0,580,580);
    if(!line&&c===ctx)field();
    for(let i=0;i<=10;i++) {
      c.strokeStyle=i===5?'#17232b66':'#17232b1a';c.lineWidth=i===5?1.5:1;
      c.beginPath();c.moveTo(i*58,0);c.lineTo(i*58,580);c.moveTo(0,i*58);c.lineTo(580,i*58);c.stroke();
    }
    if(line){
      c.strokeStyle=C1;c.lineWidth=3;c.beginPath();
      c.moveTo(0,residual?290:coord(-lab.predict(-1,0)));c.lineTo(580,residual?290:coord(-lab.predict(1,0)));c.stroke();
    }
    for(const [a,b,l] of points){
      const yy=line?(residual?(lab.predict(a,0)-l)/2:l):b;
      mark(c,coord(a),coord(-yy),line?0:l);
    }
    if(!line){
      c.strokeStyle='#17232b';c.lineWidth=2.5;c.beginPath();c.arc(coord(x),coord(-y),13,0,2*Math.PI);
      c.moveTo(coord(x)-19,coord(-y));c.lineTo(coord(x)-8,coord(-y));c.moveTo(coord(x)+8,coord(-y));c.lineTo(coord(x)+19,coord(-y));c.stroke();
    }
  }
  function probeAt(nx,ny){x=Math.max(-.98,Math.min(.98,nx));y=Math.max(-.98,Math.min(.98,ny));plot(ctx,true);inspect();describe()}
  if(!line){
    canvas.onclick=e=>{const r=canvas.getBoundingClientRect();probeAt((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)};
    canvas.onkeydown=e=>{
      const d={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key];
      if(d){e.preventDefault();probeAt(x+d[0],y+d[1])}
    };
  }
  function inspect(){
    const prob=lab.predict(x,y);
    $('probe').textContent=line?'Residuals are drawn on a −2 to 2 scale around the zero line.':'Probe at ('+num(x,2)+', '+num(y,2)+'): P(class 1) = '+(prob*100).toFixed(1)+'%. Click the chart or focus it and use the arrow keys to move the probe.';
    if(deep)architecture();
    else if(line){
      if(!$('fit'))$('network').innerHTML='<div class="plotwrap"><canvas id="fit" width="580" height="580" role="img" aria-label="Training points and the fitted line"></canvas></div>';
      plot($('fit').getContext('2d'));
      $('readout').innerHTML='<code dir="ltr">ŷ = '+num(lab.weight(1,0,0),3)+'x + ('+num(lab.weight(1,0,1),3)+')</code>';
    } else if(knn) {
      const k=2*number('k')+1;
      const neighbors=points.map(([a,b,l])=>[Math.hypot(a-x,b-y),l]).sort((a,b)=>a[0]-b[0]).slice(0,k);
      $('network').innerHTML='<table class="votes"><caption>The '+k+' training points closest to the probe</caption><thead><tr><th scope="col">Rank</th><th scope="col">Class</th><th scope="col" class="n">Distance</th></tr></thead><tbody>'+
        neighbors.map(([d,l],i)=>'<tr><td class="n">'+(i+1)+'</td><td><span class="chip c'+l+'">Class '+l+'</span></td><td class="n">'+d.toFixed(3)+'</td></tr>').join('')+'</tbody></table>';
      $('readout').textContent=Math.round(prob*k)+' of '+k+' votes for class 1';
    } else {
      $('network').innerHTML='<div class="equation"><p>P(class 1) = sigmoid(z)</p><code dir="ltr">z = '+num(lab.weight(1,0,0),2)+'·x₁ + ('+num(lab.weight(1,0,1),2)+')·x₂ + ('+num(lab.weight(1,0,2),2)+')</code><strong>'+(prob*100).toFixed(1)+'%</strong><p class="note">at the probe ('+num(x,2)+', '+num(y,2)+')</p></div>';
      $('readout').textContent='Move the probe on the predictions chart to test another point.';
    }
  }
  function architecture(){
    const widths=[2,h1,...(h2?[h2]:[]),1], columns=widths.length;
    const pos=(l,j)=>[55+462*l/(columns-1),149+(j-(widths[l]-1)/2)*Math.min(94,253/Math.max(1,widths[l]-1))];
    let links='',nodes='';
    widths.forEach((w,l)=>{
      for(let j=0;j<w;j++){
        const [a,b]=pos(l,j),v=lab.value(l,j);
        if(l>0)for(let i=0;i<widths[l-1];i++) {
          const [px,py]=pos(l-1,i),mid=(px+a)/2,wt=lab.weight(l,j,i);
          links+='<path d="M'+px+' '+py+' C'+mid+' '+py+' '+mid+' '+b+' '+a+' '+b+'" stroke="'+(wt>=0?C1:C0)+'" stroke-width="'+(.8+Math.min(3,Math.abs(wt)*1.6)).toFixed(2)+'" opacity="'+(.25+Math.min(.6,Math.abs(wt)*.5)).toFixed(2)+'"><title>Weight '+wt.toFixed(3)+'</title></path>';
        }
        const r=l===columns-1?25:l===0?21:Math.min(17,100/w),col=v>=0?C1:C0;
        nodes+='<g transform="translate('+a+' '+b+')"><title>'+(l===0?'Input':'Activation')+' '+v.toFixed(3)+'</title><circle r="'+r+'" fill="#fbfcfa" stroke="#17232b" stroke-width="1.6"/>';
        if(l===0||l===columns-1)nodes+='<text y="5" font-size="14" font-weight="600" fill="#17232b" text-anchor="middle">'+(l===0?['x₁','x₂'][j]:Math.round(v*100)+'%')+'</text>';
        else nodes+='<circle fill="'+col+'" r="'+(2+Math.min(r-4,Math.abs(v)*(r-4))).toFixed(1)+'"/>';
        nodes+='</g>';
      }
    });
    const labels=widths.map((w,i)=>'<div style="left:'+pos(i,0)[0]/5.72+'%">'+(i===0?'Input':i===columns-1?'Output':'Hidden '+i)+'</div>').join('');
    const adjust=(i,n)=>'<div class="adjust" style="left:'+pos(i,0)[0]/5.72+'%"><button type="button" aria-label="Remove a neuron from hidden layer '+i+'" data-unit="'+i+'" data-sign="-1" '+(n<=1?'disabled':'')+'>'+icon('minus',13)+'</button><span aria-label="'+n+' neurons in hidden layer '+i+'">'+n+'</span><button type="button" aria-label="Add a neuron to hidden layer '+i+'" data-unit="'+i+'" data-sign="1" '+(n>=8?'disabled':'')+'>'+icon('plus',13)+'</button></div>';
    const graph='<svg viewBox="0 0 572 298" role="img" aria-label="Network with layer widths '+widths.join(', ')+'. Line thickness shows weight size; color shows its sign."><g fill="none">'+links+'</g>'+nodes+'</svg>';
    if(!$('diagram')||$('diagram').dataset.shape!==widths.join()){
      $('network').innerHTML='<div class="node-labels" aria-hidden="true">'+labels+'</div><div id="diagram" data-shape="'+widths.join()+'"></div><div class="node-labels sizes">'+adjust(1,h1)+(h2?adjust(2,h2):'')+'</div>';
      $('network').querySelectorAll('[data-unit]').forEach(el=>el.onclick=()=>{
        if(el.dataset.unit==='1')h1+=+el.dataset.sign;else h2+=+el.dataset.sign;
        reset();
        $('network').querySelector('[data-unit="'+el.dataset.unit+'"][data-sign="'+el.dataset.sign+'"]:not(:disabled)')?.focus();
      });
      $('readout').innerHTML='<span id="params"></span>'+button('layer',h2?'Remove hidden layer 2':'Add a second hidden layer',h2?'minus':'plus','quiet');
      $('layer').onclick=()=>{h2=h2?0:4;reset();$('layer').focus()};
    }
    $('diagram').innerHTML=graph;
    $('params').textContent=widths.reduce((s,w,i)=>s+(i?(widths[i-1]+1)*w:0),0)+' trainable parameters';
  }
  // Text alternative for the predictions chart.
  function describe(){
    const metricText=line?'Test MAE '+score.toFixed(3):'Test accuracy '+(100*score).toFixed(1)+'%';
    canvas.setAttribute('aria-label',(line?'Residuals of 96 training points. ':'Predicted class across the plane with 96 training points. ')+metricText+'.');
    if(!$('alt').open)return;
    const cols=[-.8,-.4,0,.4,.8];
    if(line){
      const res=points.map(([a,,l])=>lab.predict(a,0)-l),mean=res.reduce((s,v)=>s+Math.abs(v),0)/res.length;
      $('chartText').innerHTML='<p>'+metricText+'. Mean absolute training residual '+mean.toFixed(3)+'. Largest training residual '+num(Math.max(...res.map(Math.abs)),3)+'.</p><table><caption>Predicted value of the fitted line</caption><thead><tr><th scope="col">x</th>'+cols.map(c=>'<th scope="col" class="n">'+num(c,1)+'</th>').join('')+'</tr></thead><tbody><tr><th scope="row">ŷ</th>'+cols.map(c=>'<td class="n">'+num(lab.predict(c,0),3)+'</td>').join('')+'</tr></tbody></table>';
      return;
    }
    const correct=Math.round(score*holdout.length),ones=points.filter(p=>p[2]===1).length;
    $('chartText').innerHTML='<p>'+correct+' of '+holdout.length+' test points are classified correctly. Training set: '+(points.length-ones)+' points of class 0 and '+ones+' of class 1.</p><table><caption>Predicted probability of class 1 (%)</caption><thead><tr><th scope="col">y \\ x</th>'+cols.map(c=>'<th scope="col" class="n">'+num(c,1)+'</th>').join('')+'</tr></thead><tbody>'+
      cols.slice().reverse().map(r=>'<tr><th scope="row" class="n">'+num(r,1)+'</th>'+cols.map(c=>{const p=lab.predict(c,r);return '<td class="n p'+(+(p>=.5))+'">'+(100*p).toFixed(0)+'</td>'}).join('')+'</tr>').join('')+'</tbody></table>';
  }
  $('alt').ontoggle=describe;
  function render(){
    const loss=lab.loss();
    // Held-out loss uses the training loss formula on the 24 points that never update a weight.
    let tl=0;score=0;
    for(const [a,b,c] of holdout){
      const p=lab.predict(a,b);
      if(line){tl+=(p-c)**2;score+=Math.abs(p-c)}
      else {tl-=Math.log(Math.max(1e-12,c>.5?p:1-p));score+=+(+(p>=.5)===c)}
    }
    tl/=holdout.length;score/=holdout.length;
    history.push([epoch,loss,tl]);
    $('tloss').textContent=tl.toFixed(4);
    $('epoch').textContent=knn?points.length:epoch.toLocaleString('en');
    $('loss').textContent=loss.toFixed(4);
    $('acc').textContent=line?score.toFixed(3):(100*score).toFixed(1)+'%';
    if(knn){$('curve').innerHTML='<p class="empty-state">Nearest neighbors stores the training points and does not train, so there is no loss history.</p>';$('curveNote').textContent=''}
    else {
      const high=Math.max(.01,...history.map(p=>Math.max(p[1],p[2])))*1.1,span=Math.max(1,epoch);
      const W=Math.round(Math.min(900,Math.max(300,$('curve').clientWidth-36))),R=W-10;
      const series=k=>history.map((h,i)=>(i?'L':'M')+(40+h[0]*(R-40)/span).toFixed(1)+' '+(8+110*(1-Math.min(h[k],high)/high)).toFixed(1)).join(' ');
      const d=series(1);
      $('curve').innerHTML='<svg viewBox="0 0 '+W+' 140" role="img" aria-label="Training loss from '+history[0][1].toFixed(3)+' to '+loss.toFixed(3)+', held-out loss from '+history[0][2].toFixed(3)+' to '+tl.toFixed(3)+', over '+epoch+' epochs">'+
        '<path d="'+series(2)+'" fill="none" stroke="'+C0+'" stroke-width="2" stroke-dasharray="6 4"/>'+
        '<path d="M40 8V118H'+R+'" fill="none" stroke="#17232b" stroke-width="1"/><path d="M40 63H'+R+'" stroke="#17232b22" stroke-dasharray="3 4"/>'+
        '<text x="34" y="14" text-anchor="end">'+high.toFixed(2)+'</text><text x="34" y="122" text-anchor="end">0</text><text x="40" y="136">0</text><text x="'+R+'" y="136" text-anchor="end">'+epoch+' epochs</text>'+
        '<path d="'+d+'" fill="none" stroke="'+C1+'" stroke-width="2"/><circle cx="'+(epoch?R:40)+'" cy="'+(8+110*(1-loss/high)).toFixed(1)+'" r="3.5" fill="'+C1+'"/></svg>';
      $('curveNote').textContent=epoch?'Training loss '+history[0][1].toFixed(3)+' → '+loss.toFixed(3)+'. Held-out loss '+history[0][2].toFixed(3)+' → '+tl.toFixed(3)+'.':'Press Step or Train to start.';
    }
    plot(ctx,true);inspect();describe();
    if(deep)inside();
  }
  // Worked forward pass at the probe, then backpropagation compared with a central difference.
  const actName=()=>['tanh','ReLU','sigmoid'][number('act')];
  const actFn=z=>[Math.tanh,v=>v>0?v:0,v=>1/(1+Math.exp(-v))][number('act')](z);
  const sigmoid=z=>1/(1+Math.exp(-z));
  let checked=null;
  function inside(){
    lab.predict(x,y);
    const widths=[2,h1,...(h2?[h2]:[]),1],last=widths.length-1;
    const name=(l,j)=>l===0?['x₁','x₂'][j]:l===last?'output':(l===1?'h':'g')+(j+1);
    let mismatch=false,html='<h3>Forward pass at ('+num(x,2)+', '+num(y,2)+')</h3>';
    for(let l=1;l<=last;l++){
      const rows=[];
      for(let j=0;j<widths[l];j++){
        let z=lab.weight(l,j,widths[l-1]);
        for(let i=0;i<widths[l-1];i++)z+=lab.weight(l,j,i)*lab.value(l-1,i);
        const a=l===last?sigmoid(z):actFn(z);
        rows.push([j,z,a,lab.value(l,j)]);
      }
      const [,z0,a0]=rows[0],terms=[];
      for(let i=0;i<widths[l-1];i++)terms.push('('+num(lab.weight(l,0,i),2)+')('+num(lab.value(l-1,i),2)+')');
      html+='<p class="work" dir="ltr"><b>'+name(l,0)+'</b> = '+(l===last?'sigmoid':actName())+'('+terms.join(' + ')+' + ('+num(lab.weight(l,0,widths[l-1]),2)+')) = '+(l===last?'sigmoid':actName())+'('+num(z0,3)+') = '+num(a0,3)+'</p>';
      if(widths[l]>1)html+='<table class="layer"><caption>'+(l===last?'Output':'Hidden layer '+l)+': every unit</caption><thead><tr><th scope="col">Unit</th><th scope="col" class="n">z</th><th scope="col" class="n">activation</th></tr></thead><tbody>'+
        rows.map(([j,z,a])=>'<tr><td>'+name(l,j)+'</td><td class="n">'+num(z,3)+'</td><td class="n">'+num(a,3)+'</td></tr>').join('')+'</tbody></table>';
      if(Math.max(...rows.map(r=>Math.abs(r[2]-r[3])))>1e-9)mismatch=true;
    }
    html+='<p class="note'+(mismatch?' bad':'')+'">P(class 1) = '+(100*lab.value(last,0)).toFixed(1)+'%. '+(mismatch?'This hand calculation disagrees with the engine.':'Every value above matches the C++ engine to 10⁻⁹.')+'</p>';
    $('forward').innerHTML=html;
    // Weight choices that exist in the current architecture.
    const choices=[[last,0,0,'Output ← '+name(last-1,0)],[last,0,widths[last-1],'Output bias'],[1,0,0,name(1,0)+' ← x₁'],[1,0,2,name(1,0)+' bias']];
    if(h2)choices.splice(2,0,[2,0,0,name(2,0)+' ← '+name(1,0)]);
    if(!checked||!choices.some(c=>c[0]===checked[0]&&c[1]===checked[1]&&c[2]===checked[2]))checked=choices[0];
    const [l,j,i]=checked,w=lab.weight(l,j,i),eps=1e-5;
    lab.set_weight(l,j,i,w+eps);const plus=lab.loss();
    lab.set_weight(l,j,i,w-eps);const minus=lab.loss();
    lab.set_weight(l,j,i,w);
    const numeric=(plus-minus)/(2*eps),analytic=lab.gradient(l,j,i),diff=Math.abs(numeric-analytic);
    const rel=diff/Math.max(Math.abs(numeric),Math.abs(analytic),1e-12);
    const focused=document.activeElement&&document.activeElement.id==='gradWeight';
    $('gradcheck').innerHTML='<h3>Check one gradient</h3><label class="field">Weight<span class="select"><select id="gradWeight">'+choices.map((c,k)=>'<option value="'+k+'"'+(c===checked?' selected':'')+'>'+c[3]+'</option>').join('')+'</select>'+icon('chevron',15)+'</span></label>'+
      '<table class="grad"><caption>Derivative of the training loss (96 points) at epoch '+epoch+'</caption><tbody>'+
      '<tr><th scope="row">Weight w</th><td class="n">'+num(w,6)+'</td></tr>'+
      '<tr><th scope="row">L(w + ε), ε = 10⁻⁵</th><td class="n">'+plus.toFixed(9)+'</td></tr>'+
      '<tr><th scope="row">L(w − ε)</th><td class="n">'+minus.toFixed(9)+'</td></tr>'+
      '<tr><th scope="row">Numerical (L(w+ε) − L(w−ε)) / 2ε</th><td class="n">'+num(numeric,7)+'</td></tr>'+
      '<tr><th scope="row">Backpropagation</th><td class="n">'+num(analytic,7)+'</td></tr>'+
      '<tr class="'+(rel<1e-5?'pass':'fail')+'"><th scope="row">Relative difference</th><td class="n">'+rel.toExponential(1)+'</td></tr></tbody></table>'+
      '<p class="note">A central difference has an error near ε², so agreement to about 10⁻⁶ or better means backpropagation is right. The held-out points play no part in this gradient.</p>';
    $('gradWeight').onchange=()=>{checked=choices[+$('gradWeight').value];inside();$('gradWeight').focus()};
    if(focused)$('gradWeight').focus();
  }
  stop=()=>cancelAnimationFrame(raf);
  reset();
}

function learn(page,index){
  const exercise=page==='challenges',c=course[index],isInt=index<4;
  const menu='<h2 class="menuhead">Lessons</h2><ol>'+course.map((l,i)=>(!i||l.group!==course[i-1].group?'<li class="group" aria-hidden="true">'+l.group+'</li>':'')+
    '<li><a href="#'+page+'/'+i+'" '+(i===index?'aria-current="page"':'')+'><span class="n">'+(i+1)+'</span>'+esc(l.name)+(isSolved(i)?'<span class="solved">'+icon('check',14)+'<span class="sr">, solved</span></span>':'')+'</a></li>').join('')+'</ol>';
  const meta='<p class="meta">'+c.group+', '+(exercise?'challenge':'lesson')+' '+(index+1)+' of '+course.length+'</p>';
  const next=index===course.length-1?'<a href="#benchmarks/0/lesson-'+index+'">Open Benchmarks</a>':'<a href="#'+page+'/'+(index+1)+'">Next '+(exercise?'challenge':'lesson')+': '+esc(course[index+1].name)+'</a>';
  const prev=index?'<a href="#'+page+'/'+(index-1)+'">Previous '+(exercise?'challenge':'lesson')+'</a>':'<span></span>';
  const signature=(isInt?'int':'double')+' '+c.fn+'('+c.args.split(',').map(a=>(isInt?'int ':'double ')+a).join(', ')+') {';
  const content=exercise?
    '<p class="lead">'+c.task+'</p><details class="darija-more"><summary>الشرح بالدارجة</summary><p dir="rtl" lang="ar" class="darija">'+darija(c.ar)+'</p></details>'+
    '<form id="exercise" novalidate><div class="editor" dir="ltr"><pre>'+esc(signature)+'</pre><label><span>return</span><input aria-label="Missing expression after return" aria-describedby="rules feedback" id="answer" autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="180" placeholder="expression"><span>;</span></label><pre>}</pre></div>'+
    '<p class="note" id="rules">'+(isInt?'Integer':'Decimal')+' arithmetic. Use the parameters, numbers, + − * /, parentheses, comparisons and ?: only.</p>'+
    '<div class="row"><button class="primary" type="submit">'+icon('play',15)+'Run tests</button>'+button('hint','Show hint','help','','aria-expanded="false" aria-controls="hinttext"')+'</div><p id="hinttext" class="hint" hidden>'+c.hint+'</p></form>'+
    '<div id="feedback" role="status"></div><div id="results"></div>':
    '<p class="lead">'+c.intro+'</p><div class="darija" dir="rtl" lang="ar"><p class="tag">بالدارجة</p><p>'+darija(c.ar)+'</p></div>'+
    (c.worked?'<h2>Worked example</h2>':'')+'<pre class="code" dir="ltr" tabindex="0">'+esc(c.example)+'</pre>'+(c.worked?'<p class="worked">'+c.worked+'</p>':'')+
    (c.predict?'<h2>Predict, then measure</h2>'+predictionWidget(index)+'<div class="row wrap"><a class="button primary" href="'+labHref(index)+'">Run the measurements</a></div><p class="note">The measurement page then asks you to explain the differences you see.</p>':'')+
    (index===5?'<h2>Transform a vector</h2><div class="matrix">'+[1,2,3,4,2,3].map((v,i)=>'<label>'+['a','b','c','d','x','y'][i]+'<input aria-label="'+['Matrix row 1 column 1','Matrix row 1 column 2','Matrix row 2 column 1','Matrix row 2 column 2','Vector entry x','Vector entry y'][i]+'" type="number" step="any" value="'+v+'"></label>').join('')+'</div><p id="matrixResult" class="mono" role="status"></p>':'')+
    '<div class="yourturn"><h2>Your turn</h2><p>'+c.task+'</p><div class="row wrap"><a class="button primary" href="#challenges/'+index+'">'+(isSolved(index)?'Review the challenge':'Solve the challenge')+'</a><a class="button" href="'+labHref(index)+'">Experiment: '+labName(index)+'</a></div></div>';
  $('main').innerHTML='<div class="head"><div class="headtext">'+meta+'<h1>'+esc(c.name)+'</h1></div></div>'+steps(index,exercise?'challenge':'lesson')+
    '<div class="learning"><article class="sheet">'+content+'<div class="spread bottom">'+(exercise?'<a href="#academy/'+index+'">Back to lesson '+(index+1)+'</a>':prev)+next+'</div></article><nav class="outline" aria-label="All '+(exercise?'challenges':'lessons')+'">'+menu+'</nav></div>';
  if(c.predict&&!exercise)bindPrediction(index);
  if($('matrixResult')){
    const inputs=[...document.querySelectorAll('.matrix input')];
    const calc=()=>{
      const v=inputs.map(i=>i.valueAsNumber);
      $('matrixResult').textContent=v.every(Number.isFinite)?'['+v[0]+', '+v[1]+'; '+v[2]+', '+v[3]+'] × ['+v[4]+', '+v[5]+'] = ['+[0,1].map(i=>lab.transform(...v,i)).join(', ')+']':'Fill in all six values to see the product.';
    };
    inputs.forEach(i=>i.oninput=calc);calc();
  }
  if(!exercise)return;
  const args=c.args.split(',');
  function run(source){
    let passed=0,problem='';
    const rows=c.tests.map(t=>{
      let actual='—',state='';
      if(source!==null){
        try{
          const v=evaluate(source,Object.fromEntries(args.map((a,i)=>[a,t[i]])),isInt);
          const ok=Math.abs(v-t.at(-1))<1e-7;
          actual=String(Number(v.toPrecision(8)));state=ok?'pass':'fail';if(ok)passed++;
        }catch(err){problem=problem||err.message;actual='error';state='fail'}
      }
      return '<tr class="'+state+'"><td>'+args.map((a,i)=>a+' = '+t[i]).join(', ')+'</td><td class="n">'+t.at(-1)+'</td><td class="n">'+actual+'</td><td>'+(state==='pass'?icon('check',14)+'Pass':state==='fail'?icon('close',14)+'Fail':'Not run')+'</td></tr>';
    }).join('');
    const success=source!==null&&passed===c.tests.length;
    $('answer').setAttribute('aria-invalid',source!==null&&!success);
    if(success&&!done.has(index)){
      done.add(index);save('solved',[...done]);
      if(!solvedAt[c.id]){solvedAt[c.id]=new Date().toISOString();save('solvedAt',solvedAt)}
      recordSolve(index);
      sidebar(page);
    }
    if(success&&$('steps').querySelector('.solved')===null){
      $('steps').outerHTML=steps(index,'challenge');
      const cur=document.querySelector('.outline [aria-current]');
      if(!cur.querySelector('.solved'))cur.insertAdjacentHTML('beforeend','<span class="solved">'+icon('check',14)+'<span class="sr">, solved</span></span>');
    }
    const after=index<course.length-1?'<a class="button" href="#academy/'+(index+1)+'">Next lesson: '+esc(course[index+1].name)+'</a>':'';
    $('feedback').className=source===null?'':success?'ok':'no';
    $('feedback').innerHTML=source===null?'':
      !source.trim()?'<p>Type an expression after <code>return</code>, then run the tests.</p>':
      success?'<p><strong>All '+c.tests.length+' tests passed. Challenge solved.</strong> See the idea at work, then move on.</p><div class="row wrap"><a class="button primary" href="'+labHref(index)+'">Experiment: '+labName(index)+'</a>'+after+'</div>':
      problem&&!passed?'<p><strong>The expression could not run.</strong> '+esc(problem)+'</p>':
      '<p><strong>'+passed+' of '+c.tests.length+' tests passed.</strong> Compare the failing rows with the expected values'+(problem?'. One input gave an error: '+esc(problem.replace(/\.$/,'')):'')+'. Use the hint if you are stuck.</p>';
    $('results').innerHTML='<table><caption>'+(source===null?'Tests your expression must pass':'Test results')+'</caption><thead><tr><th scope="col">Inputs</th><th scope="col" class="n">Expected</th><th scope="col" class="n">Your result</th><th scope="col">Status</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      (source!==null&&!success&&source.trim()?'<details><summary>Show one solution</summary><code dir="ltr">'+esc(c.answer)+'</code></details>':'');
  }
  $('hint').onclick=()=>{const h=$('hinttext').hidden=!$('hinttext').hidden;$('hint').setAttribute('aria-expanded',!h);$('hint').lastChild.textContent=h?'Show hint':'Hide hint'};
  $('exercise').onsubmit=e=>{e.preventDefault();run($('answer').value)};
  run(null);
}

function visualizer(algorithm,lesson){
  const search=algorithm>=3;
  const descriptions=['Swap adjacent values when the left one is larger.','Find the smallest remaining value and move it into position.','Insert each new value into the sorted left side.','Check each item in order until you find the target.','Check the middle of a sorted range and discard half each time.'];
  let values=[8,3,6,12,5,9,2,7,10,4,1,11],index=0,total=0,id=0,ranges=[],target=7;
  const bar='<div class="bench" role="group" aria-label="Playback"><div class="row actions">'+button('reset',icon('reset',17),'','square','aria-label="Restart from the first step"')+button('step','Step','step')+button('play','Play','play','primary')+'</div><dl class="readings">'+
    reading('Step','frame')+reading('Comparisons','comparisons','key')+(search?reading('Range left','left'):reading('Swaps','swaps'))+'</dl></div>';
  $('main').innerHTML=labHead('Algorithm visualizer',descriptions[algorithm],lesson,bar)+
    '<div class="fields">'+select('algorithm','Algorithm',algorithms,algorithm)+select('speed','Speed',['0.5×','1×','2×','5×'],1)+
    (search?'<label class="field">Target value<input id="target" type="number" inputmode="numeric" min="0" max="13" step="1" value="7"></label>':'')+
    '<div class="field"><span aria-hidden="true">&nbsp;</span>'+(algorithm===4?'<p class="note sortednote">Binary search needs sorted input.</p>':button('shuffle','Shuffle values','shuffle'))+'</div></div>'+
    '<section class="panel"><div class="panelhead"><h2>'+algorithms[algorithm]+'</h2><span class="note">'+['O(n²)','O(n²)','O(n²)','O(n)','O(log n)'][algorithm]+' comparisons in the worst case</span></div>'+
    '<div id="bars" role="img"></div><div class="timeline"><input id="seek" type="range" min="0" value="0" aria-label="Step"><p id="event" aria-live="polite"></p></div>'+
    '<div class="legend vlegend" aria-hidden="true"><span class="cur">Being compared</span>'+(search?'<span class="out">Ruled out</span><span class="ok">Found</span>':'<span class="ok">Sorted</span>')+'</div></section>';
  function pause(){clearTimeout(id);id=0;$('play').innerHTML=icon('play',15)+(index===total-1?'Replay':'Play');$('play').setAttribute('aria-pressed','false')}
  // The engine records which index was checked. Replay those checks to get the live search range.
  function computeRanges(){
    ranges=[];let lo=0,hi=values.length-1;
    for(let f=0;f<total;f++){
      ranges.push([lo,hi]);
      if(search&&lab.frame(f,-3)===2){
        const m=lab.frame(f,-2),v=lab.frame(f,m);
        if(algorithm===3||v<target)lo=m+1;else if(v>target)hi=m-1;
      }
    }
  }
  function explain(act,a,b,f){
    if(act===0)return search?'Looking for '+target+' in indices 0 to '+(values.length-1)+'.':'Start with the unsorted values. Press Step or Play.';
    if(act===1)return 'Swap '+f(b)+' and '+f(a)+'.';
    if(act===3)return 'Found '+target+' at index '+a+'.';
    if(act===4)return target+' is not in the array. The search range is empty.';
    if(act===5)return 'Sorted. Every value is in ascending order.';
    if(!search)return 'Compare '+f(a)+' at index '+a+' with '+f(b)+' at index '+b+'.';
    const v=f(a),[lo,hi]=ranges[index];
    if(algorithm===3)return 'Check index '+a+': '+v+(v===target?' equals ':' is not ')+target+'.';
    return 'Check the middle of '+lo+' to '+hi+': index '+a+' holds '+v+'. '+(v===target?'That is the target.':v<target?v+' is less than '+target+', so keep indices '+(a+1)+' to '+hi+'.':v+' is greater than '+target+', so keep indices '+lo+' to '+(a-1)+'.');
  }
  function draw(){
    const f=field=>lab.frame(index,field),a=f(-2),b=f(-1),act=f(-3),[lo,hi]=ranges[index];
    const finished=act===5||act===3;
    $('bars').innerHTML='<div class="cols" style="--n:'+values.length+'">'+values.map((_,i)=>{
      const out=search&&(i<lo||i>hi)&&act!==3, cur=a===i||b===i, ok=act===5||act===3&&a===i;
      const tag=algorithm===4&&act===2?(i===a?'mid':i===lo?'lo':i===hi?'hi':''):'';
      return '<div class="col'+(ok?' ok':cur&&!finished?' cur':'')+(out?' out':'')+'"><span class="track"><b>'+f(i)+'</b><i style="height:'+(f(i)*7)+'%"></i></span><small>'+i+'</small><em>'+tag+'</em></div>';
    }).join('')+'</div>';
    $('bars').setAttribute('aria-label','Values by index: '+values.map((_,i)=>f(i)).join(', ')+(search?'. Search range '+lo+' to '+hi+'.':''));
    $('event').textContent=explain(act,a,b,f);
    $('seek').value=index;$('seek').setAttribute('aria-valuetext','Step '+index+' of '+(total-1));
    $('frame').textContent=index+' / '+(total-1);
    let comparisons=0,swaps=0;
    for(let j=0;j<=index;j++){comparisons+=+(lab.frame(j,-3)===2);swaps+=+(lab.frame(j,-3)===1)}
    $('comparisons').textContent=comparisons;
    if(search)$('left').textContent=act===3?'found':Math.max(0,hi-lo+1)+' of '+values.length;else $('swaps').textContent=swaps;
    $('step').disabled=index===total-1;
    if(index===total-1)pause();
  }
  function start(){
    index=0;total=0;pause();
    if(algorithm===4)values.sort((a,b)=>a-b);
    values.forEach((v,i)=>lab.item(i,v));
    total=lab.trace(algorithm,values.length,search?target:0);
    $('seek').max=total-1;computeRanges();draw();
  }
  $('algorithm').onchange=()=>{location.hash='visualizer/'+$('algorithm').value+'/lesson-'+lesson};
  if($('shuffle'))$('shuffle').onclick=()=>{
    for(let i=values.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[values[i],values[j]]=[values[j],values[i]]}
    start();
  };
  if(search)$('target').onchange=()=>{
    const t=$('target');
    if(t.value===''||!t.checkValidity())t.value=target;
    target=+t.value;start();
  };
  $('seek').oninput=()=>{index=+$('seek').value;pause();draw()};
  $('reset').onclick=start;$('step').onclick=()=>{pause();index++;draw()};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function next(){
    if(index<total-1)id=setTimeout(()=>{index++;draw();next()},[1000,500,250,100][+$('speed').value]*(reduced?1.5:1));
  }
  $('play').onclick=()=>{
    if(id)return pause();
    if(index===total-1)start();
    $('play').innerHTML=icon('pause',15)+'Pause';$('play').setAttribute('aria-pressed','true');next();
  };
  stop=()=>clearTimeout(id);start();
}

// A stored prediction for a lesson with a predict block (see course.js).
function predictionWidget(i){
  const c=course[i],chosen=read('predict.'+c.id,null);
  return '<fieldset class="predict" id="predict"><legend>'+c.predict.question+'</legend>'+c.predict.options.map((o,k)=>'<label><input type="radio" name="predict" value="'+k+'"'+(chosen===k?' checked':'')+'> '+o+'</label>').join('')+
    '<p class="note" id="predictNote" role="status">'+(chosen===null?'Pick one answer. It stays in this browser and appears next to your measurements.':'Prediction saved.')+'</p></fieldset>';
}
function bindPrediction(i){
  document.querySelectorAll('#predict input').forEach(r=>r.onchange=()=>{save('predict.'+course[i].id,+r.value);$('predictNote').textContent='Prediction saved.';if(window.onPrediction)window.onPrediction()});
}

// Precision experiment in WebAssembly. Inputs come from the same generator as the native benchmark.
function benchmarks(lesson){
  let cancelled=false,running=false,result=null;
  const P=course.findIndex(c=>c.id==='precision-experiment');
  const sizes=[1024,16384,1048576];
  const kinds=[{name:'FP32',bytes:4,u:2**-24,color:C0},{name:'FP64',bytes:8,u:2**-53,color:C1},{name:'FP32 in, FP64 sum',bytes:4,u:2**-53,color:'#46555e'}];
  const sets=['Positive','Cancelling','Zero sum'];
  const fmt=n=>n.toLocaleString('en');
  const sup=e=>[...String(e)].map(ch=>ch==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[ch]).join('');
  const sci=v=>{if(v===0)return '0';const [m,e]=v.toExponential(2).split('e');return +e===0?m:m+'×10'+sup(+e)};
  const bar='<div class="bench" role="group" aria-label="Measurement"><div class="row actions">'+button('run','Run measurements','play','primary')+'</div><dl class="readings">'+
    reading('FP64 ÷ FP32 time, '+fmt(sizes[0]),'r0')+reading('FP64 ÷ FP32 time, '+fmt(sizes[2]),'r2','key')+reading('FP32 error, cancelling','e1')+'</dl><span class="status" id="status" role="status">Not run</span></div>';
  $('main').innerHTML=labHead('Benchmarks','When does lower precision make a dot product faster, and what happens to the error?',lesson,bar)+
    '<div class="fields">'+select('repeat','Measured batches per variant',[5,9,15],1)+select('accSize','Accuracy table size',sizes.map(fmt),1)+'</div>'+
    (P>=0?'<section class="sheet prose" id="predictBox"><h2>1. Predict</h2>'+predictionWidget(P)+'</section>':'')+
    '<section class="panel"><div class="panelhead"><h2>2. Time: WebAssembly in this browser</h2><span class="note">plain loop, one running sum, index order</span></div>'+
    '<div class="benchbody"><p id="message" role="status">Run the measurements. It times three sizes and three variants, usually in under ten seconds. Keep this tab in front.</p><progress id="benchprog" hidden aria-label="Measurement progress"></progress><div id="timing"></div><div id="saveRun" class="saverun"></div></div></section>'+
    '<section class="panel"><div class="panelhead"><h2>3. Error against the exact answer</h2><span class="note">no timing involved</span></div><div class="benchbody" id="accuracy"></div></section>'+
    '<section class="sheet prose" id="interpret"><h2>4. Interpret</h2><p class="note">Run the measurements first. Then compare them with your prediction and answer the questions.</p></section>'+
    '<section class="sheet prose"><h2>How the test works</h2><p>All variants read the same deterministic inputs (seed 20250101), generated before timing starts. FP64 vectors hold the FP32 values widened exactly, so only the format changes. Each variant gets one warm-up batch, then batches alternate which variant runs first. A batch repeats the call until it lasts at least 25 ms, which keeps the browser’s coarse timer (often 0.1 ms) below 0.5% of a batch, and the page reports the median and the interquartile range (IQR) across batches. Each call includes the JavaScript-to-Wasm crossing.</p>'+
    '<p>The exact reference adds every product in a wide fixed-point integer and rounds once, so it is correct to the last bit. Relative error divides by the reference and is undefined when the reference is 0; the scaled error divides by the sum of |xᵢyᵢ| instead and can be compared with the worst-case bound γₙ ≈ n·u.</p>'+
    '<p>These are WebAssembly timings on this device. Native C++ timings come from <code>build/hkl_dot_bench</code> and are reported separately in <code>docs/experiments/dot-precision.md</code>. Neither measures end-to-end AI performance: a real model also moves activations, launches many kernels and often uses libraries tuned for the hardware.</p></section>';
  if(P>=0)bindPrediction(P);
  window.onPrediction=()=>{if(result)interpret()};
  stop=()=>{cancelled=true;window.onPrediction=null};
  onAccountChange=()=>renderSave();
  // Saving: one client run ID per measurement, so a retried save cannot create a duplicate.
  // A run measured while signed out waits in this tab (sessionStorage) across the sign-in.
  let unsaved=null,saveState='',saveMsg='';
  try{unsaved=JSON.parse(sessionStorage.getItem('hkl.unsavedRun'))}catch{unsaved=null}
  const carried=()=>unsaved&&(!result||unsaved.measuredAt!==result.measuredAt);
  function buildRun(){
    const datasetIds=['positive','cancelling','zero-sum'];
    const brand=navigator.userAgentData?.brands?.find(b=>!/not.a.brand/i.test(b.brand)&&b.brand!=='Chromium')||navigator.userAgentData?.brands?.find(b=>b.brand==='Chromium');
    return {
      clientRunId:crypto.randomUUID(),kind:'dot-benchmark',
      title:'Dot product precision, '+result.batches+' batches per variant',
      runtime:'WebAssembly in '+(brand?brand.brand+' '+brand.version:'a browser')+', timed with performance.now()',
      measuredAt:result.measuredAt,seed:20250101,units:{time:'ns per call',error:'dimensionless'},
      environment:{userAgent:navigator.userAgent.slice(0,400),hardwareConcurrency:Number.isInteger(navigator.hardwareConcurrency)?navigator.hardwareConcurrency:null,engine:'webassembly',wasmModuleBytes:engine.bytes,engineSha256:engine.sha256},
      config:{sizes,batchesPerVariant:result.batches,minBatchMs:25,variants:kinds.map(k=>k.name),datasets:datasetIds,accuracySize:result.acc[0].n,generator:'lcg32'},
      results:{
        timing:result.res.flatMap(r=>r.stats.map((t,v)=>({n:r.n,variant:kinds[v].name,callsPerBatch:r.loops[v],medianNs:t.med,q1Ns:t.q1,q3Ns:t.q3,minNs:t.min,maxNs:t.max}))),
        accuracy:result.acc.map(o=>({dataset:datasetIds[o.d],n:o.n,variant:kinds[o.v].name,result:o.r,reference:o.ref,absoluteError:o.abs,relativeError:Number.isFinite(o.rel)?o.rel:null,scaledError:o.scaled}))
      }
    };
  }
  function renderSave(){
    const box=$('saveRun');if(!box)return;
    const st=HKLAccount.state;
    if(!HKLAccount.enabled||!unsaved||st.status==='checking'){box.innerHTML='';return}
    const from=carried()?'<p>A run measured '+when(unsaved.measuredAt)+', before you signed in, is ready to save. The tables above show only runs measured on this visit.</p>':'';
    if(saveState==='saved'){box.innerHTML='<p class="note good" role="status">'+icon('check',14)+' Saved to your account as self-reported results. <a href="#account">See saved runs</a></p>';return}
    if(st.status==='signed-in'){
      box.innerHTML=from+'<div class="row wrap">'+button('saveBtn',saveState==='saving'?'Saving…':saveState==='failed'?'Try saving again':'Save run to account','upload',saveState==='saving'?'':'primary',saveState==='saving'?'disabled':'')+
        (carried()?button('discardRun','Discard it','close','quiet'):'')+'<p class="note'+(saveState==='failed'?' bad':'')+'" id="saveMsg" role="status">'+saveMsg+'</p></div>';
      $('saveBtn').onclick=saveRun;
      if($('discardRun'))$('discardRun').onclick=()=>{sessionStorage.removeItem('hkl.unsavedRun');unsaved=result?result.run:null;saveState=saveMsg='';renderSave()};
    }else if(st.status==='signed-out'){
      box.innerHTML='<p class="note">'+(carried()?'A run measured before sign-in is waiting in this tab. ':'')+'<a id="saveSignIn" href="'+esc(HKLAccount.signInUrl('#benchmarks/0/lesson-'+lesson))+'">Sign in</a> to save this run to your account. It is kept in this tab until you come back.</p>';
      $('saveSignIn').onclick=()=>{try{sessionStorage.setItem('hkl.unsavedRun',JSON.stringify(unsaved))}catch{}};
    }else box.innerHTML='<p class="note">'+(st.status==='offline'?'The account service cannot be reached, so this run cannot be saved now.':'Saving is not available right now.')+' The results on this page are unchanged.</p>';
  }
  async function saveRun(){
    if(!unsaved.environment.engineSha256)unsaved.environment.engineSha256=engine.sha256;
    if(!unsaved.environment.engineSha256){saveState='failed';saveMsg='This browser could not compute the engine hash, which a saved run needs.';renderSave();return}
    saveState='saving';saveMsg='';renderSave();
    try{
      await HKLAccount.saveRun(unsaved);
      sessionStorage.removeItem('hkl.unsavedRun');saveState='saved';
    }catch(err){saveState='failed';saveMsg=err.message}
    if(currentPage==='benchmarks')renderSave();
  }
  renderSave();

  function accuracy(){
    const n=sizes[+$('accSize').value];
    let rows='';
    const out=[];
    sets.forEach((name,d)=>{
      lab.prepare(d,n);
      const ref=lab.reference(n),mag=lab.magnitude(n);
      rows+='<tr class="ref"><th scope="rowgroup" rowspan="4">'+name+'</th><td>Exact reference</td><td class="n">'+ref.toPrecision(12)+'</td><td></td><td></td><td></td><td></td></tr>';
      kinds.forEach((k,v)=>{
        const r=lab.kernel(v,n),abs=Math.abs(r-ref),rel=ref!==0?abs/Math.abs(ref):NaN,scaled=mag>0?abs/mag:0,nu=n*k.u,bound=nu/(1-nu);
        out.push({d,v,n,r,ref,abs,rel,scaled});
        rows+='<tr><td>'+k.name+'</td><td class="n">'+r.toPrecision(12)+'</td><td class="n">'+sci(abs)+'</td><td class="n">'+(ref!==0?sci(rel):'<span class="undef">undefined, reference is 0</span>')+'</td><td class="n">'+sci(scaled)+'</td><td class="n">'+sci(bound)+'</td></tr>';
      });
    });
    $('accuracy').innerHTML='<table class="acc"><caption>'+fmt(n)+' elements. Relative error = |result − reference| / |reference|. Scaled error = |result − reference| / Σ|xᵢyᵢ|.</caption><thead><tr><th scope="col">Data</th><th scope="col">Variant</th><th scope="col" class="n">Result</th><th scope="col" class="n">Absolute error</th><th scope="col" class="n">Relative error</th><th scope="col" class="n">Scaled error</th><th scope="col" class="n">Bound γₙ</th></tr></thead><tbody>'+rows+'</tbody></table>';
    const e=out.find(o=>o.d===1&&o.v===0);
    $('e1').textContent=Number.isFinite(e.rel)?sci(e.rel):'—';
    return out;
  }
  $('accSize').onchange=accuracy;
  let acc=accuracy();

  const q=(v,p)=>{const s=v.slice().sort((a,b)=>a-b),i=(s.length-1)*p,f=Math.floor(i);return s[f]+(s[Math.min(f+1,s.length-1)]-s[f])*(i-f)};
  let keep=0;
  function timeBatch(v,n,loops){
    const t=performance.now();
    let s=0;
    for(let i=0;i<loops;i++)s+=lab.kernel(v,n);
    const dt=performance.now()-t;
    keep+=s;   // the results are used, so the calls cannot be removed
    return dt;
  }
  const lock=on=>{running=on;$('repeat').disabled=$('accSize').disabled=on;$('run').innerHTML=icon(on?'close':'play',16)+(on?'Stop':'Run measurements');$('run').setAttribute('aria-pressed',on)};
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));
  $('run').onclick=async()=>{
    if(running){cancelled=true;return}
    cancelled=false;lock(true);result=null;$('timing').innerHTML='';
    const batches=[5,9,15][+$('repeat').value],prog=$('benchprog');
    prog.hidden=false;prog.max=sizes.length*(batches+1);prog.value=0;
    $('status').textContent='Measuring';$('status').classList.add('active');
    try{
      const res=[];
      for(const [si,n] of sizes.entries()){
        lab.prepare(0,n);                                   // inputs outside the timed section
        const loops=[];
        for(let v=0;v<3;v++){                               // calibrate, which also warms up
          let L=1;
          while(timeBatch(v,n,L)<25&&L<1<<24)L*=2;
          loops.push(L);timeBatch(v,n,L);
        }
        prog.value++;
        const samples=[[],[],[]];
        for(let b=0;b<batches;b++){
          $('message').textContent='Measuring '+fmt(n)+' elements, batch '+(b+1)+' of '+batches+'…';
          await frame();
          if(cancelled)throw new Error('stopped');
          for(let k=0;k<3;k++){const v=(b+k)%3;samples[v].push(1e6*timeBatch(v,n,loops[v])/loops[v])}
          prog.value++;
        }
        res.push({n,loops,stats:samples.map(s=>({med:q(s,.5),q1:q(s,.25),q3:q(s,.75),min:Math.min(...s),max:Math.max(...s)}))});
      }
      result={batches,res,measuredAt:new Date().toISOString(),acc:accuracy()};
      result.run=unsaved=buildRun();saveState=saveMsg='';
      draw();renderSave();
      $('message').textContent='Done. Median nanoseconds per element, with the IQR across '+batches+' batches.';
      $('status').textContent='Measured';
      interpret();
    }catch(err){
      $('message').textContent=err.message==='stopped'?'Stopped. Partial results were discarded; run again to measure.':'The measurement failed: '+err.message+'. Reload the page and try again.';
      $('status').textContent=err.message==='stopped'?'Stopped':'Failed';
      if(err.message!=='stopped')console.error(err);
    }finally{
      prog.hidden=true;$('status').classList.remove('active');
      if(!$('run'))return;
      lock(false);
      acc=accuracy();
    }
  };
  function ratio(i){const s=result.res[i].stats;return s[1].med/s[0].med}
  function draw(){
    const res=result.res;
    $('r0').textContent=ratio(0).toFixed(2)+'×';$('r2').textContent=ratio(2).toFixed(2)+'×';
    const max=Math.max(...res.flatMap(r=>r.stats.map((s,v)=>s.q3/r.n)))*1.08;
    const W=620,rowH=22,groupH=3*rowH+26,L=170,R=W-90,H=res.length*groupH+26,xs=v=>L+(R-L)*v/max;
    let svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Median nanoseconds per element for each variant and size; the table below lists the values">';
    for(let t=0;t<=4;t++){const v=max*t/4;svg+='<line x1="'+xs(v)+'" x2="'+xs(v)+'" y1="4" y2="'+(H-20)+'" stroke="#17232b1a"/><text x="'+xs(v)+'" y="'+(H-6)+'" text-anchor="middle">'+v.toFixed(2)+'</text>'}
    res.forEach((r,g)=>{
      const y0=g*groupH+8;
      svg+='<text x="0" y="'+(y0+12)+'" class="group">'+fmt(r.n)+' elements</text>';
      r.stats.forEach((s,v)=>{
        const y=y0+22+v*rowH,k=kinds[v],med=s.med/r.n;
        svg+='<text x="12" y="'+(y+4)+'">'+k.name+'</text><line x1="'+xs(s.q1/r.n)+'" x2="'+xs(s.q3/r.n)+'" y1="'+y+'" y2="'+y+'" stroke="'+k.color+'" stroke-width="6" opacity=".35"/>'+
          '<circle cx="'+xs(med)+'" cy="'+y+'" r="5" fill="'+k.color+'"/><text x="'+(R+8)+'" y="'+(y+4)+'" class="v">'+med.toFixed(3)+'</text>';
      });
    });
    svg+='</svg>';
    $('timing').innerHTML='<div class="dotplot"><p class="note">Median nanoseconds per element (dot) and IQR (bar). Equal times per element mean the format does not matter.</p>'+svg+'</div><table class="timings"><caption>Per call, WebAssembly, '+result.batches+' batches</caption><thead><tr><th scope="col">Elements</th><th scope="col">Variant</th><th scope="col" class="n">Input bytes</th><th scope="col" class="n">Calls per batch</th><th scope="col" class="n">Median µs</th><th scope="col" class="n">IQR µs</th><th scope="col" class="n">ns / element</th><th scope="col" class="n">÷ FP32</th></tr></thead><tbody>'+
      res.map(r=>r.stats.map((s,v)=>'<tr><td class="n">'+(v?'':fmt(r.n))+'</td><td>'+kinds[v].name+'</td><td class="n">'+fmt(2*r.n*kinds[v].bytes)+'</td><td class="n">'+fmt(r.loops[v])+'</td><td class="n">'+(s.med/1000).toFixed(2)+'</td><td class="n">'+(s.q1/1000).toFixed(2)+'–'+(s.q3/1000).toFixed(2)+'</td><td class="n">'+(s.med/r.n).toFixed(3)+'</td><td class="n">'+(s.med/r.stats[0].med).toFixed(2)+'×</td></tr>').join('')).join('')+'</tbody></table>';
  }
  // Describe the measurement in the words of the prediction options, then ask for explanations.
  function interpret(){
    const word=r=>r>1.15?'FP32 faster':r<0.87?'FP64 faster':'about the same';
    const a=word(ratio(0)),b=word(ratio(2));
    const match=a==='about the same'&&b==='about the same'?2:a==='about the same'&&b==='FP32 faster'?1:a==='FP32 faster'&&b==='FP32 faster'?0:a==='FP64 faster'&&b==='FP64 faster'?3:-1;
    const opts=P>=0?course[P].predict.options:[],mine=P>=0?read('predict.'+course[P].id,null):null;
    const rel=acc.find(o=>o.d===1&&o.v===0).rel,rel64=acc.find(o=>o.d===1&&o.v===1).rel;
    const questions=[
      ['If FP32 and FP64 take about the same time per element, what limits this loop?',[
        ['Each addition waits for the previous one to finish, whatever the format.',true,'The loop has one running sum, so the additions form a chain. Fewer bytes per value cannot shorten that chain.'],
        ['FP32 arithmetic is slower than FP64 arithmetic.',false,'Not the limit here. A single FP32 addition is no slower than an FP64 one; both wait in the same chain.'],
        ['The vectors are too large for the cache.',false,'At 1,024 elements the two FP32 vectors use 8 KiB and fit in the smallest cache, yet the timing is the same.']]],
      ['Why can FP32 give a huge relative error on the cancelling data, while every single operation rounds by less than 10⁻⁷?',[
        ['The running sum grows large before the terms cancel. Rounding errors made at that large size remain in the small result.',true,'The scaled error stays small; the relative error is large only because the exact answer is tiny.'],
        ['FP32 cannot store the inputs exactly.',false,'It can: the inputs were generated as FP32 values, and FP64 holds the same values.'],
        ['The reference is inaccurate.',false,'The reference is exact before its final rounding. FP64 on the same data is within the bound.']]],
      ['The zero-sum data has an exact answer of 0. How should you report its error?',[
        ['Report the absolute or the scaled error; relative error would divide by zero.',true,'That is the rule in this lesson’s challenge.'],
        ['Report a relative error of 0%.',false,'The computed results are not 0, so the error is not 0%. Dividing by the zero reference is undefined.'],
        ['Skip the data set, because it cannot go wrong.',false,'It goes wrong in FP32 exactly like the cancelling data.']]]
    ];
    $('interpret').innerHTML='<h2>4. Interpret</h2>'+
      '<p>Measured FP64 ÷ FP32 time: <b class="mono">'+ratio(0).toFixed(2)+'×</b> at 1,024 elements ('+a+') and <b class="mono">'+ratio(2).toFixed(2)+'×</b> at 1,048,576 elements ('+b+').'+(match>=0?' Closest option: “'+opts[match]+'”.':' None of the options describes this run exactly.')+'</p>'+
      '<p>'+(mine===null?'You did not record a prediction.':'Your prediction: “'+opts[mine]+'”. '+(mine===match?'It matches this run.':'This run differs. Explain why before you read on.'))+'</p>'+
      '<p>On the cancelling data at '+fmt(sizes[+$('accSize').value])+' elements, FP32 has a relative error of <b class="mono">'+(Number.isFinite(rel)?sci(rel):'—')+'</b> and FP64 <b class="mono">'+(Number.isFinite(rel64)?sci(rel64):'—')+'</b>.</p>'+
      questions.map(([text,options],qi)=>'<fieldset class="quiz"><legend>'+(qi+1)+'. '+text+'</legend>'+options.map(([o],oi)=>'<label><input type="radio" name="q'+qi+'" value="'+oi+'"> '+o+'</label>').join('')+'<p class="note" id="qf'+qi+'" role="status"></p></fieldset>').join('')+
      '<p class="note">Faster in the plain loop needs either fewer bytes to move when memory is the limit, or vector code with independent partial sums. The native report shows both effects.</p>';
    questions.forEach(([,options],qi)=>document.querySelectorAll('input[name=q'+qi+']').forEach(r=>r.onchange=()=>{
      const [,ok,why]=options[+r.value];const f=$('qf'+qi);f.textContent=(ok?'Correct. ':'Not quite. ')+why;f.className='note '+(ok?'good':'bad');
    }));
  }
}

// ---- Account: optional sign-in, explicit import, saved runs, export and deletion ----
// Every list below shows records returned by the service. Nothing is drawn from guesses.
let onAccountChange=null;
const idIndex=id=>course.findIndex(c=>c.id===id);
const when=iso=>iso?new Date(iso).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'—';
function setAccountProgress(items){
  accountDone.clear();
  for(const it of items){const i=idIndex(it.challengeId);if(i>=0)accountDone.add(i)}
}
async function refreshAccountProgress(){
  if(HKLAccount.state.status!=='signed-in'){accountDone.clear();return null}
  const p=await HKLAccount.progress();
  setAccountProgress(p.items);
  return p.items;
}
// A challenge solved while signed in goes to the account too. If that fails it is still
// saved in this browser, and the Account page offers it for import.
function recordSolve(i){
  if(HKLAccount.state.status!=='signed-in')return;
  const id=course[i].id;
  HKLAccount.solve(id,solvedAt[id]||null).then(()=>{accountDone.add(i)}).catch(()=>{});
}
function confirmAction(title,text,label){
  return new Promise(resolve=>{
    let answered=false;
    showHelp(title,'<p>'+text+'</p><div class="row wrap confirm">'+button('confirmYes',label,'trash','danger')+button('confirmNo','Cancel')+'</div>');
    const finish=v=>{answered=true;$('guide').close();resolve(v)};
    $('confirmYes').onclick=()=>finish(true);
    $('confirmNo').onclick=()=>finish(false);
    $('guide').addEventListener('close',()=>{if(!answered)resolve(false)},{once:true});
    $('confirmNo').focus();
  });
}
const signInErrors={
  'provider-unavailable':'The sign-in provider did not answer, so sign-in could not start. Progress in this browser is unchanged. Try again in a moment.',
  'login-expired':'That sign-in attempt took longer than 10 minutes or was opened in another tab. Start again below.',
  'login-failed':'The sign-in provider did not confirm who you are. Start again below.',
  'server-error':'The service failed while signing you in. Progress in this browser is unchanged.'
};

let accountView=0;
function account(sub){
  const view=++accountView,live=()=>view===accountView&&currentPage==='account';
  onAccountChange=()=>{if(live())account(sub)};
  const st=HKLAccount.state;
  const localIdx=[...done].sort((a,b)=>a-b);
  const errCode=/^error-([a-z-]+)$/.exec(sub)?.[1];
  const head='<div class="head"><div class="headtext"><h1>Account</h1><p>Keep challenge progress and saved benchmark runs in an account, and open them from another browser.</p></div></div>';
  const here='<section class="sheet acct-here"><h2>This browser</h2><p><b class="mono">'+done.size+'</b> of '+course.length+' challenges solved here. They stay in this browser whether or not you sign in.</p></section>';
  const panel=(title,note,id,content)=>'<section class="panel" id="'+id+'"><div class="panelhead"><h2>'+title+'</h2>'+(note?'<span class="note">'+note+'</span>':'')+'</div><div class="benchbody" id="'+id+'Body">'+content+'</div></section>';
  let body='';
  if(st.status==='unavailable')
    body='<section class="sheet prose acct-state" id="acctState"><h2>Accounts are off in this copy</h2><p>This copy of HK-L is served as plain files, so it has no account service. Every lesson, challenge and experiment works without one, and progress stays in this browser.</p><p class="note">To try accounts on your own computer, start the HK-L service as described in <code>server/README.md</code>.</p></section>';
  else if(st.status==='checking')
    body='<section class="sheet acct-state" id="acctState"><p role="status">Checking whether you are signed in…</p></section>';
  else if(st.status==='offline'||st.status==='error')
    body='<section class="sheet prose acct-state warn" id="acctState"><h2>'+(st.status==='offline'?'The account service cannot be reached':'The account service reported a problem')+'</h2><p>'+esc(st.message||'')+'</p><p>Lessons, challenges and experiments keep working, and progress is saved in this browser.</p><div class="row wrap">'+button('retryCheck','Try again','reset')+'</div></section>';
  else if(st.status==='signed-out'){
    const notice=errCode?signInErrors[errCode]||'Sign-in did not complete.':st.deleted?'Your account and everything saved in it were deleted from the service. Progress in this browser is unchanged.':st.expired?'Your session has ended. Sign in again to see your saved data; progress in this browser is kept.':'';
    body='<section class="sheet prose acct-state'+(errCode?' warn':'')+'" id="acctState">'+(notice?'<p class="notice" role="status">'+notice+'</p>':'')+
      '<h2>Sign in to keep your work</h2><p>Signing in uploads nothing. After you sign in you choose whether to import the '+done.size+' challenge'+(done.size===1?'':'s')+' solved in this browser, and you choose which benchmark runs to save.</p>'+
      '<div class="row wrap"><a class="button primary" id="signIn" href="'+esc(HKLAccount.signInUrl('#account'))+'">'+icon('account',16)+'Sign in</a></div></section>';
  }else if(st.status==='signed-in'){
    const name=st.user.displayName||'your account';
    body='<section class="sheet acct-who"><div class="row spread wrap"><div><h2>Signed in as '+esc(name)+'</h2><p class="note">This session ends '+when(st.expiresAt)+'.</p></div>'+button('signOut','Sign out','','')+'</div><p class="note bad" id="whoMsg" role="status"></p></section>'+
      panel('Challenge progress','Stable challenge IDs, one record per challenge','acctProgress','<p role="status">Loading your saved progress…</p>')+
      panel('Saved runs','Measured in a browser and sent by it, so labelled self-reported','acctRuns','<p role="status">Loading saved runs…</p>')+
      '<section class="sheet prose" id="acctData"><h2>Your saved data</h2><p>Download everything the service stores about you as one JSON file, or delete all of it.</p><div class="row wrap"><a class="button" id="export" href="'+HKLAccount.exportUrl()+'" download="hkl-account-export.json">'+icon('download',16)+'Export as JSON</a>'+button('deleteAll','Delete account and saved data','trash','danger')+'</div><p class="note">Deleting removes the account, its progress and its saved runs from the service. Progress in this browser stays.</p><p class="note bad" id="dataMsg" role="status"></p></section>';
  }
  $('main').innerHTML=head+'<div class="acct">'+body+here+'</div>';
  if($('retryCheck'))$('retryCheck').onclick=()=>HKLAccount.check();
  if(st.status!=='signed-in')return;

  $('signOut').onclick=async()=>{
    $('signOut').disabled=true;
    try{await HKLAccount.signOut();accountDone.clear();sidebar(currentPage)}
    catch(err){if(live()){$('whoMsg').textContent=err.message+' You are still signed in.';$('signOut').disabled=false}}
  };
  $('deleteAll').onclick=async()=>{
    const yes=await confirmAction('Delete account and saved data?','This permanently removes your account, '+accountDone.size+' saved challenge'+(accountDone.size===1?'':'s')+' and all saved runs from the service. Progress in this browser is not touched. Export first if you want a copy.','Delete everything');
    if(!yes||!live())return;
    $('deleteAll').disabled=true;
    try{await HKLAccount.deleteAccount();HKLAccount.clearPending(localStorage);accountDone.clear();sidebar(currentPage)}
    catch(err){if(live()){$('dataMsg').textContent=err.message+' Nothing was deleted.';$('deleteAll').disabled=false}}
  };

  let accountIds=[],importMsg='';
  function drawProgress(){
    const inAccount=new Set(accountIds.map(idIndex));
    const missing=localIdx.filter(i=>!inAccount.has(i));
    const pending=HKLAccount.hasPending(localStorage,st.user.id);
    const action=pending?'<p>An earlier import did not finish. Retrying sends the same request again, so nothing is counted twice.</p>'+button('import','Retry import','upload','primary'):
      missing.length?'<p>'+missing.length+' challenge'+(missing.length===1?' is':'s are')+' solved in this browser but not saved in your account.</p>'+button('import','Import '+missing.length+' from this browser','upload','primary'):
      localIdx.length?'<p>Everything solved in this browser is already in your account.</p>':'<p>Nothing to import: no challenges are solved in this browser yet.</p>';
    const rows=course.map((c,i)=>{
      const l=done.has(i),a=inAccount.has(i);
      if(!l&&!a)return '';
      const mark=v=>v?icon('check',14)+'Solved':'<span class="undef">not here</span>';
      return '<tr><td class="n">'+(i+1)+'</td><td><a href="#challenges/'+i+'">'+esc(c.name)+'</a> <code class="idcode">'+c.id+'</code></td><td>'+mark(l)+'</td><td>'+mark(a)+'</td></tr>';
    }).join('');
    $('acctProgressBody').innerHTML='<div class="importbox">'+action+'<p class="note" id="importMsg" role="status">'+importMsg+'</p></div>'+
      (rows?'<table class="acctprog"><caption>'+accountIds.length+' of '+course.length+' saved in your account</caption><thead><tr><th scope="col" class="n">#</th><th scope="col">Challenge</th><th scope="col">This browser</th><th scope="col">Account</th></tr></thead><tbody>'+rows+'</tbody></table>':
        '<p class="empty-state">No challenges saved in this account yet. Solve one in <a href="#challenges">Challenges</a> and it is saved here while you are signed in.</p>');
    if($('import'))$('import').onclick=doImport;
  }
  async function loadProgress(){
    try{const items=await refreshAccountProgress();if(!live())return;accountIds=items.map(i=>i.challengeId);drawProgress();sidebar(currentPage)}
    catch(err){if(live()&&HKLAccount.state.status==='signed-in'){$('acctProgressBody').innerHTML='<p class="bad" role="alert">'+esc(err.message)+'</p>'+button('reloadProgress','Try again','reset');$('reloadProgress').onclick=loadProgress}}
  }
  async function doImport(){
    const req=HKLAccount.importRequest(localIdx.map(i=>course[i].id),solvedAt,accountIds,localStorage,st.user.id,()=>crypto.randomUUID());
    $('import').disabled=true;$('importMsg').textContent='Importing '+req.items.length+' challenge'+(req.items.length===1?'':'s')+'…';
    try{
      const r=await HKLAccount.importProgress(req);
      HKLAccount.clearPending(localStorage);
      importMsg='Imported '+r.added+' challenge'+(r.added===1?'':'s')+'.'+(r.alreadySaved?' '+r.alreadySaved+' were already in your account and kept their first saved record.':'')+' This browser still has its own copy.';
      await loadProgress();
    }catch(err){
      if(!live())return;
      if(err.kind==='rejected'&&err.status===422){HKLAccount.clearPending(localStorage);importMsg='The service refused this import: '+err.message+' Progress in this browser is unchanged.'}
      else importMsg=err.message+' The import is kept and can be retried. Progress in this browser is unchanged.';
      if(HKLAccount.state.status==='signed-in')drawProgress();
    }
  }

  function drawRuns(items){
    if(!items.length){$('acctRunsBody').innerHTML='<p class="empty-state">No saved runs yet. Run the measurements on the <a href="#benchmarks">Benchmarks</a> page, then choose Save run to account.</p>';return}
    $('acctRunsBody').innerHTML='<table class="runs"><caption>'+items.length+' saved run'+(items.length===1?'':'s')+', newest first</caption><thead><tr><th scope="col">Run</th><th scope="col">Measured</th><th scope="col">Runtime</th><th scope="col">Source</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>'+
      items.map(r=>'<tr data-run="'+r.id+'"><td>'+esc(r.title)+'</td><td>'+when(r.measuredAt)+'</td><td>'+esc(r.runtime)+'</td><td><span class="selfrep">Self-reported</span></td><td class="runactions">'+
        '<button type="button" class="quiet" data-details="'+r.id+'" aria-expanded="false">Details</button><button type="button" class="quiet" data-delete="'+r.id+'">'+icon('trash',15)+'Delete</button></td></tr>'+
        '<tr class="rundetail" id="detail-'+r.id+'" hidden><td colspan="5"></td></tr>').join('')+'</tbody></table><p class="note bad" id="runsMsg" role="status"></p>';
    $('acctRunsBody').querySelectorAll('[data-details]').forEach(b=>b.onclick=()=>showRun(b));
    $('acctRunsBody').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>removeRun(b.dataset.delete));
  }
  async function showRun(b){
    const id=b.dataset.details,row=$('detail-'+id),open=row.hidden;
    row.hidden=!open;b.setAttribute('aria-expanded',open);b.textContent=open?'Hide details':'Details';
    if(!open||row.dataset.loaded)return;
    row.firstChild.innerHTML='<p role="status">Loading the run…</p>';
    try{
      const r=await HKLAccount.run(id);
      row.dataset.loaded='1';
      const c=r.config,e=r.environment;
      row.firstChild.innerHTML='<dl class="runmeta">'+
        [['Sizes',c.sizes.map(n=>n.toLocaleString('en')).join(', ')+' elements'],['Batches per variant',c.batchesPerVariant+', at least '+c.minBatchMs+' ms each'],['Variants',c.variants.join('; ')],
         ['Inputs','generator '+c.generator+', seed '+r.seed],['Accuracy size',c.accuracySize.toLocaleString('en')+' elements'],['Units','time in '+r.units.time+', error '+r.units.error],
         ['Engine','WebAssembly, '+e.wasmModuleBytes.toLocaleString('en')+' bytes, SHA-256 '+e.engineSha256.slice(0,16)+'…'],['Threads reported',e.hardwareConcurrency??'not reported'],['Saved',when(r.savedAt)]]
        .map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(String(v))+'</dd></div>').join('')+'</dl>'+
        '<table class="timings"><caption>Median per call, as reported by the browser</caption><thead><tr><th scope="col" class="n">Elements</th><th scope="col">Variant</th><th scope="col" class="n">Median µs</th><th scope="col" class="n">IQR µs</th><th scope="col" class="n">ns / element</th></tr></thead><tbody>'+
        r.results.timing.map(t=>'<tr><td class="n">'+t.n.toLocaleString('en')+'</td><td>'+esc(t.variant)+'</td><td class="n">'+(t.medianNs/1000).toFixed(2)+'</td><td class="n">'+(t.q1Ns/1000).toFixed(2)+'–'+(t.q3Ns/1000).toFixed(2)+'</td><td class="n">'+(t.medianNs/t.n).toFixed(3)+'</td></tr>').join('')+'</tbody></table>';
    }catch(err){row.firstChild.innerHTML='<p class="bad" role="alert">'+esc(err.message)+'</p>'}
  }
  async function removeRun(id){
    const yes=await confirmAction('Delete this saved run?','The run is removed from your account. This cannot be undone.','Delete run');
    if(!yes||!live())return;
    try{await HKLAccount.deleteRun(id);await loadRuns()}
    catch(err){if(live()&&$('runsMsg'))$('runsMsg').textContent=err.message}
  }
  async function loadRuns(){
    try{const r=await HKLAccount.runs();if(live())drawRuns(r.items)}
    catch(err){if(live()&&HKLAccount.state.status==='signed-in'){$('acctRunsBody').innerHTML='<p class="bad" role="alert">'+esc(err.message)+'</p>'+button('reloadRuns','Try again','reset');$('reloadRuns').onclick=loadRuns}}
  }
  loadProgress();loadRuns();
}

let engine={bytes:0,sha256:null};
try{
  const bytes=Uint8Array.from(atob(HKL_WASM),v=>v.charCodeAt(0));
  const module=new WebAssembly.Module(bytes);
  lab=new WebAssembly.Instance(module,{math:Math}).exports;
  engine.bytes=bytes.length;
  // The engine's hash goes into saved runs, so a run names the exact module that measured it.
  globalThis.crypto?.subtle?.digest('SHA-256',bytes).then(h=>{engine.sha256=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}).catch(()=>{});
  window.addEventListener('hashchange',route);
  let lastStatus=HKLAccount.state.status;
  HKLAccount.on(st=>{
    if(st.status!=='signed-in')accountDone.clear();
    if(st.status===lastStatus&&st.status!=='signed-out')return;
    lastStatus=st.status;
    sidebar(currentPage);
    if(onAccountChange)onAccountChange();
  });
  route();
  if(HKLAccount.enabled)HKLAccount.check().then(st=>{
    if(st.status==='signed-in'&&currentPage!=='account')refreshAccountProgress().then(()=>sidebar(currentPage)).catch(()=>{});
  });
}catch(e){
  $('main').innerHTML='<div class="sheet prose" role="alert"><h1>The lab could not start</h1><p>HK-L runs its lessons in a WebAssembly module, and this browser did not load it. Turn on JavaScript and WebAssembly, keep all files from the <code>web</code> folder together, then reload.</p><p class="note mono">'+esc(e.message)+'</p></div>';
  console.error(e);
}
