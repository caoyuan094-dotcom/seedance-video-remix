// Normalize provider JSON without silently throwing away structured shot plans.
export function parsePromptResponse(raw,count){
 const text=raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```\s*$/,'');
 let parsed;try{parsed=JSON.parse(text)}catch{const a=text.indexOf('{'),z=text.lastIndexOf('}');if(a<0||z<=a)throw Error('模型未返回可解析 JSON');parsed=JSON.parse(text.slice(a,z+1))}
 const labels={title:'方案',reference:'参考依据',reference_basis:'参考依据',referenceBasis:'参考依据',prompt:'提示词',video_prompt:'视频提示词',videoPrompt:'视频提示词',content:'内容',text:'内容',shots:'分镜',scenes:'场景',duration:'时长',time:'时间',camera:'镜头',action:'动作',lighting:'光线',audio:'声音',negative_prompt:'负面约束'};
 function render(v,depth=0){if(depth>12)return '';if(typeof v==='string')return v.trim();if(typeof v==='number')return String(v);if(Array.isArray(v))return v.map(x=>render(x,depth+1)).filter(Boolean).join('\n');if(v&&typeof v==='object')return Object.entries(v).filter(([k])=>!['id','index','number'].includes(k)).map(([k,x])=>{const content=render(x,depth+1);return content?`${labels[k]||k}：${content}`:''}).filter(Boolean).join('\n');return ''}
 let values=Array.isArray(parsed)?parsed:parsed?.prompts||parsed?.data?.prompts||parsed?.result?.prompts||parsed?.ideas||parsed?.variants||parsed?.scripts;
 if(values&&!Array.isArray(values)&&typeof values==='object')values=Object.values(values);
 if(!Array.isArray(values))throw Error('模型返回缺少方案列表');
 const result=values.map(v=>v&&typeof v==='object'&&v['视频总览']&&Array.isArray(v['镜头拆解'])&&typeof v['全局Prompt']==='string'?JSON.stringify(v):render(v)).filter(Boolean);
 if(result.length!==count)throw Error(`有效方案 ${result.length} 条，要求 ${count} 条`);
 return result;
}
