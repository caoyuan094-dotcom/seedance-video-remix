export const models={
 'minimax-h3':{label:'MiniMax H3',rates:{'480p':.05,'768p':.07,'1080p':.15},ratios:['9:16','16:9'],max:15},
 'wan-3.0':{label:'Wan-3.0',rates:{'480p':.135,'720p':.27,'1080p':.54},ratios:['9:16','16:9','1:1'],max:30}
};
export function videoPayload(b){
 const m=models[b.model];if(!m)throw Error('请选择已支持的视频模型');
 if(!m.ratios.includes(b.ratio)||!Object.hasOwn(m.rates,b.resolution))throw Error('模型不支持该画幅或分辨率');
 const duration=Number(b.duration);if(!Number.isInteger(duration)||duration<(b.model==='wan-3.0'?2:1)||duration>m.max||(b.model==='minimax-h3'&&b.resolution==='1080p'&&duration>10))throw Error('视频时长超出模型限制');
 if(typeof b.prompt!=='string'||!b.prompt.trim()||b.prompt.length>30000)throw Error('提示词不能为空或超过 30000 字');
 const images=validateImages(b.images,7);
 return {model:b.model,prompt:b.prompt,images,resolution:b.resolution,duration,aspectRatio:b.model==='minimax-h3'?(b.ratio==='9:16'?'portrait':'landscape'):b.ratio,replyType:'async',...(b.model==='minimax-h3'?{promptSkill:false}:{})};
}
export function validateImages(images,max=12){if(!Array.isArray(images)||!images.length||images.length>max||images.some(x=>typeof x!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)||x.length>8*1024*1024))throw Error('请提供有效的 PNG/JPEG/WebP 图片');return images}
export async function upstream(config,route,body,fetcher=fetch){
 if(!config.key){const e=Error('请先在连接设置中保存 GrsAI API Key');e.status=428;throw e}
 let response;try{response=await fetcher(config.base+route,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${config.key}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(50000)})}catch{throw Error('GrsAI 网络超时或连接失败；提交结果可能未知，请勿盲目重复提交')}
 let data;try{data=await response.json()}catch{throw Error('GrsAI 返回了非 JSON 响应')}
 if(!response.ok||data.error){const e=Error(`GrsAI 请求失败（${response.status}）：${String(data.error?.message||data.error||data.message||'未知错误').replaceAll(config.key,'[已隐藏]').slice(0,400)}`);e.status=502;throw e}return data;
}
