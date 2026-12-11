// Model-derived render mode for a browser with no WebGL. Frame sheets share a camera orbit.
export function createFlat({ stage, poster, markers, note, mark, selected }) {
  const turn = document.querySelector('#turntable'), movie = document.querySelector('#drive-movie');
  const ctx = turn.getContext('2d');
  const sheets = new Map();
  let currentSheet=null, frame=0, frameCount=12, playing=0, drag=null, mode='still', generation=0;
  const fallbackUV = {motor:[.4783,.5169],cooling:[.7316,.4719]};
  function hidePins(){for(const id of markers.keys()) mark(id,false,0,0);}
  function stillPins(){
    if(mode!=='still')return;
    const p=selected();if(!p || p.layer!=='engine' || !poster.src.includes('engine-bay')){hidePins();return;}
    const {width:w,height:h}=stage.getBoundingClientRect(), scale=Math.min(w/1080,h/750);
    const dx=(w-scale*1080)/2,dy=(h-scale*750)/2;
    for(const id of markers.keys()){
      const uv=fallbackUV[id];
      mark(id,Boolean(uv),uv?dx+uv[0]*1080*scale:0,uv?dy+uv[1]*750*scale:0);
    }
  }
  function stop(){
    clearInterval(playing);playing=0;generation++;
    movie.pause();movie.hidden=true;turn.hidden=true;poster.hidden=false;mode='still';stillPins();
    document.querySelector('#spin').setAttribute('aria-pressed','false');
  }
  function draw(){
    if(!currentSheet || mode!=='orbit')return;
    const columns=4,rows=frameCount/columns;
    const w=currentSheet.naturalWidth/columns,h=currentSheet.naturalHeight/rows;
    if(turn.width!==w||turn.height!==h){turn.width=w;turn.height=h;}
    const x=(frame%columns)*w,y=Math.floor(frame/columns)*h;
    ctx.drawImage(currentSheet,x,y,w,h,0,0,w,h);
  }
  async function orbit(color, auto=false) {
    const ticket=++generation;clearInterval(playing);playing=0;movie.pause();movie.hidden=true;
    try {
      let task=sheets.get(color);
      if(!task){const img=new Image();img.src='./media/orbit-'+color+'.webp';task=img.decode().then(()=>img);sheets.set(color,task);}
      const img=await task;
      if(ticket!==generation)return;
      currentSheet=img;mode='orbit';turn.hidden=false;poster.hidden=true;hidePins();draw();
      if(auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) playing=setInterval(()=>{frame=(frame+1)%frameCount;draw();},190);
      document.querySelector('#spin').setAttribute('aria-pressed',String(Boolean(playing)));
      note('Студийные ракурсы. Потяните в сторону или используйте клавиши влево и вправо.');
    } catch{ sheets.delete(color);stop();note('Доступны студийные крупные планы и карточки осмотра.');}
  }
  async function drive(){
    stop();if(matchMedia('(prefers-reduced-motion: reduce)').matches){note('Включён режим уменьшенного движения. Показан студийный кадр.');return;}
    mode='video';hidePins();movie.src='./media/drive-wide.mp4';movie.hidden=false;poster.hidden=true;movie.currentTime=0;
    try{await movie.play();note('Выезд той же BMW в студии, синий кузов.');}
    catch{stop();note('Воспроизведение прервано. Можно открыть студийный ракурс.');}
  }
  movie.onended=()=>{stop();note('Выезд завершён. Можно продолжить осмотр.');};
  turn.addEventListener('pointerdown',e=>{clearInterval(playing);playing=0;document.querySelector('#spin').setAttribute('aria-pressed','false');drag={x:e.clientX,frame};turn.setPointerCapture(e.pointerId);});
  turn.addEventListener('pointermove',e=>{if(!drag)return;const delta=Math.round((e.clientX-drag.x)/Math.max(9,turn.clientWidth/26));frame=((drag.frame+delta)%frameCount+frameCount)%frameCount;draw();});
  const end=()=>{drag=null;};turn.addEventListener('pointerup',end);turn.addEventListener('pointercancel',end);
  turn.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();frame=(frame+frameCount+(e.key==='ArrowLeft'?-1:1))%frameCount;draw();});
  new ResizeObserver(()=>{if(mode==='still')stillPins();}).observe(stage);
  return {
    stop,drive,orbit,stillPins,
    recolor:color=>{if(mode==='orbit')return orbit(color,Boolean(playing));},
    spin:color=>{if(playing){clearInterval(playing);playing=0;document.querySelector('#spin').setAttribute('aria-pressed','false');return;}return orbit(color,true);},
    setCount:n=>{if([12,16].includes(n))frameCount=n;},
    active:()=>mode
  };
}
