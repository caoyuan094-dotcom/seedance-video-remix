export function referenceBudget(products,frames=[]){
 if(!Array.isArray(products)||products.length<1||products.length>7)throw Error('请上传1–7张产品图片');
 const available=9-products.length,source=Array.isArray(frames)?frames:[];
 const count=Math.min(available,source.length);
 const selected=count<2?source.slice(0,count):Array.from({length:count},(_,i)=>source[Math.round(i*(source.length-1)/(count-1))]);
 return {referenceFrames:selected,allImages:[...selected,...products]};
}
