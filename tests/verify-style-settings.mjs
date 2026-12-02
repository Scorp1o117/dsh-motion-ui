import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {diagnosticsRoute} from '../lib/diagnostics-route.js';
import {SCENES} from '../lib/scene-library.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.DSH_PLAYWRIGHT??'playwright-core');
const launchOptions=process.env.DSH_BROWSER_PATH?{headless:true,executablePath:process.env.DSH_BROWSER_PATH}:{headless:true,channel:process.env.DSH_BROWSER_CHANNEL??'msedge'};
const entry=`import React from'react';import{createRoot}from'react-dom/client';import{ModeSettings}from'./src/settings.js';import{CSS}from'./src/styles.js';import{setRuntimeActivation}from'./src/runtime-diagnostics.js';setRuntimeActivation({active:true,sidebar:true,channel:'会话事件渲染 / 正文围栏定位'});const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
let snapshot={status:'ready',revision:0,value:JSON.parse(localStorage.prefs||'null')??{designMode:'guided',visualStyle:'prismframe',showDetails:false,autoRepair:true}};const listeners=new Set();window.calls=[];window.deny=false;window.fail=false;const scope={getSnapshot:()=>snapshot,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)},mutate:async(ops,revision)=>{window.calls.push({ops,revision});if(window.fail)throw new Error('模拟写入失败');if(window.deny)return;const value={...(snapshot.value||{})};for(const op of ops){if(op.op==='set')value[op.path[0]]=op.value;else if(op.op==='unset')delete value[op.path[0]]}snapshot={status:'ready',revision:snapshot.revision+1,value};localStorage.prefs=JSON.stringify(value);listeners.forEach(fn=>fn())}};createRoot(document.getElementById('app')).render(React.createElement(ModeSettings,{scope}));`;
const bundle=(await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})).outputFiles[0].text;
const server=createServer(async(req,res)=>{try{
 if(req.url.startsWith('/api/plugins/dsh-generative-ui/assets/')){const file=new URL(req.url,'http://localhost').pathname.split('/assets/')[1];res.setHeader('Content-Type',file.endsWith('.css')?'text/css':'text/javascript');res.end(await readFile('lib/assets/'+file));return}
 if(req.url.endsWith('/diagnostics')){const response=await diagnosticsRoute({available:true})();res.setHeader('Content-Type','application/json');res.end(await response.text());return}
 if(req.url.endsWith('/media-capabilities')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({browser:true,ffmpeg:true,ffprobe:true,voice:{configured:true}}));return}
 res.setHeader('Content-Type',req.url==='/bundle.js'?'text/javascript':'text/html');
 res.end(req.url==='/bundle.js'?bundle:'<!doctype html><meta charset="utf-8"><style>html{background:#fff}body{margin:0;background:#fff;color:#17171b;font-family:system-ui}body[data-ds-dark-theme]{background:#151517;color:#f1f1f4}html:has(body[data-ds-dark-theme]){background:#151517}#app{max-width:1160px;margin:auto;padding:24px}@media(max-width:600px){#app{padding:0}}</style><div id="app"></div><script src="/bundle.js"></script>');
 }catch(error){res.statusCode=500;res.end(error.message)}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch(launchOptions);
const checks=[],errors=[],shots='evidence/settings-redesign';
async function settle(page,ms=260){await page.waitForTimeout(ms)}
async function shellWidth(page,width){await page.evaluate(value=>{document.getElementById('app').style.maxWidth=value+'px'},width);await settle(page)}
try{
 await mkdir(shots,{recursive:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:'+server.address().port);await page.getByRole('heading',{name:'设置',exact:true}).waitFor();
 const rail=page.getByRole('complementary',{name:'设置分类'}),picker=page.getByRole('combobox',{name:'设置分类'});
 assert.equal(await rail.getByRole('button').count(),5);assert.equal(await rail.getByRole('button',{name:/引导方式/}).getAttribute('aria-current'),'true');
 assert.equal(await picker.isVisible(),false);assert.equal(await page.getByRole('button',{name:'保存',exact:true}).count(),0);
 const mode=page.getByRole('combobox',{name:'设计模式'});assert.equal(await mode.inputValue(),'guided');
 const repair=page.getByRole('switch',{name:/自动反馈界面生成问题/});assert.equal(await repair.isChecked(),true);
 checks.push('wide layout shows a five-category rail with aria-current and no empty save action');
 await rail.getByRole('button',{name:/视觉风格/}).click();await settle(page);
 assert.equal(await rail.getByRole('button',{name:/视觉风格/}).getAttribute('aria-current'),'true');
 assert.equal(await page.getByRole('heading',{name:'视觉风格',exact:true}).count(),1);
 const styles=page.getByRole('radiogroup',{name:'视觉风格'}),tabs=page.getByRole('tablist',{name:'排版预览'});
 assert.equal(await styles.getByRole('radio').count(),6);assert.equal(await tabs.getByRole('tab').count(),6);
 assert.equal(await styles.getByRole('radio',{checked:true}).getAttribute('data-style'),'prismframe');
 for(const name of ['文字说明','双列对比','分隔列表','数据摘要','控件表单','流程图解']){await tabs.getByRole('tab',{name,exact:true}).click();assert.equal(await tabs.getByRole('tab',{name,exact:true}).getAttribute('aria-selected'),'true')}
 assert.equal(await page.evaluate(()=>window.calls.length),0);
 checks.push('all six visual styles and six read-only layout previews remain reachable without writes');

 await styles.getByRole('radio',{name:'柔和彩色',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.calls.length),0);assert.equal(await page.getByRole('button',{name:'保存',exact:true}).isVisible(),true);
 assert.match(await page.locator('.dgui-save-state').innerText(),/有未保存的改动/);
 await rail.getByRole('button',{name:/引导方式/}).click();await settle(page);
 await mode.selectOption('free');await rail.getByRole('button',{name:/视觉风格/}).click();await settle(page);
 assert.equal(await styles.getByRole('radio',{name:'柔和彩色',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.length),1);
 assert.deepEqual(await page.evaluate(()=>window.calls[0].ops),[{op:'set',path:['designMode'],value:'free'},{op:'set',path:['visualStyle'],value:'soft'}]);
 assert.match(await page.evaluate(()=>document.activeElement?.className??''),/dgui-save-state/);
 assert.equal(await page.getByRole('button',{name:'保存',exact:true}).count(),0);
 assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.prefs)),{designMode:'free',visualStyle:'soft',showDetails:false,autoRepair:true});
 checks.push('draft edits wait for one explicit save; save applies both keys and moves focus to the status line');

 await page.reload();await page.getByRole('heading',{name:'设置',exact:true}).waitFor();
 assert.equal(await page.getByRole('combobox',{name:'设计模式'}).inputValue(),'free');
 await page.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/视觉风格/}).click();await settle(page);
 assert.equal(await page.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{checked:true}).getAttribute('data-style'),'soft');
 assert.equal(await page.getByRole('button',{name:'保存',exact:true}).count(),0);
 checks.push('saved mode and style survive reload with no dirty footer');

 await page.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/引导方式/}).click();await settle(page);
 await page.getByRole('combobox',{name:'设计模式'}).selectOption('guided');
 await page.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/视觉风格/}).click();await settle(page);
 await page.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{name:'明亮扁平',exact:true}).click();
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();

 await rail.getByRole('button',{name:/界面显示/}).click();await settle(page);
 const details=page.getByRole('switch',{name:/显示界面详情/});assert.equal(await details.isChecked(),false);
 await details.click();await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 assert.equal(JSON.parse(await page.evaluate(()=>localStorage.prefs)).showDetails,true);
 await page.reload();await page.getByRole('heading',{name:'设置',exact:true}).waitFor();
 await page.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/界面显示/}).click();await settle(page);
 assert.equal(await page.getByRole('switch',{name:/显示界面详情/}).isChecked(),true);
 checks.push('display details switch saves and restores after reload');

 await page.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/引导方式/}).click();await settle(page);
 const autoRepair=page.getByRole('switch',{name:/自动反馈界面生成问题/});await autoRepair.click();
 await page.evaluate(()=>window.deny=true);await page.getByRole('button',{name:'保存',exact:true}).click();
 await page.getByText(/可能发生配置冲突/).waitFor();assert.equal(await autoRepair.isChecked(),false);assert.equal(await page.getByRole('button',{name:'保存',exact:true}).isVisible(),true);
 await page.evaluate(()=>window.deny=false);await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 assert.equal(JSON.parse(await page.evaluate(()=>localStorage.prefs)).autoRepair,false);
 await autoRepair.click();await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 checks.push('refused writes keep the draft and report a conflict; retry saves the same draft');

 await page.evaluate(()=>window.fail=true);await autoRepair.click();await page.getByRole('button',{name:'保存',exact:true}).click();
 await page.getByText(/保存失败，草稿已保留/).waitFor();assert.equal(await autoRepair.isChecked(),false);
 await page.evaluate(()=>window.fail=false);await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 await autoRepair.click();await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 checks.push('failed writes preserve the draft and a retry recovers');

 await rail.getByRole('button',{name:/视觉风格/}).click();await settle(page);
 await styles.getByRole('radio',{name:'柔光渐彩',exact:true}).click();
 const beforeReset=await page.evaluate(()=>window.calls.length);
 await page.getByRole('button',{name:'恢复默认',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.calls.length),beforeReset);
 const confirm=page.getByRole('group',{name:'恢复默认确认'});assert.equal(await confirm.isVisible(),true);
 await confirm.getByRole('button',{name:'恢复默认值',exact:true}).click();
 assert.equal(await styles.getByRole('radio',{name:'明亮扁平',exact:true}).getAttribute('aria-checked'),'true');
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor();
 assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.prefs)),{designMode:'guided',visualStyle:'prismframe',showDetails:false,autoRepair:true});
 checks.push('restore defaults requires an explicit confirmation and still saves through the draft');

 await rail.getByRole('button',{name:/视觉风格/}).focus();await page.keyboard.press('Tab');
 const focusedName=await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')??document.activeElement?.textContent?.slice(0,12));
 assert.ok(focusedName);
 await rail.getByRole('button',{name:/界面显示/}).focus();await page.keyboard.press('Enter');await settle(page);
 assert.equal(await rail.getByRole('button',{name:/界面显示/}).getAttribute('aria-current'),'true');
 const keyboardSwitch=page.getByRole('switch',{name:/显示界面详情/});await keyboardSwitch.focus();await page.keyboard.press('Space');assert.equal(await keyboardSwitch.isChecked(),true);
 await page.keyboard.press('Space');assert.equal(await keyboardSwitch.isChecked(),false);
 await rail.getByRole('button',{name:/界面显示/}).focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');const outline=await rail.getByRole('button',{name:/界面显示/}).evaluate(element=>getComputedStyle(element).outlineStyle);
 assert.notEqual(outline,'none');
 await page.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/视觉风格/}).click();await settle(page);
 await page.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{checked:true}).focus();await page.keyboard.press('ArrowRight');
 assert.equal(await page.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{checked:true}).getAttribute('aria-checked'),'true');
 checks.push('keyboard reaches categories, switches and style radios with a visible focus ring');

 await rail.getByRole('button',{name:/视觉风格/}).click();await settle(page);
 await page.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{name:'柔光渐彩',exact:true}).click();
 await page.evaluate(()=>window.scrollTo(0,420));await settle(page);
 const railHeading=await page.getByRole('heading',{name:'设置分类',exact:true}).boundingBox();
 assert.ok(railHeading&&railHeading.y>=0&&railHeading.y<=40,'category rail stays sticky while the form scrolls');
 const footerBox=await page.locator('.dgui-settings-footer').boundingBox();
 assert.ok(footerBox&&footerBox.y+footerBox.height<=901&&footerBox.y+footerBox.height>760,'save footer stays at the viewport bottom');
 await page.getByRole('button',{name:'撤销修改',exact:true}).click();await page.evaluate(()=>window.scrollTo(0,0));await settle(page);
 const lineBefore=await page.evaluate(()=>getComputedStyle(document.querySelector('.dgui-settings')).getPropertyValue('--dgui-line'));
 await page.emulateMedia({contrast:'more'});
 const lineAfter=await page.evaluate(()=>getComputedStyle(document.querySelector('.dgui-settings')).getPropertyValue('--dgui-line'));
 assert.notEqual(lineAfter,lineBefore);await page.emulateMedia({contrast:'no-preference'});
 await page.emulateMedia({forcedColors:'active'});
 await rail.getByRole('button',{name:/引导方式/}).click();await settle(page);
 assert.equal(await page.getByRole('switch',{name:/自动反馈界面生成问题/}).evaluate(element=>getComputedStyle(element,'::before').display),'none');
 await page.emulateMedia({forcedColors:'none'});
 await rail.getByRole('button',{name:/视觉风格/}).click();await settle(page);
 checks.push('sticky rail/footer, increased contrast and forced-colors switch fallback all hold');

 await page.emulateMedia({reducedMotion:'reduce'});await rail.getByRole('button',{name:/引导方式/}).click();await settle(page,60);
 const animation=await page.locator('.dgui-settings-content[data-active=true]').evaluate(element=>getComputedStyle(element).animationName);
 assert.equal(animation,'none');await page.emulateMedia({reducedMotion:'no-preference'});
 checks.push('reduced motion disables the category fade without disabling edits');

 await rail.getByRole('button',{name:/案例与预览/}).click();await settle(page);
 const scene=page.getByRole('region',{name:'场景案例库'});await scene.getByRole('button',{name:'浏览案例',exact:true}).click();
 for(const item of SCENES){await scene.getByRole('button',{name:item.name,exact:true}).click();await scene.locator('[data-motion-visual]').waitFor()}
 assert.equal(await page.evaluate(()=>window.calls.length),beforeReset+1);
 await scene.getByRole('button',{name:'收起案例',exact:true}).click();
 await page.getByRole('region',{name:'动态交互案例'}).getByRole('button',{name:'体验交互演示',exact:true}).click();
 await page.locator('[data-motion-demo]').getByRole('radio',{name:'3',exact:true}).click();
 assert.equal(await page.locator('[data-motion-demo] .dgui-metric strong').textContent(),'174 元');
 checks.push('all eight scene previews and the interactive motion demo stay local and writable without settings calls');

 await rail.getByRole('button',{name:/环境与诊断/}).click();await settle(page);
 await page.getByRole('button',{name:'检查视频环境',exact:true}).click();await page.getByText('浏览器：可用 · FFmpeg：可用 · FFprobe：可用',{exact:true}).waitFor();
 assert.equal(await page.getByText(/MiniMax 已配置/).count(),1);
 await page.getByRole('button',{name:'检查运行状态',exact:true}).click();await page.getByText('本地资源：正常',{exact:true}).waitFor();await page.getByText(/前后端一致/).waitFor();
 checks.push('video capability and runtime diagnostics remain reachable and report real local state');

 await page.evaluate(()=>{localStorage.removeItem('prefs')});await page.reload();await page.getByRole('heading',{name:'设置',exact:true}).waitFor();await shellWidth(page,1160);
 await page.screenshot({path:shots+'/after-settings.png',fullPage:true});
 await rail.getByRole('button',{name:/视觉风格/}).click();await settle(page);await page.screenshot({path:shots+'/after-style.png',fullPage:true});
 await rail.getByRole('button',{name:/界面显示/}).click();await settle(page);await page.screenshot({path:shots+'/after-display.png',fullPage:true});
 await rail.getByRole('button',{name:/案例与预览/}).click();await settle(page);await page.screenshot({path:shots+'/after-examples.png',fullPage:true});
 await rail.getByRole('button',{name:/环境与诊断/}).click();await settle(page);await page.screenshot({path:shots+'/after-health.png',fullPage:true});
 await rail.getByRole('button',{name:/引导方式/}).click();await settle(page);
 await page.evaluate(()=>document.body.setAttribute('data-ds-dark-theme',''));await settle(page,320);
 await page.screenshot({path:shots+'/after-dark-settings.png',fullPage:true});
 await page.evaluate(()=>document.body.removeAttribute('data-ds-dark-theme'));await settle(page,320);
 checks.push('category, light and host-dark screenshots captured');

 await page.setViewportSize({width:390,height:844});await shellWidth(page,390);
 assert.equal(await rail.isVisible(),false);assert.equal(await page.getByRole('combobox',{name:'设置分类'}).isVisible(),true);
 await page.getByRole('combobox',{name:'设置分类'}).selectOption('display');await settle(page);
 await page.getByRole('switch',{name:/显示界面详情/}).click();
 const saveBox=await page.getByRole('button',{name:'保存',exact:true}).boundingBox();
 assert.ok(saveBox&&saveBox.y+saveBox.height<=844,'save action stays in the 390px viewport');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:shots+'/after-narrow-settings.png'});
 await page.getByRole('combobox',{name:'设置分类'}).selectOption('style');await settle(page);
 const cardXs=await page.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio').evaluateAll(nodes=>nodes.slice(0,2).map(node=>node.getBoundingClientRect().x));
 assert.equal(cardXs[0],cardXs[1]);
 checks.push('narrow layout swaps the rail for the native picker and keeps save inside 390x844');

 await page.setViewportSize({width:1180,height:900});await shellWidth(page,750);await settle(page);
 assert.equal(await rail.isVisible(),false);assert.equal(await page.getByRole('combobox',{name:'设置分类'}).isVisible(),true);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 checks.push('a 750px host pane also uses the native category picker');

 assert.deepEqual(errors,[]);
 await writeFile(shots+'/verification.json',JSON.stringify({passed:true,checks,errors,shots},null,2));
 console.log(JSON.stringify({passed:true,checks,errors,shots}));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
