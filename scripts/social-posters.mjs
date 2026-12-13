// Run against the local preview with Playwright installed; no uploads.
import { chromium } from "playwright";
import { copyFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: "reduce",
  });
  await page.goto(process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3091");
  await page.addInitScript(() =>
    localStorage.setItem("gitone:intro:2026-grid-02", "1"),
  );
  await page.reload();
  await page.waitForSelector(".garage .deck");
  await page.evaluate(() => {
    const copy = (selector) => document.querySelector(selector).cloneNode(true);
    const mark = copy('nav a[aria-label="gitone home"] svg'),
      art = copy(".entry .monoposto"),
      track = copy(".deck .night-course svg");
    const cards = [...document.querySelectorAll(".deck [data-card]")].map((c) =>
      c.cloneNode(true),
    );
    const canvas = document.createElement("div");
    canvas.id = "press";
    document.body.appendChild(canvas);
    // Static local markup only; no profile or request text is parsed as HTML.
    canvas.innerHTML = `<style>
 #press{position:fixed;inset:0;overflow:hidden;z-index:1000;background:radial-gradient(ellipse at 77% 44%,#404346,#17191b 51%,#0e1012);color:#faf6ec;border-top:6px solid #e6c494}
 #press:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(117deg,transparent 0 55px,#fff1 56px,transparent 57px);opacity:.45}
 #press .mast,#press .bottom{position:absolute;left:52px;right:52px;height:74px;display:flex;align-items:center;gap:12px;font:700 18px var(--font-mono);letter-spacing:.1em}
 #press .mast{top:4px;border-bottom:1px solid #ffffff35}#press .bottom{bottom:0;border-top:1px solid #ffffff35;font-size:16px;color:#d0d0cd;letter-spacing:.03em}
 #press .mast b{font:italic 900 30px var(--font-display);letter-spacing:-.055em;font-stretch:125%}#press .mast span{margin-left:auto;color:#e6c494}
 #press .bottom i{margin-left:auto;width:170px;height:10px;background:repeating-linear-gradient(115deg,#ebce9e 0 4px,transparent 4px 9px)}
 #press h1{position:absolute;left:46px;top:212px;font:italic 900 91px/.9 var(--font-display);font-stretch:125%;text-transform:uppercase;letter-spacing:-.065em;word-spacing:.14em;white-space:nowrap}
 #press em{display:block;background:linear-gradient(96deg,#d6a566,#fff2d1 46%,#d8ae74);color:transparent;background-clip:text;padding:0 28px 6px 0}
 #press p{position:absolute;left:54px;top:391px;font:500 28px/1.25 var(--font-body);color:#e0dfdc;width:514px}
 #press .track{position:absolute;left:570px;top:89px;width:630px;height:455px;color:#e4c18a;opacity:.64}
 #press .vehicle{position:absolute;left:49px;top:104px;width:235px;filter:drop-shadow(0 8px 7px #000a)}
 #press .plate{position:absolute;width:282px;top:104px;left:748px;filter:drop-shadow(0 15px 20px #000b)}
 #press .plate:nth-child(1){transform:translate(-119px,8px) rotate(-14deg) scale(.84);filter:brightness(.81)}#press .plate:nth-child(2){transform:translate(119px,8px) rotate(14deg) scale(.84);filter:brightness(.84)}
 #press .plate [data-zone=stats]{height:12.8%!important}
 #press .cars{position:absolute;top:140px;left:704px;width:318px;display:grid;gap:12px;transform:rotate(-14deg)}#press .cars svg{width:100%;filter:drop-shadow(0 10px 10px #000a)}#press .cars svg:nth-child(2){margin-left:56px}
 #press[data-route=weekly] .cards,#press[data-route=weekend] .cards,#press[data-route=root] .cars,#press[data-route=garage] .cars{display:none}
 </style><div class="mast"><b>GITONE</b><span></span></div><div class="bottom">gitone.langersword.in<i></i></div><div class="cards"></div><div class="cars"></div><h1></h1><p></p>`;
    canvas.querySelector(".mast").prepend(mark);
    track.classList.add("track");
    canvas.prepend(track);
    art.classList.add("vehicle");
    art.style.color = "#d7b67c";
    canvas.append(art);
    for (const c of cards) {
      const wrap = document.createElement("div");
      wrap.className = "plate";
      wrap.append(c);
      canvas.querySelector(".cards").append(wrap);
    }
    for (const [i, col] of ["#f38060", "#e5c698", "#82bfec"].entries()) {
      const car = art.cloneNode(true);
      car.classList.remove("vehicle");
      car.style.color = col;
      car.querySelectorAll("text")[1].textContent = "0" + (i + 1);
      car.innerHTML = car.innerHTML.replaceAll(/(id="|url\(#)/g, `$1car${i}`);
      canvas.querySelector(".cars").append(car);
    }
    document.querySelector("main").remove();
  });
  for (const [route, tag, top, bottom, copy] of [
    [
      "root",
      "DRIVER CARDS",
      "Race your",
      "GitHub",
      "Get your rating out of 99 and race a rival across six sectors",
    ],
    [
      "garage",
      "DRIVER GARAGE",
      "Build your",
      "garage",
      "Collect earned finishes and track your rating over time",
    ],
    [
      "weekly",
      "CHAMPIONSHIP",
      "Race the",
      "week",
      "Seven days of GitHub activity. Seventy points on the line.",
    ],
    [
      "weekend",
      "ORG WEEKEND",
      "Race your",
      "team",
      "One starting grid for your GitHub organization",
    ],
  ]) {
    await page.evaluate(
      async ([route, tag, top, bottom, copy]) => {
        const el = document.querySelector("#press");
        el.dataset.route = route;
        el.querySelector(".mast span").textContent = tag;
        const title = el.querySelector("h1");
        title.style.fontSize = "91px";
        title.replaceChildren(
          document.createTextNode(top),
          Object.assign(document.createElement("em"), { textContent: bottom }),
        );
        el.querySelector("p").textContent = copy;
        await document.fonts.ready;
        while (
          title.offsetWidth > 550 &&
          parseFloat(getComputedStyle(title).fontSize) > 48
        )
          title.style.fontSize =
            parseFloat(getComputedStyle(title).fontSize) - 1 + "px";
        await Promise.all(
          [...el.querySelectorAll("img")].map((i) => i.decode()),
        );
      },
      [route, tag, top, bottom, copy],
    );
    await page.screenshot({
      path: `public/og-${route}-v6.png`,
      animations: "disabled",
    });
  }
  await copyFile("public/og-root-v6.png", "public/og-root.png");
  await copyFile("public/og-root-v6.png", "public/og-root-v5.png");
} finally {
  await browser.close();
}
