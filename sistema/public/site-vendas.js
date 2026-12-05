// Os scripts do site de vendas (site.html). Ficam num arquivo à parte porque a
// política de segurança do portal não deixa rodar script escrito dentro da página.
document.querySelectorAll(".alterna button").forEach((b) => b.onclick = () => {
  document.querySelectorAll(".alterna button").forEach((x) => x.classList.toggle("on", x === b));
  const p = b.dataset.p;
  document.querySelectorAll("[data-mes]").forEach((el) => { el.textContent = el.dataset[p]; });
  document.querySelectorAll("[data-href-mes]").forEach((el) => { el.href = el.dataset[p === "mes" ? "hrefMes" : "hrefAno"]; });
});

(function(){
  const $=(i)=>document.getElementById(i), brl=(n)=>"R$ "+Math.round(n).toLocaleString("pt-BR");
  function conta(){
    const h=+$("c-hora").value, hs=+$("c-horas").value, pe=+$("c-perda").value;
    const tot=hs*22*h+pe*26;
    $("v-hora").textContent=brl(h); $("v-horas").textContent=String(hs).replace(".",",")+" h"; $("v-perda").textContent=brl(pe);
    $("c-total").textContent=brl(tot);
    const pct=tot?97/tot*100:0;
    $("c-frase").textContent=!tot?"Mexa nos números para ver a sua conta.":pct<1?"Menos de 1% do que vai embora todo mês.":pct<100?"Cerca de "+Math.max(1,Math.round(pct))+"% do que vai embora todo mês.":"Mesmo assim, o seu tempo vale mais do que isso.";
  }
  ["c-hora","c-horas","c-perda"].forEach((i)=>$(i).addEventListener("input",conta)); conta();
})();

(function(){
  const sec=document.getElementById("demo"); if(!sec) return;
  const cenas=[...sec.querySelectorAll(".cena")], passos=[...sec.querySelectorAll(".demo-passos li")];
  const pg=document.getElementById("dt-pg"), btn=document.getElementById("dt-play"), lbl=document.getElementById("dt-lbl"), ic=document.getElementById("dt-ic");
  const DUR=[6200,7800,7000,8600,7200];
  const calmo=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let atual=0, timers=[], rodando=!calmo, visivel=false, t0=0, raf=0;
  const limpa=()=>{timers.forEach(clearTimeout);timers=[];cancelAnimationFrame(raf)};
  const depois=(ms,f)=>timers.push(setTimeout(f,calmo?0:ms));
  function reseta(c){
    c.querySelectorAll(".ap").forEach(e=>e.classList.remove("vis"));
    c.querySelectorAll("[data-sim]").forEach(e=>e.classList.remove("sim"));
    c.querySelectorAll(".escolha").forEach(e=>e.classList.remove("sim"));
    c.querySelectorAll("[data-digita]").forEach(e=>{e.dataset.txt=e.dataset.txt||e.textContent;e.textContent=""});
    c.querySelectorAll("[data-some]").forEach(e=>e.style.display="");
    c.querySelectorAll("[data-w]").forEach(e=>e.style.width="0");
    c.querySelectorAll("[data-conta]").forEach(e=>e.textContent=e.dataset.conta.split(":")[0]);
    c.querySelectorAll("[data-clica]").forEach(e=>e.classList.remove("clica"));
    c.querySelectorAll("[data-troca]").forEach(e=>{e.className="st atras";e.textContent="1 para trás"});
    sec.querySelector(".dt-cursor").classList.remove("vis");
  }
  function toca(c){
    c.querySelectorAll(".ap").forEach(e=>depois(+e.dataset.t||0,()=>e.classList.add("vis")));
    c.querySelectorAll("[data-sim]").forEach(e=>depois(+e.dataset.sim,()=>e.classList.add("sim")));
    c.querySelectorAll("[data-clica]").forEach(e=>depois(+e.dataset.clica,()=>e.classList.add("clica")));
    c.querySelectorAll("[data-some]").forEach(e=>depois(+e.dataset.some,()=>e.style.display="none"));
    c.querySelectorAll("[data-troca]").forEach(e=>depois(+e.dataset.troca,()=>{e.className="st pronta";e.textContent="em dia"}));
    c.querySelectorAll("[data-w]").forEach(e=>depois(500,()=>e.style.width=e.dataset.w+"%"));
    c.querySelectorAll("[data-digita]").forEach(e=>{const t=e.dataset.txt;if(calmo){e.textContent=t;return}
      const v=+e.dataset.vel||38; for(let i=1;i<=t.length;i++) depois(+e.dataset.digita+i*v,()=>e.textContent=t.slice(0,i));});
    c.querySelectorAll("[data-conta]").forEach(e=>{const [a,b]=e.dataset.conta.split(":").map(Number);
      for(let n=a+1;n<=b;n++) depois(1500+(n-a-1)*600,()=>e.textContent=n);});
    const corpo=sec.querySelector(".dt-corpo"), cur=corpo.querySelector(".dt-cursor"), toq=corpo.querySelector(".dt-toque");
    if(!calmo) [...c.querySelectorAll("[data-aponta]")].forEach(e=>{const ms=+e.dataset.aponta;
      const pos=()=>{const r=e.getBoundingClientRect(),k=corpo.getBoundingClientRect();return [r.left-k.left+Math.min(r.width*.5,90),r.top-k.top+r.height*.55]};
      depois(Math.max(0,ms-800),()=>{const [x,y]=pos();cur.classList.add("vis");cur.style.transform="translate("+x+"px,"+y+"px)"});
      depois(ms,()=>{const [x,y]=pos();toq.style.left=x+"px";toq.style.top=y+"px";toq.classList.remove("on");void toq.offsetWidth;toq.classList.add("on")});
    });
    const esc=c.querySelectorAll(".escolha"); if(esc.length) depois(3600,()=>esc[0].classList.add("sim"));
  }
  function barra(){
    const i=passos[atual].querySelector(".barra i"), p=Math.min(1,(performance.now()-t0)/DUR[atual]);
    const larga=getComputedStyle(passos[atual].querySelector(".barra")).height==="3px";
    i.style[larga?"width":"height"]=(p*100)+"%"; i.style[larga?"height":"width"]="";
    if(p>=1){ vai((atual+1)%cenas.length); return }
    raf=requestAnimationFrame(barra);
  }
  function vai(n){
    limpa(); atual=n;
    cenas.forEach((c,i)=>{c.classList.toggle("on",i===n); if(i===n){reseta(c);toca(c)}});
    passos.forEach((p,i)=>{p.classList.toggle("on",i===n);p.classList.toggle("feito",i<n);const b=p.querySelector(".barra i");b.style.height="";b.style.width=""});
    pg.textContent=cenas[n].dataset.pg;
    t0=performance.now(); if(rodando&&visivel) raf=requestAnimationFrame(barra);
  }
  function estado(){ lbl.textContent=rodando?"Pausar":"Continuar"; ic.setAttribute("d",rodando?"M8 5h3v14H8zM13 5h3v14h-3z":"M8 5l11 7-11 7z") }
  btn.addEventListener("click",()=>{rodando=!rodando;estado(); if(rodando){t0=performance.now()-0;vai(atual)} else cancelAnimationFrame(raf)});
  passos.forEach((p,i)=>p.querySelector("button").addEventListener("click",()=>vai(i)));
  new IntersectionObserver((es)=>{const v=es[0].isIntersecting; if(v&&!visivel){visivel=true;vai(atual)} else if(!v&&visivel){visivel=false;limpa()}},{threshold:.35}).observe(sec.querySelector(".demo-caixa"));
  estado();
})();
