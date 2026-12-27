/* Запасная связь комнаты через сайт, когда прямая (WebRTC) не строится: VPN, мобильный интернет, закрытая сеть. Вторая половина: site/rele.php.
   Соединение ведёт себя как в PeerJS: open, send(сообщение), on('open'|'data'|'close'), close(). Нужен PHP на хостинге; без него has() отвечает «off». */
window.Rele=(()=>{
  const URL0=window.DUB_RELE||'https://partyv.ru/dublyash/rele.php',PACK=700*1024;
  const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const nap=ms=>new Promise(r=>setTimeout(r,ms));
  // Ответ сервера: '+' и данные или '-причина'. Сеть не ответила: '-net', PHP не работает: '-off'.
  async function ask(q,body){
    const stop=new AbortController(),z=setTimeout(()=>stop.abort(),body?45000:25000);
    try{
      const r=await fetch(URL0+'?'+new URLSearchParams(q),{method:body?'POST':'GET',body,cache:'no-store',signal:stop.signal}),b=new Uint8Array(await r.arrayBuffer()),s=String.fromCharCode(...b.subarray(0,16));
      if(!s.startsWith('RL1'))return{ok:false,why:r.status>=500||r.status===429?'net':'off'};
      return s[3]==='+'?{ok:true,data:b.subarray(4)}:{ok:false,why:s.slice(4)};
    }catch(e){return{ok:false,why:'net'}}finally{clearTimeout(z)}
  }
  // Сообщение: длина шапки, длина двоичной части, шапка JSON, двоичная часть. Двоичным бывает только поле data.
  function pack(m){
    let d=m.data,bin=null;if(d instanceof ArrayBuffer)bin=new Uint8Array(d);else if(ArrayBuffer.isView(d))bin=new Uint8Array(d.buffer,d.byteOffset,d.byteLength);
    const h=new TextEncoder().encode(JSON.stringify(bin?Object.assign({},m,{data:undefined,_b:1}):m)),n=bin?bin.length:0,o=new Uint8Array(8+h.length+n),v=new DataView(o.buffer);
    v.setUint32(0,h.length,true);v.setUint32(4,n,true);o.set(h,8);if(bin)o.set(bin,8+h.length);return o;
  }
  function unpack(b,fn){
    const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
    for(let i=0;i+8<=b.length;){
      const h=v.getUint32(i,true),n=v.getUint32(i+4,true);i+=8;if(i+h+n>b.length)return;
      const m=JSON.parse(new TextDecoder().decode(b.subarray(i,i+h)));i+=h;if(m&&m._b){delete m._b;m.data=b.slice(i,i+n).buffer}i+=n;fn(m);
    }
  }
  class Conn{
    constructor(put){this.put=put;this.open=false;this.q=[];this.n=0;this.busy=false;this.fns={open:[],data:[],close:[]}}
    on(t,f){this.fns[t].push(f)}
    emit(t,x){for(const f of this.fns[t])try{f(x)}catch(e){console.error(e)}}
    send(m){if(!this.open)return;this.q.push(pack(m));this.pump()}
    async pump(){ // письма одному получателю уходят строго по очереди, мелкие складываются в одно
      if(this.busy)return;this.busy=true;
      while(this.open&&this.q.length){
        const l=[];let s=0;while(this.q.length&&(!l.length||s+this.q[0].length<=PACK)){s+=this.q[0].length;l.push(this.q.shift())}
        const body=new Blob(l),n=++this.n;
        for(let k=0;this.open;k++){
          const r=await this.put(n,body);if(r.ok)break;
          if(r.why!=='net'&&r.why!=='full'||k>7){this.close();break}
          await nap(Math.min(4000,400*2**k));
        }
      }
      this.busy=false;
    }
    close(){if(!this.open)return;this.open=false;this.q=[];this.emit('close')}
  }
  // Забираем почту: часто, пока идёт обмен, и раз в секунду, когда тихо. idle(): насколько редко можно спрашивать сейчас.
  async function mail(q,alive,on,gone,idle){
    const got={};let hot=0,bad=0;
    while(alive()){
      const r=await ask(Object.assign({do:'get',got:Object.entries(got).map(x=>x.join('.')).join(',')},q));if(!alive())return;
      if(!r.ok){if(r.why!=='net'||++bad>8){if(!await gone(r.why))return;bad=0}await nap(1000);continue}
      bad=0;const b=r.data,v=new DataView(b.buffer,b.byteOffset,b.byteLength);
      for(let i=0;i+24<=b.length;){
        const from=String.fromCharCode(...b.subarray(i,i+16)).replace(/\0+$/,''),n=v.getUint32(i+16,true),s=v.getUint32(i+20,true);i+=24;
        if(n>(got[from]||0)){got[from]=n;hot=Date.now();on(from,b.subarray(i,i+s))}i+=s;
      }
      await nap(Date.now()-hot<4000?250:idle());
    }
  }
  return{
    // Есть ли такая комната: 'yes', 'none', 'off' (PHP не работает), 'net' (сайт не ответил).
    async has(room){const r=await ask({do:'has',room});return r.ok?'yes':r.why==='none'?'none':r.why==='net'?'net':'off'},
    // Игрок.
    join(room){
      const me=hex(8),key=hex(16),c=new Conn((n,b)=>ask({do:'put',room,me,key,n},b));c.open=true;
      const first=c.send.bind(c);let going=false;
      c.send=m=>{first(m);if(!going){going=true;(async()=>{while(c.open&&(c.busy||c.q.length))await nap(50);mail({room,me,key},()=>c.open,(f,b)=>unpack(b,m=>c.emit('data',m)),async()=>{c.close();return false},()=>1000)})()}};
      return c;
    },
    // Хозяин: on(соединение) на каждого нового игрока. state('ok'|'busy'|'off') сообщает, открылась ли комната.
    host(room,on,state){
      const key=hex(16),conns=new Map();let live=true;
      const open=async()=>{for(let k=0;live;k++){const r=await ask({do:'open',room,key});if(r.ok)return true;if(r.why!=='net'&&r.why!=='disk'){state(r.why==='busy'?'busy':'off');return false}if(k===1)state('off');await nap(Math.min(30000,2000*2**k))}return false};
      const wipe=()=>{for(const c of conns.values())c.close();conns.clear()};
      (async()=>{
        if(!await open()||!live)return;state('ok');
        mail({room,me:'h',key},()=>live,(from,b)=>{
          let c=conns.get(from);
          if(!c){c=new Conn((n,b)=>ask({do:'put',room,me:'h',key,to:from,n},b));c.open=true;conns.set(from,c);on(c)}
          if(c.open)unpack(b,m=>c.emit('data',m));
        },async()=>{wipe();return await open()},()=>conns.size?700:2000); // компьютер спал, комнату стёрли: открываем заново, игроки войдут сами
      })();
      return{close(){if(!live)return;live=false;wipe();ask({do:'close',room,me:'h',key})}};
    }
  };
})();
