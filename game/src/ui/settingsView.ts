import {
  SETTINGS_FOOTER,
  SETTINGS_MUTE_OFF,
  SETTINGS_MUTE_ON,
  SETTINGS_SAVE_LEAD,
  SETTINGS_WIPE,
  SETTINGS_WIPE_WARN,
} from './copy';

export function settingsScreenHtml(muted: boolean, wipeAsk = false, fast = false): string {
  return `<section class="screen scroll" id="settings-screen">
    <div class="topbar"><button class="btn sm ghost" id="back">戻る</button><h2>設定</h2></div>
    <p class="sub" style="text-align:left">${SETTINGS_SAVE_LEAD}</p>
    <button class="btn" id="mute">${muted ? SETTINGS_MUTE_ON : SETTINGS_MUTE_OFF}</button>
    <button class="btn" id="battle-speed" aria-pressed="${fast}">戦闘演出　${fast ? '早送り' : '標準'}</button>
    <div class="panel"><h3>操作ガイド</h3>
      <p>手札は長押しで詳細を表示。指をずらして離すとキャンセル。</p>
      <p>攻撃と援護は「戦闘予測」でお試し。決着後は「もう一度見る」で再生できます。</p>
      <p>キーボードでは 1・2・3 で技を選択、P で予測、Enter で会話や演出を進めます。</p>
    </div>
    <button class="btn danger" id="wipe" style="margin-top:12px">${SETTINGS_WIPE}</button>
    <p class="sub" style="margin-top:16px">${SETTINGS_FOOTER}</p>
    ${
      wipeAsk
        ? `<div class="confirm-overlay on" id="wipe-overlay">
      <div class="confirm-sheet">
        <h3>${SETTINGS_WIPE}</h3>
        <p class="sub">${SETTINGS_WIPE_WARN}</p>
        <div class="row">
          <button class="btn ghost" id="wipe-no" type="button">やめる</button>
          <button class="btn danger" id="wipe-yes" type="button">${SETTINGS_WIPE}</button>
        </div>
      </div>
    </div>`
        : ''
    }
  </section>`;
}
