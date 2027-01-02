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
  layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  chart:'M2 12h5l3-8 4 16 3-8h5', data:'M7 6h.1M5 10h.1M10 8h.1M16 15h.1M19 18h.1M14 19h.1',
  github:'M9 22v-4q-5 1-6-2m6 2q0-2 1-2C1 15 2 7 5 6Q4 4 5 2l4 2q3-1 6 0l4-2q1 2 0 4c3 1 4 9-5 10q1 1 1 3v3',
  save:'M5 5v15h14V5M8 10l4 4 4-4m-4 4V2', target:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.01'
};
function icon(name,size=19) {
  const solid=['play','pause'].includes(name);
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='data'?3.8:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function button(id,label,symbol='',cls='') {
  return '<button type="button" id="'+id+'" class="'+cls+'">'+(symbol?icon(symbol,17):'')+label+'</button>';
}
function select(id,label,ops,val=0) {
  return '<label class="field">'+label+'<span class="select"><select id="'+id+'">'+ops.map((o,i)=>'<option value="'+i+'" '+(i===val?'selected':'')+'>'+o+'</option>').join('')+'</select>'+icon('chevron',15)+'</span></label>';
}
function showHelp(title,content){
  $('guide').innerHTML='<div class="row spread"><h2>'+title+'</h2>'+button('closeGuide',icon('close'))+'</div>'+content;
  $('closeGuide').ariaLabel='Close';
  $('closeGuide').onclick=()=>$('guide').close();
  $('guide').querySelectorAll('a').forEach(link=>link.onclick=()=>$('guide').close());
  $('guide').showModal();
}
function read(key,fallback){try{return JSON.parse(localStorage.getItem('hkl.'+key))??fallback}catch{return fallback}}
function save(key,val){try{localStorage.setItem('hkl.'+key,JSON.stringify(val))}catch{}}
const saved=read('solved',[]);
const done=new Set(Array.isArray(saved) ? saved.filter(i=>Number.isInteger(i) && i>=0 && i<course.length) : []);
const nav={academy:'Academy',challenges:'Challenges',visualizer:'Visualizer',playground:'AI Playground',benchmarks:'Benchmarks'};
let stop=()=>{},lab;
function sidebar(current) {
  const link=k=>'<a href="#'+k+'" '+(current===k?'aria-current="page"':'')+'>'+icon(k)+nav[k]+'</a>';
  $('side').innerHTML='<a id="brand" href="#playground" aria-label="HK-L home"><span class="brandmark"><i></i><i></i><i></i></span>HK-L</a>'+
    '<nav><small>Learn</small>'+link('academy')+link('challenges')+'<small>Experiment</small>'+link('visualizer')+link('playground')+link('benchmarks')+'</nav>'+
    '<div id="foot"><a id="progress" href="#academy"><div class="row spread"><b>My progress</b><span>'+Math.round(100*done.size/course.length)+'%</span></div><progress max="'+course.length+'" value="'+done.size+'"></progress>'+done.size+' of '+course.length+' challenges solved</a><a class="github" href="https://github.com/ylahraoui67-pixel/HK-L" target="_blank" rel="noopener">'+icon('github')+'View on GitHub</a></div>';
  $('side').onclick=()=>document.body.classList.remove('open');
}
const title=(name,sub,actions='')=>'<div class="title spread"><div><h1>'+name+'</h1><p>'+sub+'</p></div><div class="row actions">'+actions+'</div></div>';
const panel=(name,symbol,right,body,cls='')=>'<section class="panel '+cls+'"><div class="spread panelhead"><h2>'+icon(symbol)+name+'</h2>'+right+'</div>'+body+'</section>';
function route(){
  stop(); stop=()=>{};
  const [name,number]=location.hash.slice(1).split('/');
  const page=Object.hasOwn(nav,name)?name:'playground';
  const n=Number.isInteger(+number) && +number>=0 && +number<course.length ? +number : 0;
  document.body.classList.remove('open');
  document.title=nav[page]+' · HK-L';
  sidebar(page);
  $('top').innerHTML='<div class="row">'+button('menu',icon('menu'))+'<span class="crumb">Workspace</span><span class="slash">/</span><b>'+nav[page]+'</b></div><div class="row">'+button('how','How it works','help','quiet')+'</div>';
  $('menu').ariaLabel='Toggle navigation';
  $('menu').onclick=()=>document.body.classList.toggle('open');
  $('how').onclick=()=>showHelp('Using HK-L','<p>Start with <a href="#academy">Academy</a> for lessons in English and Moroccan Darija. Solve each short challenge to record progress in this browser.</p><p>Run an algorithm in Visualizer or fit a model in AI Playground. Inspect individual steps, then compare floating-point timings in Benchmarks.</p><p>All calculations run on this device. Clearing site data removes saved progress.</p>');
  $('guide').close();
  if(page==='playground') playground(n<=3?n:0);
  if(page==='visualizer') visualizer(n<=4?n:0);
  if(page==='benchmarks') benchmarks();
  if(page==='academy'||page==='challenges') learn(page,n);
  window.scrollTo(0,0);
}
window.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('open')});
$('shell').addEventListener('pointerdown',e=>{if(!e.target.closest('#menu'))document.body.classList.remove('open')});
const models=['Neural network','Logistic regression','K-nearest neighbors','Linear regression'];
const datasets=['XOR','Circles','Linear split','Spirals'];
const rates=[.01,.03,.1,.2,.3,.5];
const colors=['#aa90ff','#51e3c3'];
const legend=(a,b)=>'<div class="legend"><span>'+a+'</span><span>'+b+'</span></div>';
function playground(mode) {
  let deep=mode===0,knn=mode===2,line=mode===3;
  let h1=6,h2=4,epoch=0,history=[],points,holdout,active=false,raf=0,x=.62,y=.45;
  const controls=button('reset',icon('reset',18),'','square')+(knn?'':button('step','Step','step')+button('train','Train','play','primary'));
  const inputControls=select('model','Model',models,mode)+select('ds','Dataset',line?['Noisy line']:datasets,mode===1?2:0)+
    (deep?select('act','Activation',['Tanh','ReLU','Sigmoid']):'')+
    (knn?select('k','Neighbors (k)',[1,3,5,7,9,11,13,15],1):select('lr','Learning rate',rates.map(r=>r.toFixed(2)),3));
  const left=panel(deep?'Network architecture':knn?'Neighbor votes':line?'Fitted line':'Logistic model',deep?'layers':'chart',
    deep?legend('Positive','Negative'):'',
    '<div class="netbody"><div id="network"></div><div class="readout" id="readout"></div></div>','netpanel');
  const right=panel(line?'Residuals':'Decision boundary','target',line?'':legend('Class 0','Class 1'),
    '<div class="plotwrap"><canvas id="decision" width="580" height="580" aria-label="Model predictions and sample points"></canvas></div><div id="probe"></div>','decisionpanel');
  const metrics='<div class="metrics"><div><span>'+(knn?'Training samples':'Epoch')+'</span><strong id="epoch"></strong></div><div><span>'+(line?'Mean squared error':'Training loss')+'</span><strong id="loss"></strong></div><div><span>'+(line?'Test MAE':'Test accuracy')+'</span><strong id="acc"></strong></div><div id="curve"></div></div>';
  $('main').innerHTML=title('AI Playground',knn?'Classify a point by voting among its closest neighbors.':line?'Train a straight line to predict a continuous value.':'Train a classifier and watch its decision boundary change.',controls)+
    '<div class="fields">'+inputControls+'</div><div class="plots">'+left+right+'</div>'+
    panel(knn?'Model evaluation':'Training metrics','chart','<span class="status" id="status"></span>',metrics,'stats')+
    '<div class="below"><a href="#academy/'+[12,8,9,7][mode]+'">'+icon('academy',17)+'Read the lesson</a>'+button('guideLab','About this experiment','help','quiet')+'</div>';
  $('reset').ariaLabel='Reset model'; $('reset').title='Reset model';
  $('model').onchange=()=>{location.hash='playground/'+$('model').value};
  $('guideLab').onclick=()=>showHelp(models[mode],
    '<p>'+course[[12,8,9,7][mode]].intro+'</p><p dir="rtl" lang="ar">'+course[[12,8,9,7][mode]].ar+'</p><p>The chart shows 96 training examples. A separate set of 24 examples from the same generator measures test performance. '+(knn?'Votes use squared Euclidean distance. No weight updates are needed.':line?'Residual = prediction minus target. MAE is mean absolute error.':'The background shows the probability of class 1. Each point shows its true class. Loss is mean binary cross-entropy with a probability floor of 10⁻¹².')+'</p><p>Changing the dataset or architecture resets the model. '+(knn?'':'Step runs one full batch. Train runs up to 2,000 epochs. The learning rate can change during training.')+'</p>');
  function number(id){return +$(id).value}
  function toggle(run){
    active=run;cancelAnimationFrame(raf);
    if(!knn) $('train').innerHTML=icon(run?'pause':'play',17)+(run?'Pause':epoch>=2000?'Restart':'Train');
    $('status').textContent=knn?'Ready':run?'Training':epoch>=2000?'Complete':epoch?'Paused':'Ready';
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
  if(line) canvas.style.cursor='default';
  const grid=document.createElement('canvas');grid.width=grid.height=64;
  const gridctx=grid.getContext('2d');
  function field(){
    const im=gridctx.createImageData(64,64);
    for(let j=0;j<64;j++)for(let i=0;i<64;i++){
      const p=lab.predict((i+.5)/32-1,1-(j+.5)/32), offset=(j*64+i)*4;
      const q=Math.min(1,Math.abs(2*p-1)*1.9);
      const rgb=p>.5?[29,107,100]:[86,60,149];
      for(let c=0;c<3;c++)im.data[offset+c]=[22,23,36][c]+(rgb[c]-[22,23,36][c])*(.27+.61*q);
      im.data[offset+3]=255;
    }
    gridctx.putImageData(im,0,0);
    ctx.drawImage(grid,0,0,580,580);
  }
  function plot(c,residual=false) {
    c.fillStyle='#11121d';c.fillRect(0,0,580,580);
    if(!line)field();
    for(let i=0;i<=10;i++) {
      c.strokeStyle=i===5?'#ffffff42':'#ffffff12';c.lineWidth=1.5;
      c.beginPath();c.moveTo(i*58,0);c.lineTo(i*58,580);c.moveTo(0,i*58);c.lineTo(580,i*58);c.stroke();
    }
    const coord=v=>290+290*v;
    if(line){
      c.strokeStyle=colors[1];c.lineWidth=4;c.beginPath();
      c.moveTo(0,residual?290:coord(-lab.predict(-1,0)));c.lineTo(580,residual?290:coord(-lab.predict(1,0)));c.stroke();
    }
    for(const [a,b,l] of points){
      let yy=line?(residual?(lab.predict(a,0)-l)/2:l):b;
      c.fillStyle=colors[line?0:l];c.strokeStyle='#101322';c.lineWidth=2.2;
      c.beginPath();c.arc(coord(a),coord(-yy),8,0,Math.PI*2);c.fill();c.stroke();
    }
    if(!line){
      c.strokeStyle='white';c.lineWidth=3;c.beginPath();c.arc(coord(x),coord(-y),13,0,2*Math.PI);c.stroke();
    }
  }
  if(!line) canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect();
    x=(e.clientX-rect.left)/rect.width*2-1;y=1-(e.clientY-rect.top)/rect.height*2;
    plot(ctx,true);inspect();
  };
  function inspect(){
    const prob=lab.predict(x,y);
    $('probe').textContent=line?'Residuals on a −2 to 2 scale':'Click to probe · P(class 1) '+(prob*100).toFixed(1)+'%';
    if(deep)architecture();
    else if(line){
      if(!$('fit'))$('network').innerHTML='<canvas id="fit" width="580" height="580"></canvas>';
      plot($('fit').getContext('2d'));
      $('readout').textContent='ŷ = '+lab.weight(1,0,0).toFixed(3)+'x + ('+lab.weight(1,0,1).toFixed(3)+')';
    } else if(knn) {
      const k=2*number('k')+1;
      let neighbors=points.map(([a,b,l])=>[Math.hypot(a-x,b-y),l]).sort((a,b)=>a[0]-b[0]).slice(0,k);
      $('network').innerHTML='<div class="vote">'+neighbors.map(([d,l])=>'<div style="color:'+colors[l]+'"><b>Class '+l+'</b><small>Distance '+d.toFixed(2)+'</small></div>').join('')+'</div>';
      $('readout').textContent=Math.round(prob*k)+' of '+k+' votes for class 1';
    } else {
      $('network').innerHTML='<div class="equation">P(class 1) = sigmoid(z)<code>z = '+lab.weight(1,0,0).toFixed(2)+'x₁ + ('+lab.weight(1,0,1).toFixed(2)+')x₂ + ('+lab.weight(1,0,2).toFixed(2)+')</code><strong>'+(prob*100).toFixed(1)+'%</strong></div>';
      $('readout').textContent='Select a position in the plot to test a prediction.';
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
          links+='<path d="M'+px+' '+py+' C'+mid+' '+py+' '+mid+' '+b+' '+a+' '+b+'" stroke="'+colors[wt>=0?0:1]+'" stroke-width="'+(1.1+Math.min(2.5,Math.abs(wt)*1.4))+'" opacity="'+(.22+Math.min(.56,Math.abs(wt)*.5))+'"><title>Weight '+wt.toFixed(3)+'</title></path>';
        }
        const r=l===columns-1?26:l===0?22:Math.min(19,110/w),col=l===0?'#a999ff':l===columns-1?'#66ebca':v>=0?'#b39aff':'#65d9c6';
        nodes+='<g transform="translate('+a+' '+b+')"><title>Activation '+v.toFixed(3)+'</title><circle r="'+(r+5)+'" fill="'+col+'" opacity=".07"/><circle r="'+r+'" fill="#191a2b" stroke="'+col+'" stroke-width="1.8"/><circle r="'+(r-3)+'" fill="'+col+'" opacity="'+(.08+Math.min(.5,Math.abs(v)*.42))+'"/>';
        if(l===0||l===columns-1)nodes+='<text y="5" font-size="15" font-weight="600" fill="white" text-anchor="middle">'+(l===0?['x₁','x₂'][j]:Math.round(v*100)+'%')+'</text>';
        else nodes+='<circle fill="'+col+'" r="'+(3.3+Math.min(4,Math.abs(v)*4))+'"/>';
        nodes+='</g>';
      }
    });
    const labels=widths.map((w,i)=>'<div style="left:'+pos(i,0)[0]/5.72+'%">'+(i===0?'Input':i===columns-1?'Output':'Hidden '+i)+'</div>').join('');
    const adjust=(i,n)=>'<div class="adjust" style="left:'+pos(i,0)[0]/5.72+'%"><button aria-label="Remove neuron from hidden layer '+i+'" data-unit="'+i+'" data-sign="-1" '+(n<=1?'disabled':'')+'>'+icon('minus',13)+'</button>'+n+'<button aria-label="Add neuron to hidden layer '+i+'" data-unit="'+i+'" data-sign="1" '+(n>=8?'disabled':'')+'>'+icon('plus',13)+'</button></div>';
    const graph='<svg viewBox="0 0 572 298" aria-label="Connections and activations" role="img"><g fill="none">'+links+'</g>'+nodes+'</svg>';
    if(!$('diagram')||$('diagram').dataset.shape!==widths.join()){
      $('network').innerHTML='<div class="node-labels">'+labels+'</div><div id="diagram" data-shape="'+widths.join()+'"></div><div class="node-labels sizes">'+adjust(1,h1)+(h2?adjust(2,h2):'')+'</div>';
      $('network').querySelectorAll('[data-unit]').forEach(el=>el.onclick=()=>{
        if(el.dataset.unit==='1')h1+=+el.dataset.sign;else h2+=+el.dataset.sign;
        reset()
      });
      $('readout').innerHTML='<span id="params"></span>'+button('layer',h2?'Remove layer':'Add layer',h2?'minus':'plus','quiet');
      $('layer').onclick=()=>{h2=h2?0:4;reset()};
    }
    $('diagram').innerHTML=graph;
    $('params').textContent=widths.reduce((s,w,i)=>s+(i?(widths[i-1]+1)*w:0),0)+' parameters';
  }
  function render(){
    const loss=lab.loss();
    history.push([epoch,loss]);
    const score=holdout.reduce((s,[a,b,c])=>{
      const p=lab.predict(a,b);
      return s+(line?Math.abs(p-c):+(+(p>=.5)===c));
    },0)/holdout.length;
    $('epoch').textContent=knn?points.length:epoch;
    $('loss').textContent=loss.toFixed(4);
    $('acc').textContent=line?score.toFixed(3):(100*score).toFixed(1)+'%';
    if(knn) $('curve').textContent='24 held-out samples';
    else {
      const high=Math.max(.01,...history.map(p=>p[1]))*1.1;
      const d=history.map(([e,v],i)=>(i?'L':'M')+(e*300/Math.max(1,epoch))+' '+(52-50*v/high)).join(' ');
      $('curve').innerHTML='<span>Loss history</span><svg viewBox="0 0 300 56" preserveAspectRatio="none"><path d="M0 52H300M0 27H300M0 2H300" stroke="#333442"/><path d="'+d+'" fill="none" stroke="#a98cff" stroke-width="2.4"/><circle cx="'+(epoch?298:3)+'" cy="'+(52-50*loss/high)+'" r="3" fill="#b999ff"/></svg>';
    }
    plot(ctx,true);inspect();
  }
  stop=()=>cancelAnimationFrame(raf);
  reset();
}
function learn(page,index){
  const exercise=page==='challenges',c=course[index],isInt=index<4;
  const menu=course.map((l,i)=>(!i||l.group!==course[i-1].group?'<small>'+l.group+'</small>':'')+
    '<a href="#'+page+'/'+i+'" '+(i===index?'class="selected"':'')+'>'+(done.has(i)?icon('check',16):'<span class="empty"></span>')+l.name+'</a>').join('');
  const content=exercise?
    '<p>'+c.task+'</p><form id="exercise"><div class="editor"><pre>'+ (isInt?'int':'double')+' '+c.fn+'('+c.args.split(',').map(a=>(isInt?'int ':'double ')+a).join(', ')+') {</pre><label>return <input aria-label="Missing expression" id="answer" autocomplete="off" spellcheck="false" required maxlength="180" placeholder="Your expression"> ;</label><pre>}</pre></div><p class="note">C / C++ expression practice · '+(isInt?'Integer':'Decimal')+' arithmetic. Use + − * /, parentheses, comparisons or ?: only. No full programs.</p><div class="row"><button class="primary">'+icon('play',16)+'Run tests</button>'+button('hint','Hint','help')+'</div><p id="hinttext" hidden>'+c.hint+'</p></form><div id="results" aria-live="polite"></div>':
    '<p>'+c.intro+'</p><p dir="rtl" lang="ar">'+c.ar+'</p><pre class="code">'+esc(c.example)+'</pre>'+
    (index===5?'<h3>Transform a vector</h3><div class="matrix">'+[1,2,3,4,2,3].map((v,i)=>'<label>'+['a','b','c','d','x','y'][i]+'<input aria-label="Matrix or vector parameter '+i+'" type="number" step="any" value="'+v+'"></label>').join('')+'</div><p id="matrixResult"></p>':'')+
    '<h3>Try it yourself</h3><p>'+c.task+'</p><div class="row wrap"><a class="button primary" href="#challenges/'+index+'">Solve challenge</a><a class="button" href="#'+c.lab+'">Open '+nav[c.lab.split('/')[0]]+'</a></div>';
  $('main').innerHTML=title(exercise?'Challenges':'Academy',exercise?'Complete each function and test it against the examples.':'From your first C function to a multilayer network.')+
    '<div class="learning"><section class="panel outline">'+menu+'</section><article class="panel"><div class="spread"><small>'+c.group+'</small><span class="note">'+(index+1)+' / '+course.length+'</span></div><h2>'+c.name+'</h2>'+content+'<div class="spread bottom">'+(exercise?'<a href="#academy/'+index+'">Read lesson</a>':index?'<a href="#academy/'+(index-1)+'">Previous lesson</a>':'<span></span>')+'<a href="#'+(index===course.length-1?'benchmarks':page+'/'+(index+1))+'">'+(index===course.length-1?'Open benchmarks':exercise?'Next challenge':'Next lesson')+'</a></div></article></div>';
  if($('matrixResult')){
    const inputs=[...document.querySelectorAll('.matrix input')];
    const calc=()=>{
      const v=inputs.map(i=>i.valueAsNumber);
      $('matrixResult').textContent=v.every(Number.isFinite)?'['+v[0]+', '+v[1]+'; '+v[2]+', '+v[3]+'] × ['+v[4]+', '+v[5]+'] = ['+[0,1].map(i=>lab.transform(...v,i)).join(', ')+']':'Fill in all six values.';
    };
    inputs.forEach(i=>i.oninput=calc);calc();
  }
  if(!exercise)return;
  const args=c.args.split(',');
  function run(source){
    let passed=0;
    let rows=c.tests.map(t=>{
      let actual='—',ok=false;
      if(source!==null){
        actual=evaluate(source,Object.fromEntries(args.map((a,i)=>[a,t[i]])),isInt);
        ok=Math.abs(actual-t.at(-1))<1e-7;
        actual=Number(actual.toPrecision(8)); if(ok)passed++;
      }
      return '<tr><td>'+t.slice(0,-1).join(', ')+'</td><td>'+t.at(-1)+'</td><td class="'+(source===null?'':ok?'good':'bad')+'">'+actual+(source===null?'':ok?' ✓':' ✕')+'</td></tr>';
    }).join('');
    const success=passed===c.tests.length;
    if(success){done.add(index);save('solved',[...done]);sidebar(page);document.querySelector('.selected').innerHTML=icon('check',16)+c.name}
    $('results').innerHTML='<h3>'+(source===null?'Test cases':passed+' / '+c.tests.length+' tests passed')+'</h3><table><thead><tr><th>Inputs</th><th>Expected</th><th>Actual</th></tr></thead><tbody>'+rows+'</tbody></table>'+(source!==null&&!success?'<details><summary>Show one solution</summary><code>'+esc(c.answer)+'</code></details>':'');
  }
  $('hint').onclick=()=>{$('hinttext').hidden=!$('hinttext').hidden};
  $('exercise').onsubmit=e=>{e.preventDefault();try{run($('answer').value)}catch(err){$('results').textContent=err.message}};
  run(null);
}
function visualizer(algorithm){
  const search=algorithm>=3;
  const names=['Bubble sort','Selection sort','Insertion sort','Linear search','Binary search'];
  const descriptions=['Swap adjacent values when the left one is larger.','Find the smallest remaining value and move it into position.','Insert each new value into the sorted left side.','Check each item in order until you find the target.','Check the middle of a sorted range and discard half each time.'];
  let values=[8,3,6,12,5,9,2,7,10,4,1,11],index=0,total=0,id=0;
  $('main').innerHTML=title('Algorithm visualizer',descriptions[algorithm],button('reset',icon('reset'),'','square')+button('step','Step','step')+button('play','Play','play','primary'))+
    '<div class="fields">'+select('algorithm','Algorithm',names,algorithm)+select('speed','Speed',['0.5×','1×','2×','5×'],1)+
    (search?'<label class="field">Target<input id="target" type="number" min="0" max="13" step="1" value="7"></label>':'')+button('shuffle','Shuffle','shuffle')+'</div>'+
    panel(names[algorithm],'visualizer','<span class="note">'+['O(n²)','O(n²)','O(n²)','O(n)','O(log n)'][algorithm]+' worst case</span>','<div id="bars"></div><div class="timeline"><input id="seek" type="range" min="0" value="0" aria-label="Frame"><div class="spread"><b id="event"></b><span id="frame"></span></div></div>')+
    '<div class="below"><a href="#academy/'+(search?3:2)+'">'+icon('academy',17)+'Read the lesson</a><span id="count"></span></div>';
  if(algorithm===4){$('shuffle').disabled=true;$('shuffle').textContent='Sorted input'}
  $('reset').ariaLabel='Restart animation';
  function pause(){clearTimeout(id);id=0;$('play').innerHTML=icon('play',16)+(index===total-1?'Replay':'Play')}
  function draw(){
    let f=field=>lab.frame(index,field),a=f(-2),b=f(-1),act=f(-3);
    $('bars').innerHTML=values.map((_,i)=>'<div class="'+(act===5||act===3&&a===i?'success':a===i||b===i?'current':'')+'" style="height:'+f(i)*7+'%"><b>'+f(i)+'</b><small>'+i+'</small></div>').join('');
    $('event').textContent=['Ready', 'Swapped '+f(b)+' and '+f(a),search?'Check index '+a:'Compare '+f(a)+' and '+f(b),'Found at index '+a,'Target not found','Sorted'][act];
    $('seek').value=index;$('frame').textContent=index+' / '+(total-1);
    let comparisons=0,swaps=0;
    for(let j=0;j<=index;j++){comparisons+=+(lab.frame(j,-3)===2);swaps+=+(lab.frame(j,-3)===1)}
    $('count').textContent=comparisons+' comparisons'+(search?'':' · '+swaps+' swaps');
    $('step').disabled=index===total-1;
    if(index===total-1)pause();
  }
  function start(){
    index=0;total=0;pause();
    if(algorithm===4)values.sort((a,b)=>a-b);
    values.forEach((v,i)=>lab.item(i,v));
    total=lab.trace(algorithm,values.length,search?+$('target').value:0);
    $('seek').max=total-1;draw();
  }
  $('algorithm').onchange=()=>{location.hash='visualizer/'+$('algorithm').value};
  $('shuffle').onclick=()=>{
    for(let i=values.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[values[i],values[j]]=[values[j],values[i]]}
    start();
  };
  if(search)$('target').onchange=()=>{if(!$('target').value||!$('target').checkValidity())$('target').value=7;start()};
  $('seek').oninput=()=>{index=+$('seek').value;pause();draw()};
  $('reset').onclick=start;$('step').onclick=()=>{pause();index++;draw()};
  function next(){
    if(index<total-1)id=setTimeout(()=>{index++;draw();next()},[1000,500,250,100][+$('speed').value]);
  }
  $('play').onclick=()=>{
    if(id)return pause();
    if(index===total-1)start();
    $('play').innerHTML=icon('pause',16)+'Pause';next();
  };
  stop=()=>clearTimeout(id);start();
}
function benchmarks(){
  let cancelled=false;
  const sizes=[1024,8192,32768,65536];
  $('main').innerHTML=title('Benchmarks','Time a dot product at two floating-point precisions.',button('run','Run benchmark','play','primary'))+
    '<div class="fields">'+select('size','Elements per vector',sizes,2)+select('repeat','Measured batches',[5,9,15],1)+'</div>'+
    panel('FP32 vs FP64','benchmarks','<span class="note">C++ · WebAssembly</span>',
      '<div class="bench"><p id="message" aria-live="polite">Run the benchmark on this device to compare the median times.</p><div id="report"></div></div>')+
    '<div class="below"><a href="#academy/13">'+icon('academy',17)+'Read the lesson</a></div>'+
    '<article class="panel"><h2>How the test works</h2><p>Both kernels multiply matching vector entries and add the products in order. After warm-up, batches alternate which precision runs first. Each time includes the browser-to-Wasm call. Keep the tab in the foreground.</p><p>Input size counts two vectors, excluding runtime overhead. The result gap estimates disagreement with FP64, which can also round. These timings describe this browser and workload only.</p></article>';
  stop=()=>{cancelled=true};
  const clear=()=>{$('report').innerHTML='';$('message').textContent='Run again to measure this configuration.'};
  $('size').onchange=$('repeat').onchange=clear;
  $('run').onclick=async()=>{
    const n=sizes[+$('size').value],r=[5,9,15][+$('repeat').value],loops=Math.ceil(6000000/n);
    $('run').disabled=$('size').disabled=$('repeat').disabled=true;
    lab.prepare();
    const samples={32:[],64:[]},results={};
    for(let j=0;j<=r;j++){
      $('message').textContent=j?'Measuring batch '+j+' / '+r:'Warming up…';
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(cancelled)return;
      for(const bits of (j%2?[32,64]:[64,32])){
        let answer=0;
        const t=performance.now();
        for(let i=0;i<loops;i++)answer=lab.benchmark(bits,n);
        const us=1000*(performance.now()-t)/loops;
        if(j)samples[bits].push(us);
        results[bits]=answer;
      }
    }
    const median=b=>samples[b].slice().sort((a,b)=>a-b)[Math.floor(r/2)];
    const max=Math.max(median(32),median(64),.00001);
    $('message').textContent='Median time per dot product · '+loops+' calls per batch';
    $('report').innerHTML=[32,64].map((b,i)=>'<div class="benchmark"><b>FP'+b+'</b><i style="width:'+100*median(b)/max+'%;background:'+colors[i]+'"></i><code>'+median(b).toFixed(3)+' µs</code></div>').join('')+
      '<table><thead><tr><th>Format</th><th>Input size</th><th>Result</th></tr></thead><tbody>'+[32,64].map(b=>'<tr><td>FP'+b+'</td><td>'+n*b/4096+' KiB</td><td>'+results[b].toPrecision(10)+'</td></tr>').join('')+'</tbody></table><p>Absolute result gap · '+Math.abs(results[32]-results[64]).toPrecision(5)+'</p>';
    $('run').disabled=$('size').disabled=$('repeat').disabled=false;
  };
}
try{
  const module=new WebAssembly.Module(Uint8Array.from(atob(HKL_WASM),v=>v.charCodeAt(0)));
  lab=new WebAssembly.Instance(module,{math:Math}).exports;
  window.addEventListener('hashchange',route);
  route();
}catch(e){
  $('main').textContent='HK-L could not start. Enable WebAssembly and reload the full web folder.';
  console.error(e);
}
