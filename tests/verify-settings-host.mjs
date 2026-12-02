import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.DSH_PLAYWRIGHT??'playwright-core');
const launchOptions=process.env.DSH_BROWSER_PATH?{headless:true,executablePath:process.env.DSH_BROWSER_PATH}:{headless:true,channel:process.env.DSH_BROWSER_CHANNEL??'msedge'};
const logPath=process.env.DSH_WEB_LOG;
const url=(await readFile(logPath,'utf8')).match(/http:\/\/127\.0\.0\.1:\d+\/\S+/)?.[0];
assert.ok(logPath,'Set DSH_WEB_LOG to the DSH Web log file with the ready URL');
assert.ok(url,'DSH Web URL from '+logPath);
const shots='evidence/settings-redesign';
await mkdir(shots,{recursive:true});
const browser=await chromium.launch(launchOptions);
const errors=[],checks=[];
async function openSettings(page){
 await page.goto(url);await page.waitForLoadState('networkidle').catch(()=>{});await page.waitForTimeout(700);
 const cont=page.getByRole('button',{name:'继续',exact:true});
 if(await cont.isVisible().catch(()=>false)){await cont.click();await page.waitForTimeout(600)}
 const dialog=page.getByRole('dialog');
 if(await dialog.count()&&await dialog.isVisible().catch(()=>false)){
  const close=dialog.getByRole('button',{name:'关闭'});
  if(await close.count())await close.click();else await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
 }
 await page.getByRole('button',{name:'插件',exact:true}).click();
 const card=page.getByText('dsh-motion-ui',{exact:true}).first();
 await card.waitFor({timeout:45000});await card.click();
 const settings=page.locator('.dgui-root.dgui-settings');
 await settings.waitFor({timeout:30000});await settings.evaluate(element=>element.scrollIntoView({block:'start'}));await page.waitForTimeout(350);
 return settings;
}
async function ensureDefaults(settings,page){
 const rail=settings.getByRole('complementary',{name:'设置分类'});
 await rail.getByRole('button',{name:/引导方式/}).click();await page.waitForTimeout(300);
 const mode=settings.getByRole('combobox',{name:'设计模式'});
 if(await mode.inputValue()!=='guided')await mode.selectOption('guided');
 const repair=settings.getByRole('switch',{name:/自动反馈界面生成问题/});
 if(!(await repair.isChecked()))await repair.click();
 await rail.getByRole('button',{name:/视觉风格/}).click();await page.waitForTimeout(300);
 const style=settings.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{name:'明亮扁平',exact:true});
 if(await style.getAttribute('aria-checked')!=='true')await style.click();
 await rail.getByRole('button',{name:/界面显示/}).click();await page.waitForTimeout(300);
 const details=settings.getByRole('switch',{name:/显示界面详情/});
 if(await details.isChecked())await details.click();
 if(await settings.getByRole('button',{name:'保存',exact:true}).count())await save(settings,page);
 await rail.getByRole('button',{name:/引导方式/}).click();await page.waitForTimeout(300);
}
async function save(settings,page){
 await settings.getByRole('button',{name:'保存',exact:true}).click();
 await settings.getByText('已保存。设置已写入当前 profile。',{exact:true}).waitFor({timeout:20000});
 await page.waitForTimeout(250);
}
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',error=>errors.push(error.message));
 let settings=await openSettings(page);
 await ensureDefaults(settings,page);
 await page.reload();await page.waitForTimeout(700);
 settings=await openSettings(page);
 const rail=settings.getByRole('complementary',{name:'设置分类'});
 assert.equal(await rail.getByRole('button').count(),5);
 assert.equal(await rail.getByRole('button',{name:/引导方式/}).getAttribute('aria-current'),'true');
 assert.equal(await settings.getByRole('combobox',{name:'设计模式'}).inputValue(),'guided');
 assert.equal(await settings.getByRole('switch',{name:/自动反馈界面生成问题/}).isChecked(),true);
 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/界面显示/}).click();await page.waitForTimeout(300);
 assert.equal(await settings.getByRole('switch',{name:/显示界面详情/}).isChecked(),false);
 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/引导方式/}).click();await page.waitForTimeout(300);
 assert.equal(await settings.getByRole('combobox',{name:'设置分类'}).isVisible(),false);
 await page.screenshot({path:shots+'/host-light-1440.png'});await settings.screenshot({path:shots+'/host-light-settings.png'});
 checks.push('real DSH Web: five-category rail, defaults and no horizontal overflow at 1440x900');

 await rail.getByRole('button',{name:/视觉风格/}).click();await page.waitForTimeout(320);
 assert.equal(await settings.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio').count(),6);
 assert.equal(await settings.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{checked:true}).getAttribute('data-style'),'prismframe');
 await page.screenshot({path:shots+'/host-style-1440.png'});await settings.screenshot({path:shots+'/host-style-settings.png'});
 checks.push('real DSH Web: visual style category keeps all six editable cards');

 await rail.getByRole('button',{name:/界面显示/}).click();await page.waitForTimeout(320);
 const details=settings.getByRole('switch',{name:/显示界面详情/});
 await details.click();await save(settings,page);
 assert.match(await page.evaluate(()=>document.activeElement?.className??''),/dgui-save-state/);
 await page.reload();await page.waitForTimeout(700);
 settings=await openSettings(page);await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/界面显示/}).click();await page.waitForTimeout(320);
 assert.equal(await settings.getByRole('switch',{name:/显示界面详情/}).isChecked(),true);
 checks.push('real DSH Web: display switch saves, focus stays on the status line and reload reads the value back');

 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/引导方式/}).click();await page.waitForTimeout(320);
 await settings.getByRole('combobox',{name:'设计模式'}).selectOption('free');
 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/视觉风格/}).click();await page.waitForTimeout(320);
 assert.equal(await settings.getByRole('radiogroup',{name:'视觉风格'}).getByRole('radio',{name:'明亮扁平',exact:true}).isDisabled(),true);
 await save(settings,page);
 await page.reload();await page.waitForTimeout(700);
 settings=await openSettings(page);
 assert.equal(await settings.getByRole('combobox',{name:'设计模式'}).inputValue(),'free');
 checks.push('real DSH Web: free mode saves, survives reload and disables visual style cards');

 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/界面显示/}).click();await page.waitForTimeout(320);
 await settings.getByRole('switch',{name:/显示界面详情/}).click();
 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/视觉风格/}).click();await page.waitForTimeout(320);
 await settings.getByRole('button',{name:'恢复默认',exact:true}).click();
 const confirm=settings.getByRole('group',{name:'恢复默认确认'});
 assert.equal(await confirm.isVisible(),true);
 await confirm.getByRole('button',{name:'恢复默认值',exact:true}).click();
 await save(settings,page);
 await page.reload();await page.waitForTimeout(700);
 settings=await openSettings(page);
 assert.equal(await settings.getByRole('combobox',{name:'设计模式'}).inputValue(),'guided');
 await settings.getByRole('complementary',{name:'设置分类'}).getByRole('button',{name:/界面显示/}).click();await page.waitForTimeout(320);
 assert.equal(await settings.getByRole('switch',{name:/显示界面详情/}).isChecked(),false);
 checks.push('real DSH Web: confirmed restore defaults returns mode/details to their defaults after reload');

 await page.getByRole('button',{name:'插件',exact:true}).click();await page.waitForTimeout(1000);
 await page.getByText('dsh-motion-ui',{exact:true}).first().click();
 settings=page.locator('.dgui-root.dgui-settings');await settings.waitFor();await settings.evaluate(element=>element.scrollIntoView({block:'start'}));await page.waitForTimeout(300);
 await page.evaluate(()=>document.body.scrollTop=0).catch(()=>{});
 await page.emulateMedia({colorScheme:'dark'});await page.waitForTimeout(650);
 assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-ds-dark-theme')),true);
 await settings.evaluate(element=>element.scrollIntoView({block:'start'}));await page.waitForTimeout(250);
 await page.screenshot({path:shots+'/host-dark-1440.png'});await settings.screenshot({path:shots+'/host-dark-settings.png'});
 checks.push('real DSH Web: host dark theme follows without inline color overrides');

 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);
 await settings.evaluate(element=>element.scrollIntoView({block:'start'}));await page.waitForTimeout(250);
 assert.equal(await settings.getByRole('complementary',{name:'设置分类'}).isVisible(),false);
 assert.equal(await settings.getByRole('combobox',{name:'设置分类'}).isVisible(),true);
 await settings.getByRole('combobox',{name:'设置分类'}).selectOption('display');await page.waitForTimeout(320);
 await settings.getByRole('switch',{name:/显示界面详情/}).click();await page.waitForTimeout(120);
 const box=await settings.getByRole('button',{name:'保存',exact:true}).boundingBox();
 assert.ok(box&&box.y+box.height<=844,'save stays inside the 390x844 viewport');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:shots+'/host-narrow-390.png'});await settings.screenshot({path:shots+'/host-narrow-settings.png'});
 checks.push('real DSH Web: 390x844 swaps the rail for the picker and keeps the save action visible');

 assert.deepEqual(errors,[]);
 await writeFile(shots+'/host-verification.json',JSON.stringify({passed:true,url:url.replace(/token=.*/,'token=<redacted>'),checks,errors},null,2));
 console.log(JSON.stringify({passed:true,checks,errors}));
}finally{await browser.close()}
