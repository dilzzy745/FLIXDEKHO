/* Match Dekho add-on for play.html: themes, profile, taste and premium rows */
(() => {
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const root = document.documentElement;

  /* same 56 themes as index.html */
  const HUES = {Ruby:355,Ember:20,Amber:35,Gold:48,Lime:85,Emerald:145,Teal:170,Cyan:188,Sky:203,Blue:220,Indigo:245,Violet:268,Magenta:310,Rose:338};
  const MODES = {Dark:[30,7],Black:[0,0],Deep:[55,11],Snow:[45,5]};
  const theme = () => {
    let id = "", square;
    try { id = localStorage.getItem("theme") || ""; square = localStorage.getItem("square"); } catch {}
    const [name, mode] = id.split(" ");
    root.classList.toggle("square", !!square);
    root.classList.toggle("light", mode === "Snow");
    if (!(name in HUES) || !MODES[mode]) return;
    const h = HUES[name], [sat, light] = MODES[mode];
    root.style.setProperty("--accent", `hsl(${h} 92% ${mode === "Snow" ? 58 : 52}%)`);
    root.style.setProperty("--bg", `hsl(${h} ${sat}% ${light}%)`);
  };

  document.head.insertAdjacentHTML("beforeend", `<style>
header{background:linear-gradient(180deg,var(--bg) 60%,transparent)}
header.scrolled{background:var(--bg)}
.profile{display:flex}.profile img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:2px solid var(--accent)}
html.light{filter:invert(1) hue-rotate(180deg);background:var(--bg)}
html.light :is(img,iframe){filter:invert(1) hue-rotate(180deg)}
html.square .pc .art,html.square .pc .art img{border-radius:3px}
.mdr h2{display:flex;gap:8px;align-items:center;margin:0 0 12px;font:600 16px var(--font)}
.mdr h2:before{content:"";width:3px;height:15px;border-radius:3px;background:var(--accent)}
.mdr-row{display:flex;gap:12px;overflow-x:auto;scrollbar-width:none}
.mdr .pc{flex:0 0 clamp(170px,26vw,260px)}
.mdr .pc .art{aspect-ratio:16/9}
.mdr-sk{flex:0 0 clamp(170px,26vw,260px);aspect-ratio:16/9;border-radius:14px;background:linear-gradient(100deg,#12151f 35%,#2a3042 50%,#12151f 65%) 0 0/300% 100%;animation:mdsh 2.4s ease-in-out infinite}
@keyframes mdsh{from{background-position:180% 0}to{background-position:-80% 0}}
</style>`);
  theme();
  addEventListener("storage", theme);
  addEventListener("pageshow", theme);

  /* header links and profile */
  document.querySelectorAll('.desktop-nav a[href^="#"]').forEach(a => {
    const hash = a.getAttribute("href");
    a.href = "index.html" + hash;
    if (hash === "#list") a.textContent = "Profile";
  });
  const me = document.querySelector(".profile"), pic = load("avatar", "");
  if (me) {
    me.onclick = () => location.href = "index.html#list";
    if (pic) me.innerHTML = `<img src="${pic}" alt="Profile">`;
  }
  const menu = document.querySelector(".menu");
  if (menu) menu.onclick = () => location.href = "index.html";

  /* recently viewed and taste, once the title has loaded */
  let tries = 0;
  const wait = setInterval(() => {
    const d = state.data;
    if (!d && ++tries < 40) return;
    clearInterval(wait);
    if (!d) return;
    const tv = state.type === "tv";
    const item = {id:d.id, title:d.title || d.name, poster_path:d.poster_path, vote_average:d.vote_average, release_date:d.release_date || d.first_air_date, ...(tv && {_kind:"tv"})};
    save("recent", [item, ...load("recent", []).filter(x => x.id !== d.id)].slice(0, 15));
    const taste = load("taste", {});
    [d.original_language, tv && "tv", ...(d.genres || []).map(g => "g" + g.id)].filter(Boolean).forEach(k => taste[k] = (taste[k] || 0) + 1);
    save("taste", taste);
  }, 500);

  /* endless premium rows */
  if (!state.id || load("plain", 0)) return;
  const ROWS = [
    ["Indian web series", "/discover/tv", {with_origin_country:"IN", sort_by:"popularity.desc"}],
    ["Indian cinema hits", "/discover/movie", {with_origin_country:"IN", sort_by:"revenue.desc"}],
    ["Welcome to Hogwarts", "/collection/1241", {}],
    ["Korean dramas", "/discover/tv", {with_original_language:"ko", with_genres:18}],
    ["Telugu and Tamil spotlight", "/discover/movie", {with_original_language:"te|ta", sort_by:"popularity.desc"}],
    ["Avengers collection", "/collection/86311", {}],
    ["Anime", "/discover/tv", {with_original_language:"ja", with_genres:16}]
  ];
  const app = document.getElementById("app"), end = document.createElement("div");
  end.style.height = "1px";
  app.append(end);
  let n = 0, busy = false, fails = 0;
  const watcher = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting || busy) return;
    busy = true;
    const [title, path, params] = ROWS[n % ROWS.length];
    const page = Math.floor(n++ / ROWS.length) % 10 + 1;
    const box = document.createElement("div");
    box.className = "wrap mdr";
    box.innerHTML = `<h2>${title}</h2><div class="mdr-row">${'<i class="mdr-sk"></i>'.repeat(4)}</div>`;
    app.insertBefore(box, end);
    try {
      const data = await get(path, path.startsWith("/discover") ? {...params, page} : params);
      const tv = path.endsWith("/tv");
      box.querySelector(".mdr-row").innerHTML = (data.results || data.parts).filter(m => m.backdrop_path).map(m => `<a class="pc" href="${tv ? "play.html?type=tv&id=" : "movie.html?id="}${Number(m.id)}"><span class="art"><img loading="lazy" src="${tm(m.backdrop_path, "w780")}" alt=""></span><b>${esc(m.title || m.name)}</b><small>${esc((m.release_date || m.first_air_date || "").slice(0, 4))}</small></a>`).join("");
      fails = 0;
    } catch { box.remove(); fails++; }
    busy = false;
    watcher.unobserve(end);
    if (fails < 3) setTimeout(() => watcher.observe(end), 300);
  }, {rootMargin:"400px"});
  watcher.observe(end);
})();
