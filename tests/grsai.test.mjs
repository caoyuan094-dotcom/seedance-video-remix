import test from 'node:test';import assert from 'node:assert/strict';import {videoPayload,upstream} from '../lib/grsai-core.mjs';
const input={model:'minimax-h3',prompt:'产品展示',ratio:'9:16',resolution:'480p',duration:10,images:['data:image/png;base64,YQ==']};
test('H3 映射画幅并使用异步协议',()=>{const p=videoPayload(input);assert.equal(p.aspectRatio,'portrait');assert.equal(p.replyType,'async');assert.equal(p.images.length,1)});
test('拒绝 H3 不支持的参数',()=>{for(const patch of [{ratio:'1:1'},{resolution:'720p'},{resolution:'1080p',duration:15},{duration:0},{images:[]}])assert.throws(()=>videoPayload({...input,...patch}))});
test('Wan 保留画幅，允许30秒',()=>{const p=videoPayload({...input,model:'wan-3.0',ratio:'1:1',resolution:'720p',duration:30});assert.equal(p.duration,30);assert.equal(p.aspectRatio,'1:1')});
test('无密钥不发送网络请求',async()=>{let calls=0;await assert.rejects(()=>upstream({key:''},'/v1/api/generate',{},async()=>{calls++}),/API Key/);assert.equal(calls,0)});
test('请求头、方法和查询协议',async()=>{let actual;await upstream({key:'dummy',base:'https://grsaiapi.com'},'/v1/api/result?id=test',undefined,async(url,options)=>{actual={url,options};return {ok:true,json:async()=>({status:'running'})}});assert.equal(actual.options.method,'GET');assert.equal(actual.options.headers.Authorization,'Bearer dummy');assert.equal(actual.url,'https://grsaiapi.com/v1/api/result?id=test')});
test('错误信息隐藏密钥',async()=>{await assert.rejects(()=>upstream({key:'secret',base:'https://grsaiapi.com'},'/test',{},async()=>({ok:false,status:401,json:async()=>({error:'invalid secret'})})),e=>!e.message.includes('secret'))});
