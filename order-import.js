// Normalize layout whitespace while preserving spaces between Latin words.
function cleanOrderLine(line) {
  return line.normalize('NFKC').trim()
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1')
    .replace(/([【(])\s+|\s+([】)])/g,'$1$2').replace(/([】)])\s+(?=[\u3400-\u9fff])/g,'$1')

    .replace(/\s*\.{2,}/g,'…')
    .replace(/\s*([/:*×])\s*/g,'$1').replace(/(\d)\s+(?=kg|g|ml|L)/gi,'$1')
    .replace(/(\d)\s+(?=包|盒|袋|份|颗)/g,'$1');
}
function parseOrderText(raw) {
  const lines=raw.split(/\r?\n/).map(cleanOrderLine).filter(Boolean);
  const heading=/^[^:]{0,3}规格[:·•]?/;
  const detail=lines.some(s=>heading.test(s)) && lines.some(s=>/单价|盒马鲜生|加购物车/.test(s));
  if(detail) {
    const list=[];
    let title='', priced=false;
    for(const line of lines) {
      if(heading.test(line)){
        if(!title)continue;
        const value=line.replace(heading,'').trim();
        const spec=value.match(/^(约?\s*\d+(?:\.\d+)?\s*(?:kg|ml|g|L|克|千克|毫升|升|斤)(?:\s*[*×x]\s*\d+)?(?:\/(?:包|盒|瓶|份|袋|件))?)(?=$|\s)/i);
        const quantity=value.match(/\s(\d+)\s*(包|盒|瓶|份|袋|件)$/);
        const name=title.replace(/\s*\d+(?:\.\d+)?\s*(?:kg|ml|g|L)(?:\s*[*×x]\s*\d+)?\s*$/i,'').trim().replace(/([\u3400-\u9fff])\s+(?=\d)/g,'$1').replace(/(\d)\s+(?=[\u3400-\u9fff])/g,'$1')||title;
        list.push({name,category:classify(name),source:'盒马',original:title,spec:spec?.[1]||'',specUncertain:!spec,quantity:quantity?Number(quantity[1]):null,unit:quantity?.[2]||''});
        title='';priced=false;continue;
      }
      if(/单价|生产日期|日期|品质保证|退款|购物车|订单|签收|收货|客服|打赏|再来一单|^盒马鲜生|^更多$/.test(line))continue;
      const price=line.match(/\s+[¥￥Yv]\s*\d+(?:\.\d+)?\s*$/);
      if(price){
        if(priced && title)list.push({name:title,spec:'',specUncertain:true,category:classify(title),quantity:null,source:'盒马',original:title});
        title=line.slice(0,price.index).trim();priced=true}
      else if(!priced && /[\u3400-\u9fff]{2}/.test(line) && (!title || classify(line)!=='待确认'))title=line;
    }
    if(priced && title)list.push({name:title,spec:'',specUncertain:true,category:classify(title),quantity:null,source:'盒马',original:title});
    if(list.length)return {items:list,refund:/退款申请已成功/.test(raw)};
  }
  const parsed=parse(lines.join('\n'));
  for(const item of parsed.items) if(!item.spec)item.specUncertain=true;
  // A standalone product title can survive even when its following size did not.
  for(const [index,line] of lines.entries()){
    if(classify(line)==='待确认'||/小贴士|生产日期|签收|收货|客服|交易流水号|支持7天/.test(line))continue;
    const name=line.replace(/^[（(]?极速达\s*/,'').replace(/^折/,'').trim();
    if(!name || parsed.items.some(x=>line.includes(x.name)||x.name.includes(name)))continue;
    if(!/^(?:[¥￥·]|申请售后|[xX×]\s*\d)/.test(lines[index+1]||''))continue;
    parsed.items.push({name,spec:'',specUncertain:true,quantity:null,category:classify(name),original:line,source:/申请售后|极速达/.test(raw)?'山姆':'未知'});
  }
  return parsed;
}
