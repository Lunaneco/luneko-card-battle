import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { STORY } from '../src/data/story.ts';
import { emptySave, unlockPartner } from '../src/state/save.ts';

const base = process.env.E2E_URL || 'http://127.0.0.1:5196/';
const output = process.env.ARENA_QA_OUTPUT || '../studio/pdca/arena';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [320, 390]) {
    const viewport = { width, height: width === 320 ? 568 : 844 };
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce', hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {
      if (new URL(r.url()).origin === new URL(base).origin && r.status() >= 400) errors.push(r.url());
    });
    page.setDefaultTimeout(15000);
    const click = selector => page.locator(selector).first().click();
    const checkArt = async selector => {
      await page.waitForFunction(sel => {
        const visible = [...document.querySelectorAll(sel)].filter(img => {
          const b = img.getBoundingClientRect();
          return b.height > 0 && b.width > 0 && b.top < innerHeight && b.bottom > 0 && b.left < innerWidth && b.right > 0;
        });
        return visible.length > 0 && visible.every(img => img.complete && img.naturalWidth > 0 && !img.src.endsWith('/cardback.jpg'));
      }, selector);
    };
    const shot = async name => {
      await page.screenshot({ path: `${output}/${name}${width}.png` });
    };
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('luneko-save-v2')));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const save = emptySave('テスト', 'moonember');
    unlockPartner(save, 'windfeather');
    save.chapter = STORY.length;
    save.clearedFights = STORY.map(n => n.id);
    save.flags = { intro: true, tutorialSeen: true, muted: true };
    save.lastLogin = new Date().toLocaleDateString('sv-SE');
    save.loginDay = 1;
    await page.evaluate(s => localStorage.setItem('luneko-save-v2', JSON.stringify(s)), save);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await click('#start');
    if (await page.locator('#login-ok').count()) await click('#login-ok');
    await click('#story');
    const before = await read();
    await shot('map');
    assert.equal(await page.locator('[data-memory]').count(), STORY.length);
    const index = STORY.findIndex(n => n.id === 'tower-zero');
    const node = STORY[index];
    await click(`[data-memory="${index}"]`);
    for (const line of node.before) {
      assert.equal(await page.locator('.tx').textContent(), line.text);
      await page.keyboard.press('ArrowRight');
    }
    assert.equal(await page.locator('.tx').textContent(), node.after[0].text);
    await click('#talk-prev');
    assert.equal(await page.locator('.tx').textContent(), node.before.at(-1).text);
    await click('#talk');
    for (const line of node.after) {
      assert.equal(await page.locator('.tx').textContent(), line.text);
      await click('#talk');
    }
    await page.locator('.map-screen').waitFor();
    assert.deepEqual(await read(), before, 'memory cannot grant rewards or change progress');
    await click('.node[data-i="7"]');
    await click('#talk-skip');
    await click('.match-deck summary');
    await shot('loadout');
    assert.match(await page.locator('.match-deck').textContent(), /ウィンドフェザー/);
    await click('#plan-start');
    await click('#vs-intro');
    await page.locator('#vs-intro').waitFor({ state: 'detached' });
    assert.match(await page.locator('.who.me img').getAttribute('src'), /windfeather/);
    assert.deepEqual((await read()).decks, before.decks);
    await click('#giveup');
    await click('#giveup-yes');
    await click('#end');
    await click('#next');
    const played = await read();
    assert.deepEqual(played.decks, before.decks);
    assert.deepEqual(played.partners.moonember, before.partners.moonember);
    assert.notDeepEqual(played.partners.windfeather, before.partners.windfeather);
    await click('#col');
    await click('[data-col="all"]');
    await page.fill('#collection-q', 'むーんえんばー');
    assert.equal(await page.locator('.col-card:visible').count(), 1);
    await click('.col-card:visible');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#collection-q').inputValue(), 'むーんえんばー');
    await page.fill('#collection-q', '');
    await page.selectOption('#collection-type', 'ice');
    assert.equal(await page.locator('.col-card img:not([loading=lazy])').count(), 0);
    await checkArt('.col-card img');
    await shot('collection');
    await click('#back');
    await click('#shop');
    await checkArt('.pack-cover img');
    await shot('shop');
    await click('#back');
    await click('#deck');
    await checkArt('#deck-screen .card img');
    await shot('deck');
    await page.fill('#deck-q', 'ムーン');
    const keep = await read();
    const rect = await page.locator('[data-rm-id]').first().boundingBox();
    await page.mouse.move(rect.x + 20, rect.y + 22);
    await page.mouse.down();
    await page.mouse.move(rect.x + 44, rect.y + 22);
    await page.mouse.up();
    assert.deepEqual(await read(), keep, 'swiping must not discard a card');
    await click('#back');
    await click('#online');
    await page.selectOption('#cpu-pick', 'tower-zero');
    await click('#cpu');
    await click('#vs-intro');
    await page.locator('#vs-intro').waitFor({ state: 'detached' });
    for (let i = 0; i < 45 && !await page.locator('.atk.circle').count(); i++) {
      const summon = page.locator('#myhand [data-usable=true]');
      if (await page.locator('#acts [data-act]').count()) await page.locator('#acts [data-act]').last().click();
      else if (await summon.count()) await summon.first().tap();
      await page.waitForTimeout(160);
    }
    assert.match(await page.locator('.read-bar').textContent(), /次は○/);
    const attackBox = await page.locator('.atk.cross').boundingBox();
    assert.ok(attackBox.y + attackBox.height <= viewport.height, 'all attacks must be on screen');
    await page.keyboard.press('p');
    await click('[data-move=cross]');
    await shot('read');
    assert.equal(await page.locator('.forecast-drawer tbody tr').count(), 3);
    await click('#forecast-lock');
    await page.locator('.hud[data-phase=support] #forecast').waitFor();
    await click('#forecast');
    if (await page.locator('.sim-options button').count() > 1) await page.locator('.sim-options button').nth(1).click();
    await shot('assist');
    await click('#forecast-lock');
    await page.locator('.duel.done').waitFor();
    const result = () => page.locator('.clash-side').evaluateAll(nodes => nodes.map(n => [n.dataset.hpAfter, n.dataset.dealt]));
    const exchange = await result();
    await click('#pace');
    assert.equal((await read()).flags.fastBattle, true);
    await click('#replay');
    await page.locator('.duel:not(.done)').waitFor();
    await click('.clash-skip');
    await page.locator('.duel.done').waitFor();
    assert.deepEqual(await result(), exchange);
    await click('.clash-next');
    await click('#giveup');
    await click('#giveup-yes');
    await click('#end');
    await shot('result');
    const after = await read();
    for (const key of ['chapter','missionClaimed','clearedFights','shells']) assert.deepEqual(after[key], before[key]);
    await click('#retry');
    assert.match(await page.locator('#vs-intro').textContent(), /ゼロヒト/);
    assert.deepEqual(errors, []);
    console.log('Passed memory, collection, deck swipe, boss, preview, support, replay and rematch', viewport);
    await page.close();
  }
} finally {
  await browser.close();
}
