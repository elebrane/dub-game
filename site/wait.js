// Сбой хостинга проходит сам: страница тихо проверяет сайт и открывается, как только он ответил. Кольцо у кнопки показывает, сколько ждать.
(()=>{
  const a=document.querySelector('nav a'),steps=[10,15,30,60];let n=0,timer=0,busy=false;
  a.classList.add('wait');
  a.insertAdjacentHTML('beforeend','<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" pathLength="1"/></svg>');
  const ring=a.querySelector('.ring circle');
  const next=()=>{const s=steps[Math.min(n++,steps.length-1)];ring.style.animation='none';ring.getBoundingClientRect();ring.style.animation=`wait ${s}s linear forwards`;timer=setTimeout(look,s*1000)};
  async function look(){
    clearTimeout(timer);if(busy)return;
    if(document.hidden)return; // проверим, когда на страницу вернутся
    busy=true;
    // без ответа за 20 секунд считаем, что сбой продолжается
    const stop=new AbortController(),t=setTimeout(()=>stop.abort(),20000);
    try{const r=await fetch(location.href,{method:'HEAD',cache:'no-store',signal:stop.signal});if(r.status<502||r.status>504)return location.reload()}catch(e){}
    clearTimeout(t);busy=false;next();
  }
  a.addEventListener('click',e=>{e.preventDefault();location.reload()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)look()});
  addEventListener('online',look);
  next();
})();
