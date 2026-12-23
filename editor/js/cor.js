/* Cor, nitidez, pele, HSL, curvas, LUT, chroma key e recorte de pessoa: tudo num passo só, na placa de vídeo */
const COR0={bri:0,con:0,sat:0,temp:0,tint:0,hi:0,sh:0,nit:0,pele:0,fade:0};
const MATIZES=[['Vermelho',0],['Laranja',30],['Amarelo',60],['Verde',120],['Ciano',180],['Azul',220],['Roxo',275],['Rosa',320]];
const luts=new Map();
function leCube(txt){let n=0;const v=[];for(const l of txt.split('\n')){const s=l.trim();if(/^LUT_3D_SIZE/i.test(s))n=+s.split(/\s+/)[1];else if(/^[-\d.]/.test(s)){const p=s.split(/\s+/).map(Number);if(p.length>=3)v.push(p[0],p[1],p[2])}}if(!n||v.length<n*n*n*3)throw new Error('Esse arquivo não parece um LUT .cube 3D.');
  const d=new Uint8Array(n*n*n*4);for(let b=0;b<n;b++)for(let g=0;g<n;g++)for(let r=0;r<n;r++){const i=(b*n*n+g*n+r)*3,o=(g*n*n+b*n+r)*4;for(let k=0;k<3;k++)d[o+k]=Math.max(0,Math.min(255,v[i+k]*255));d[o+3]=255}return{n,d}}
const curvaY=(ps,x)=>{const n=ps.length;if(x<=ps[0][0])return ps[0][1];if(x>=ps[n-1][0])return ps[n-1][1];let i=0;while(ps[i+1][0]<x)i++;const m=j=>j<=0||j>=n-1?(ps[Math.min(n-1,j+1)][1]-ps[Math.max(0,j-1)][1])/((ps[Math.min(n-1,j+1)][0]-ps[Math.max(0,j-1)][0])||1):(ps[j+1][1]-ps[j-1][1])/(ps[j+1][0]-ps[j-1][0]);
  const [x0,y0]=ps[i],[x1,y1]=ps[i+1],h=x1-x0,t=(x-x0)/h,a=t*t*t,b=t*t;return lim((2*a-3*b+1)*y0+(a-2*b+t)*h*m(i)+(-2*a+3*b)*y1+(a-b)*h*m(i+1))};
const temCor=o=>o.cor&&(Object.keys(COR0).some(k=>o.cor[k])||o.cor.hsl||o.cor.curva||o.cor.rodas||o.cor.lut);
const precisaGPU=(o,mk)=>!!(o.chroma||mk||temCor(o));
let glx,limiteGPU=1920;
function gpu(I,w,h,o,mk){
  if(!glx){const k=document.createElement('canvas'),g=k.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true});if(!g)return I;
    const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))console.error(g.getShaderInfoLog(x));return x},p=g.createProgram();
    g.attachShader(p,sh(g.VERTEX_SHADER,'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
    g.attachShader(p,sh(g.FRAGMENT_SHADER,`precision highp float;varying vec2 v;uniform sampler2D s,mk,cv,lt;uniform vec3 kc,ws,wm,wl;uniform float ka,kb,bri,con,sat,temp,tint,hi,shd,nit,pele,fade,ln,lf;uniform bool uk,um,ucv,uh,uw;uniform vec2 px;uniform vec4 hs[8];
vec2 cc(vec3 c){return vec2(-.169*c.r-.331*c.g+.5*c.b,.5*c.r-.419*c.g-.081*c.b);}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 h2(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-6)),d/(q.x+1e-6),q.x);}
vec3 r2(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.);return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);}
void main(){vec4 t=texture2D(s,v);vec3 c=t.rgb;float al=t.a;
if(uk){float d=distance(cc(c),cc(kc));al*=smoothstep(ka,ka+kb+.001,d);float f=smoothstep(ka+kb,ka+kb+.25,d);if(kc.g>kc.r&&kc.g>kc.b)c.g=min(c.g,mix(max(c.r,c.b),c.g,f));else if(kc.b>kc.r)c.b=min(c.b,mix(max(c.r,c.g),c.b,f));}
if(um)al*=smoothstep(.35,.75,texture2D(mk,v).a);
if(pele>0.){vec2 q=cc(c);float m=smoothstep(.16,.03,distance(q,vec2(-.075,.105)))*smoothstep(.12,.3,lum(c));vec3 a=c;float w=1.;for(int i=0;i<16;i++){float an=float(i)*2.399,r=1.5+float(i)*.55;vec3 n=texture2D(s,v+vec2(cos(an),sin(an))*r*px*1.6).rgb;float k=exp(-dot(n-c,n-c)*90.);a+=n*k;w+=k;}c=mix(c,a/w,m*pele);}
if(nit!=0.){vec3 a=(texture2D(s,v+vec2(px.x,0.)).rgb+texture2D(s,v-vec2(px.x,0.)).rgb+texture2D(s,v+vec2(0.,px.y)).rgb+texture2D(s,v-vec2(0.,px.y)).rgb)*.25;c+=(t.rgb-a)*nit*2.2;}
c.r+=temp*.12;c.b-=temp*.12;c.g-=tint*.09;c.r+=tint*.03;c.b+=tint*.03;c*=pow(2.,bri*1.2);c=(c-.5)*(1.+con*.8)+.5;c=clamp(c,0.,1.);
float L=lum(c);c+=shd*.32*(1.-smoothstep(0.,.55,L))*(.25+L*1.6);c+=hi*.32*smoothstep(.45,1.,L);if(uw){c+=(ws-.5)*.55*(1.-L)*(1.-L)+(wm-.5)*1.6*L*(1.-L)+(wl-.5)*.55*L*L;}c=clamp(c,0.,1.);
c=mix(vec3(lum(c)),c,1.+sat);c=clamp(c,0.,1.);
if(uh){vec3 h=h2(c);float dh=0.,ds=0.,dl=0.;for(int i=0;i<8;i++){float d=abs(h.x*360.-hs[i].w);d=min(d,360.-d);float k=max(0.,1.-d/42.)*smoothstep(.04,.2,h.y);dh+=hs[i].x*k;ds+=hs[i].y*k;dl+=hs[i].z*k;}h.x=fract(h.x+dh*.12);h.y=clamp(h.y*(1.+ds),0.,1.);h.z=clamp(h.z*(1.+dl*.6),0.,1.);c=r2(h);}
if(ucv)c=vec3(texture2D(cv,vec2((c.r*255.+.5)/256.,.5)).r,texture2D(cv,vec2((c.g*255.+.5)/256.,.5)).g,texture2D(cv,vec2((c.b*255.+.5)/256.,.5)).b);
if(ln>0.){float b=c.b*(ln-1.),b0=floor(b),b1=min(b0+1.,ln-1.);vec2 u=vec2((c.r*(ln-1.)+.5)/(ln*ln),(c.g*(ln-1.)+.5)/ln);vec3 l=mix(texture2D(lt,u+vec2(b0/ln,0.)).rgb,texture2D(lt,u+vec2(b1/ln,0.)).rgb,b-b0);c=mix(c,l,lf);}
c=mix(c,c*.78+.13,fade);gl_FragColor=vec4(clamp(c,0.,1.)*al,al);}`));
    g.bindAttribLocation(p,0,'a');g.linkProgram(p);g.useProgram(p);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
    const tx=[0,1,2,3].map(n=>{const t=g.createTexture();g.activeTexture(g.TEXTURE0+n);g.bindTexture(g.TEXTURE_2D,t);for(const [x,y] of [[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,x,y);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));return t});
    const us={};const u=n=>us[n]===undefined?(us[n]=g.getUniformLocation(p,n)):us[n];['s','mk','cv','lt'].forEach((n,i)=>g.uniform1i(u(n),i));glx={g,k,u,cv:'',lt:''}}
  const {g,k,u}=glx,r=Math.min(1,limiteGPU/Math.max(w,h)),W=Math.max(1,Math.round(w*r)),H=Math.max(1,Math.round(h*r));if(k.width!==W||k.height!==H){k.width=W;k.height=H}g.viewport(0,0,W,H);
  g.activeTexture(g.TEXTURE0);try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,I)}catch{return I}
  g.uniform1i(u('um'),mk?1:0);if(mk){g.activeTexture(g.TEXTURE1);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,mk)}
  const hex=s=>{const n=parseInt((s||'#808080').slice(1),16);return[(n>>16)/255,(n>>8&255)/255,(n&255)/255]},c=o.cor||COR0,f=(n,x)=>g.uniform1f(u(n),x||0);
  g.uniform1i(u('uk'),o.chroma?1:0);if(o.chroma){g.uniform3f(u('kc'),...hex(o.verde));f('ka',o.tol);f('kb',o.suav)}
  for(const [n,q] of [['bri','bri'],['con','con'],['sat','sat'],['temp','temp'],['tint','tint'],['hi','hi'],['shd','sh'],['nit','nit'],['pele','pele'],['fade','fade']])f(n,c[q]);g.uniform2f(u('px'),1/W,1/H);
  g.uniform1i(u('uw'),c.rodas?1:0);if(c.rodas){g.uniform3f(u('ws'),...hex(c.rodas.s));g.uniform3f(u('wm'),...hex(c.rodas.m));g.uniform3f(u('wl'),...hex(c.rodas.l))}
  g.uniform1i(u('uh'),c.hsl?1:0);if(c.hsl)g.uniform4fv(u('hs[0]'),new Float32Array(MATIZES.flatMap(([,m],i)=>[...(c.hsl[i]||[0,0,0]),m])));
  g.uniform1i(u('ucv'),c.curva?1:0);if(c.curva){const s=JSON.stringify(c.curva);if(s!==glx.cv){glx.cv=s;const d=new Uint8Array(1024),id=[[0,0],[1,1]],q=c.curva;for(let i=0;i<256;i++){const m=curvaY(q.m||id,i/255);['r','g','b'].forEach((n,j)=>d[i*4+j]=curvaY(q[n]||id,m)*255);d[i*4+3]=255}g.activeTexture(g.TEXTURE2);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,1,0,g.RGBA,g.UNSIGNED_BYTE,d)}}
  const l=c.lut&&luts.get(c.lut);f('ln',l?l.n:0);f('lf',c.lutf??1);if(l&&glx.lt!==c.lut){glx.lt=c.lut;g.activeTexture(g.TEXTURE3);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,l.n*l.n,l.n,0,g.RGBA,g.UNSIGNED_BYTE,l.d)}
  g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.drawArrays(g.TRIANGLE_STRIP,0,4);return k}
