// @ts-nocheck -- playwright-core is NOT a dependency of this repo (it is loaded from PLAYWRIGHT_CORE at run time), so this local-only
// tool is not type-checked; the build must not depend on it.
// RR-425 · the real browser check on a LOCAL build (never production): desktop 1280 px and mobile 430 px; for every exam every paper
// (test 1 on desktop, test 2 on mobile), pack pages (a B2 recording, a C1/C2 conference, a form, speaking sets), the practice picker
// (no SIELE door) and /which-spanish-test (the fixed rules). Per test page: the shape on the page, the timer, the audio (a clip
// arrives as audio/mpeg and plays), no key / why / script before submit, the result + review + label after, no horizontal scroll.
//   PLAYWRIGHT_CORE=… CHROME=… BASE=http://localhost:3425 TOKEN=… npx tsx scripts/rr425/browser-check.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { EXAMS, buildTest, rawExam, testId } from "../../src/lib/rr425/content";
import { packUnits, examSlug } from "../../src/lib/rr425/packs";

const pw = await import(pathToFileURL(join(process.env.PLAYWRIGHT_CORE!, "index.js")).href);
const chromium = pw.chromium ?? pw.default.chromium;
const BASE = process.env.BASE ?? "http://localhost:3425";
const OUT = "C:\\Projects\\_handoffs\\RR425_screenshots";
mkdirSync(OUT, { recursive: true });
const rows: string[] = [];
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = "") => { ok ? pass++ : fail++; const l = `${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` · ${detail}` : ""}`; rows.push(l); console.log(l); };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const TM = "DELE is a diploma of the Instituto Cervantes on behalf of the Spanish Ministry of Education; CCSE is a test of the Instituto Cervantes. AlmiSpanish is not affiliated with them.";

const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
for (const vp of [{ name: "desktop1280", width: 1280, height: 900 }, { name: "mobile430", width: 430, height: 932 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await ctx.addCookies([{ name: "almi_spanish_session", value: process.env.TOKEN!, url: BASE }]);
  const page = await ctx.newPage();
  const noScroll = async (tag: string) => { const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); check(`${tag} no horizontal scroll`, w[0] <= w[1] + 1, `${w[0]} / ${w[1]} px`); };
  for (const exam of EXAMS) {
    for (const module of exam.modules) {
      const n = vp.name === "desktop1280" ? 1 : 2;
      const p = buildTest(exam, module, rawExam(exam.name)!.tests[n - 1]);
      const tag = `${vp.name}-${exam.key}-T${n}-${module}`;
      await page.goto(`${BASE}/practice/tests`);
      await page.click(`[data-testid="open-${testId(exam.key, module, n)}"]`);
      await page.waitForSelector('[data-testid="test-runner"]');
      const parts = await page.$$eval("[data-teil]", (els) => els.map((e) => e.querySelectorAll("[data-item]").length));
      check(`${tag} shape on the page`, parts.join("/") === exam.shape[module]!.join("/"), `${parts.join("/")} (official ${exam.shape[module]!.join("/")})`);
      const timer = await page.textContent('[data-testid="timer"]');
      const mins = exam.minutes[module]!;
      check(`${tag} timed with the official time`, new RegExp(`^${mins - 1}:5\\d$|^${mins}:00$`).test((timer ?? "").trim()), `timer ${timer?.trim()} (official ${mins} min)`);
      const html = await page.content();
      const taskText = JSON.stringify(p.teile.map((t) => [t.audio ? [] : t.texts, t.ads, t.anweisung, t.items.map((i) => [i.stem, i.options])]));
      const leakedWhy = p.teile.flatMap((t) => t.items).filter((i) => i.why.length > 25 && (html.includes(i.why) || html.includes(esc(i.why))) && !taskText.includes(i.why));
      const leakedScript = p.teile.some((t) => t.audio && t.texts.some((x) => { const s = x.body.split("\n")[0].replace(/^[A-ZÁÉÍÓÚÑÜ .]+:\s*/, "").slice(0, 40); return !taskText.includes(s) && (html.includes(esc(s)) || html.includes(s)); })); // a line that is also the item's own question (DELE A1 T1: "¿Dónde está la farmacia?") is task material, not a leak
      check(`${tag} no key, why or script before submit`, !/\\?"answer\\?"\s*:|\\?"why\\?"\s*:/.test(html) && leakedWhy.length === 0 && !leakedScript, `${leakedWhy.length} why, script ${leakedScript ? "LEAKED" : "absent"}`);
      check(`${tag} trademark line`, (await page.locator('[data-testid="trademark"]').innerText()).includes(TM));
      const firstAudio = p.teile.find((t) => t.audio);
      if (firstAudio) {
        const resp = page.waitForResponse((r) => r.url().includes("/audio/spanish/") && r.status() === 200, { timeout: 30000 });
        await page.click(`[data-testid="play-${firstAudio.n}-0"]`);
        const r = await resp;
        const type = r.headers()["content-type"] ?? "";
        const len = (await r.body()).length;
        await page.waitForFunction((n) => /1 of 2 plays left/.test(document.querySelector(`[data-teil="${n}"]`)?.textContent ?? ""), firstAudio.n, { timeout: 20000 });
        const label = await page.$eval(`[data-teil="${firstAudio.n}"]`, (e) => (e.textContent ?? "").match(/(\d of \d plays? left|No plays left)/)?.[0] ?? "");
        check(`${tag} audio plays (tarea ${firstAudio.n})`, /audio\/mpeg/.test(type) && len > 5000 && /left/.test(label), `${type}, ${len} bytes, "${label}"`);
      }
      if (vp.name === "mobile430") await noScroll(tag);
      await page.screenshot({ path: join(OUT, `${tag}-1-before.png`), fullPage: false });
      const items = p.teile.flatMap((t) => t.items.map((i) => ({ i, t })));
      for (const [k, { i, t }] of items.entries()) {
        const v = k === 0 ? (i.kind === "MATCH" ? t.letters.find((l) => l !== i.answer)! : i.options!.find((o) => o.id !== i.answer)!.id) : i.answer;
        const box = page.locator(`[data-item="${i.id}"]`);
        if (i.kind === "MATCH") await box.locator("select").selectOption(v);
        else await box.locator(`input[value="${v}"]`).check();
      }
      await page.click('[data-testid="submit-test"]');
      await page.waitForSelector('[data-testid="test-review"]', { timeout: 30000 });
      const score = (await page.textContent('[data-testid="test-score"]')) ?? "";
      const review = await page.locator('[data-testid="test-review"]').innerText();
      const whys = (review.match(/Por qué:/g) ?? []).length;
      check(`${tag} result after submit (n−1 / n, every why, the label)`, score.startsWith(`${items.length - 1} / ${items.length}`) && whys === items.length && review.toLowerCase().includes("almispanish practice estimate, not an official score"), `"${score.trim()}", ${whys} why shown`);
      check(`${tag} trademark line on the result`, (await page.locator('[data-testid="trademark"]').innerText()).includes(TM));
      if (vp.name === "mobile430") await noScroll(`${tag} result`);
      await page.screenshot({ path: join(OUT, `${tag}-2-after.png`), fullPage: false });
    }
  }
  const unit = (name: string, f: (u: ReturnType<typeof packUnits>[number]) => boolean) => { const u = packUnits(name).find(f)!; return { name, u, url: `/practice/packs/${examSlug(name)}/${u.id}` }; };
  const packs = vp.name === "desktop1280"
    ? [unit("DELE A1", (u) => /Formulario 1 /.test(u.title)), unit("DELE B2", (u) => u.recording === 1), unit("DELE C1", (u) => u.kind === "speak"), unit("DELE C2", (u) => u.conference?.test === 1)]
    : [unit("DELE A2", (u) => u.kind === "speak"), unit("DELE C1", (u) => u.conference?.test === 2), unit("DELE B2", (u) => u.recording === 6), unit("DELE B1", (u) => /Carta 1 /.test(u.title))];
  for (const { name, u, url } of packs) {
    const tag = `${vp.name}-pack-${u.id.slice(0, 48)}`;
    const res = await page.goto(`${BASE}${url}`);
    if (!res || res.status() !== 200) { check(`${tag} page opens`, false, `HTTP ${res?.status()}`); continue; }
    await page.waitForSelector('[data-testid="pack-task"]');
    const task = await page.locator('[data-testid="pack-task"]').innerText();
    check(`${tag} no model before submit`, (await page.locator('[data-testid="pack-model"]').count()) === 0 && !/Candidat[oa]:|Examinador[a]?:|^Modelo$/m.test(task) && !/SKRIPT/.test(await page.content()));
    check(`${tag} trademark line`, (await page.locator('[data-testid="trademark"]').innerText()).includes(TM));
    if (u.recording || u.conference) {
      const src = await page.$eval('[data-testid="pack-recording"] audio', (a) => (a as HTMLAudioElement).src).catch(() => "");
      const r = src ? await page.request.get(src) : null;
      check(`${tag} its recording plays (pre-rendered)`, !!r && r.status() === 200 && /audio\/mpeg/.test(r.headers()["content-type"] ?? ""), src.split("/").pop() ?? "no audio");
    }
    if (vp.name === "mobile430") await noScroll(tag);
    await page.screenshot({ path: join(OUT, `${tag}-1-before.png`), fullPage: false });
    await page.click('[data-testid="reveal-pack"]');
    await page.waitForSelector('[data-testid="pack-model"]', { timeout: 30000 });
    const m = await page.locator('[data-testid="pack-model"]').innerText();
    check(`${tag} model after submit, labelled`, m.includes("AlmiSpanish model answer (example), not an official rating") && m.length > 200, `${m.length} chars`);
    await page.evaluate(() => { const e = document.querySelector('[data-testid="pack-model"]'); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 120); });
    await page.screenshot({ path: join(OUT, `${tag}-2-after.png`), fullPage: false });
    void name;
  }
  // the practice picker: no SIELE door, the tests link; SIELE practice links refused
  await page.goto(`${BASE}/practice`);
  const picker = await page.locator("main, body").first().innerText();
  check(`${vp.name} practice picker has no SIELE door`, !/SIELE/.test(picker) && (await page.locator('a[href="/practice/tests"]').count()) >= 1);
  await page.goto(`${BASE}/practice/run?exam=siele-global&level=B1&skill=reading`);
  check(`${vp.name} a SIELE practice link does not run`, /That practice link is incomplete/.test(await page.locator("body").innerText()));
  await page.screenshot({ path: join(OUT, `${vp.name}-practice-picker.png`), fullPage: false });
  await page.goto(`${BASE}/practice?exam=dele-b1`);
  const fact = await page.locator("body").innerText();
  check(`${vp.name} DELE B1 rule on the picker (30 points per group, no 25 %)`, /at least 30 points in each of the two groups/.test(fact) && !/25\s?%/.test(fact));
  await page.goto(`${BASE}/which-spanish-test`);
  const w = await page.locator("body").innerText();
  check(`${vp.name} /which-spanish-test: fixed DELE/CCSE/SIELE lines`, /at least 20 points in each/.test(w) && /official question bank/.test(w) && !/≥\s?25%|300-pool|S1–S5|SIELE[^.\n]{0,80}A1–C1/.test(w) && /AlmiSpanish has no SIELE practice/.test(w));
  if (vp.name === "mobile430") await noScroll(`${vp.name} which-spanish-test`);
  await page.screenshot({ path: join(OUT, `${vp.name}-which-spanish-test.png`), fullPage: true });
  await ctx.close();
}
await browser.close();
writeFileSync(join(OUT, "browser-check.txt"), rows.join("\n") + `\nbrowser check: ${pass} pass, ${fail} fail\n`);
console.log(`browser check: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
