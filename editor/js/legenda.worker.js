/* Transcreve a fala dentro do computador. O modelo é baixado uma vez e fica guardado no navegador */
let pipe=null,qual='';
const LIB='https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.1';
async function carrega(gpu){
  const nome=gpu?'onnx-community/whisper-small_timestamped':'onnx-community/whisper-base_timestamped';if(pipe&&qual===nome)return;
  const {pipeline,env}=await import(LIB);env.allowLocalModels=false;const arq={};
  pipe=await pipeline('automatic-speech-recognition',nome,{device:gpu?'webgpu':'wasm',dtype:gpu?{encoder_model:'fp32',decoder_model_merged:'q4'}:'q8',
    progress_callback:p=>{if(p.status==='progress'&&p.total){arq[p.file]=[p.loaded,p.total];let a=0,b=0;for(const [x,y] of Object.values(arq)){a+=x;b+=y}postMessage({fase:'baixa',feito:a,total:b})}}});qual=nome}
onmessage=async({data:{trechos,gpu}})=>{
  const roda=async g=>{await carrega(g);const palavras=[];
    for(let i=0;i<trechos.length;i++){postMessage({fase:'ouve',feito:i,total:trechos.length});/* meio segundo de silêncio antes, para não perder a primeira palavra */const F=.5,{ini,som}=trechos[i],dur=som.length/16000,cheio=new Float32Array(som.length+F*16000);cheio.set(som,F*16000);const r=await pipe(cheio,{language:'portuguese',task:'transcribe',return_timestamps:'word'});
      for(const c of r.chunks||[]){const w=c.text.trim();if(!w)continue;const a=Math.max(0,Math.min(dur,(c.timestamp[0]??0)-F)),b=Math.max(a+.05,Math.min(dur,c.timestamp[1]==null?a+.3:c.timestamp[1]-F)),u=palavras[palavras.length-1];if(u&&!/^\s/.test(c.text)&&ini+a-u.b<.05&&!/[.,!?;:]$/.test(u.w)){u.w+=w;u.b=ini+b}else palavras.push({w,a:ini+a,b:ini+b})}}
    postMessage({fase:'pronto',palavras,modelo:qual})};
  try{if(gpu){try{await roda(true);return}catch(e){console.warn('placa de vídeo',e);pipe=null;postMessage({fase:'troca'})}}await roda(false)}catch(e){postMessage({fase:'erro',msg:String(e?.message||e)})}};
