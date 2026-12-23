/* BIBLIOTECA DA ILHA DE EDIÇÃO
   Para criar um efeito novo, acrescente um item em um dos grupos abaixo. Ele aparece sozinho no editor.
   c = pincel do canvas · W,H = tamanho do vídeo em pixels · p = andamento de 0 a 1 · t = segundos
   Transições:  desenha(c, A, B, p, W, H)      A = cena que sai, B = cena que entra
   Filtros:     css (filtros do navegador) e, se quiser, desenha(c, W, H, t) por cima
   Molduras:    desenha(c, W, H, t)
   Movimentos:  escala(p) da cena
   Animações:   entra(c, p, caixa) e/ou texto(txt, p)
   Títulos:     desenha(c, linhas, o)          desenhado em volta do ponto 0,0; devolve {w,h}
   Legendas:    só dados (fonte, cores, contorno)
   Peças:       campos + desenha(c, v, t, dur)  em volta do ponto 0,0; devolve {w,h}                     */
const COR={marinho:'#0A1628',azul:'#0066FF',ciano:'#00CFFF',amarelo:'#FFD700',branco:'#FFFFFF'};
const FONTES={'Plus Jakarta Sans':800,'Press Start 2P':400,'Montserrat':800,'Oswald':700,'VT323':400};
const suave=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
const freia=p=>1-Math.pow(1-p,3);
const mola=p=>p>=1?1:1-Math.pow(2,-9*p)*Math.cos(p*9);
const lim=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const sorte=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const caixa=(c,x,y,w,h,r,cor)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=cor;c.fill()};
const usaFonte=(c,f,px)=>{c.font=`${FONTES[f]||800} ${px}px "${f}", sans-serif`;c.textAlign='center';c.textBaseline='middle'};
const cabe=(c,txt,f,px,max)=>{usaFonte(c,f,px);const w=c.measureText(txt).width;if(w>max)usaFonte(c,f,px*max/w);return Math.min(w,max)};
const escuroOuClaro=cor=>{const n=parseInt(cor.slice(1),16);return ((n>>16)*.299+(n>>8&255)*.587+(n&255)*.114)>140?COR.marinho:COR.branco};
const borrao=(c,px)=>`blur(${px*c.getTransform().a}px)`;

const FX={
transicoes:{
  corte:{nome:'Corte seco'},
  fusao:{nome:'Fusão',desenha(c,A,B,p,W,H){c.drawImage(A,0,0,W,H);c.globalAlpha=p;c.drawImage(B,0,0,W,H);c.globalAlpha=1}},
  empurra:{nome:'Empurra para o lado',desenha(c,A,B,p,W,H){p=suave(p);c.drawImage(A,-p*W,0,W,H);c.drawImage(B,W-p*W,0,W,H)}},
  sobe:{nome:'Empurra para cima',desenha(c,A,B,p,W,H){p=suave(p);c.drawImage(A,0,-p*H,W,H);c.drawImage(B,0,H-p*H,W,H)}},
  mergulho:{nome:'Mergulho',desenha(c,A,B,p,W,H){const z=(I,s)=>c.drawImage(I,W/2-W*s/2,H/2-H*s/2,W*s,H*s);
    c.filter=borrao(c,Math.sin(p*Math.PI)*18);if(p<.5)z(A,1+freia(p*2)*.9);else z(B,1.9-freia(p*2-1)*.9);c.filter='none'}},
  clarao:{nome:'Clarão',desenha(c,A,B,p,W,H){c.drawImage(p<.35?A:B,0,0,W,H);c.globalAlpha=p<.35?p/.35:1-(p-.35)/.65;c.fillStyle='#fff';c.fillRect(0,0,W,H);c.globalAlpha=1}},
  tv:{nome:'TV desligando',desenha(c,A,B,p,W,H){c.fillStyle='#000';c.fillRect(0,0,W,H);const I=p<.5?A:B,q=p<.5?1-p*2:p*2-1,h=Math.max(.006,Math.pow(q,2)),w=Math.min(1,.12+q*3);
    c.drawImage(I,W/2-W*w/2,H/2-H*h/2,W*w,H*h);c.globalAlpha=(1-q)*.85;c.fillStyle='#fff';c.fillRect(W/2-W*w/2,H/2-H*h/2,W*w,H*h);c.globalAlpha=1}},
  pixel:{nome:'Pixels',desenha(c,A,B,p,W,H){const q=Math.sin(p*Math.PI),n=Math.max(8,Math.round(W/(1+q*110))),m=Math.round(n*H/W),k=FX._mini||(FX._mini=document.createElement('canvas'));
    const I=p<.5?A:B;if(q<.04){c.drawImage(I,0,0,W,H);return}k.width=n;k.height=m;k.getContext('2d').drawImage(I,0,0,n,m);c.imageSmoothingEnabled=false;c.drawImage(k,0,0,W,H);c.imageSmoothingEnabled=true}},
  interferencia:{nome:'Interferência',desenha(c,A,B,p,W,H){const I=p<.5?A:B,f=Math.sin(p*Math.PI),k=Math.floor(p*14),n=16,s=I.height/n;c.drawImage(I,0,0,W,H);
    for(let i=0;i<n;i++)if(sorte(i+k*31)>.35)c.drawImage(I,0,i*s,I.width,s,(sorte(i*7+k)-.5)*W*.5*f,i*H/n,W,H/n+1);
    c.globalCompositeOperation='screen';c.globalAlpha=.5*f;c.fillStyle=k%2?COR.azul:COR.amarelo;c.fillRect(0,sorte(k)*H,W,H*.12);c.globalAlpha=1;c.globalCompositeOperation='source-over'}},
  faixas:{nome:'Faixas retrô',desenha(c,A,B,p,W,H){c.drawImage(p<.5?A:B,0,0,W,H);const cs=[COR.marinho,COR.azul,COR.ciano,COR.amarelo],L=W*1.5,q=suave(p);
    c.save();c.translate(-L*1.25+q*(W+L*1.5+W*.25),0);c.transform(1,0,-.25,1,0,0);cs.forEach((k,i)=>{c.fillStyle=k;c.fillRect(i*L/4+W*.2,0,L/4+2,H)});c.restore()}},
  iris:{nome:'Íris',desenha(c,A,B,p,W,H){const R=Math.hypot(W,H)/2,r=R*suave(p);c.drawImage(A,0,0,W,H);c.save();c.beginPath();c.arc(W/2,H/2,r,0,7);c.clip();c.drawImage(B,0,0,W,H);c.restore();
    c.lineWidth=W*.03*(1-p)+.1;c.strokeStyle=COR.amarelo;c.beginPath();c.arc(W/2,H/2,r,0,7);c.stroke()}},
  persiana:{nome:'Persiana',desenha(c,A,B,p,W,H){c.drawImage(A,0,0,W,H);const n=9,h=H/n;c.save();c.beginPath();for(let i=0;i<n;i++)c.rect(0,i*h,W,h*suave(lim(p*1.6-i*.6/n))+.01);c.clip();c.drawImage(B,0,0,W,H);c.restore()}}
},
filtros:{
  nenhum:{nome:'Sem filtro',css:'none'},
  vivo:{nome:'Vivo',css:'saturate(1.35) contrast(1.06)'},
  claro:{nome:'Claro e limpo',css:'brightness(1.1) contrast(.97) saturate(1.08)'},
  quente:{nome:'Quente',css:'sepia(.22) saturate(1.3) brightness(1.03)'},
  frio:{nome:'Frio',css:'hue-rotate(-8deg) saturate(.95) brightness(1.02)',desenha(c,W,H){c.globalCompositeOperation='soft-light';c.fillStyle='rgba(0,102,255,.28)';c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over'}},
  cinema:{nome:'Cinema',css:'contrast(1.14) saturate(.88)',desenha(c,W,H){const g=c.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.72);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=g;c.fillRect(0,0,W,H)}},
  anos70:{nome:'Anos 70',css:'sepia(.45) saturate(1.45) contrast(.92) brightness(1.06)',desenha(c,W,H){c.fillStyle='rgba(255,170,40,.1)';c.fillRect(0,0,W,H)}},
  vhs:{nome:'Fita VHS',css:'saturate(1.3) contrast(1.05)',desenha(c,W,H,t){c.fillStyle='rgba(0,0,0,.16)';for(let y=0;y<H;y+=8)c.fillRect(0,y,W,3);const y=(t*.21%1)*H*1.2-H*.1;c.fillStyle='rgba(255,255,255,.1)';c.fillRect(0,y,W,H*.05);
    c.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<14;i++)c.fillRect(sorte(i+Math.floor(t*15))*W,y+sorte(i*3+Math.floor(t*15))*H*.05,40+sorte(i)*90,3)}},
  duotom:{nome:'Azul e amarelo',css:'grayscale(1) contrast(1.15)',desenha(c,W,H){c.globalCompositeOperation='multiply';c.fillStyle=COR.amarelo;c.fillRect(0,0,W,H);c.globalCompositeOperation='lighten';c.fillStyle='#0A3FA8';c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over'}},
  pb:{nome:'Preto e branco',css:'grayscale(1) contrast(1.12)'}
},
movimentos:{
  parado:{nome:'Parado',escala:()=>1},
  aproxima:{nome:'Aproxima devagar',escala:p=>1+p*.12},
  afasta:{nome:'Afasta devagar',escala:p=>1.12-p*.12},
  soco:{nome:'Zoom de impacto',escala:(p,t)=>1+.14*freia(lim(t/.18))}
},
molduras:{
  nenhuma:{nome:'Sem moldura'},
  tv:{nome:'Televisor',desenha(c,W,H){const b=W*.05;c.beginPath();c.rect(0,0,W,H);c.roundRect(b,b,W-2*b,H-2*b,W*.09);c.fillStyle=COR.azul;c.fill('evenodd');c.lineWidth=W*.012;c.strokeStyle=COR.amarelo;c.beginPath();c.roundRect(b,b,W-2*b,H-2*b,W*.09);c.stroke()}},
  faixas:{nome:'Faixas no canto',desenha(c,W,H){[COR.azul,COR.ciano,COR.amarelo].forEach((k,i)=>{c.lineWidth=W*.028;c.strokeStyle=k;for(const [x,y,a] of [[0,0,0],[W,H,Math.PI]]){c.beginPath();c.arc(x,y,W*(.24-i*.032),a,a+Math.PI/2);c.stroke()}})}},
  visor:{nome:'Visor de câmera',desenha(c,W,H,t){const m=W*.06,l=W*.11;c.strokeStyle='#fff';c.lineWidth=W*.006;for(const [x,y,a,b] of [[m,m,1,1],[W-m,m,-1,1],[m,H-m,1,-1],[W-m,H-m,-1,-1]]){c.beginPath();c.moveTo(x+a*l,y);c.lineTo(x,y);c.lineTo(x,y+b*l);c.stroke()}
    if(t%1<.6){c.fillStyle='#FF3B30';c.beginPath();c.arc(m*1.9,m*1.9,W*.014,0,7);c.fill()}usaFonte(c,'VT323',W*.055);c.textAlign='left';c.fillStyle='#fff';const z=n=>String(Math.floor(n)).padStart(2,'0');c.fillText(`REC ${z(t/60)}:${z(t%60)}`,m*2.5,m*1.9)}},
  janela:{nome:'Janela antiga',desenha(c,W,H){const b=W*.022,h=W*.085;c.fillStyle=COR.branco;c.beginPath();c.rect(0,0,W,H);c.rect(b,h+b,W-2*b,H-h-2*b);c.fill('evenodd');c.fillStyle=COR.azul;c.fillRect(b,b,W-2*b,h-b*.6);c.strokeStyle=COR.marinho;c.lineWidth=4;c.strokeRect(b,h+b,W-2*b,H-h-2*b);
    [COR.branco,COR.branco,COR.amarelo].forEach((k,i)=>{c.fillStyle=k;c.fillRect(W-b*2-(3-i)*h*.62,b*1.6,h*.46,h*.46)})}},
  filete:{nome:'Filete amarelo',desenha(c,W,H){const m=W*.035;c.strokeStyle=COR.amarelo;c.lineWidth=W*.008;c.beginPath();c.roundRect(m,m,W-2*m,H-2*m,W*.04);c.stroke()}}
},
animacoes:{
  nenhuma:{nome:'Aparece direto'},
  surge:{nome:'Surge',entra(c,p){c.globalAlpha*=p}},
  pula:{nome:'Pula',entra(c,p){const s=Math.max(.01,mola(p));c.scale(s,s);c.globalAlpha*=lim(p*4)}},
  sobe:{nome:'Sobe',entra(c,p){c.translate(0,(1-freia(p))*160);c.globalAlpha*=lim(p*2)}},
  lado:{nome:'Vem do lado',entra(c,p){c.translate(-(1-freia(p))*900,0)}},
  carimbo:{nome:'Carimbo',entra(c,p){const s=1+(1-freia(p))*1.6;c.scale(s,s);c.rotate((1-freia(p))*-.12);c.globalAlpha*=lim(p*2)}},
  digita:{nome:'Digitando',texto:(s,p)=>s.slice(0,Math.ceil(s.length*p)),lento:2.2}
},
titulos:{
  bloco:{nome:'Bloco amarelo',fonte:'Plus Jakarta Sans',cor:'#FFD700',desenha(c,ls,o){const h=o.px*1.28;ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h;caixa(c,-o.ws[i]/2-o.px*.32,y-h/2,o.ws[i]+o.px*.64,h+1,o.px*.16,o.cor);c.fillStyle=escuroOuClaro(o.cor);c.fillText(l,0,y+o.px*.03)});return{w:o.w+o.px*.64,h:h*ls.length}}},
  contorno:{nome:'Contorno forte',fonte:'Montserrat',cor:'#FFFFFF',desenha(c,ls,o){const h=o.px*1.15;c.lineJoin='round';ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h;c.lineWidth=o.px*.26;c.strokeStyle=COR.marinho;c.strokeText(l,0,y);c.fillStyle=o.cor;c.fillText(l,0,y)});return{w:o.w,h:h*ls.length}}},
  arcade:{nome:'Fliperama',fonte:'Press Start 2P',cor:'#FFD700',desenha(c,ls,o){const h=o.px*1.5,d=o.px*.13;ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h;c.fillStyle=COR.marinho;c.fillText(l,d*2,y+d*2);c.fillStyle=COR.azul;c.fillText(l,d,y+d);c.fillStyle=o.cor;c.fillText(l,0,y)});return{w:o.w,h:h*ls.length}}},
  setenta:{nome:'Eco anos 70',fonte:'Montserrat',cor:'#FFFFFF',desenha(c,ls,o){const h=o.px*1.3,d=o.px*.09;c.lineJoin='round';ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h;[COR.marinho,COR.azul,COR.ciano,COR.amarelo].forEach((k,j)=>{const e=(4-j)*d;c.strokeStyle=k;c.lineWidth=o.px*.14;c.strokeText(l,e,y+e)});c.lineWidth=o.px*.14;c.strokeStyle=COR.marinho;c.strokeText(l,0,y);c.fillStyle=o.cor;c.fillText(l,0,y)});return{w:o.w,h:h*ls.length}}},
  neon:{nome:'Neon',fonte:'Oswald',cor:'#00CFFF',desenha(c,ls,o){const h=o.px*1.2;ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h;c.shadowColor=o.cor;c.shadowBlur=o.px*.45*c.getTransform().a;c.lineWidth=o.px*.06;c.strokeStyle=o.cor;c.strokeText(l,0,y);c.strokeText(l,0,y);c.shadowBlur=0;c.fillStyle='#fff';c.fillText(l,0,y)});return{w:o.w,h:h*ls.length}}},
  terminal:{nome:'Terminal',fonte:'VT323',cor:'#FFD700',desenha(c,ls,o){const h=o.px*1.05,p=o.px*.4,w=o.w+p*2,H=h*ls.length+p*1.4;caixa(c,-w/2,-H/2,w,H,o.px*.14,COR.marinho);c.lineWidth=o.px*.06;c.strokeStyle=COR.azul;c.stroke();c.fillStyle=o.cor;ls.forEach((l,i)=>c.fillText(l,0,(i-(ls.length-1)/2)*h));return{w,h:H}}},
  limpo:{nome:'Limpo',fonte:'Plus Jakarta Sans',cor:'#FFFFFF',desenha(c,ls,o){const h=o.px*1.2;c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=o.px*.25*c.getTransform().a;c.fillStyle=o.cor;ls.forEach((l,i)=>c.fillText(l,0,(i-(ls.length-1)/2)*h));c.shadowBlur=0;return{w:o.w,h:h*ls.length}}}
},
legendas:{
  destaque:{nome:'Palavra acesa',fonte:'Montserrat',cor:'#FFFFFF',ativa:'#FFD700',contorno:'#0A1628',maiusculas:true},
  bloco:{nome:'Palavra no bloco',fonte:'Plus Jakarta Sans',cor:'#FFFFFF',ativa:'#0A1628',blocoAtivo:'#FFD700',contorno:'#0A1628'},
  classica:{nome:'Clássica',fonte:'Plus Jakarta Sans',cor:'#FFFFFF',contorno:'#000000'},
  tarja:{nome:'Tarja azul',fonte:'Plus Jakarta Sans',cor:'#FFFFFF',fundo:'#0066FF'},
  jogo:{nome:'Videogame',fonte:'VT323',cor:'#FFFFFF',ativa:'#FFD700',fundo:'#0A1628',ampliar:1.35}
},
pecas:{
  numero:{nome:'Número contando',campos:{valor:['Número','number',68],antes:['Antes','text',''],depois:['Depois','text','%'],rotulo:['Frase','text','dos brasileiros'],cor:['Cor','color','#FFD700']},
    desenha(c,v,t){const p=freia(lim(t/1.1)),alvo=+v.valor||0,casas=(String(v.valor).split('.')[1]||'').length,n=(alvo*p).toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
      caixa(c,-390,-190,780,380,48,COR.marinho);c.lineWidth=10;c.strokeStyle=v.cor;c.stroke();cabe(c,v.antes+(alvo).toLocaleString('pt-BR',{minimumFractionDigits:casas})+v.depois,'Plus Jakarta Sans',210,680);c.fillStyle=v.cor;c.fillText(v.antes+n+v.depois,0,-40);cabe(c,v.rotulo,'Plus Jakarta Sans',54,680);c.fillStyle='#fff';c.fillText(v.rotulo,0,115);return{w:780,h:380}}},
  barras:{nome:'Comparar dois valores',campos:{titulo:['Título','text','Preço do quilo'],nomeA:['Nome 1','text','Brasil'],a:['Valor 1','number',42],nomeB:['Nome 2','text','Outro país'],b:['Valor 2','number',18],antes:['Antes do valor','text','R$ ']},
    desenha(c,v,t){const p=freia(lim((t-.15)/.9)),m=Math.max(Math.abs(+v.a),Math.abs(+v.b),1e-9);caixa(c,-450,-270,900,540,44,COR.marinho);cabe(c,v.titulo,'Plus Jakarta Sans',60,800);c.fillStyle='#fff';c.fillText(v.titulo,0,-195);
      [[v.nomeA,+v.a,COR.amarelo],[v.nomeB,+v.b,COR.ciano]].forEach(([n,x,k],i)=>{const y=-95+i*175;usaFonte(c,'Plus Jakarta Sans',42);c.textAlign='left';c.fillStyle='#fff';c.fillText(n,-400,y);c.textAlign='right';c.fillStyle=k;c.fillText(v.antes+(x*p).toLocaleString('pt-BR',{maximumFractionDigits:x%1?2:0,minimumFractionDigits:x%1?2:0}),400,y);caixa(c,-400,y+34,800,58,14,'rgba(255,255,255,.12)');if(p>0)caixa(c,-400,y+34,Math.max(28,800*Math.abs(x)/m*p),58,14,k)});return{w:900,h:540}}},
  etiqueta:{nome:'Etiqueta de preço',campos:{valor:['Preço','text','R$ 19,90'],cor:['Cor','color','#FFD700']},
    desenha(c,v,t){c.rotate(-.06+Math.sin(t*3)*.02);const w=cabe(c,v.valor,'Plus Jakarta Sans',120,640),L=w/2+60;c.beginPath();c.moveTo(-L-90,0);c.lineTo(-L,-105);c.lineTo(L,-105);c.lineTo(L,105);c.lineTo(-L,105);c.closePath();c.lineJoin='round';c.lineWidth=24;c.strokeStyle=v.cor;c.stroke();c.fillStyle=v.cor;c.fill();c.fillStyle=COR.marinho;c.beginPath();c.arc(-L-25,0,17,0,7);c.fill();c.fillText(v.valor,12,4);return{w:2*L+90,h:230}}},
  seta:{nome:'Seta',campos:{giro:['Direção (graus)','number',90],cor:['Cor','color','#FFD700']},
    desenha(c,v,t){c.rotate((+v.giro||0)*Math.PI/180);c.translate(Math.sin(t*6)*18,0);c.beginPath();for(const [x,y] of [[-170,-38],[30,-38],[30,-110],[180,0],[30,110],[30,38],[-170,38]])c.lineTo(x,y);c.closePath();c.lineJoin='round';c.lineWidth=34;c.strokeStyle=COR.marinho;c.stroke();c.fillStyle=v.cor;c.fill();return{w:380,h:380}}},
  circulo:{nome:'Círculo à mão',campos:{largura:['Largura','number',520],altura:['Altura','number',260],cor:['Cor','color','#FFD700']},
    desenha(c,v,t){const p=suave(lim(t/.6)),a=v.largura/2,b=v.altura/2;c.lineWidth=20;c.lineCap='round';c.strokeStyle=v.cor;c.beginPath();for(let i=0;i<=80*p;i++){const k=i/80*Math.PI*2.25-2.2,r=1+i/80*.09;c.lineTo(Math.cos(k)*a*r,Math.sin(k)*b*r)}c.stroke();return{w:a*2.2,h:b*2.2}}},
  verdade:{nome:'Mito ou verdade',campos:{texto:['Texto','text','MITO'],cor:['Cor','color','#FF3B30']},
    desenha(c,v){c.rotate(-.12);const w=cabe(c,v.texto,'Press Start 2P',110,820);caixa(c,-w/2-50,-105,w+100,210,20,'rgba(255,255,255,.95)');c.lineWidth=18;c.strokeStyle=v.cor;c.stroke();c.fillStyle=v.cor;c.fillText(v.texto,0,8);return{w:w+100,h:230}}},
  progresso:{nome:'Barra de progresso',campos:{largura:['Largura','number',960],cor:['Cor','color','#FFD700']},
    desenha(c,v,t,dur){const w=+v.largura||960;caixa(c,-w/2,-14,w,28,14,'rgba(10,22,40,.7)');caixa(c,-w/2,-14,Math.max(28,w*lim(t/dur)),28,14,v.cor);return{w,h:44}}},
  chamada:{nome:'Chamada final',campos:{texto:['Texto','text','Salve este vídeo'],cor:['Cor','color','#0066FF']},
    desenha(c,v,t){const s=1+Math.max(0,Math.sin(t*5))*.04;c.scale(s,s);const w=cabe(c,v.texto,'Plus Jakarta Sans',68,760)+130;caixa(c,-w/2,-62,w,140,70,COR.marinho);caixa(c,-w/2,-75,w,140,70,v.cor);c.fillStyle=escuroOuClaro(v.cor);c.fillText(v.texto,0,-3);return{w,h:160}}}
}};

/* Trilhas lo-fi geradas aqui mesmo, sem direitos de terceiros */
const TRILHAS={
  lofi1:{nome:'Lo-fi fim de tarde',bpm:74,acordes:[[50,57,60,65,69],[43,55,59,62,65],[48,55,59,64,67],[45,55,60,64,67]]},
  lofi2:{nome:'Lo-fi madrugada',bpm:68,acordes:[[45,55,60,64,71],[41,52,57,60,64],[50,57,60,65,72],[40,50,56,59,62]]}
};
async function geraTrilha(id){
  const T=TRILHAS[id],b=60/T.bpm,dur=b*32,sr=44100,o=new OfflineAudioContext(2,Math.ceil(dur*sr),sr),lp=o.createBiquadFilter(),g=o.createGain();
  lp.type='lowpass';lp.frequency.value=2600;lp.connect(g);g.gain.value=.8;g.connect(o.destination);
  const ruido=o.createBuffer(1,sr,sr),R=ruido.getChannelData(0);for(let i=0;i<sr;i++)R[i]=sorte(i)*2-1;
  const nota=(m,t,d,v,tipo='sine')=>{t=Math.max(0,t);d=Math.min(d,dur-t);const f=440*2**((m-69)/12);for(const [k,a] of [[1,1],[2,.22],[3,.06]]){const s=o.createOscillator(),e=o.createGain();s.type=tipo;s.frequency.value=f*k;s.detune.value=(sorte(m+t)-.5)*10;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(v*a,t+.02);e.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(e);e.connect(lp);s.start(t);s.stop(t+d)}};
  const chiado=(t,d,v,fr)=>{const s=o.createBufferSource(),f=o.createBiquadFilter(),e=o.createGain();s.buffer=ruido;f.type='bandpass';f.frequency.value=fr;e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(f);f.connect(e);e.connect(g);s.start(t,sorte(t)*.5,d)};
  for(let q=0;q<32;q++){const t=q*b,A=T.acordes[(q>>2)%4];
    if(q%4===0)A.forEach((m,i)=>nota(m,t+i*.018,b*3.6,i?.075:.17));if(q%4===2)A.slice(2).forEach(m=>nota(m,t+b*.5,b*1.3,.045));
    if(q%2===0){const s=o.createOscillator(),e=o.createGain();s.frequency.setValueAtTime(120,t);s.frequency.exponentialRampToValueAtTime(42,t+.13);e.gain.setValueAtTime(.42,t);e.gain.exponentialRampToValueAtTime(.001,t+.3);s.connect(e);e.connect(g);s.start(t);s.stop(t+.32)}else chiado(t,.16,.2,1700);
    chiado(t,.05,.05,7500);chiado(t+b*.56,.04,.03,7500);if(sorte(q+T.bpm)>.55)nota(A[2+q%3]+12,t+b*.5,b*.9,.05)}
  for(let i=0;i<60;i++)chiado(sorte(i*9)*(dur-.05),.012,.035,3500);
  return o.startRendering();
}

/* EFEITOS de imagem que viram uma faixa na linha do tempo.
   desenha(c, K, t, W, H, f)  K = cópia do que já está na tela · t = segundos desde o começo do efeito · f = força de 0 a 1 */
const cheio=(c,K,W,H,s=1,x=0,y=0)=>c.drawImage(K,W/2-W*s/2+x,H/2-H*s/2+y,W*s,H*s);
const chuvisco=(c,W,H,n,f)=>{for(let i=0;i<n;i++)f(i,sorte(i),sorte(i+.37),sorte(i*3.1))};
FX.efeitos={
  tremor:{nome:'Tremor',desenha(c,K,t,W,H,f){const k=Math.floor(t*24);cheio(c,K,W,H,1+.07*f,(sorte(k)-.5)*W*.06*f,(sorte(k+9)-.5)*W*.06*f)}},
  pulso:{nome:'Pulso',desenha(c,K,t,W,H,f){cheio(c,K,W,H,1+Math.pow(1-t*2%1,3)*.16*f)}},
  rgb:{nome:'Cores separadas',desenha(c,K,t,W,H,f){const d=W*.02*f*(1+.5*Math.sin(t*9));c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalCompositeOperation='lighter';[['#f00',-d],['#0f0',0],['#00f',d]].forEach(([k,x])=>{const a=aux('RGB',K.width,K.height),q=a.getContext('2d');q.globalCompositeOperation='copy';q.drawImage(K,0,0);q.globalCompositeOperation='multiply';q.fillStyle=k;q.fillRect(0,0,a.width,a.height);q.globalCompositeOperation='source-over';c.drawImage(a,x,0,W,H)});c.globalCompositeOperation='source-over'}},
  falha:{nome:'Falha digital',desenha(c,K,t,W,H,f){const k=Math.floor(t*12);cheio(c,K,W,H);if(sorte(k)>.75-f*.5)for(let i=0;i<10;i++){const y=sorte(i+k*7),h=.01+sorte(i*3+k)*.07;c.drawImage(K,0,y*K.height,K.width,h*K.height,(sorte(i+k)-.5)*W*.3*f,y*H,W,h*H)}}},
  desfoque:{nome:'Desfoque',desenha(c,K,t,W,H,f){c.filter=borrao(c,45*f);cheio(c,K,W,H,1.04);c.filter='none'}},
  mosaico:{nome:'Mosaico',desenha(c,K,t,W,H,f){const n=Math.max(4,Math.round(W/(14+f*70))),m=Math.max(4,Math.round(n*H/W)),k=aux('MOS',n,m),q=k.getContext('2d');q.globalCompositeOperation='copy';q.drawImage(K,0,0,n,m);c.imageSmoothingEnabled=false;c.drawImage(k,0,0,W,H);c.imageSmoothingEnabled=true}},
  foco:{nome:'Foco no centro',desenha(c,K,t,W,H,f){const a=aux('FOC',K.width,K.height),q=a.getContext('2d');q.globalCompositeOperation='copy';q.filter=`blur(${14*f*K.width/W}px)`;q.drawImage(K,0,0);q.filter='none';q.globalCompositeOperation='destination-out';const g=q.createRadialGradient(a.width/2,a.height/2,a.width*.22,a.width/2,a.height/2,a.width*.6);g.addColorStop(0,'#000');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(0,0,a.width,a.height);q.globalCompositeOperation='source-over';cheio(c,K,W,H);c.drawImage(a,0,0,W,H)}},
  zoomradial:{nome:'Velocidade',desenha(c,K,t,W,H,f){cheio(c,K,W,H);for(let i=1;i<9;i++){c.globalAlpha=.22;cheio(c,K,W,H,1+i*.035*f)}c.globalAlpha=1}},
  onda:{nome:'Onda',desenha(c,K,t,W,H,f){const n=70,s=K.height/n;for(let i=0;i<n;i++)c.drawImage(K,0,i*s,K.width,s,Math.sin(i*.22+t*5)*W*.03*f-W*.03*f,i*H/n,W*(1+.06*f),H/n+1)}},
  espelho:{nome:'Espelho',desenha(c,K,t,W,H){cheio(c,K,W,H);c.save();c.translate(W,0);c.scale(-1,1);c.drawImage(K,0,0,K.width/2,K.height,0,0,W/2,H);c.restore()}},
  quatro:{nome:'Quatro telas',desenha(c,K,t,W,H){for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]])c.drawImage(K,x*W/2,y*H/2,W/2,H/2)}},
  tresfaixas:{nome:'Três faixas',desenha(c,K,t,W,H){for(let i=0;i<3;i++)c.drawImage(K,0,K.height/3,K.width,K.height/3,0,i*H/3,W,H/3)}},
  estrobo:{nome:'Luz piscando',desenha(c,K,t,W,H,f){cheio(c,K,W,H);if(t*3%1<.3){c.globalAlpha=.65*f;c.fillStyle='#fff';c.fillRect(0,0,W,H);c.globalAlpha=1}}},
  negativo:{nome:'Negativo',desenha(c,K,t,W,H,f){c.filter=`invert(${f})`;cheio(c,K,W,H);c.filter='none'}},
  filme:{nome:'Filme antigo',desenha(c,K,t,W,H,f){const k=Math.floor(t*16);c.filter=`sepia(${.7*f}) contrast(1.1)`;cheio(c,K,W,H,1.02,0,(sorte(k)-.5)*12*f);c.filter='none';c.fillStyle=`rgba(0,0,0,${sorte(k)*.12*f})`;c.fillRect(0,0,W,H);c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=2;for(let i=0;i<3;i++){const x=sorte(i+Math.floor(t*4))*W;c.beginPath();c.moveTo(x,0);c.lineTo(x+6,H);c.stroke()}c.fillStyle='rgba(0,0,0,.6)';for(let i=0;i<8;i++)c.fillRect(sorte(i+k)*W,sorte(i*2+k)*H,4+sorte(i)*7,4+sorte(i+3)*7)}},
  granulado:{nome:'Granulado',desenha(c,K,t,W,H,f){cheio(c,K,W,H);const a=aux('GRA',200,200);if(!a.ok){const q=a.getContext('2d'),d=q.createImageData(200,200);for(let i=0;i<4e4;i++){const v=sorte(i)*255;d.data.set([v,v,v,255],i*4)}q.putImageData(d,0,0);a.ok=1}const k=Math.floor(t*20);c.globalCompositeOperation='overlay';c.globalAlpha=.5*f;const s=W/1.6;for(let x=-sorte(k)*s;x<W;x+=s)for(let y=-sorte(k+5)*s;y<H;y+=s)c.drawImage(a,x,y,s,s);c.globalAlpha=1;c.globalCompositeOperation='source-over'}},
  luz:{nome:'Vazamento de luz',desenha(c,K,t,W,H,f){cheio(c,K,W,H);c.globalCompositeOperation='screen';[['255,120,20',.1,.7],['255,215,0',.9,1.1],['0,120,255',.5,.5]].forEach(([k,x,v],i)=>{const X=W*(x+.3*Math.sin(t*v+i)),Y=H*(.3+.3*Math.cos(t*v*.7+i*2)),g=c.createRadialGradient(X,Y,0,X,Y,W*.8);g.addColorStop(0,`rgba(${k},${.55*f})`);g.addColorStop(1,`rgba(${k},0)`);c.fillStyle=g;c.fillRect(0,0,W,H)});c.globalCompositeOperation='source-over'}},
  confete:{nome:'Confete',desenha(c,K,t,W,H,f){cheio(c,K,W,H);const cs=[COR.amarelo,COR.azul,COR.ciano,'#fff','#FF5A5F'];chuvisco(c,W,H,40+f*90,(i,a,b,d)=>{const y=(-.2-b*.8+t*(.45+d*.4))*H;if(y>H)return;c.save();c.translate(a*W+Math.sin(t*3+i)*W*.03,y);c.rotate(t*4*(d-.5)+i);c.scale(1,Math.cos(t*6+i));c.fillStyle=cs[i%5];c.fillRect(-W*.011,-W*.007,W*.022,W*.014);c.restore()})}},
  neve:{nome:'Neve',desenha(c,K,t,W,H,f){cheio(c,K,W,H);c.fillStyle='rgba(255,255,255,.85)';chuvisco(c,W,H,50+f*150,(i,a,b,d)=>{c.beginPath();c.arc((a+Math.sin(t+i)*.03)*W,((b+t*(.06+d*.12))%1)*H,W*(.002+d*.006),0,7);c.fill()})}},
  brilhos:{nome:'Brilhos',desenha(c,K,t,W,H,f){cheio(c,K,W,H);c.fillStyle='#FFF3B0';chuvisco(c,W,H,12+f*40,(i,a,b,d)=>{const s=Math.max(0,Math.sin(t*(2+d*3)+i*2))*W*.035*(.4+d);c.save();c.translate(a*W,b*H);c.beginPath();for(let k=0;k<8;k++){const r=k%2?s*.16:s,z=k*Math.PI/4;c.lineTo(Math.cos(z)*r,Math.sin(z)*r)}c.fill();c.restore()})}},
  chuva:{nome:'Chuva',desenha(c,K,t,W,H,f){cheio(c,K,W,H);c.strokeStyle='rgba(200,225,255,.45)';c.lineWidth=W*.002;c.beginPath();chuvisco(c,W,H,60+f*200,(i,a,b,d)=>{const y=((b+t*(1.3+d))%1)*H,x=a*W*1.1;c.moveTo(x,y);c.lineTo(x-W*.012,y+H*.035)});c.stroke()}},
  barras:{nome:'Barras de cinema',desenha(c,K,t,W,H,f){cheio(c,K,W,H);const h=H*.13*f*freia(lim(t/.5));c.fillStyle='#000';c.fillRect(0,0,W,h);c.fillRect(0,H-h,W,h)}},
  vinheta:{nome:'Bordas escuras',desenha(c,K,t,W,H,f){cheio(c,K,W,H);const g=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.hypot(W,H)*.55);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${f})`);c.fillStyle=g;c.fillRect(0,0,W,H)}}
};
/* curvas de velocidade: ritmo em pontos igualmente espaçados ao longo do trecho */
FX.curvas={montagem:{nome:'Montagem',pts:[.5,3.5,.5,3.5,.5,3.5]},heroi:{nome:'Momento do herói',pts:[1,3,.35,.35,3,1]},bala:{nome:'Bala',pts:[4,4,.3,.3,4,4]},pulo:{nome:'Salto',pts:[1,1,5,5,1,1]},entra:{nome:'Entra rápido',pts:[6,4,1,1,1]},sai:{nome:'Sai rápido',pts:[1,1,1,4,6]},propria:{nome:'Minha curva',pts:null}};
/* animação contínua de títulos e peças */
FX.lacos={nenhum:{nome:'Parado'},pulsa:{nome:'Pulsa',f(c,t){const s=1+Math.sin(t*5)*.05;c.scale(s,s)}},flutua:{nome:'Flutua',f(c,t){c.translate(0,Math.sin(t*2.4)*18)}},balanca:{nome:'Balança',f(c,t){c.rotate(Math.sin(t*3)*.06)}},treme:{nome:'Treme',f(c,t){const k=Math.floor(t*24);c.translate((sorte(k)-.5)*12,(sorte(k+7)-.5)*12)}},pisca:{nome:'Pisca',f(c,t){if(t*2%1>.6)c.globalAlpha*=.15}},gira:{nome:'Gira',f(c,t){c.rotate(t*1.6)}}};
FX.formas={nenhuma:{nome:'Sem máscara'},circulo:{nome:'Círculo',f:(c,w,h)=>c.ellipse(0,0,w/2,h/2,0,0,7)},retangulo:{nome:'Retângulo',f:(c,w,h)=>c.rect(-w/2,-h/2,w,h)},arredondado:{nome:'Cantos redondos',f:(c,w,h)=>c.roundRect(-w/2,-h/2,w,h,Math.min(w,h)*.14)},linha:{nome:'Metade',f:(c,w,h)=>c.rect(-1e4,0,2e4,1e4)},faixa:{nome:'Faixa',f:(c,w,h)=>c.rect(-1e4,-h/2,2e4,h)},coracao:{nome:'Coração',f(c,w,h){const x=w/2,y=h/2;c.moveTo(0,y);c.bezierCurveTo(-x*1.9,-y*.15,-x*.95,-y*1.55,0,-y*.45);c.bezierCurveTo(x*.95,-y*1.55,x*1.9,-y*.15,0,y)}},estrela:{nome:'Estrela',f(c,w,h){for(let i=0;i<10;i++){const r=i%2?.42:1,a=i*Math.PI/5-Math.PI/2;c.lineTo(Math.cos(a)*r*w/2,Math.sin(a)*r*h/2)}c.closePath()}}};
FX.mistura={'source-over':'Normal',multiply:'Multiplicar',screen:'Clarear (tela)',overlay:'Sobrepor','soft-light':'Luz suave','hard-light':'Luz forte',darken:'Escurecer',lighten:'Só o mais claro','color-dodge':'Subexposição de cor','color-burn':'Superexposição de cor',difference:'Diferença',luminosity:'Luminosidade',color:'Cor',hue:'Matiz',lighter:'Somar'};
FX.pecas.emoji={nome:'Emoji',campos:{texto:['Emoji (Windows: tecla Windows + ponto)','text','🔥']},desenha(c,v){c.font='300px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(v.texto,0,18);return{w:c.measureText(v.texto).width,h:330}}};
FX.pecas.balao={nome:'Balão de fala',campos:{texto:['Texto','text','Sério isso?'],cor:['Cor','color','#FFFFFF']},desenha(c,v){const w=cabe(c,v.texto,'Plus Jakarta Sans',66,740)+110;c.beginPath();c.roundRect(-w/2,-80,w,160,70);c.moveTo(-w/4,70);c.lineTo(-w/4-30,135);c.lineTo(-w/4+60,75);c.fillStyle=v.cor;c.fill();c.fillStyle=escuroOuClaro(v.cor);c.fillText(v.texto,0,3);return{w,h:270}}};
FX.pecas.lista={nome:'Lista que aparece',campos:{titulo:['Título','text','Leve com você'],itens:['Itens, separados por ;','text','Primeiro item; Segundo item; Terceiro item'],cor:['Cor','color','#FFD700']},desenha(c,v,t){const L=v.itens.split(';').map(s=>s.trim()).filter(Boolean),h=170+L.length*92;caixa(c,-440,-h/2,880,h,44,COR.marinho);cabe(c,v.titulo,'Plus Jakarta Sans',62,780);c.fillStyle=v.cor;c.fillText(v.titulo,0,-h/2+75);L.forEach((s,i)=>{const p=freia(lim((t-.4-i*.45)/.35));if(!p)return;const y=-h/2+175+i*92;c.globalAlpha=p;caixa(c,-390,y-20,40,40,10,v.cor);cabe(c,s,'Plus Jakarta Sans',48,680);c.textAlign='left';c.fillStyle='#fff';c.fillText(s,-325+(1-p)*60,y)});return{w:880,h}}};
FX.pecas.relogio={nome:'Contagem regressiva',campos:{de:['Começa em','number',5],cor:['Cor','color','#FFD700']},desenha(c,v,t){const r=Math.max(0,(+v.de||5)-t),n=Math.ceil(r);caixa(c,-170,-170,340,340,170,COR.marinho);c.lineWidth=26;c.lineCap='round';c.strokeStyle=v.cor;c.beginPath();c.arc(0,0,140,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(.001,r%1||(n?1:.001)));c.stroke();usaFonte(c,'Plus Jakarta Sans',170);c.fillStyle='#fff';c.fillText(n,0,8);return{w:340,h:340}}};
FX.titulos.degrade={nome:'Degradê',fonte:'Montserrat',cor:'#00CFFF',desenha(c,ls,o){const h=o.px*1.15;ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h,g=c.createLinearGradient(0,y-o.px/2,0,y+o.px/2);g.addColorStop(0,'#fff');g.addColorStop(1,o.cor);c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=o.px*.2*c.getTransform().a;c.fillStyle=g;c.fillText(l,0,y);c.shadowBlur=0});return{w:o.w,h:h*ls.length}}};
FX.titulos.vazado={nome:'Só o contorno',fonte:'Montserrat',cor:'#FFFFFF',desenha(c,ls,o){const h=o.px*1.15;c.lineJoin='round';c.lineWidth=o.px*.06;c.strokeStyle=o.cor;ls.forEach((l,i)=>c.strokeText(l,0,(i-(ls.length-1)/2)*h));return{w:o.w,h:h*ls.length}}};
FX.titulos.jornal={nome:'Recorte',fonte:'Oswald',cor:'#FFFFFF',desenha(c,ls,o){const h=o.px*1.42;ls.forEach((l,i)=>{const y=(i-(ls.length-1)/2)*h;c.save();c.rotate(i%2?.02:-.025);caixa(c,-o.ws[i]/2-o.px*.3,y-h*.46,o.ws[i]+o.px*.6,h*.92,3,o.cor);c.fillStyle=escuroOuClaro(o.cor);c.fillText(l,0,y+o.px*.02);c.restore()});return{w:o.w+o.px*.6,h:h*ls.length}}};
FX.legendas.neon={nome:'Neon',fonte:'Oswald',cor:'#FFFFFF',ativa:'#00CFFF',contorno:'#0A3FA8'};
FX.legendas.papel={nome:'Papel',fonte:'Plus Jakarta Sans',cor:'#0A1628',ativa:'#0057D9',fundo:'#FFFFFF'};
FX.legendas.maquina={nome:'Palavra por palavra',fonte:'Montserrat',cor:'#FFFFFF',contorno:'#0A1628',revela:true,maiusculas:true};
