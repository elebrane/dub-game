/* Счётчики роликов (site/stat.php, числа на странице stat/): сколько раз ролик открыли и записали. Есть только на сайте, в файле игры на Mac их нет.
   Уходит одно название папки ролика и что с ним сделали: ни имён, ни меток посетителя. Свои видео игроков не считаются.
   o: открыли в одиночной игре, r: записали в ней хотя бы одну реплику, p: игрок сам выбрал ролик в комнате, q: записал его в комнате. */
{
  const sent=new Set(),tally=(k,id,once)=>{ // once: один и тот же ролик, пока страница открыта, считаем один раз
    if(!id||sent.has(k+once))return;sent.add(k+once);
    try{if(localStorage.getItem('dub:nostat')==='1')return}catch(e){}
    fetch('stat.php',{method:'POST',body:new URLSearchParams({k,id}),keepalive:true}).catch(()=>{});
  };
  const room=()=>party.on||studio.on,open0=openClip,rec0=recordLine,pick0=setPick,pairs0=makePairs,chose=new Map();
  openClip=function(o){if(o.entry&&!o.file&&!room())tally('o',o.entry.id,o.entry.id);return open0.apply(this,arguments)};
  recordLine=async function(){
    const s=segs[cur],was=s&&s.url,c=curClip&&!curClip.file&&curClip.entry,key=clipKey,k=room()?'q':'r';
    const r=await rec0.apply(this,arguments);if(c&&s&&s.url&&s.url!==was)tally(k,c.id,key);return r;
  };
  // Кому ролик достался случайно, потому что вышло время, того в выбравшие не пишем.
  setPick=function(p,id){const r=pick0.apply(this,arguments);if(p)chose.set(p.id,id);return r};
  makePairs=function(){for(const p of actors())if(p.clip&&chose.get(p.id)===p.clip)tally('p',p.clip,party.openedAt+':'+p.id+':'+p.clip);chose.clear();return pairs0.apply(this,arguments)};
}
