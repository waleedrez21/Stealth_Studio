'use strict';
const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
const menu = $('#menu');
const logo = '<div class="brand"><img src="media/image-be466f6c63c8.png" alt="StudySim">studysim.ai</div>';
const shapes = {
  sound:'M11 4 5 9H2v6h3l6 5z M15 9q3 3 0 6M18 5q7 7 0 14',
  mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
  folder:'M2 5h8l2 3h10v12H2z',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  file:'M5 2h9l5 5v15H5z M14 2v6h5m-10 5h6m-6 4h5',
  calendar:'M3 5h18v16H3z M3 10h18M8 3v4m8-4v4m-8 8h2m4 0h2',
  sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M6 5h4v4H6zM14 15h4v4h-4z',
  trophy:'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 6m11-6h4q0 7-5 6m-5 4v6m-5 0h10',
  quiz:'M6 4h12v17H6z M9 2h6v4H9zm0 11 2 2 4-5',
  check:'M4 12l6 6L21 6', upload:'M12 16V3m-6 6 6-6 6 6M3 16v5h18v-5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',
  home:'M3 11 12 3l9 8v10H3zM9 21v-7h6v7',
  bulb:'M9 17c0-5-4-4-4-9a7 7 0 1 1 14 0c0 5-4 4-4 9zM10 21h4'
};
function icon(key){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+shapes[key]+'"/></svg>';
}
const shots = [
  ['Subject','Nursing','Okay, nursing.',3300],
  ['Pages','200','Two hundred pages to read?',3500],
  ['Deadline','1','And the exam is tomorrow?',3500],
  ['Target grade','A','I have to get an A? Give me five minutes to figure this out. Cut to your reaction, then turn the camera toward the screen.',11000],
  ['Drop the slides','folder','Drop in your slides…',1950],
  ['Exam date','calendar','…add your exam day…',830],
  ['Grade slider','sliders','…and the grade you want.',1080],
  ['Study plan','book','StudySim turns it into a study plan…',2750],
  ['Practice quiz','quiz','…with practice questions like the ones on your exam. Point at the StudySim logo and hold.',0]
];
let shot = -1, auto = false, sound = true, ctx, counting = false;
let pending = [], cleanup, nextStep, autoTimer, lastTouch = 0;
let grade = 7, exam = new Date(2026,11,10);
const later = (ms,fn) => pending.push(setTimeout(fn,ms));
function clearShot(){
  clearTimeout(autoTimer);
  pending.forEach(clearTimeout);
  pending = [];
  if(cleanup) cleanup();
  cleanup = nextStep = null;
  counting = false;
  stage.scrollTop = 0;
  stage.className = '';
}
function soundOn(){
  if(!sound || !window.AudioContext) return;
  ctx ||= new AudioContext();
  if(ctx.state === 'suspended') ctx.resume().catch(()=>{});
}
function tone(hz,sec,volume){
  if(!sound || !ctx || ctx.state !== 'running') return;
  const t=ctx.currentTime, osc=ctx.createOscillator(), amp=ctx.createGain();
  osc.frequency.value=hz;
  amp.gain.setValueAtTime(.0001,t);
  amp.gain.exponentialRampToValueAtTime(volume,t+.004);
  amp.gain.exponentialRampToValueAtTime(.0001,t+sec);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t+sec);
}
function setMode(value){
  auto=value;
  $('#manual').setAttribute('aria-pressed',!value);
  $('#auto').setAttribute('aria-pressed',value);
  $('#modeNote').innerHTML=value?'Timed to the clip. Space takes over.':'Press <kbd>Space</kbd> or tap for each shot.';
}
$('#manual').onclick=()=>setMode(false);
$('#auto').onclick=()=>setMode(true);
$('#sound').innerHTML=icon('sound');
$('#sound').onclick=()=>{
  sound=!sound;
  $('#sound').setAttribute('aria-pressed',sound);
  $('#sound').innerHTML=icon(sound?'sound':'mute');
  soundOn();tone(1200,.3,.08);
};
$('#full').innerHTML=icon('full');
function fullscreen(){
  if(document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(()=>{});
}
$('#full').onclick=fullscreen;
if(!document.fullscreenEnabled) $('#full').hidden=true;
if(location.protocol==='file:') $('#back').hidden=true;
shots.forEach(([title,thumb,cue],i)=>{
  const btn=document.createElement('button');
  const num=String(i+1).padStart(2,'0');
  btn.innerHTML='<span class="thumb">'+(i<4?thumb:icon(thumb))+'</span><span><small>SHOT '+num+'</small><b>'+title+'</b></span>';
  btn.title=cue;
  btn.onclick=()=>start(i);
  $('#shots').append(btn);
  const jump=document.createElement('button');
  jump.textContent=num+' · '+title;
  jump.onclick=()=>{menu.close();show(i)};
  $('#jump').append(jump);
});
function start(i){
  soundOn();
  clearShot();
  grade=7; exam=new Date(2026,11,10);
  $('#setup').hidden=true;
  stage.hidden=false;
  counting=true;
  stage.innerHTML='<div class="count">3</div>';
  for(const n of [2,1]) later((3-n)*1000,()=>$('.count').textContent=n);
  later(3000,()=>show(i));
}
$('#start').onclick=()=>start(0);
function setup(){
  menu.close();
  clearShot(); shot=-1;
  stage.hidden=true;stage.replaceChildren();
  $('#setup').hidden=false;
}
$('#home').onclick=setup;
function openMenu(){
  if(counting || shot<0) return setup();
  manualControl();
  $('#cue').textContent=shots[shot][2];
  [...$('#jump').children].forEach((b,i)=>b.setAttribute('aria-current',i===shot));
  menu.showModal();
}
$('#close').onclick=()=>menu.close();
function show(i){
  clearShot();
  if(i<0 || i>=shots.length) return setup();
  stage.classList.add('clean');
  shot=i;
  if(i<4) roll(i);
  else [upload,calendar,slider,plan,quiz][i-4]();
  if(auto && shots[i][3]) autoTimer=setTimeout(()=>show(i+1),shots[i][3]);
}
function manualControl(){
  if(!auto)return;
  setMode(false);
  clearTimeout(autoTimer);
}
function advance(){
  if(counting) return;
  if(shot<0)return start(0);
  if(nextStep)return nextStep();
  show(shot+1);
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||menu.open)return;
  if(e.code==='KeyF')return fullscreen();
  if(stage.hidden && (e.code!=='Space'||e.target.closest('button,a')))return;
  if(e.code==='Space'||e.code==='ArrowRight'){
    e.preventDefault();
    if(auto && !stage.hidden && !counting){
      manualControl();
      if(shot!==8){show(shot+1);return}
    }
    advance();
  }else if(e.code==='Escape'||e.code==='KeyM')openMenu();
  else if(!counting && e.code==='ArrowLeft'){e.preventDefault();show(shot-1)}
  else if(!counting && e.code==='KeyR')show(shot);
});
stage.addEventListener('click',e=>{
  if(e.clientX<45 && e.clientY<45 && e.detail && !e.target.closest('button'))return openMenu();
  if(!e.target.closest('button,input,.file') && !e.defaultPrevented && !auto && stage.contains(e.target))advance();
});
stage.addEventListener('touchstart',e=>{lastTouch=e.touches[0].clientX},{passive:true});
stage.addEventListener('touchend',e=>{
  if(e.target.closest('input,.file'))return;
  const dx=e.changedTouches[0].clientX-lastTouch;
  if(Math.abs(dx)>85){
    if(e.cancelable)e.preventDefault();
    if(!counting){manualControl();dx>0?show(shot-1):advance()}
  }
},{passive:false});
stage.addEventListener('contextmenu',e=>{e.preventDefault();openMenu()});
let cursorTimer;
stage.addEventListener('pointermove',()=>{
  stage.classList.remove('clean');clearTimeout(cursorTimer);
  cursorTimer=setTimeout(()=>stage.classList.add('clean'),1400);
});
function roll(i){
  const choices=[
    ['Economics','Biology','Engineering','Psychology','Law','Calculus','Chemistry','History','Physics','Pharmacy','Statistics','Dentistry','Nursing'],
    ['10','55','90','15','40','120','240','30','70','80','150','50','200'].map(n=>n+' pages'),
    ['In 3 days','In 1 week','In 6 days','In 2 days','In 4 weeks','In 5 days','In 2 weeks','In 3 weeks','In 1 month','In 12 days','In 4 days','In 9 days','Tomorrow'],
    ['C','B−','A+','D','B+','C+','B','A−','B+','C','A+','B−','A']
  ][i];
  stage.innerHTML='<div class="roll">'+shots.slice(0,4).map((s,n)=>'<div>'+(n<i?s[1]:'')+'</div>').join('')+'</div>';
  const line=$('.roll').children[i];
  [55,108,171,245,320,423,535,660,804,968,1150,1350,1580].forEach((t,n)=>later(t,()=>{
    if(n===choices.length-1){
      line.textContent=shots[i][1];line.className='land';
      tone(1318,.52,.13);tone(2636,.3,.03);
    }else{
      line.textContent=choices[n];tone(800+27*n,.054,.085);
    }
  }));
}

function side(items){
  return '<div class="side">'+items.map(([name,key,active])=>key?
    '<div class="'+(active?'active':'')+'">'+icon(key)+name+'</div>':'<small>'+name+'</small>').join('')+'</div>';
}
function upload(){
  const files=['Anatomy notes.pdf','Biology lab.docx','Campus map.png','NURS 101 – Slides.pdf','Clinical skills','Exam review.docx','Body systems.pdf','Lecture 06.pptx','Lecture 07.pptx','Lab report.docx','Practice notes.pdf','Reading list.pdf','Week 10 slides.pdf','Workshop notes.docx'];
  stage.innerHTML=`<section class="upload">${logo}
    <div class="drop">${icon('upload')}<b>Drop your slides here</b></div>
    <div class="scrim"><div class="picker">
      ${side([['Recents','clock'],['Shared','folder'],['Favorites'],['Applications','folder'],['Desktop','folder'],['Documents','file'],['Downloads','folder',true],['Locations'],['Nursing','book'],['Study notes','folder']])}
      <div class="pickhead">❮ &nbsp; ❯ &nbsp; ${icon('sliders')}<b>${icon('folder')} Downloads</b><span>${icon('search')} Search</span></div>
      <div class="files">${files.map((f,i)=>'<button class="file" aria-pressed="'+[3,6,7].includes(i)+'">'+icon(i===4?'folder':'file')+f+'</button>').join('')}</div>
      <div class="preview"><div class="paper"><b>Anatomy &amp; Physiology</b><div></div><div></div><div></div></div>
        <b id="total"></b><div class="faded" id="size"></div><br>Information
        <div class="row"><span class="faded">Created</span>Nov 18, 2026</div><div class="row"><span class="faded">Modified</span>Dec 9, 2026</div>
      </div>
      <div class="row actions"><button id="cancel">Cancel</button><button class="open">Open</button></div>
    </div></div>
  </section>`;
  const list=[...document.querySelectorAll('.file')];
  const selected=()=>list.filter(b=>b.getAttribute('aria-pressed')==='true');
  function total(){
    const n=selected().length;
    $('#total').textContent=n+' item'+(n===1?'':'s');
    $('#size').textContent=n+' documents · '+n*219+' KB';
    $('.open').disabled=!n;
  }
  function toggle(b){b.setAttribute('aria-pressed',!selected().includes(b));total()}
  let ghost,origin,loaded=false;
  function move(x,y){
    if(!ghost){
      ghost=document.createElement('div');ghost.className='ghost';
      ghost.innerHTML=icon('file')+selected().length+' files';
      stage.append(ghost);$('.upload').classList.add('dragging');
    }
    ghost.style.left=x+'px';ghost.style.top=y+'px';
  }
  function reset(){
    ghost?.remove();ghost=origin=null;
    $('.upload').classList.remove('dragging');
  }
  function drop(){
    if(loaded)return;
    loaded=true;reset();
    $('.scrim').remove();
    $('.drop').classList.add('loaded');
    $('.drop').innerHTML=icon('check')+'<b>'+selected().length+' files added</b><span>Nursing · Anatomy & Physiology</span><button class="blue">Next →</button>';
    $('.drop button').onclick=()=>show(5);
    nextStep=null;
  }
  function simulate(){
    if(ghost||loaded)return;
    if(!selected().length)toggle(list[3]);
    move(innerWidth*.4,innerHeight*.48);
    ghost.style.transition='left .48s ease, top .48s ease';
    later(40,()=>move(innerWidth*.76,innerHeight*.43));
    later(570,drop);
    nextStep=()=>show(5);
  }
  list.forEach(b=>{
    b.onpointerdown=e=>{
      if(e.button!==0||auto||ghost)return;
      b.setPointerCapture(e.pointerId);origin=[e.clientX,e.clientY];
    };
    b.onpointermove=e=>{
      if(!origin || !b.hasPointerCapture(e.pointerId))return;
      if(Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>7){
        if(!selected().includes(b))toggle(b);
        move(e.clientX,e.clientY);
      }
    };
    b.onpointerup=e=>{
      if(!origin)return;
      if(ghost){
        const box=$('.drop').getBoundingClientRect();
        if(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)drop();
        else reset();
      }else{toggle(b);origin=null}
    };
    b.onpointercancel=reset;
    b.onclick=e=>{if(!e.detail&&!auto)toggle(b)};
  });
  total();
  $('.open').onclick=()=>{if(!auto)simulate()};
  $('#cancel').onclick=()=>show(3);
  nextStep=simulate;
  if(auto){
    later(420,()=>{if(auto)toggle(list[9])});later(930,()=>{if(auto)toggle(list[9])});
    later(1100,()=>{if(auto)simulate()});
  }
}
function settings(step,contents){
  stage.innerHTML=`<section class="shot">${logo}
    <div class="progress"><div style="width:${step*12.5}%"><small>Step ${step} of 8</small></div></div>
    <div class="mid">${contents}</div>
    <div class="foot"><button class="navbtn">‹ &nbsp; Back</button><button class="blue">Next &nbsp; →</button></div></section>`;
  $('.foot .navbtn').onclick=()=>show(shot-1);
  $('.foot .blue').onclick=()=>show(shot+1);
}
function calendar(){
  const startDate=new Date(2026,11,9);
  let month=new Date(exam.getFullYear(),exam.getMonth(),1);
  settings(5,`<h2>When is your exam?</h2>
    <p class="sub">Set your study period so we can build your schedule</p>
    <div class="row"><b>Study Period</b><span id="remaining"></span></div>
    <div class="row dates"><div>Start Date<b>${icon('calendar')} December 9, 2026</b></div>›<div>Exam Date<b id="date"></b></div></div>
    <div class="row month"><button aria-label="Previous month">‹</button><b></b><button aria-label="Next month">›</button></div>
    <div class="days"></div>`);
  function paint(selected){
    const days=Math.round((exam-startDate)/86400000);
    $('#remaining').textContent=selected?days+' day'+(days===1?'':'s')+' left':'';
    $('#date').innerHTML=icon('calendar')+' '+(selected?exam.toLocaleDateString('en-US',{dateStyle:'long'}):'Select below');
    $('#date').className=selected?'chosen':'';
    $('.month b').textContent=month.toLocaleDateString('en-US',{month:'long',year:'numeric'});
    $('.month button').disabled=month<=startDate;
    $('.days').innerHTML=['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>'<span class="faded">'+d+'</span>').join('');
    for(let i=0;i<42;i++){
      const date=new Date(month.getFullYear(),month.getMonth(),i+1-month.getDay());
      const b=document.createElement('button');
      b.textContent=date.getDate();
      b.disabled=date<=startDate||date.getMonth()!==month.getMonth();
      if(selected && +date===+exam)b.className='selected';
      b.onclick=()=>{manualControl();exam=date;paint(true)};
      $('.days').append(b);
    }
  }
  document.querySelectorAll('.month button').forEach((b,i)=>b.onclick=()=>{
    manualControl();month.setMonth(month.getMonth()+(i?1:-1));paint(true);
  });
  paint(false);later(auto?295:680,()=>paint(true));
}
const grades=['Pass','C','C+','B−','B','B+','A−','A','A+'];
function slider(){
  settings(7,`<h2>What grade are you aiming for?</h2><p class="sub">We’ll tailor your study plan to match your target</p>
    <div class="grade"></div><input aria-label="Target grade" type="range" min="0" max="8">
    <div class="row labels">${grades.map(g=>'<button>'+g+'</button>').join('')}</div>
    <div class="bracket">You’re here</div>
    <p class="tip">${icon('bulb')}A higher target means more practice. StudySim will adjust your study plan to help you reach your goal in the time you have.</p>
    <div class="bar"><span>Time Savings</span></div><div class="bar"><span>Memory Performance</span></div>`);
  let touched=false;
  function update(n){
    $('.grade').textContent=grades[n];
    $('input').value=n;
    $('input').setAttribute('aria-valuetext',grades[n]);
    document.querySelectorAll('.bar').forEach((b,i)=>{
      b.innerHTML=b.firstElementChild.outerHTML+Array.from({length:8},(_,j)=>'<i class="'+(j<(i?n:9-n)?'filled':'')+'"></i>').join('');
    });
  }
  function choose(n){touched=true;manualControl();grade=n;update(n)}
  $('input').oninput=e=>choose(+e.target.value);
  document.querySelectorAll('.labels button').forEach((b,i)=>b.onclick=()=>choose(i));
  update(4);
  for(let n=1;n<=3;n++)later(n*(auto?90:215),()=>{if(!touched)update(Math.round(4+(grade-4)*n/3))});
}

function workspace(body){
  stage.innerHTML=`<section class="workspace">
    <div class="row"><button class="navbtn">${icon('home')} Back to space</button>${logo}
    <span class="faded">Nursing &nbsp; · &nbsp; ${exam.toLocaleDateString('en-US',{month:'short',day:'numeric'})} &nbsp; · &nbsp; Target ${grades[grade]}</span></div>
    ${body}</section>`;
  $('.workspace .navbtn').onclick=()=>show(shot-1);
}
function plan(){
  const titles=['Introduction to Anatomy and Physiology','Core Principles of Anatomy: Structure and Balance'];
  const lessons=['Anatomy and Physiology','The Body Systems','Introduction to Homeostasis','Exploring the Levels of Body Organization','Introduction to Anatomy and Physiology Recap','Homeostasis and Survival','The Classic Anatomical Position','Anatomical Planes of the Body','Axial and Appendicular Body Regions','Anterior and Posterior Directional Terms','Superior and Inferior Directional Terms','Medial and Lateral Directional Terms','Proximal and Distal Directional Terms','Superficial and Deep Structures','Review: Structure and Balance'];
  workspace(`<div class="chapter"><div class="row"><small></small><span class="extra">Nursing</span></div><b></b><span>★ &nbsp; 2 / 14 &nbsp; &nbsp; ${icon('book')} &nbsp; Introduction to Anatomy &amp; Physiology</span></div>
    <div class="trail">${lessons.map((name,i)=>{
      const x=Math.round(Math.sin((i+1)*.85)*12);
      const recap=i===4||i===14;
      return (i===5?'<div class="divider">'+titles[1]+'</div>':'')+
        `<div class="lesson ${x>0?'left':''}" style="--offset:${x}%">
          <button class="${i<3||i===4?'done':''}">${recap?'':'<span class="stars">★★★</span>'}${icon(recap?'trophy':'book')}<small>${name}</small></button>
        </div>`;
    }).join('')}</div>`);
  const trail=$('.trail'), heading=$('.chapter');
  const boundary=$('.divider').getBoundingClientRect().top-trail.getBoundingClientRect().top;
  function sync(){
    const chapter=trail.scrollTop>boundary?1:0;
    heading.classList.toggle('green',!!chapter);
    heading.querySelector('small').textContent='CHAPTER '+(chapter+1);
    heading.querySelector('b').textContent=titles[chapter];
  }
  trail.onscroll=sync;
  trail.querySelectorAll('button').forEach(b=>b.onclick=()=>show(8));
  let frame;
  cleanup=()=>cancelAnimationFrame(frame);
  trail.onwheel=trail.ontouchstart=()=>{cleanup();manualControl()};
  const initial=Math.max(0,boundary-trail.clientHeight*.67);
  const distance=Math.min(trail.scrollHeight-trail.clientHeight,boundary+trail.clientHeight*.93)-initial;
  const started=performance.now();
  function scroll(now){
    const time=(now-started)/(auto?2680:4500);
    const t=Math.max(0,Math.min(1,(time-.06)/.88));
    trail.scrollTop=initial+distance*(1-Math.cos(t*2*Math.PI))/2;
    if(time<1)frame=requestAnimationFrame(scroll);
  }
  trail.scrollTop=initial;sync();frame=requestAnimationFrame(scroll);
}
const questions=[
  ['If you are studying how the electrical signals in a motor neuron trigger a muscle contraction, which branch of science are you primarily focused on?',['Anatomy','Histology','Physiology','Embryology'],2],
  ['In the classic anatomical position, the person is standing erect with their arms at their sides and their palms facing backward toward their thighs.',['True','False'],1],
  ['Which of the following sequences correctly lists the levels of structural organization in the human body from the smallest unit of life to the largest scale?',['Tissues, cells, organs, organ systems, organism','Atoms, tissues, cells, organs, organ systems','Cells, organs, tissues, organ systems, organism','Cells, tissues, organs, organ systems, organism'],3],
  ['Which plane divides the body into left and right portions?',['Sagittal','Frontal','Transverse'],0],
  ['The wrist is distal to the elbow.',['True','False'],0],
  ['What term describes the maintenance of a stable internal environment?',['Metabolism','Homeostasis','Diffusion'],1],
  ['Which of these is part of the axial skeleton?',['Femur','Clavicle','Skull'],2],
  ['The sternum is posterior to the spine.',['True','False'],1],
  ['Which term means closer to the midline?',['Medial','Lateral','Distal'],0],
  ['A group of similar cells working together forms a tissue.',['True','False'],0]
];
function quiz(){
  workspace(`<div class="quizlayout">${side([['Study','book',true],['Home','home'],['Spaces','folder'],['Nursing'],['Anatomy','file'],['Sources','book'],['Explore','search']])}
    <div class="quizarea"><div class="tags"><b>${icon('quiz')} Quizzes</b><span>Cards</span><span>Notes</span><span>Games</span></div>
    <div class="quiz"></div></div></div>`);
  let current=0;
  const picks=[],checked=[];
  function render(){
    const [prompt,answers,key]=questions[current], choice=picks[current], done=checked[current];
    $('.quiz').innerHTML=`<div class="qnums">${questions.map((q,i)=>'<button class="'+(i===current?'current':checked[i]?(picks[i]===q[2]?'right':'wrong'):'')+'">'+(i+1)+'</button>').join('')}</div>
      <div class="row qcontrol">
        <button id="prev" class="faded">‹ &nbsp; Previous</button>
        <div class="spacer"></div>
        ${choice!==undefined&&!done?'<button id="check" class="blue">Check answer</button>':done?'<b class="faded">'+(choice===key?'Correct':'Review answer')+'</b>':''}
        <button class="blue" id="next">${current===questions.length-1?'Finish':'Next &nbsp; ›'}</button>
      </div><p>${prompt}</p>
      <div class="${answers.length===2?'row tf':''}">${answers.map((answer,i)=>{
        const state=done&&i===key?'good':choice===i?(done?'bad':'picked'):'';
        return '<button class="answer '+state+'">'+(answers.length>2?'<b>'+String.fromCharCode(65+i)+'.</b>':'')+answer+'</button>';
      }).join('')}</div>`;
    const action=fn=>()=>{manualControl();fn();render()};
    document.querySelectorAll('.qnums button').forEach((b,i)=>b.onclick=action(()=>current=i));
    document.querySelectorAll('.answer').forEach((b,i)=>b.onclick=action(()=>{picks[current]=i;checked[current]=false}));
    if($('#check'))$('#check').onclick=action(()=>checked[current]=true);
    $('#prev').onclick=()=>current===0?show(7):action(()=>current--)();
    $('#next').onclick=()=>current===questions.length-1?setup():action(()=>current++)();
  }
  nextStep=()=>{
    if(picks[current]===undefined)picks[current]=questions[current][2];
    else if(!checked[current])checked[current]=true;
    else if(current===questions.length-1)return setup();
    else current++;
    render();
  };
  render();
  if(auto)[150,340,700,950,1570,1840].forEach(ms=>later(ms,()=>{if(auto)nextStep()}));
}
