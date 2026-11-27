import {test} from 'node:test';import assert from 'node:assert/strict';import {parsePromptResponse as parse} from '../lib/prompt-parser.mjs';
test('string array',()=>assert.deepEqual(parse('{"prompts":["one","two"]}',2),['one','two']));
test('structured prompts are preserved instead of returning zero',()=>{const p=parse(JSON.stringify({prompts:[{title:'方案1',reference_basis:'开场特写',video_prompt:{shots:[{time:'0-2',action:'展示产品'}]}}]}),1);assert.match(p[0],/开场特写/);assert.match(p[0],/展示产品/)});
test('fenced and wrapped JSON',()=>assert.equal(parse('说明：```json\n{"data":{"prompts":[{"content":"产品展示"}]}}\n```',1)[0],'内容：产品展示'));
test('missing count is not invented',()=>assert.throws(()=>parse('{"prompts":[]}',5)));
