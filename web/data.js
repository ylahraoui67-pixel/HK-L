// Reuse the same examples whenever a learner resets the model.
function randomGenerator(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
function samples(mode,ds){
  const random=randomGenerator(25),out=[];
  for(let i=0;i<120;i++){
    let x=random()*1.9-.95,y=random()*1.9-.95,c=i%2;
    if(mode===3) {c=.62*x+.12+.26*(random()-.5);y=0}
    else if(ds===0) {x=(.13+.78*random())*(i%2?1:-1);y=(.13+.78*random())*(i%4>1?1:-1);c=+(x*y<0)}
    else if(ds===1) {
      const r=c ? .04+.35*random() : .63+.29*random(),a=random()*Math.PI*2;
      x=r*Math.cos(a);y=r*Math.sin(a);
    } else if(ds===2){c=+(x+.55*y>0)}
    else {
      const t=i/120,a=t*5.6+c*Math.PI;
      x=.84*t*Math.cos(a)+(random()-.5)*.09;y=.84*t*Math.sin(a)+(random()-.5)*.09;
    }
    out.push([x,y,c]);
  }
  return out;
}

function splitSamples(mode, dataset) {
  const all = samples(mode, dataset);
  return {
    points: all.filter((_, i) => i % 5 !== 0),
    holdout: all.filter((_, i) => i % 5 === 0)
  };
}
