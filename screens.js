const picker=document.getElementById('screens');
let worker,loader;
function loadRuntime(){
  if(window.Tesseract)return Promise.resolve();
  if(!loader)loader=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src='./vendor/tess.js';tag.onload=resolve;
    tag.onerror=()=>{loader=null;tag.remove();reject(Error('OCR 组件加载失败'))};
    document.head.append(tag);
  });
  return loader;
}
picker.onchange=async()=>{
  const files=Array.from(picker.files);picker.value='';
  if(!files.length)return;
  const progress=$('ocrProgress'),status=$('ocrStatus'),texts=[],found=[],failed=[];
  const locked=[...document.querySelectorAll('main button,main input,main textarea')].map(node=>[node,node.disabled]);
  locked.forEach(([node])=>node.disabled=true);progress.hidden=false;
  try{
    status.textContent='正在加载中文识别模型…';await loadRuntime();
    if(!worker){
      const root=new URL('./vendor/',location.href).href;
      worker=await Tesseract.createWorker('chi_sim+eng',1,{workerPath:root+'worker.js',corePath:root,langPath:root,cachePath:'yc-ocr-exp',logger:m=>{
        if(m.status==='recognizing text')progress.value=m.progress;
      }});
      await worker.setParameters({tessedit_pageseg_mode:'3'});
    }
    for(const [index,file] of files.entries()){
      status.textContent='正在识别 '+(index+1)+' / '+files.length;progress.value=0;
      try{
        const {data}=await worker.recognize(file);
        texts.push(data.text);
        const result=parseOrderText(data.text);
        found.push(...result.items);
        if(!result.items.length)failed.push(file.name);
      }catch{failed.push(file.name)}
    }
    $('raw').value=[$('raw').value,...texts].filter(Boolean).join('\n\n');
    draft.push(...found.map(x=>({...x,on:!['非食材','待确认'].includes(x.category)})));
    if(/退款申请已成功/.test($('raw').value))$('refund').textContent='订单存在退款，请确认实际收到的食材。';
    status.textContent='识别到 '+found.length+' 项商品。'+(failed.length?'请核对：'+failed.join('、')+'；可补充商品或使用快捷指令。':'请核对后添加。');
    if(!found.length)$('fallback').open=true;
  }catch(e){status.textContent='识别失败：'+e.message+'。可使用下方快捷指令入口。'}
  finally{progress.hidden=true;locked.forEach(([node,disabled])=>node.disabled=disabled);renderDraft()}
};
