/** Exercise the live UI in isolated browser contexts without altering player saves. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { STORY } from '../src/data/story.ts';
import { emptySave } from '../src/state/save.ts';
const output = process.env.UI_OUTPUT || '../studio/pdca/ui-review';
const base = process.env.E2E_URL || 'http://127.0.0.1:5196/';
const sizes = (process.env.UI_SIZES || '320x568,360x640,390x844,568x320,667x375,844x390,768x1024,1024x768,1280x720').split(',');
const browser = await chromium.launch();
const report = [], errors = [];
mkdirSync(output, {recursive:true});
async function audit(size) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport:{width,height}, hasTouch:true, reducedMotion:'reduce' });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(size + ' ' + e.message));
  const click = sel => page.locator(sel).first().click();
  async function check(name, selectors = '') {
    await page.waitForTimeout(115);
    const data = await page.evaluate(selectors => {
      const out = [];
      const root = document.querySelector('#app').getBoundingClientRect();
      const bounds = el => {
        const b = el.getBoundingClientRect();
        const left = Math.max(0, root.left), right = Math.min(innerWidth, root.right);
        if (b.left < left-1 || b.right > right+1 || b.top < -1 || b.bottom > innerHeight+1 || !b.width || !b.height) return false;
        return true;
      };
      for(const selector of selectors.split('|').filter(Boolean)) {
        const el = document.querySelector(selector);
        if (!el || !bounds(el)) out.push(selector);
        else {
          const b = el.getBoundingClientRect();
          const target = document.elementFromPoint(b.x + b.width/2, b.y + b.height/2);
          if(el.matches('button,[role=button]') && !el.contains(target)) out.push(selector + ' covered');
        }
      }
      const table = document.querySelector('.forecast-drawer table');
      if (table && table.getBoundingClientRect().bottom > document.querySelector('#forecast-lock').getBoundingClientRect().top) {
        out.push('HP table covered by submit button');
      }
      const scroll = [...document.querySelectorAll('.screen,.hud,.duel,.forecast-drawer,.commands,.clash-col')].filter(el=>!el.inert && el.clientWidth)
        .map(e=>[e.classList[0],e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
      return { out,scroll };
    }, selectors);
    if (data.out.length) errors.push(size+' '+name+' '+data.out.join(', '));
    report.push({size,name,...data});
    if (process.env.UI_SHOTS !== '0') await page.screenshot({ path:`${output}/${name}-${size}.png` });
  }
  try {
    await page.addInitScript(() => { Date.now = () => 28; });
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await check('title','#start|#how');
    await click('#start');
    await check('pick');
    await click('.pick[data-id=moonember]');
    await page.fill('#name','ルナネコ');
    await click('#go');
    await click('#talk-skip');
    await check('brief','#go');
    await click('#go');
    await click('#vs-intro');
    await page.locator('#vs-intro').waitFor({state:'detached'});
    await check('tutorial','#acts [data-act]|#tut-skip|#myhand .card');
    await click('#acts .gold[data-act]');
    await page.locator('#myhand .card[data-usable=true]').first().tap();
    for(let i=0;i<30 && !await page.locator('.atk.circle').count();i++) {
      const skip = page.locator('#acts [data-act*="skipEvo"]');
      if (await skip.count()) await skip.click();
      await page.waitForTimeout(120);
    }
    await page.locator('.atk.circle').waitFor();
    await page.locator('.cut-in').waitFor({state:'detached'});
    await check('tutorial-attack','#tut-skip|#myhand .card|#forecast|.atk.circle|.atk.cross|.field-wrap .hpbar');
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const save = emptySave('星のコートのルナネコさん','moonember');
    save.chapter = 13;
    save.clearedFights = STORY.slice(0,13).map(n=>n.id);
    save.flags={tutorialSeen:true,intro:true,muted:true};
    save.lastLogin = new Date().toLocaleDateString('sv-SE');
    save.loginDay = 1;
    save.gold = 123456;
    save.streak = 8;
    Object.assign(save.partners.moonember, { rank:4, xp:10, xpToNext:11 });
    await page.evaluate(s=>localStorage.setItem('luneko-save-v2',JSON.stringify(s)),save);
    await page.reload({waitUntil:'domcontentloaded'});
    await click('#start');
    if(await page.locator('#login-ok').count()) await click('#login-ok');
    await check('home','#story|#set|#part|#rules-btn|#home-gold');
    await click('#story');
    await check('map','#back|.current');
    await click('[data-memory="7"]');
    await page.keyboard.press('ArrowRight');
    await check('talk','#talk-skip|.bubble|.tx');
    await click('#talk-skip');
    await click('#back');
    await click('#deck');
    await check('deck','#back|#deck-q');
    const decks = () => page.evaluate(() => JSON.parse(localStorage.getItem('luneko-save-v2')).decks);
    const original = await decks();
    await click('[data-suggest=flame]');
    await check('suggest','#suggest-back|#suggest-apply|.suggest-dialog ul');
    assert.deepEqual(await decks(),original);
    await page.keyboard.press('Escape');
    await page.locator('.suggest-dialog').waitFor({ state:'detached' });
    assert.deepEqual(await decks(),original);
    await click('[data-tab="1"]');
    await click('[data-suggest=flame]');
    await click('#suggest-apply');
    const saved = await decks();
    assert.deepEqual(saved[0],original[0]);
    assert.equal(saved[1].length,30);
    await click('[data-spec=ice]');
    await click('[data-filter=item]');
    assert.ok(await page.locator('[data-add]').count());
    await click('[data-filter=all]');
    await page.fill('#deck-q','むーんえんばー');
    assert.equal(await page.locator('[data-add=moonember]').count(),1);
    await click('#back');
    await click('#col');
    await click('[data-col="all"]');
    await page.locator('#collection-screen').evaluate(e=>e.scrollTop=1650);
    await check('collection','#back|#rules-btn|#collection-q|[data-col=all]');
    await page.fill('#collection-q','ﾑｰﾝｴﾝﾊﾞｰ');
    assert.equal(await page.locator('.col-card:visible').count(),1);
    await click('.col-card:visible');
    await check('inspect','.inspect-x|.deck-inspect-sheet|.deck-inspect-stage .card.hero');
    await page.keyboard.press('Escape');
    await click('#back');
    await click('#shop');
    await check('shop','#rules-btn|#back|[data-pack=seed]');
    await click('[data-pack=seed]');
    await check('sealed','#pack-sealed');
    await page.keyboard.press('Enter');
    await page.locator('#pack-all').waitFor();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.pack-slot.up').count(),1);
    await click('#pack-all');
    await check('pack','#pack-done|.pack-slot:last-child .card');
    await click('.pack-slot.up .card');
    await page.locator('.inspect-x').waitFor();
    await page.keyboard.press('Escape');
    await click('#pack-done');
    await click('#back');
    await click('#set');
    await click('#wipe');
    await check('wipe','#wipe-no|#wipe-yes');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'wipe-no');
    assert.ok(await page.locator('#wipe').evaluate(e=>e.inert));
    await page.keyboard.press('Escape');
    await click('#back');
    await click('#online');
    await click('#cpu');
    await check('intro','.vs-panel.vs-you img|.vs-panel.vs-me img|.coin-result');
    await click('#vs-intro');
    await page.locator('#vs-intro').waitFor({state:'detached'});
    // Wait for each phase explicitly. An unrestricted "last action" can select
    // an attack when the opponent finishes evolving during the locator retry.
    await click('#acts .gold[data-act*="mulligan"]');
    await page.locator('#myhand .card[data-usable=true]').first().tap();
    await page.locator('#acts [data-act*="skipEvo"],.atk.circle').first().waitFor();
    if (await page.locator('#acts [data-act*="skipEvo"]').count()) {
      await click('#acts [data-act*="skipEvo"]');
    }
    await page.locator('.atk.circle').waitFor();
    await page.locator('.cut-in').waitFor({state:'detached'});
    await check('attack','#forecast|.atk.circle|.atk.cross|#rules-btn|#giveup|.field-wrap .hpbar|.field-wrap:last-child .hpbar|#myhand .card');
    await page.keyboard.press('p');
    await check('predict','#forecast-lock|#forecast-back|#forecast-x|.forecast-drawer table');
    await page.keyboard.press('Escape');
    await page.keyboard.press('2');
    await page.locator('.hud[data-phase=support] #forecast').waitFor();
    await check('support','#forecast|#myhand .card|#acts [data-act]|.field-wrap .hpbar');
    await click('#forecast');
    await check('assist','#forecast-lock|#forecast-back|#forecast-x|.forecast-drawer table');
    if (await page.locator('.sim-options button').count()>1) await page.locator('.sim-options button').nth(1).click();
    await click('#forecast-lock');
    await page.locator('.duel.done').waitFor();
    await check('done','#replay|.clash-next|#pace|.clash-hp|.court|#cinema-banner|.clash-side.me .cinema-dmg|.clash-side.you .cinema-dmg');
    await click('.clash-next');
    await click('#giveup');
    await check('giveup','#giveup-no|#giveup-yes');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#giveup-overlay.on').count(),0);
    assert.equal(await page.locator('.hud').evaluate(e=>e.inert),false);
    await click('#giveup');
    await click('#giveup-yes');
    await check('finale','#end|.finale-title|.finale-score');
    await click('#end');
    await page.locator('#rankup-picks .rank-pick').first().waitFor();
    await check('rank','#rankup-art|#rankup-title|#rankup-rank|#rankup-hint|#rankup-bonus|#rankup-picks .rank-pick:last-child');
    await page.locator('#rankup-picks .rank-pick').first().tap();
    await page.locator('#rankup-overlay').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('luneko-save-v2')).partners.moonember.bonuses.length),1);
    await check('result','#retry|#next');
    await click('#retry');
    await page.locator('#vs-intro').waitFor();
  } catch(e) {
    errors.push(size+' '+e.message.slice(0,240));
    await page.screenshot({ path:`${output}/error-${size}.png` });
  } finally { await page.close(); }
}
try {
  for (let i=0;i<sizes.length;i+=3) await Promise.all(sizes.slice(i,i+3).map(audit));
} finally {
  await browser.close();
  writeFileSync(output+'/layout.json',JSON.stringify({report,errors},null,2));
  console.log(report.length,'views',errors);
}
if (errors.length) process.exitCode = 1;
