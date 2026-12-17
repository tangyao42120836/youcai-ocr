function classifyBase(name){
 if(/纸巾|洗衣液|洗洁精|垃圾袋|牙膏/.test(name))return '非食材';
 if(/牛排脆|薯片|饼干|糖果|巧克力|肉干/.test(name))return '零食';
 if(/果汁|混合汁|浆果汁|NFC|牛奶|酸奶|燕麦奶|豆奶|咖啡|茶饮|气泡水|椰子水/.test(name))return '饮品';
 if(/汤底|火锅底料|关东煮风|调味料|酱油|蚝油|食用油|醋|料酒/.test(name))return '调味品';
 if(/豆腐|豆干|腐竹|鸡蛋|鸭蛋|鸡胸|鸡翅|羊肉|虾|鱼|蟹|牛肉|牛排|鸡肉|鸡腿|猪肉/.test(name))return '蛋白质';
 if(/餐包|面包|面条|乌冬面|拉面|挂面|米线|粉丝|意面|大米|馒头|吐司|燕麦|面粉/.test(name))return '主食';
 if(/黑提|葡萄|苹果|香蕉|橙|黑莓|蓝莓|草莓/.test(name))return '水果';
 if(/大蒜|香葱|生姜/.test(name))return '调味品';
 if(/娃娃菜|白菜|生菜|菠菜|油麦菜|莴笋|南瓜|茄子|花菜|西兰花|毛豆|豌豆|四季豆|香菇|口蘑|杏鲍菇|蘑菇|土豆|菜心|西葫芦|芦笋|荷兰豆/.test(name))return '蔬菜';
 return '待确认';
}
function parseLegacy(raw){
 const source=/盒马鲜生|盒马\s/.test(raw)?'盒马':/极速达|申请售后/.test(raw)?'山姆':'未知';
 const items=[];let current=null,pending=null;
 const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 for(let i=0;i<lines.length;i++){
 let l=lines[i];
 if(/^(交易流水号|下单时间|期望配送时间|收起[（(]共|打包费|配送费)/.test(l))break;
 if(/不支持7天|支持7天无理由|实付|生产日期|退款|品先试|小贴士|申请售后|客服|订单详情|订单已送达|盒马鲜生/.test(l))continue;
 const q=l.match(/^[xX×]\s*(\d+)$/);if(q){if(pending&&(!current||current.quantity!==null)){current={name:pending,spec:"",quantity:null,category:classify(pending),source,original:pending};items.push(current);pending=null;}if(current)current.quantity=+q[1];pending=null;continue;}
 if(/^[·¥￥]|^\d+(?:[.:]\d+)?$/.test(l))continue;
 const original=l;
 l=l.replace(/^[（(]?\s*极速达\s*/,'').replace(/^折\s*/,'').replace(/^抗\s+/,'').replace(/^盒马\s*/,'').replace(/約/g,'约').replace(/鮮週味/g,'鲜调味');
 if(/\d$/.test(l)&&/^\d+(?:kg|g|ml|L)$/i.test(lines[i+1]||''))l+=lines[++i];
 const m=l.match(/(约?\s*\d+(?:\.\d+)?\s*(?:kg|g|ml|L|千克|克|斤|毫升|升|片|枚|抽|卷|袋|盒)(?:[（(][^）)]+[）)])?(?:\s*[×xX*]\s*\d+)?)/i);
 if(!m){if(l.length>=2&&!/^(极速达|折|鮮去腥配菜|支持|订单|支付|配送|交易|评价|再次购买|删除|批量售后)/.test(l))pending=l;continue;}
 const name=l.slice(0,m.index).trim()||pending;if(!name)continue;pending=null;
 const category=classify(name);
 current={name,spec:m[0].trim(),quantity:null,category,source,original};items.push(current);
 }
 return {items,refund:/退款申请已成功/.test(raw)};
}
const categoryMemoryKey='yc-ocr-exp-category-memory-v1';
function categoryKey(name){return name.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[.…]+$/g,'');}
function readCategoryMemory(){try{return JSON.parse(localStorage.getItem(categoryMemoryKey)||'{}')||{}}catch{return {}}}
function classify(name){const k=categoryKey(name),m=readCategoryMemory();return Object.prototype.hasOwnProperty.call(m,k)?m[k]:classifyBase(name)}
function rememberCategory(name,category){if(!name||category==='待确认')return;try{const m=readCategoryMemory();Object.defineProperty(m,categoryKey(name),{value:category,enumerable:true,configurable:true,writable:true});localStorage.setItem(categoryMemoryKey,JSON.stringify(m))}catch{}}
function parseHemaDetail(raw){
 const lines=raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),items=[];
 const start=lines.findIndex(s=>/^盒马鲜生/.test(s));
 const specLine=/^规格\s*[:：•·]?\s*/;
 const noise=/^(?:单价|生产日期|品质保证|支持|不支持|申请退款|加购[物]?车|加购物车|更多$|打赏骑手|批量退款|再来一单|签收|收货|[·¥￥]|\d+(?:\.\d+)?(?:包|盒|份|袋|件|瓶|个)?$)/;
 const specRe=/(约?\s*\d+(?:\.\d+)?\s*(?:kg|g|ml|L|千克|克|斤|毫升|升)(?:\s*[×xX*]\s*\d+)?)/i;
 let candidates=[];
 for(const line of lines.slice(start+1)){
  if(specLine.test(line)){
   const title=candidates.pop();candidates=[];if(!title)continue;
   const inline=title.match(specRe),value=line.replace(specLine,'');
   const valid=value.match(specRe);const uncertain=!valid&&!inline;
   const name=(inline?title.slice(0,inline.index):title).trim().replace(/[.…]+$/,'…');
   if(!name)continue;
   items.push({name,spec:inline?inline[0].trim():valid?valid[0].trim():value,quantity:null,category:classify(name),source:'盒马',original:title,...(uncertain?{specUncertain:true}:{})});
  }else if(!noise.test(line)){candidates.push(line)}
 }
 return {items,refund:/退款申请已成功/.test(raw)};
}
function parse(raw){if(/盒马鲜生/.test(raw)&&/交易完成|签收方式|单价\s*[:：]/.test(raw)&&/^规格/m.test(raw))return parseHemaDetail(raw);return parseLegacy(raw)}
