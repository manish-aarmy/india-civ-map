"""Phase 1 M2 browser checks. Run against a locally served repository root.
Usage: python tests/home_m2_check.py http://127.0.0.1:8835 /tmp/phase1-m2-shots
No real AI, voice service or network provider is used.
"""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8835').rstrip('/')
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp/phase1-m2-shots')
OUT.mkdir(parents=True, exist_ok=True)
ARGS = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
SPEECH = """(() => {
  window.__spoken = [];
  const S = window.speechSynthesis;
  if (S) { S.speak = u => { window.__spoken.push([u.lang, u.text]); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 5); };
           S.cancel = () => {}; S.getVoices = () => [{lang:'en-IN',name:'en'}]; }
  window.webkitSpeechRecognition = window.SpeechRecognition = class {
    start() { window.__sttStarts = (window.__sttStarts || 0) + 1; setTimeout(() => {
      const r = [{transcript: window.FAKE_STT || 'Tell me about pensions', confidence: 0.9}]; r.isFinal = true;
      this.onresult && this.onresult({results:[r]}); this.onend && this.onend();
    }, 30); }
    stop() { this.onend && this.onend(); }
  };
})();"""
RESULTS = []
def ok(name, condition, evidence=''):
    RESULTS.append((name, bool(condition)))
    print(('PASS ' if condition else 'FAIL ') + name, '' if condition else str(evidence)[:500], flush=True)

async def ready(pg):
    await pg.wait_for_function('window.VH && VH.state().ready', timeout=20000)

async def answer(pg):
    await pg.wait_for_function("document.querySelector('#answer') && !document.querySelector('#answer').hidden && VH.agent.history.length >= 2", timeout=20000)

async def stored(pg):
    return await pg.evaluate("JSON.parse(localStorage.getItem('vh-chats-v1') || '{\"chats\":[]}').chats")

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS)
        ctx = await browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, service_workers='block', accept_downloads=True)
        await ctx.add_init_script(SPEECH)
        pg = await ctx.new_page(); errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(BASE + '/home/?lang=en', wait_until='load'); await ready(pg)
        await pg.evaluate('localStorage.clear(); sessionStorage.clear()')
        await pg.reload(wait_until='load'); await ready(pg)
        ok('hands-free default is false, disabled and no automatic recognition starts', await pg.evaluate("VH.state().handsFree === false && document.querySelector('#handsFree').disabled && !document.querySelector('#handsFree').checked && !window.__sttStarts"))
        ok('hands-free label is "Hands-free listening (coming soon)"', await pg.evaluate("document.querySelector('#t-handsFree').textContent.includes('coming soon')"))
        ok('three localized suggestion chips are visible', await pg.locator('[data-chip]:visible').count() == 3)

        await pg.click('[data-chip="chipPension"]'); await answer(pg)
        chats = await stored(pg)
        ok('chip asks a question and saves one two-turn local chat', len(chats) == 1 and len(chats[0]['messages']) == 2, chats)
        chat_id = await pg.evaluate('VH.state().chatId')
        await pg.reload(wait_until='load'); await ready(pg)
        restored = await pg.evaluate("({id:VH.state().chatId,history:VH.agent.history.length,answerText:document.querySelector('#answer').innerText,historyText:document.querySelector('#history').textContent,answerHidden:document.querySelector('#answer').hidden})")
        ok('reload restores newest chat into history (not answer), agent history restored', restored['id'] == chat_id and restored['history'] == 2 and restored['answerHidden'] and 'Old age pension' in restored['historyText'], restored)
        await pg.evaluate("window.__spoken = []; window.FAKE_STT = 'hear again'")
        await pg.click('#mic'); await pg.wait_for_function('window.__spoken.length > 0')
        ok('voice command Hear again speaks the restored answer', await pg.evaluate(r"window.__spoken.length > 0 && VH.state().lastSpoken.text.replace(/\s+/g, ' ').startsWith(window.__spoken[0][1].replace(/\s+/g, ' '))"), await pg.evaluate("({spoken:window.__spoken,last:VH.state().lastSpoken})"))

        await pg.click('#chatsBtn'); await pg.click('#newChat')
        ok('New chat clears agent and visible answer without deleting saved chat', await pg.evaluate("VH.agent.history.length === 0 && document.querySelector('#answer').hidden") and len(await stored(pg)) == 1)
        await pg.click('#chatsBtn'); await pg.click('.chat-item'); await ready(pg)
        ok('chats drawer reopens a saved chat', await pg.evaluate("VH.state().chatId === " + json.dumps(chat_id) + " && VH.agent.history.length === 2"))

        before_private = await pg.evaluate("localStorage.getItem('vh-chats-v1')")
        await pg.click('#chatsBtn'); await pg.check('#privateMode'); await pg.click('#t-close3')
        await pg.click('[data-chip="chipPension"]'); await answer(pg)
        ok('private turn stays out of persistent store and export', await pg.evaluate("localStorage.getItem('vh-chats-v1')") == before_private and await pg.evaluate("VH.chats.exportAll().chats.every(c => c.messages.every(m => !m.content.includes('Private')))"))
        await pg.click('#chatsBtn'); await pg.uncheck('#privateMode')
        ok('leaving private mode starts a separate normal chat', await pg.evaluate("!VH.state().privateMode && VH.agent.history.length === 0 && document.querySelector('#answer').hidden"))

        # Under-18 switch test
        if not await pg.evaluate("document.querySelector('#chatsSheet').open"): await pg.click('#chatsBtn')
        await pg.click('#newChat')
        if await pg.evaluate("document.querySelector('#chatsSheet').open"): await pg.click('#t-close3')
        before_under18 = await pg.evaluate("localStorage.getItem('vh-chats-v1')")
        await pg.check('#under18')
        ok('under-18 switch visible and checkable', await pg.evaluate("document.querySelector('#under18').checked && !document.querySelector('#under18Label').hidden && document.querySelector('#under18Note').hidden === false"))
        ok('under-18 forces private mode and disables private checkbox', await pg.evaluate("VH.state().privateMode === true && document.querySelector('#privateMode').disabled === true"))
        await pg.click('[data-chip="chipPension"]'); await answer(pg)
        ok('under-18: question asked but localStorage unchanged', await pg.evaluate("localStorage.getItem('vh-chats-v1')") == before_under18)
        ok('under-18 note visible', await pg.evaluate("!document.querySelector('#under18Note').hidden"))
        await pg.uncheck('#under18')
        ok('under-18 off returns to normal mode with fresh chat', await pg.evaluate("!VH.state().under18 && !VH.state().privateMode && VH.agent.history.length === 0 && document.querySelector('#answer').hidden"))

        backup_path = OUT / 'backup.json'
        if not await pg.evaluate("document.querySelector('#chatsSheet').open"): await pg.click('#chatsBtn')
        await pg.fill('#backupPass', 'correct horse')
        async with pg.expect_download(timeout=30000) as download_info:
            await pg.click('#backupSave')
        download = await download_info.value
        await download.save_as(str(backup_path))
        ok('encrypted backup downloads as JSON', backup_path.exists() and backup_path.stat().st_size > 0 and 'voiceless-backup' in backup_path.read_text())
        await pg.set_input_files('#backupFile', {'name':'bad.json','mimeType':'application/json','buffer':b'not a backup'})
        await pg.wait_for_function("document.querySelector('#backupStatus').textContent.includes('Could not use')")
        ok('invalid restore leaves persistent chats unchanged', await pg.evaluate("localStorage.getItem('vh-chats-v1')") == before_private)

        pg.once('dialog', lambda d: asyncio.create_task(d.accept()))
        await pg.click('#deleteAll')
        ok('confirmed delete-all clears saved chats and visible state', len(await stored(pg)) == 0 and await pg.evaluate("VH.agent.history.length === 0 && document.querySelector('#answer').hidden"))
        await pg.fill('#backupPass', 'correct horse')
        await pg.set_input_files('#backupFile', str(backup_path))
        await pg.wait_for_function("document.querySelector('#backupStatus').textContent.includes('restored')", timeout=30000)
        ok('valid encrypted backup restores saved chat and agent', len(await stored(pg)) == 1 and await pg.evaluate('VH.agent.history.length === 2'))
        await pg.click('#t-close3')

        await pg.evaluate("window.FAKE_STT = 'new chat'")
        await pg.click('#mic'); await pg.wait_for_function('VH.agent.history.length === 0')
        ok('voice command New chat resets without sending a question', await pg.evaluate("document.querySelector('#answer').hidden"))
        await pg.evaluate("window.FAKE_STT = 'open chats'")
        await pg.click('#mic'); await pg.wait_for_function("document.querySelector('#chatsSheet').open")
        ok('voice command Open chats opens the drawer', True)
        await pg.click('#t-close3')
        await pg.screenshot(path=str(OUT / 'm2-home.png'), full_page=True)
        ok('no browser page errors', not errors, errors)
        await browser.close()

    failed = [n for n, passed in RESULTS if not passed]
    print(f'M2 browser: {len(RESULTS)-len(failed)}/{len(RESULTS)} passed', flush=True)
    if failed:
        print('FAILED: ' + '; '.join(failed), flush=True)
        raise SystemExit(1)

asyncio.run(main())
