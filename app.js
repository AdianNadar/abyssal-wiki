/* Abyssal O-Fish-ial Wiki */
(() => {
  "use strict";
  const W = window.WIKI;
  const C = W.content;
  const $page = document.getElementById("page");
  const $side = document.getElementById("side");

  // ------------------------------------------------------------------ helpers
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const titleCase = (s) => String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const num = (v) => (typeof v === "number" ? (Number.isInteger(v) ? String(v) : String(+v.toFixed(2))) : esc(v));
  const pct = (v) => `${Math.round(v * 1000) / 10}%`;
  const RAR = ["common", "uncommon", "rare", "super_rare", "hidden", "unique"];
  const BIOME = Object.fromEntries(W.biomes.map((b) => [b.id, b]));
  const biomeName = (id) => (BIOME[id] ? BIOME[id].title : id === "night" ? "Night (every biome)" : id ? titleCase(id) : "Everywhere");
  const items = W.items, creatures = W.creatures;
  const itemName = (id) => (items[id] ? items[id].name : titleCase(id));
  const creatureName = (c) => (c.title || titleCase(c.id));
  const stationName = (s) => (s ? itemName(s) : "By hand");

  /** A pixel sprite (first frame, or animated through every frame). fit = box px. */
  function sprite(img, fit = 64, opts = {}) {
    if (!img) return `<span class="muted">-</span>`;
    const fw = img.fw || img.w, h = img.fh || img.h;
    let k = Math.max(fw, h) <= fit ? Math.floor(fit / Math.max(fw, h)) : fit / Math.max(fw, h);
    if (opts.scale) k = opts.scale;
    k = Math.max(k, 0.25);
    const w = Math.round(fw * k), hh = Math.round(h * k), full = Math.round(img.w * k), tall = Math.round(img.h * k), top = Math.round((img.row || 0) * h * k);
    const anim = img.frames > 1 && opts.animate !== false;
    const one = (src) =>
      `<span class="sprite${anim ? " anim" : ""}" style="display:inline-block;width:${w}px;height:${hh}px;` +
      `background:url('${src}') 0 -${top}px/${full}px ${tall}px no-repeat;` +
      (anim ? `--end:-${full}px;--steps:${img.frames};--dur:${(img.frames / (opts.fps || 7)).toFixed(2)}s;` : "") + `"></span>`;
    if (img.glow && opts.glow !== false) return `<span class="layer">${one(img.src)}${one(img.glow)}</span>`;
    return one(img.src);
  }
  // ------------------------------------------------------------------ pictures and clips of the game
  const shots = W.shots || {};
  /** One picture, or a clip that plays while it is on screen. */
  function shot(key, cap = "", cls = "") {
    const s = shots[key];
    if (!s) return "";
    const size = `width="${s.w}" height="${s.h}"`, alt = esc(String(cap).replace(/\*\*|\[\[|\]\]/g, "") || titleCase(key.split("/")[1]));
    const pic = s.clip ? `<video class="lazy" src="${s.clip}" poster="${s.img}" ${size} muted loop playsinline preload="none" aria-label="${alt}"></video>`
      : `<a href="${s.img}" target="_blank"><img src="${s.img}" ${size} loading="lazy" alt="${alt}"></a>`;
    return `<figure class="shot ${cls}">${pic}${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
  }
  /** A row of pictures: [[key, caption], ...]; missing ones are left out. */
  const pics = (list, cls = "") => { const h = list.map(([k, c]) => shot(k, c)).join(""); return h ? `<div class="shots ${cls}">${h}</div>` : ""; };
  const watch = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), { rootMargin: "60px" });

  /** Creature art: plankton is drawn as a coloured swarm. */
  function critter(c, fit, opts = {}) {
    if (!c.colors) return sprite(c.img, fit, opts);
    const n = Math.min(c.colors.length, Math.max(3, Math.round(fit / 12))), r = Math.max(3, Math.round(fit / 14));
    let dots = "";
    for (let i = 0; i < n * 2; i++) {
      const col = c.colors[i % c.colors.length], x = (Math.sin(i * 2.4) * 0.38 + 0.5) * fit, y = (Math.cos(i * 1.7) * 0.32 + 0.5) * fit * 0.7;
      dots += `<i style="position:absolute;left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${r}px;height:${r}px;background:${col};box-shadow:0 0 ${r * 2}px ${col}"></i>`;
    }
    return `<span style="position:relative;display:inline-block;width:${fit}px;height:${Math.round(fit * 0.7)}px">${dots}</span>`;
  }
  const itemIcon = (id, fit = 24) => (items[id] ? sprite(items[id].img, fit) : "");
  const chip = (id, n) =>
    `<a class="chip" href="#/item/${esc(id)}"><span class="ic">${itemIcon(id, 24)}</span>${esc(itemName(id))}${n != null ? ` <span class="n">x${n}</span>` : ""}</a>`;
  const creatureLink = (id) => {
    const c = creatures[id];
    if (!c) return esc(titleCase(id));
    return `<a class="chip" href="#/${c.boss ? "boss" : "creature"}/${esc(id)}"><span class="ic">${critter(c, 24, { animate: false })}</span>${esc(creatureName(c))}</a>`;
  };
  const rarity = (c) => (c.rarity ? `<span class="tag rar-${c.rarity}">${esc(c.rarity_name || titleCase(c.rarity))}</span>` : "");
  const thing = (href, art, name, sub) => `<a class="thing" href="${href}"><span class="art">${art}</span><span>${esc(name)}</span>${sub ? `<small>${sub}</small>` : ""}</a>`;
  /** Guide text: escaped, then `code`, **bold** and [[item_id]] / [[creature:id]] links. */
  const fmt = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/\[\[creature:(\w+)\]\]/g, (m, id) => creatureLink(id)).replace(/\[\[(\w+)\]\]/g, (m, id) => (items[id] ? chip(id) : esc(titleCase(id))))
    .replace(/\[([^\[\]]+)\]\((#\/[^)\s]*)\)/g, '<a href="$2">$1</a>');
  const crumbs = (...parts) => `<div class="crumbs"><a href="#/">Home</a>${parts.map((p) => ` &rsaquo; ${p}`).join("")}</div>`;

  function recipeRow(i) {
    const r = W.recipes[i];
    return `<div class="recipe">${r.inputs.map(([id, n]) => chip(id, n)).join('<span class="plus">+</span>')}` +
      `<span class="arrow">&rarr;</span>${chip(r.output, r.count)}` +
      `<span class="at">${r.station ? `at <a href="#/item/${esc(r.station)}">${esc(stationName(r.station))}</a>` : "by hand"}</span></div>`;
  }

  // ------------------------------------------------------------------ weapons: Melee / Ranged / Misc
  const godOnly = (it) => /God mode only/i.test(it.source || "");
  /** Melee (swords, spears, whips, maces, harpoons...), Ranged (guns, launchers, boomerangs, thrown
   *  spears) or Misc (tidal weapons, explosives, utility throwables, god-mode test weapons). */
  function weaponGroup(it) {
    if (godOnly(it) || it.wclass === "Tidal" || !it.wclass) return "Misc";
    if (it.wclass === "Throwable") return it.kind === "spear" ? "Ranged" : "Misc";
    return it.wclass === "Ranged" ? "Ranged" : "Melee";
  }
  const subType = (it) => godOnly(it) ? "God-mode test" : it.wclass === "Tidal" ? "Tidal (uses Tidal Charge)" :
    it.type === "charge" ? "Explosive" : it.type === "throwable" ? (it.kind === "spear" ? "Thrown spear" : "Thrown") :
    ({ sword: "Sword", whip: "Whip", harpoon: (it.throw_speed ? "Mace" : "Harpoon"), lance: "Lance", piston: "Fist", jaws: "Staff",
       tentacles: "Tentacles", launcher: "Launcher", gun: "Gun", boomerang: "Boomerang", book: "Spell book", boltrain: "Storm" }[it.style] ||
     (it.grip != null || it.held ? "Spear" : titleCase(it.style || it.type)));
  /** One line: the main ways to get an item (recipe station, drops, chests, source text). */
  function howToGet(it) {
    const out = [];
    if (godOnly(it)) return `<span class="muted">God mode only</span>`;
    if (it.recipes.length) { const r = W.recipes[it.recipes[0]]; out.push(`Craft${r.station ? ` at ${esc(stationName(r.station))}` : " by hand"}`); }
    const bosses = it.dropped_by.filter((d) => creatures[d.creature] && creatures[d.creature].boss);
    const others = it.dropped_by.filter((d) => !(creatures[d.creature] && creatures[d.creature].boss));
    for (const d of bosses) out.push(`${creatureLink(d.creature)} ${d.one_of ? `1 in ${d.one_of.length}` : pct(d.chance)}`);
    if (others.length) out.push(`Dropped by ${others.slice(0, 2).map((d) => creatureLink(d.creature)).join(" ")}${others.length > 2 ? ` +${others.length - 2}` : ""}`);
    if ((it.chests || []).length) out.push(`Chests: ${[...new Set(it.chests.map((c) => biomeName(c.biome)))].map(esc).join(", ")}`);
    if (!out.length && it.source) out.push(esc(it.source));
    return out.join("<br>") || `<span class="muted">Starting kit / world</span>`;
  }
  const useTime = (it) => (it.cooldown != null ? `${num(it.cooldown)} s` : "-");
  const perSec = (it) => (it.cooldown ? num(Math.round(10 / it.cooldown) / 10) : "-");
  function weaponNotes(it) {
    const n = [];
    if (it.ammo) n.push(`Ammo: ${items[it.ammo] ? esc(itemName(it.ammo)) : esc(titleCase(it.ammo)) + " ammo"}`);
    if (it.tide_cost) n.push(`${num(it.tide_cost)} tide a use`);
    if (it.tide_drain) n.push(`${num(it.tide_drain)} tide/s`);
    if (it.volley) n.push(`${it.volley} shots a volley`);
    if (it.homing) n.push("homing");
    if (it.pierce) n.push(`pierces ${it.pierce}`);
    if (it.blast_damage) n.push(`+${it.blast_damage} blast`);
    if (it.ray_damage) n.push(`+${it.ray_damage} ray`);
    if (it.quake_damage) n.push(`+${it.quake_damage} quake`);
    if (it.shard_damage) n.push(`+${it.shard_damage} shards`);
    if (it.bite_damage) n.push(`${it.bite_damage} bite`);
    if (it.blast) n.push(`blast ${it.blast} px`);
    return n.join(" · ");
  }

  // ------------------------------------------------------------------ item stats
  function statRows(it) {
    const L = C.stat_labels, rows = [];
    rows.push(["Type", `${esc(it.class)}${it.style ? ` (${esc(it.style)})` : ""}`]);
    if (it.class === "Weapon") rows.push(["Weapon class", `<a href="#/weapons">${weaponGroup(it)}</a> · ${esc(subType(it))}`]);
    for (const k of Object.keys(L)) {
      if (!(k in it) || ["kind", "style"].includes(k)) continue;
      let [label, unit] = L[k], v = it[k];
      if (k === "range") v = `${num(v)} px (${Math.round(v / 8 * 10) / 10} tiles)`;
      else if (k === "speed" && it.type === "weapon") { label = "Shot speed"; v = `${num(v)} px/s`; }
      else if (k === "speed" && it.type === "mount") { label = "Mount speed"; v = num(v); }
      else if (k === "speed" && it.type === "throwable") { label = "Throw speed"; v = num(v); }
      else if (k === "speed") v = `${v > 0 ? "+" : ""}${num(v)}%`;
      else if (k === "buff") v = `<a href="#/effects">${esc(titleCase(v))}</a>`;
      else if (k === "ammo") v = items[v] ? chip(v) : `${esc(titleCase(v))} ammo`;
      else if (["swimometer", "metal_detector", "depth_gauge", "dps_meter"].includes(k)) v = "Yes";
      else if (k === "set") v = `<a href="#/item/${esc(it.id)}#set">${esc(titleCase(v))}</a>`;
      else if (k === "mount" || k === "pet") v = creatures[v] ? creatureLink(v) : esc(titleCase(v));
      else if (k === "ally") v = creatures[v] ? creatureLink(v) : esc(titleCase(v));
      else if (k === "slot") v = esc(titleCase(v === "acc" ? "accessory" : v));
      else if (typeof v === "boolean") v = v ? "Yes" : "No";
      else if (typeof v === "number" && ["regen", "defense", "dash_range", "dash_recharge", "mining_speed", "mining_range", "light_bonus", "knockback_resist", "crab_resist", "tide_bonus", "tide_regen", "pickup_range", "attack_speed", "ammo_damage"].includes(k)) v = `${v > 0 ? "+" : ""}${num(v)}${unit ? (unit.startsWith("%") ? unit : " " + unit) : ""}`;
      else v = `${num(v)}${unit ? " " + esc(unit) : ""}`;
      rows.push([label, v]);
    }
    if (it.class === "Weapon" && it.cooldown) rows.push(["Uses per second", perSec(it)]);
    if (it.station) rows.push(["Crafting station", "Yes"]);
    if (it.door) rows.push(["Door", "Opens and closes"]);
    if (it.glow) rows.push(["Glows", "Yes"]);
    return rows;
  }

  // ------------------------------------------------------------------ navigation
  const classes = C.item_classes.filter((c) => Object.values(items).some((i) => i.class === c));
  const plural = (c) => ({ Armour: "Armour", Accessory: "Accessories", Decor: "Furniture & decor" }[c] || c + "s");
  function nav() {
    const n = (href, label, count) => `<a href="${href}">${esc(label)}${count != null ? `<small>${count}</small>` : ""}</a>`;
    const bosses = Object.values(creatures).filter((c) => c.boss);
    $side.innerHTML =
      `<h4>Start here</h4>${n("#/", "Home")}${n("#/page/start", "Getting started")}${n("#/page/controls", "Controls")}${n("#/looks", "Your character")}${n("#/page/settings", "Settings")}` +
      `${n("#/page/progression", "Walkthrough")}${n("#/page/ocean", "The Living Ocean")}${n("#/page/weapons", "Weapons & combat")}${n("#/page/tanks", "Fish tanks & nets")}${n("#/aquarium", "  Creatures in tanks")}` +
      `${n("#/page/building", "Building & decorating")}${n("#/furniture", "  Furniture sets & lights")}${n("#/page/mining", "Mining")}${n("#/page/potions", "Potions & food")}${n("#/page/world", "World & atmosphere")}${n("#/page/structures", "Generated structures")}` +
      `<h4>The ocean</h4>${n("#/biomes", "Biomes", W.biomes.length)}${W.biomes.map((b) => n(`#/biome/${b.id}`, "  " + b.title)).join("")}` +
      `${n("#/spawning", "Spawning")}${n("#/blocks", "Blocks & walls", W.tiles.length)}${n("#/coral", "Coral", W.coral.length)}${n("#/decor", "Decor", W.decor.length)}` +
      `<h4>Creatures</h4>${n("#/page/boy", "The merfolk boy")}${n("#/creatures", "All creatures", Object.keys(creatures).length)}${n("#/bosses", "Bosses", bosses.length)}${n("#/bossdrops", "  Boss drops")}` +
      bosses.map((b) => n(`#/boss/${b.id}`, "  " + creatureName(b))).join("") +
      `<h4>Items</h4>${n("#/items", "All items", Object.keys(items).length)}${n("#/weapons", "Weapons by class", Object.values(items).filter((i) => i.class === "Weapon").length)}${n("#/accessories", "Accessories", Object.values(items).filter((i) => i.slot === "acc" || i.slot === "pet").length)}` +
      classes.map((c) => n(`#/items/${c}`, "  " + plural(c), Object.values(items).filter((i) => i.class === c).length)).join("") +
      `${n("#/rides", "Mounts & pets")}${n("#/crafting", "Crafting", W.recipes.length)}${n("#/effects", "Status effects", W.buffs.length)}` +
      `<h4>Game</h4>${n("#/player", "The player")}${n("#/calculator", "Damage calculator")}${n("#/music", "Music", W.music.length)}`;
  }

  // ------------------------------------------------------------------ pages
  const P = {};

  P.home = () => {
    const bosses = Object.values(creatures).filter((c) => c.boss);
    const feat = (href, art, name, sub) => `<a class="card" href="${href}"><span class="art">${art}</span><b>${esc(name)}</b><small>${sub}</small></a>`;
    const anyItem = (id) => (items[id] ? items[id].img : null);
    const firstOf = (cls) => Object.values(items).find((i) => i.class === cls);
    return `<section class="panel hero"><div>${sprite((creatures.king_crabnaut || {}).img, 120)}</div><div>` +
      `<h1>${esc(C.site.title)} <span>${esc(C.site.subtitle)}</span></h1><p class="lead">${esc(C.site.tagline)}</p>` +
      C.home.intro.map((p) => `<p>${esc(p)}</p>`).join("") +
      `<div class="filters">${C.home.quick.map((q) => `<a class="tag" style="color:var(--accent)" href="${q.href}">${esc(q.label)}</a>`).join("")}</div></div></section>` +
      pics([["biome/reef_main", '<a href="#/biome/reef">Beginner Reef</a>'], ["biome/kelp_main", '<a href="#/biome/kelp">Kelp Forest</a>'], ["biome/rocky_main", '<a href="#/biome/rocky">Rocky Reef</a>'], ["biome/arctic_main", '<a href="#/biome/arctic">Arctic Waters</a>'], ["biome/wrecks_main", '<a href="#/biome/wrecks">The Wrecks</a>'], ["biome/dark_main", '<a href="#/biome/dark">Dark Caverns</a>']]) +
      `<h2>Explore</h2><div class="cards">` +
      feat("#/biomes", sprite((creatures.puffer_spotted || {}).img, 56), "Biomes", `${W.biomes.length} regions`) +
      feat("#/creatures", sprite((creatures.bottlenose_dolphin || {}).img, 64), "Creatures", `${Object.keys(creatures).length} entries`) +
      feat("#/bosses", sprite((bosses[0] || {}).img, 64, { animate: false }), "Bosses", `${bosses.length} so far`) +
      feat("#/weapons", sprite(anyItem("turtle_launcher") || (firstOf("Weapon") || {}).img, 48), "Weapons", "Melee, ranged and misc") +
      feat("#/bossdrops", sprite(anyItem("goliath_trophy") || anyItem("crab_relic"), 48), "Boss drops", "Every boss and its spoils") +
      feat("#/page/tanks", sprite(anyItem("tank_medium"), 48), "Fish tanks & nets", "Catch and keep creatures") +
      feat("#/rides", sprite(anyItem("dolphin_mount"), 48), "Mounts & pets", "Ride them, keep them") +
      feat("#/aquarium", sprite(anyItem("fishbowl"), 48), "Creatures in tanks", "See every one swim") +
      feat("#/furniture", sprite(anyItem("gold_sofa"), 48), "Furniture & lights", "Ten full sets") +
      feat("#/coral", sprite(((W.coral[7] || W.coral[0]).cols[0] || {}).img, 60), "Coral", `${W.coral.length} kinds`) +
      feat("#/page/boy", sprite((creatures.merfolk_boy || {}).img, 60), "The merfolk boy", "Your first friend") +
      feat("#/items/Armour", sprite(anyItem("crabplate_chestpiece") || (firstOf("Armour") || {}).img, 48), "Armour", "Sets and set bonuses") +
      feat("#/items/Tool", sprite(anyItem("crab_axe") || (firstOf("Tool") || {}).img, 48), "Tools", "Picks, shovels, gadgets") +
      feat("#/crafting", sprite(anyItem("anvil"), 48), "Crafting", `${W.recipes.length} recipes`) +
      feat("#/effects", sprite((W.buffs.find((b) => b.img) || {}).img, 40), "Status effects", `${W.buffs.length} buffs & debuffs`) +
      feat("#/blocks", sprite(anyItem("coralstone"), 40), "Blocks & walls", `${W.tiles.length} materials`) +
      feat("#/music", `<span class="note">&#9835;</span>`, "Music", `${W.music.length} tracks`) +
      `</div>`;
  };

  P.page = (id) => {
    const pg = C.pages[id];
    if (!pg) return P.missing();
    let h = `${crumbs(esc(pg.title))}<h1>${esc(pg.title)}</h1>`;
    if (pg.table) {
      h += `<table class="data"><tr><th>Key</th><th>Action</th></tr>` +
        pg.table.map(([k, a]) => `<tr><td>${k.split(" / ").map((x) => `<span class="kbd">${esc(x)}</span>`).join(" / ")}</td><td>${esc(a)}</td></tr>`).join("") + `</table>`;
    }
    if (pg.lead) h += `<p class="lead">${fmt(pg.lead)}</p>`;
    if (pg.pics) h += pics(pg.pics.map(([k, c]) => [k, fmt(c || "")]), pg.pics.length === 1 ? "wide" : "");
    if (pg.toc) h += `<div class="filters">${(pg.sections || []).map((s, i) => `<a class="tag" style="color:var(--accent)" href="#/page/${id}#s-${i}">${esc(s.h)}</a>`).join("")}</div>`;
    (pg.sections || []).forEach((s, i) => {
      h += `<h2 id="s-${i}">${esc(s.h)}</h2>` + (s.p || []).map((p) => `<p>${fmt(p)}</p>`).join("");
      if (s.pics) h += pics(s.pics.map(([k, c]) => [k, fmt(c || "")]), s.wide ? "wide" : "");
      if (s.list) h += `<ul>${s.list.map((x) => `<li>${fmt(x)}</li>`).join("")}</ul>`;
      if (s.table) h += `<table class="data">${s.table.cols.some((c) => c) ? `<tr>${s.table.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>` : ""}` +
        s.table.rows.map((r) => `<tr>${r.map((c) => `<td>${fmt(c)}</td>`).join("")}</tr>`).join("") + `</table>`;
      if (s.items) h += `<div class="grid small">${s.items.filter((x) => items[x]).map((x) => thing(`#/item/${x}`, sprite(items[x].img, 40), items[x].name)).join("")}</div>`;
      if (s.after) h += (s.after || []).map((p) => `<p>${fmt(p)}</p>`).join("");
    });
    return h;
  };

  // ---------------- biomes
  P.biomes = () => `${crumbs("Biomes")}<h1>Biomes</h1><p class="lead">The world runs west to east: ${W.biomes.map((b) => esc(b.title)).join(", ")}. Each biome has its own surface and its own underground.</p>` +
    W.biomes.map((b) => {
      const bg = W.backgrounds.find((x) => b.bg.includes(x.name) && /far/.test(x.name));
      return `<a class="panel" style="display:block;color:inherit;text-decoration:none" href="#/biome/${b.id}"><h2 style="margin-top:0;border:0">${esc(b.title)}</h2>` +
        (shots[`biome/${b.id}_main`] ? shot(`biome/${b.id}_main`, "", "flat") : bg ? `<div class="bgstrip" style="background-image:url('${bg.img.src}');background-size:auto 130px"></div>` : "") +
        `<p>${esc(b.summary || "")}</p><p>${b.creatures.slice(0, 14).map((id) => critter(creatures[id], 32, { animate: false })).join(" ")}</p></a>`;
    }).join("");

  const VIEWS = [["_main", ""], ["_arch", "The coral arch"], ["_vent", "The superhot vent"], ["_arena", "King Crabnaut's arena"], ["_wreck", "A shipwreck"], ["_day", "By day"], ["_high", "Up in the blue water"],
    ["_dawn", "Dawn"], ["_dusk", "Dusk"], ["_night", "At night"], ["_bloom", "During a Tidal Bloom"], ["_cave", "Underground"]];
  const STRUCTS = [["spawn", "The Tide Beacon", "reef"], ["seap_lab", "S.E.A.P. lab", "reef"], ["sand_castle", "Sand castles", "reef"], ["arch", "Reef-stone archway", "reef"], ["clearing", "Glowing clearing", "reef"], ["coral_temple", "Sunken Coral Temple", "reef"],
    ["kelp_cave", "Overgrown cave", "kelp"], ["crate", "Overgrown crates", "kelp"], ["lair", "Moss monster lair", "kelp"], ["under_forest", "Underground forest", "kelp"], ["forager_camp", "Forager's camp", "kelp"],
    ["rock_cave", "Rock caves", "rocky"], ["ruin", "Lost city ruins", "rocky"], ["opening", "Wide openings", "rocky"],
    ["igloo", "Abandoned igloo", "arctic"], ["shrine", "Ice shrine", "arctic"], ["expedition", "Frozen expedition", "arctic"], ["palace", "Ice palace ruin", "arctic"],
    ["bone_cave", "Bone cave", "wrecks"], ["treasure", "Treasure shrine", "wrecks"],
    ["grouper_nest", "Grouper nest", "dark"], ["obelisk_grotto", "Crystal grotto", "dark"], ["lantern_hall", "Angler's lantern hall", "dark"]];
  P.biome = (id) => {
    const b = BIOME[id];
    if (!b) return P.missing();
    const bgs = W.backgrounds.filter((x) => b.bg.includes(x.name));
    const zone = (z) => W.spawns.zones[z];
    let h = `${crumbs('<a href="#/biomes">Biomes</a>', esc(b.title))}<h1>${esc(b.title)}</h1><p class="lead">${esc(b.summary || "")}</p>`;
    const views = Object.keys(shots).filter((k) => k.startsWith(`biome/${id}_`)).sort((a, b) => VIEWS.findIndex((v) => a.includes(v[0])) - VIEWS.findIndex((v) => b.includes(v[0])));
    if (views.length) h += shot(views[0], "", "wide") + pics(views.slice(1).map((k) => [k, (VIEWS.find((v) => k.includes(v[0])) || ["", ""])[1]]));
    else if (bgs.length) h += `<h2>Scenery</h2>` + bgs.map((x) => `<div class="bgstrip-wrap"><div class="bgstrip" style="background-image:url('${x.img.src}');background-size:auto 130px"></div><small>${esc(x.name)} · parallax ${num(x.parallax ?? "")}</small></div>`).join("");
    h += `<h2>Creatures</h2><div class="grid small">${b.creatures.map((cid) => { const c = creatures[cid]; return thing(`#/${c.boss ? "boss" : "creature"}/${cid}`, critter(c, 56), creatureName(c), rarity(c)); }).join("")}</div>`;
    const sights = STRUCTS.filter((x) => x[2] === id && shots["struct/" + x[0]]);
    if (sights.length) h += `<h2>Structures</h2>${pics(sights.map((x) => ["struct/" + x[0], `<b>${esc(x[1])}</b>`]))}<p><a href="#/page/structures">All about structures &rarr;</a></p>`;
    for (const z of [id, id + ".under"]) if (zone(z)) h += `<h2>Spawns: ${z.endsWith(".under") ? "underground" : "surface"}</h2>` + spawnTable(zone(z));
    if (zone("night")) h += `<h2>Spawns: every surface at night</h2><p>From 8 PM to 6 AM these join the surface list above (hostile cap +50%, passive cap -70%).</p>` + spawnTable(zone("night"));
    if (b.loot && b.loot.length) h += `<h2>Chest loot</h2><p>Chests match where they are: wooden on the surface, the biome\'s own chest underground, and 1 in 10 underground chests is a <b>gold chest</b> with far better loot. Each box below is one part of the chest: \"1 of these\" picks one, \"always\" gives every one, \"each rolled\" rolls each separately. The percentage is the chance a chest holds that item; the number is how many you get.</p>` + b.loot.map(lootDiagram).join("");
    return h;
  };

  // one chest kind as a flow diagram: chest -> main prize -> + supplies -> + basics -> + bonus
  function lootDiagram(c) {
    const amt = (r) => (r.lo === r.hi ? (r.lo > 1 ? `x${r.lo}` : "") : `x${r.lo}-${r.hi}`);
    const tier = (t) => `<div class="loot-tier"><div class="loot-head"><b>${esc(t.name)}</b><small>${esc(t.rule)}</small></div>` +
      t.rows.slice().sort((a, b) => b.pct - a.pct).map((r) =>
        `<a class="loot-row" href="#/item/${esc(r.id)}"><span class="ic">${itemIcon(r.id, 22)}</span><span class="nm">${esc(itemName(r.id))} <small>${amt(r)}</small></span>` +
        `<span class="bar"><i style="width:${Math.min(100, r.pct)}%"></i></span><span class="pc">${r.pct}%</span></a>`).join("") + `</div>`;
    return `<div class="panel loot"><div class="loot-title"><span class="ic">${itemIcon(c.chest, 40)}</span><div><h3>${esc(c.kind)}</h3><small>${esc(c.where)} (${esc(itemName(c.chest))})</small></div></div>` +
      `<div class="loot-flow">${c.tiers.map(tier).join('<div class="loot-arrow">+</div>')}</div></div>`;
  }

  const AFTER = { goliath: "the Dark Goliath" };
  const afterTxt = (r) => (r.after ? `<br><small class="muted">after ${esc(AFTER[r.after] || titleCase(r.after))} is beaten</small>` : "");
  function spawnTable(rows) {
    return `<table class="data"><tr><th>Creature</th><th>Max</th><th>Where</th><th>Chance</th><th>Points</th><th>Class</th><th>When</th></tr>` +
      rows.map((r) => {
        const c = creatures[r.name];
        const members = c ? [r.name] : Object.values(creatures).filter((x) => x.group === r.name || x.id.startsWith(r.name + "_")).map((x) => x.id);
        return `<tr><td>${members.length === 1 ? creatureLink(members[0]) : `${esc(titleCase(r.name))} <small class="muted">(any of ${members.length})</small>`}</td>` +
          `<td>${r.max}</td><td>${esc(r.habitat.replace(/_/g, " "))}</td><td>${pct(r.chance)}</td><td>${r.points}</td><td class="${r.class === "hostile" ? "bad" : "good"}">${esc(r.class)}</td><td>${r.when === "any" ? "always" : esc(r.when)}${afterTxt(r)}</td></tr>`;
      }).join("") + `</table>`;
  }

  P.spawning = () => {
    return `${crumbs("Spawning")}<h1>Spawning</h1><p class="lead">Creatures only live around you. Every few seconds new ones appear from the list of the place you are in (a biome's surface or its caves), out of sight, as long as the area isn't already too busy. Each creature uses up <b>points</b> (1-4) of its class's cap.</p>` +
      Object.entries(W.spawns.zones).map(([z, rows]) => { const [bid, u] = z.split("."); return bid === "night" ? `<h2>Every surface at night</h2>${spawnTable(rows)}` : `<h2><a href="#/biome/${bid}">${esc(biomeName(bid))}</a>${u ? " underground" : ""}</h2>${spawnTable(rows)}`; }).join("");
  };

  P.blocks = () => {
    const blockItems = Object.values(items).filter((i) => i.type === "block");
    const wallItems = Object.values(items).filter((i) => i.type === "wall");
    const tileStrip = (t) => {
      const r0 = (t.atlas_rows || [0])[0], k = 3;
      return `<span class="sprite" style="display:inline-block;width:${8 * k}px;height:${8 * k}px;background:url('${t.img.src}') -${15 * 8 * k}px -${r0 * 8 * k}px/${t.img.w * k}px ${t.img.h * k}px"></span>`;
    };
    return `${crumbs("Blocks & walls")}<h1>Blocks & walls</h1><p class="lead">Terrain is built from 8x8 blocks that join up with their neighbours. Walls sit behind blocks and can be dug out with right-click.</p>` +
      `<h2>Block items</h2><div class="grid small">${blockItems.map((i) => thing(`#/item/${i.id}`, sprite(i.img, 40), i.name, i.tier != null ? `tier ${i.tier}` : "")).join("")}</div>` +
      `<h2>Wall items</h2><div class="grid small">${wallItems.map((i) => thing(`#/item/${i.id}`, sprite(i.img, 40), i.name)).join("")}</div>` +
      `<h2>Terrain materials</h2><p><b>HP</b> is how much mining damage a block takes (walls take half); a tool mines blocks up to its <b>tier</b> (tier 9: nothing can mine it). Shovels hit <b>soft</b> ground harder. See <a href="#/page/mining">Mining</a>.</p>` +
      `<table class="data"><tr><th></th><th>Material</th><th>HP</th><th>Tier</th><th>About</th></tr>${W.tiles.map((t) => `<tr><td>${tileStrip(t)}</td><td><b>${esc(titleCase(t.name))}</b>${t.soft ? ' <small class="muted">soft</small>' : ""}</td><td>${t.hp != null ? t.hp : "-"}</td><td>${t.tier != null ? (t.tier >= 9 ? "-" : t.tier) : "-"}</td><td>${esc(t.desc)}</td></tr>`).join("")}</table>`;
  };

  P.decor = (kind) => {
    const kinds = [...new Set(W.decor.map((d) => d.kind || "other"))].sort();
    const list = W.decor.filter((d) => !kind || (d.kind || "other") === kind);
    return `${crumbs(kind ? `<a href="#/decor">Decor</a>` : "Decor", ...(kind ? [esc(titleCase(kind))] : []))}<h1>Decor${kind ? ": " + esc(titleCase(kind)) : ""}</h1>` +
      `<p class="lead">The plants, corals, rocks, ruins and wreckage dressing the world. Glowing pieces light up caves; many sway with the current.</p>` +
      `<div class="filters"><button class="${kind ? "" : "on"}" onclick="location.hash='#/decor'">All</button>${kinds.map((k) => `<button class="${k === kind ? "on" : ""}" onclick="location.hash='#/decor/${k}'">${esc(titleCase(k))}</button>`).join("")}</div>` +
      `<div class="grid small">${list.map((d) => `<div class="thing" title="${esc(d.desc)}"><span class="art">${sprite(d.img, 60)}</span><span>${esc(titleCase(d.name))}</span><small>${esc(titleCase(d.kind || ""))}${d.glow ? " · glows" : ""}</small></div>`).join("")}</div>`;
  };

  // ---------------- creatures
  let cf = { biome: "", rarity: "", disp: "" };
  P.creatures = () => {
    const all = Object.values(creatures).filter((c) => !c.boss);
    const list = all.filter((c) => (!cf.biome || c.biome === cf.biome) && (!cf.rarity || c.rarity === cf.rarity) && (!cf.disp || (cf.disp === "hostile") === (c.disposition === "hostile")))
      .sort((a, b) => (W.biomes.findIndex((x) => x.id === a.biome) - W.biomes.findIndex((x) => x.id === b.biome)) || (RAR.indexOf(a.rarity) - RAR.indexOf(b.rarity)) || creatureName(a).localeCompare(creatureName(b)));
    const f = (key, val, label) => `<button class="${cf[key] === val ? "on" : ""}" data-f="${key}" data-v="${val}">${label}</button>`;
    let h = `${crumbs("Creatures")}<h1>Creatures</h1><p class="lead">Everything that lives in the ocean, as recorded in the Fishapedia. Colour and size variants share a Fishapedia entry. Bosses have <a href="#/bosses">their own pages</a>.</p>` +
      `<div class="filters">${f("biome", "", "All biomes")}${W.biomes.map((b) => f("biome", b.id, esc(b.title))).join("")}</div>` +
      `<div class="filters">${f("rarity", "", "Any rarity")}${RAR.map((r) => f("rarity", r, `<span class="rar-${r}">${titleCase(r)}</span>`)).join("")}` +
      ` &nbsp; ${f("disp", "", "Any temper")}${f("disp", "hostile", '<span class="bad">Hostile</span>')}${f("disp", "passive", '<span class="good">Not hostile</span>')}</div>` +
      `<p class="muted">${list.length} shown</p>`;
    let last = null;
    for (const c of list) {
      if (c.biome !== last) { if (last !== null) h += "</div>"; h += `<h2>${esc(biomeName(c.biome))}</h2><div class="grid">`; last = c.biome; }
      h += thing(`#/creature/${c.id}`, critter(c, 60), creatureName(c), rarity(c) + (c.disposition === "hostile" ? '<span class="tag bad">Hostile</span>' : ""));
    }
    return h + (last !== null ? "</div>" : "");
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-f]");
    if (!b) return;
    cf[b.dataset.f] = b.dataset.v;
    render();
  });

  /** Every attack's damage on a creature: [key, value] for each *damage / *_contact field, biggest first. */
  const damageRows = (c) => Object.entries(c).filter(([k, v]) => typeof v === "number" && v > 0 && (/damage/.test(k) || /_contact$/.test(k)))
    .sort((a, b) => b[1] - a[1]);
  /** Damage you take from a hit: the hit minus half your defense, at least 1% of the hit (and 1). */
  const taken = (hit, def) => Math.max(1, Math.round(Math.max(hit * 0.01, hit - def / 2)));
  const DEFS = [0, 20, 40, 60];
  function damageTable(c) {
    const rows = damageRows(c);
    if (!rows.length) return "";
    return `<table class="data"><tr><th>Attack</th><th>Damage</th>${DEFS.map((d) => `<th>You take at ${d} defense</th>`).join("")}</tr>` +
      rows.map(([k, v]) => `<tr><td>${esc(C.damage_labels[k] || titleCase(k.replace(/_damage/, "")))}</td><td><b>${num(v)}</b></td>${DEFS.map((d) => `<td>${taken(v, d)}</td>`).join("")}</tr>`).join("") +
      `</table><p class="muted">Damage you take = the hit minus half your defense, but never less than 1% of the hit. "Second form" attacks are used once the boss changes form.</p>`;
  }
  function creatureInfo(c) {
    const rows = [];
    const add = (k, v) => rows.push([k, v]);
    add("Biome", `<a href="#/biome/${c.biome}">${esc(biomeName(c.biome))}</a>`);
    if (c.rarity) add("Rarity", rarity(c));
    add("Temper", c.disposition === "hostile" ? '<span class="bad">Hostile</span>' : c.disposition === "friendly" ? '<span class="good">Shy / friendly</span>' : "Passive - bites back");
    add("Life", num(c.hp));
    for (const [k, v] of damageRows(c)) add(`${C.damage_labels[k] || titleCase(k.replace(/_damage/, ""))} damage`, num(v));
    if (c.speed != null) add("Speed", num(c.speed));
    if (!c.boss) add("Weight", `${num(c.kg)} kg`);
    if (c.ai || c.behaviour) add("Behaviour", esc(titleCase(c.temper ? `${c.ai} (${c.temper})` : (c.ai || c.behaviour))));
    if (c.sting) add("Sting", `<a href="#/effects">${esc(titleCase(c.sting))}</a>`);
    if (c.pack) add("Pack size", `${c.pack[0]}-${c.pack[1]}`);
    add("Fish", c.fish ? "Yes" : "No");
    if (c.bestiary && c.bestiary !== c.id) add("Fishapedia entry", esc(titleCase(c.bestiary)));
    return rows;
  }
  function dropsBlock(c) {
    const drops = c.drops_all || [];
    if (!drops.length && !(c.drop_one || []).length) return `<p class="muted">Drops nothing.</p>`;
    let h = `<table class="data"><tr><th>Item</th><th>Amount</th><th>Chance</th></tr>` +
      drops.map((d) => `<tr><td>${chip(d[0])}</td><td>${d[2] === d[3] ? d[2] : `${d[2]}-${d[3]}`}</td><td>${pct(d[1])}${d[4] === "bonus" ? ' <small class="muted">(rolled on its own)</small>' : ""}</td></tr>`).join("") + `</table>`;
    if ((c.drop_one || []).length) h += `<h3>Plus exactly one of</h3><table class="data"><tr><th>Item</th><th>Chance</th></tr>` +
      c.drop_one.map((id) => `<tr><td>${chip(id)}</td><td>1 in ${c.drop_one.length} (${pct(1 / c.drop_one.length)})</td></tr>`).join("") + `</table>`;
    return h;
  }
  function infobox(title, art, rows, extra = "") {
    return `<aside class="infobox"><div class="title">${esc(title)}</div><div class="art">${art}</div>` +
      `<table>${rows.map(([k, v]) => (k === "-" ? `<tr><td colspan="2" class="sub">${v}</td></tr>` : `<tr><td>${esc(k)}</td><td>${v}</td></tr>`)).join("")}</table>${extra}</aside>`;
  }

  P.creature = (id) => {
    const c = creatures[id];
    if (!c) return P.missing();
    if (c.boss) return P.boss(id);
    const art = critter(c, 150, { fps: c.fps || 7 }) + (c.sheet_imgs || []).map((s) => sprite(s, 90)).join("");
    let body = `<p class="lead">${esc(c.desc)}</p>`;
    if (id === "merfolk_boy") body += `<p><a href="#/page/boy"><b>Read his own page &rarr;</b></a></p>` + pics([["boy/home", ""]], "wide");
    body += pics([["wild/" + id, (c.spawns || []).length ? "In the wild" : ""], ["tank/" + id, "In a tank"]]);
    if (damageRows(c).length) body += `<h2>Damage</h2>${damageTable(c)}`;
    body += `<h2>Drops</h2>${dropsBlock(c)}`;
    if (c.spawns) body += `<h2>Where it spawns</h2><table class="data"><tr><th>Zone</th><th>Where</th><th>Max at once</th><th>Chance</th><th>When</th></tr>` +
      c.spawns.map((s) => { const [bid, u] = s.zone.split("."); return `<tr><td>${bid === "night" ? "Every surface" : `<a href="#/biome/${bid}">${esc(biomeName(bid))}</a>`}${u ? " underground" : ""}</td><td>${esc(s.habitat.replace(/_/g, " "))}</td><td>${s.max}</td><td>${pct(s.chance)}</td><td>${s.when === "any" ? "always" : esc(s.when)}${afterTxt(s)}</td></tr>`; }).join("") + `</table>`;
    const kin = Object.values(creatures).filter((x) => x.id !== c.id && x.bestiary === c.bestiary);
    if (kin.length) body += `<h2>Variants</h2><div class="grid small">${kin.map((x) => thing(`#/creature/${x.id}`, critter(x, 48), creatureName(x), rarity(x))).join("")}</div>`;
    return `${crumbs('<a href="#/creatures">Creatures</a>', `<a href="#/biome/${c.biome}">${esc(biomeName(c.biome))}</a>`, esc(creatureName(c)))}<h1>${esc(creatureName(c))}</h1>` +
      `<div class="article"><div class="body">${body}</div>${infobox(creatureName(c), art, creatureInfo(c))}</div>`;
  };

  // ---------------- bosses
  P.bosses = () => {
    const bosses = Object.values(creatures).filter((c) => c.boss).sort((a, b) => (a.boss_n || 99) - (b.boss_n || 99));
    return `${crumbs("Bosses")}<h1>Bosses</h1><p class="lead">The great guardians of the deep. Each sleeps somewhere in the world until you wake it.</p>` +
      bosses.map((b) => `<a class="panel" href="#/boss/${b.id}" style="display:flex;gap:20px;align-items:center;color:inherit;text-decoration:none">${shots["boss/" + b.id] ? shot("boss/" + b.id, "", "side") : sprite(b.img, 140)}<div><h2 style="margin-top:0;border:0">#${b.boss_n || "?"} ${esc(creatureName(b))}</h2><p>${esc(b.desc)}</p><p>${rarity(b)}<span class="tag">${esc(biomeName(b.biome))}</span></p><p>Life <b>${num(b.hp)}</b> · hits for <b>${(() => { const d = damageRows(b).map((x) => x[1]); return d.length ? `${Math.min(...d)}-${Math.max(...d)}` : "-"; })()}</b></p><p class="muted">Drops: ${(b.drops_all || []).concat((b.drop_one || []).map((x) => [x])).map((d) => esc(itemName(d[0]))).join(", ")}</p></div></a>`).join("") +
      `<p><a href="#/bossdrops">Every boss's drops in one table &rarr;</a></p>`;
  };
  P.boss = (id) => {
    const c = creatures[id];
    if (!c) return P.missing();
    const g = (C.bosses || {})[id] || {};
    const rows = creatureInfo(c);
    rows.splice(1, 0, ["Boss", `#${c.boss_n || "?"}`]);
    if (c.slam_radius) rows.push(["Shockwave", `${num(c.slam_radius)} px (${num(c.slam_radius / 8)} tiles)`]);
    if (c.colours) rows.push(["Colours", c.colours.map((x) => esc(titleCase(x))).join(", ")]);
    let body = `<p class="lead">${esc(c.desc)}</p>`;
    body += shot("boss/" + id, "", "wide");
    if (g.where) body += `<h2>Where</h2><p>${esc(g.where)} <a href="#/biome/${c.biome}">${esc(biomeName(c.biome))}</a></p>`;
    if (g.summon) body += `<h2>Summoning</h2><ol>${g.summon.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
    if (g.attacks) {
      const dmg = (t) => esc(t).replace(/\{(\w+)\}/g, (m, k) => c[k] != null ? `<b>${num(c[k])}</b>` : "?");
      body += `<h2>Attacks</h2><table class="data"><tr><th>Attack</th><th>Damage</th><th>What it does</th></tr>` +
        g.attacks.map((a) => `<tr><td><b>${esc(a.h)}</b></td><td>${dmg(a.dmg)}</td><td>${esc(a.p)}</td></tr>`).join("") + `</table>`;
    } else body += `<h2>Attacks & damage</h2>${damageTable(c)}`;
    body += pics([["boss/" + id + "_2", "Its second form"]], "wide");
    if (g.phases) body += `<h2>Phases</h2>${g.phases.map((p) => `<div class="phase"><b>${esc(p.h)}</b><p>${esc(p.p)}</p></div>`).join("")}`;
    const MINIONS = { king_crabnaut: /knight|minion/, dead_swarm: /^(damned_fish|wrecked_mini|vengeful_snapper)$/ };
    const minions = Object.values(creatures).filter((x) => x.rarity === "hidden" && x.biome === c.biome && MINIONS[id] && MINIONS[id].test(x.id));
    if (minions.length) body += `<h2>Minions</h2><div class="grid">${minions.map((m) => thing(`#/creature/${m.id}`, (m.sheet_imgs || []).slice(0, 1).map((s) => sprite(s, 64)).join("") || sprite(m.img, 64), creatureName(m), `Life ${m.hp} · hits for ${(damageRows(m)[0] || [0, "-"])[1]}`)).join("")}</div>`;
    if (g.gear) {
      const row = (lbl, ids) => ids && ids.length ? `<tr><td><b>${lbl}</b></td><td>${ids.filter((x) => items[x]).map((x) => chip(x)).join(" ")}</td></tr>` : "";
      body += `<h2>Recommended gear</h2>${g.gear.note ? `<p>${esc(g.gear.note)}</p>` : ""}<table class="data">` +
        row("Armour", g.gear.armour) + row("Weapons", g.gear.weapons) + row("Accessories", g.gear.accessories) + `</table>`;
    }
    body += `<h2>Drops</h2>${dropsBlock(c)}`;
    if (g.tips) body += `<h2>Tips</h2><ul>${g.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
    return `${crumbs('<a href="#/bosses">Bosses</a>', esc(creatureName(c)))}<h1>${esc(creatureName(c))}</h1>` +
      `<div class="article"><div class="body">${body}</div>${infobox(creatureName(c), sprite(c.img, 260), rows)}</div>`;
  };

  // ---------------- items
  P.items = (cls) => {
    const list = Object.values(items).filter((i) => !cls || i.class === cls).sort((a, b) => a.name.localeCompare(b.name));
    let h = `${crumbs(cls ? `<a href="#/items">Items</a>` : "Items", ...(cls ? [esc(cls)] : []))}<h1>${cls ? esc(cls) : "All items"}</h1>`;
    if (cls === "Weapon" || cls === "Tool" || cls === "Armour" || cls === "Accessory") {
      const cols = { Weapon: ["damage", "range", "cooldown", "knockback"], Tool: ["power", "use_time", "tier", "reach", "damage"], Armour: ["slot", "defense", "set"], Accessory: [] }[cls];
      h += `<table class="data"><tr><th></th><th>Item</th>${cols.map((k) => `<th>${esc(C.stat_labels[k][0])}</th>`).join("")}<th>Effect</th></tr>` +
        list.map((i) => `<tr><td>${sprite(i.img, 32)}</td><td><a href="#/item/${i.id}"><b>${esc(i.name)}</b></a></td>${cols.map((k) => `<td>${i[k] != null ? (k === "range" ? `${Math.round(i[k] / 8 * 10) / 10} tiles` : esc(titleCase(String(i[k])))) : "-"}</td>`).join("")}<td class="muted">${esc(i.desc)}</td></tr>`).join("") + `</table>`;
      return h;
    }
    if (!cls) {
      for (const c of classes) {
        const l = list.filter((i) => i.class === c);
        h += `<h2><a href="#/items/${c}">${esc(c)}</a> <small class="muted">${l.length}</small></h2><div class="grid small">${l.map((i) => thing(`#/item/${i.id}`, sprite(i.img, 40), i.name)).join("")}</div>`;
      }
      return h;
    }
    return h + `<div class="grid small">${list.map((i) => thing(`#/item/${i.id}`, sprite(i.img, 40), i.name, esc(i.type))).join("")}</div>`;
  };

  const FURN = { wood: "Wooden", coral: "Coral", sandstone: "Sandstone", mossy: "Mossy", frost: "Frost", glacial: "Glacial", grave: "Grave", glass: "Glass", gold: "Gold", titanium: "Titanium" };
  const PIECES = ["chair", "table", "door", "chest", "sofa", "lamp", "chandelier", "lantern"];
  /** Which furniture set an item belongs to ("" = none). */
  function furnSet(id) {
    if (id === "glow_lantern") return "wood";
    const [a, b] = id.split("_");
    return FURN[a] && PIECES.includes(b) && id === a + "_" + b ? a : "";
  }
  P.furniture = () => {
    const lights = Object.values(items).filter((i) => i.type === "light");
    return `${crumbs("Furniture sets & lights")}<h1>Furniture sets & lights</h1><p class="lead">Ten materials, each with the same eight pieces: chair, table, door, chest, sofa, lamp, chandelier and lantern.</p>` +
      `<div class="filters">${Object.entries(FURN).map(([k, n]) => `<a class="tag" style="color:var(--accent)" href="#/furniture#f-${k}">${n}</a>`).join("")}<a class="tag" style="color:var(--gold)" href="#/furniture#f-lights">Lights</a></div>` +
      Object.entries(FURN).map(([k, n]) => `<h2 id="f-${k}">${n}</h2>${shot("set/" + k, "", "wide")}<p>${PIECES.map((x) => (x === "lantern" && k === "wood" ? "glow_lantern" : `${k}_${x}`)).filter((x) => items[x]).map((x) => chip(x)).join(" ")}</p>`).join("") +
      `<h2 id="f-lights">Torches & lanterns</h2><p>Every light stands on a floor, hangs on a wall or from a ceiling, and glows in its own colour.</p><div class="shots">${lights.map((i) => shot("light/" + i.id, chip(i.id))).join("")}</div>`;
  };

  // ---------------- mounts and pets
  P.rides = () => {
    const row = (i) => `<h2 id="r-${i.id}"><a href="#/item/${i.id}">${esc(i.name)}</a></h2><p>${esc((C.accessories || {})[i.id] || i.desc)}</p>${shot("ride/" + i.id, "", "wide")}<p><b>How to get it:</b> ${howToGet(i)}</p>`;
    const of = (f) => Object.values(items).filter(f).map(row).join("");
    return `${crumbs("Mounts & pets")}<h1>Mounts & pets</h1><p class="lead">Mounts carry you across the ocean: put one in your mount slot and ride it. Pets go in the pet slot and follow you wherever you swim.</p>` +
      `<h1>Mounts</h1>${of((i) => i.type === "mount")}<h1>Pets</h1>${of((i) => i.slot === "pet" || shots["ride/" + i.id] && i.type !== "mount")}`;
  };

  // ---------------- every creature in a tank
  P.aquarium = (b) => {
    const all = Object.values(creatures).filter((c) => shots["tank/" + c.id] && (!b || c.biome === b)).sort((x, y) => creatureName(x).localeCompare(creatureName(y)));
    return `${crumbs('<a href="#/page/tanks">Fish tanks & nets</a>', "Creatures in tanks")}<h1>Creatures in tanks</h1><p class="lead">Every creature in the ocean in a glass tank. (A few of these are too big, too quick or too slippery for your nets: see <a href="#/page/tanks">Fish tanks & nets</a>.)</p>` +
      `<div class="filters"><a class="tag" style="color:var(${b ? "--dim" : "--accent"})" href="#/aquarium">All</a>${W.biomes.map((x) => `<a class="tag" style="color:var(${b === x.id ? "--accent" : "--dim"})" href="#/aquarium/${x.id}">${esc(x.title)}</a>`).join("")}</div><p class="muted">${all.length} shown</p>` +
      `<div class="shots small">${all.map((c) => shot("tank/" + c.id, `<a href="#/creature/${c.id}">${esc(creatureName(c))}</a>`)).join("")}</div>`;
  };

  // ---------------- coral
  P.coral = () => {
    const where = { floor: "floors", wall: "walls", ceil: "ceilings" };
    const at = (l) => l.map((b) => `<a href="#/biome/${b}">${esc(biomeName(b))}</a>`).join(", ");
    return `${crumbs("Coral")}<h1>Coral</h1><p class="lead">${W.coral.length} kinds of coral grow across the ocean, each in ${W.coral[0].cols.length} colours. One colour of every kind <b>glows</b> in the dark.</p>` +
      pics([["world/coral_reef", "Coral on the Beginner Reef"], ["world/coral_rocky", "Coral on the Rocky Reef"], ["world/coral_cave", "A glowing cave"]]) +
      `<h2>How it grows</h2><ul><li>Coral grows in patches of two or three kinds, with the big pieces in the middle and small ones carpeting the edges. Each kind keeps to one colour in a patch.</li>` +
      `<li>Glowing coral is rare on the seabed (about 3 in 100 pieces) and common underground (about 3 in 10). Small sealed caves can fill up with a single kind in a single colour.</li>` +
      `<li>Coral won't take root among sea grass, kelp or other plants, and it is much rarer on bare sand.</li>` +
      `<li>Any tool or weapon breaks it. A piece drops ${chip("coral")} (two from the big ones), and a glowing piece also drops ${chip("biog")}. Broken coral doesn't grow back.</li>` +
      `<li>In <a href="#/biome/wrecks">The Wrecks</a> the coral is bleached: the same shapes, dead and white. It doesn't glow and drops nothing.</li></ul>` +
      `<h2>Every kind</h2>` + W.coral.map((c) => `<div class="panel" id="c-${c.id}"><h3 style="margin-top:0">${esc(c.name)}</h3><p>${esc(c.desc)}</p>` +
        `<div class="corals">${c.cols.map((x) => `<span class="${x.glows ? "glowing" : ""}" title="${esc(x.name)}">${sprite(x.img, 96, { scale: 2 })}<small>${x.glows ? "&#10022; " : ""}${esc(titleCase(x.name))}</small></span>`).join("")}</div>` +
        `<p class="muted">Grows on ${c.mounts.map((m) => where[m]).join(", ")}, up to ${c.sizes} blocks. Found in: ${at(c.biomes) || "caves only"}${c.caves.length ? ` · in the caves of: ${at(c.caves)}` : ""}</p></div>`).join("");
  };

  // ---------------- the character creator
  P.looks = () => {
    const L = W.looks, name = { hair: "Hair", eye: "Eyes", skin: "Skin", top: "Top", belt: "Belt", tail: "Tail" };
    const sw = (o) => `<span class="swatch"><i style="background:${esc(o.hex)}"></i>${esc(o.name)}</span>`;
    return `${crumbs("Your character")}<h1>Your character</h1><p class="lead">Every diver is made in the character creator: a name, one of ${L.styles.length} hair styles, and a colour for everything else.</p>` +
      shot("menu/creator", "", "wide") +
      `<h2>How it works</h2><ul><li>Press <b>Single Player</b> on the title screen, then <b>New Character</b>. You can keep up to 5 characters, and any of them can visit any world.</li>` +
      `<li>Click the preview to switch between floating and swimming. The dice picks a random name, and <b>Randomize</b> a whole random look.</li>` +
      `<li>Pick a preset colour, or move the <b>Hue</b>, <b>Saturation</b> and <b>Brightness</b> sliders to mix your own. Your fins match your tail unless you give them a colour of their own.</li>` +
      `<li>Looks are only looks: every character starts with the same tools.</li></ul>` +
      `<h2>Hair styles</h2><div class="grid">${L.styles.map((s) => `<div class="thing"><span class="art" style="height:132px">${sprite(s.img, 128, { fps: 7 })}</span><span>${esc(s.name)}</span></div>`).join("")}</div>` +
      pics([["menu/hair", "Mixing a hair colour"], ["menu/fins", "Mixing a fin colour"]]) +
      `<h2>Preset colours</h2><table class="data"><tr><th>Part</th><th>Colours</th></tr>${Object.keys(name).filter((k) => L.colours[k]).map((k) => `<tr><td><b>${name[k]}</b></td><td>${L.colours[k].map(sw).join("")}</td></tr>`).join("")}` +
      `<tr><td><b>Fins</b></td><td>Match your tail, or any tail colour</td></tr></table>`;
  };

  P.item = (id) => {
    const it = items[id];
    if (!it) return P.missing();
    let art = sprite(it.img, 140);
    if (it.held_img) art += sprite(it.held_img, 140);
    if (it.open_img) art += sprite(it.open_img, 140);
    let body = `<p class="lead">${esc(it.desc)}</p>`;
    if (it.clip) body += `<video class="clip" src="${it.clip}" autoplay loop muted playsinline aria-label="${esc(it.name)} used on a Training Dummy"></video>`;
    const fs = furnSet(id);
    if (it.type === "light") body += shot("light/" + id, "Lighting up a dark cave: on the floor, on the walls and hung from the roof", "wide");
    else if (shots["ride/" + id]) body += shot("ride/" + id, it.type === "mount" ? "Out for a ride" : "Keeping you company", "wide");
    else body += shot("placed/" + id, "Placed");
    if (fs) {
      const set = Object.keys(items).filter((x) => furnSet(x) === fs);
      body += `<h2>The ${esc(FURN[fs])} set</h2>${shot("set/" + fs, `Every piece of the ${esc(FURN[fs])} set in one room`, "wide")}<div class="grid small">${set.map((x) => thing(`#/item/${x}`, sprite(items[x].img, 40), items[x].name, x === id ? "this one" : "")).join("")}</div>`;
    }
    body += `<h2>How to get it</h2>`;
    let got = false;
    if (it.recipes.length) { got = true; body += `<h3>Crafting</h3>` + it.recipes.map(recipeRow).join(""); }
    if (it.dropped_by.length) {
      got = true;
      body += `<h3>Dropped by</h3><table class="data"><tr><th>Creature</th><th>Amount</th><th>Chance</th></tr>` +
        it.dropped_by.map((d) => `<tr><td>${creatureLink(d.creature)}</td><td>${d.min === d.max ? d.min : `${d.min}-${d.max}`}</td><td>${d.one_of ? `1 in ${d.one_of.length} (one of ${d.one_of.map((x) => esc(itemName(x))).join(", ")})` : pct(d.chance)}${d.bonus ? ' <small class="muted">(a bonus roll on top of the other drops)</small>' : ""}</td></tr>`).join("") + `</table>`;
    }
    if ((it.chests || []).length) {
      got = true;
      body += `<h3>Found in chests</h3><table class="data"><tr><th>Biome</th><th>Chest</th><th>Amount</th><th>Chance per chest</th></tr>` +
        it.chests.map((c) => `<tr><td><a href="#/biome/${c.biome}">${esc(biomeName(c.biome))}</a></td><td>${esc(c.kind)}</td><td>${c.lo === c.hi ? c.lo : `${c.lo}-${c.hi}`}</td><td>${c.pct}%</td></tr>`).join("") + `</table>`;
    }
    if (it.source) { got = true; body += `<p>${esc(it.source)}</p>`; }
    if (!got) body += `<p class="muted">Found in the world or given at the start.</p>`;
    if (it.set) {
      const set = Object.values(items).filter((x) => x.set === it.set);
      body += `<h2 id="set">${esc(titleCase(it.set))} set</h2><p>Wear all three pieces for the set bonus (see each piece's description).</p><div class="grid small">${set.map((x) => thing(`#/item/${x.id}`, sprite(x.img, 40), x.name, `${titleCase(x.slot)} · ${x.defense} def`)).join("")}</div>`;
    }
    if (it.used_in.length) body += `<h2>Used in</h2>` + it.used_in.map(recipeRow).join("");
    if (it.station) {
      const here = W.recipes.map((r, i) => [r, i]).filter(([r]) => r.station === it.id);
      body += `<h2>Crafted here (${here.length})</h2>` + here.map(([, i]) => recipeRow(i)).join("");
    }
    if (it.buff) {
      const b = W.buffs.find((x) => x.id === it.buff);
      if (b) body += `<h2>Effect</h2><div class="panel" style="display:flex;gap:12px;align-items:center">${sprite(b.img, 32)}<div><b class="${b.good ? "good" : "bad"}">${esc(b.name)}</b> for ${num(it.buff_time)} s<br><span class="muted">${esc(b.desc)}</span></div></div>`;
    }
    return `${crumbs('<a href="#/items">Items</a>', `<a href="#/items/${it.class}">${esc(it.class)}</a>`, esc(it.name))}${stepBar(id)}<h1>${esc(it.name)}</h1>` +
      `<div class="article"><div class="body">${body}</div>${infobox(it.name, art, statRows(it))}</div>`;
  };

  // previous / next item: in the order of the list you came from, else A-Z within its class
  let listed = [];
  function neighbours(id) {
    const order = listed.includes(id) ? listed : Object.values(items).filter((i) => i.class === items[id].class)
      .sort((a, b) => a.name.localeCompare(b.name)).map((i) => i.id);
    const at = order.indexOf(id), n = order.length;
    return n > 1 ? [order[(at + n - 1) % n], order[(at + 1) % n]] : null;
  }
  function stepBar(id) {
    const two = neighbours(id);
    return two ? `<div class="step"><a href="#/item/${two[0]}">&#9664; ${esc(items[two[0]].name)}</a><a href="#/item/${two[1]}">${esc(items[two[1]].name)} &#9654;</a></div>` : "";
  }
  document.addEventListener("keydown", (e) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || "")) return;
    const m = location.hash.match(/^#\/item\/(\w+)/);
    const two = m && items[m[1]] && neighbours(m[1]);
    if (!two) return;
    e.preventDefault();
    location.replace("#/item/" + two[e.key === "ArrowLeft" ? 0 : 1]);      // Back still goes to the list
  });

  // ---------------- accessories table
  P.accessories = () => {
    const E = C.accessories || {};
    const list = Object.values(items).filter((i) => i.slot === "acc" || i.slot === "pet").sort((a, b) => a.name.localeCompare(b.name));
    return `${crumbs("Accessories")}<h1>Accessories</h1><p class="lead">Every accessory and pet. You have 7 accessory slots and one pet slot; you can only wear one of each accessory at a time. Minion accessories add a fighting ally (only one of each kind).</p>` +
      `<table class="data"><tr><th></th><th>Accessory</th><th>Effect</th><th>How to get</th></tr>` +
      list.map((i) => `<tr><td>${sprite(i.img, 32)}</td><td><a href="#/item/${i.id}"><b>${esc(i.name)}</b></a>${i.slot === "pet" ? ' <span class="tag">Pet</span>' : ""}</td>` +
        `<td>${esc(E[i.id] || i.desc)}</td><td>${howToGet(i)}</td></tr>`).join("") + `</table>`;
  };

  // ---------------- weapons by class
  P.weapons = () => {
    const all = Object.values(items).filter((i) => i.class === "Weapon");
    const intro = {
      Melee: "Up close: swords swing a wide slash in front of you, spears jab straight at the cursor, whips crack along their whole length, maces and harpoons fly out on a chain and come back, lances and fists punch out and snap back.",
      Ranged: "From a distance: guns and launchers fire while you hold the button (most use ammo from the ammo slots or your bag), the Crabarang flies out and back, thrown spears are used up when thrown.",
      Misc: "Everything else: Tidal weapons spend Tidal Charge (the blue orbs under your hearts) instead of ammo, explosives and utility throwables, and the god-mode test weapons.",
    };
    let h = `${crumbs('<a href="#/items">Items</a>', "Weapons by class")}<h1>Weapons by class</h1>` +
      `<p class="lead">Every weapon, split into Melee, Ranged and Misc. <b>Use time</b> is the time between uses in seconds (lower is faster; Attack Speed bonuses shorten it); <b>per second</b> is how many uses that gives. Damage is before the target's defense; your damage bonuses (sets like Julium and Sea Leather) multiply it. See <a href="#/page/weapons">Weapons & combat</a> for how it all works.</p>` +
      `<div class="filters">${["Melee", "Ranged", "Misc"].map((g) => `<a class="tag" style="color:var(--accent)" href="#/weapons#w-${g}">${g} (${all.filter((i) => weaponGroup(i) === g).length})</a>`).join("")}</div>`;
    for (const g of ["Melee", "Ranged", "Misc"]) {
      const list = all.filter((i) => weaponGroup(i) === g).sort((a, b) => (godOnly(a) - godOnly(b)) || ((a.damage || 0) - (b.damage || 0)));
      h += `<h2 id="w-${g}">${g} <small class="muted">${list.length}</small></h2><p>${esc(intro[g])}</p>` +
        `<table class="data"><tr><th></th><th>Weapon</th><th>Kind</th><th>Damage</th><th>Use time</th><th>Per second</th><th>Reach</th><th>Knockback</th><th>Notes</th><th>How to get</th></tr>` +
        list.map((i) => `<tr><td>${sprite(i.img, 32)}</td><td><a href="#/item/${i.id}"><b>${esc(i.name)}</b></a></td><td>${esc(subType(i))}</td>` +
          `<td>${i.damage != null ? num(i.damage) + (i.ammo && !items[i.ammo] ? " + ammo" : "") : "-"}</td><td>${useTime(i)}</td><td>${perSec(i)}</td>` +
          `<td>${i.range != null ? `${Math.round(i.range / 8 * 10) / 10} tiles` : i.blast_tiles ? `${num(i.blast_tiles)} tile blast` : "-"}</td><td>${i.knockback != null ? num(i.knockback) : "-"}</td>` +
          `<td class="muted">${weaponNotes(i)}</td><td>${howToGet(i)}</td></tr>`).join("") + `</table>`;
    }
    return h;
  };

  // ---------------- every boss's drops
  P.bossdrops = () => {
    const bosses = Object.values(creatures).filter((c) => c.boss).sort((a, b) => (a.boss_n || 99) - (b.boss_n || 99));
    let h = `${crumbs('<a href="#/bosses">Bosses</a>', "Boss drops")}<h1>Boss drops</h1><p class="lead">What each boss drops when beaten, in the order you are meant to fight them. <b>Always</b> rows drop every time; <b>one of</b> rows give exactly one item from the list; <b>bonus</b> rows are rolled on their own, on top of everything else.</p>`;
    for (const b of bosses) {
      const g = (C.bosses || {})[b.id] || {};
      h += `<div class="panel"><div style="display:flex;gap:16px;align-items:center">${sprite(b.img, 90, { animate: false })}<div><h2 style="margin:0;border:0"><a href="#/boss/${b.id}">#${b.boss_n || "?"} ${esc(creatureName(b))}</a></h2>` +
        `<small class="muted">${esc(g.where || biomeName(b.biome))}</small>${g.summon ? `<p><b>Summon:</b> ${esc(g.summon[0])}</p>` : ""}</div></div>` +
        `<table class="data"><tr><th>Item</th><th>Amount</th><th>Chance</th><th>Kind</th></tr>` +
        (b.drops_all || []).map((d) => `<tr><td>${chip(d[0])}</td><td>${d[2] === d[3] ? d[2] : `${d[2]}-${d[3]}`}</td><td>${pct(d[1])}</td><td>${d[4] === "bonus" ? "Bonus" : d[1] >= 1 ? "Always" : "Chance"}</td></tr>`).join("") +
        (b.drop_one || []).map((id) => `<tr><td>${chip(id)}</td><td>1</td><td>1 in ${b.drop_one.length}</td><td>One of</td></tr>`).join("") + `</table></div>`;
    }
    return h;
  };

  // ---------------- crafting
  P.crafting = () => {
    let h = `${crumbs("Crafting")}<h1>Crafting</h1><p class="lead">Stand near a station to use its recipes. Some recipes need no station at all. In game, the Crafting Guide (in the inventory) shows the same trees.</p>`;
    const order = [""].concat(W.stations.filter((s) => s));
    h += `<div class="filters">${order.map((s) => `<a class="tag" style="color:var(--accent2)" href="#/crafting#st-${s || "hand"}">${esc(stationName(s))}</a>`).join("")}</div>`;
    for (const s of order) {
      const list = W.recipes.map((r, i) => [r, i]).filter(([r]) => r.station === s);
      h += `<h2 id="st-${s || "hand"}">${s ? `<a href="#/item/${s}">${itemIcon(s, 28)} ${esc(stationName(s))}</a>` : "By hand"} <small class="muted">${list.length}</small></h2>` + list.map(([, i]) => recipeRow(i)).join("");
    }
    return h;
  };

  P.effects = () => `${crumbs("Status effects")}<h1>Status effects</h1><p class="lead">Buffs (gold rim) and debuffs (red rim) show as icons under your hearts with the time left. Hover them in game for details.</p>` +
    `<table class="data"><tr><th></th><th>Effect</th><th>Type</th><th>What it does</th><th>Comes from</th></tr>` +
    W.buffs.map((b) => {
      const from = Object.values(items).filter((i) => i.buff === b.id).map((i) => chip(i.id))
        .concat(Object.values(creatures).filter((c) => c.sting === b.id).map((c) => creatureLink(c.id)));
      return `<tr><td>${sprite(b.img, 32)}</td><td><b>${esc(b.name)}</b></td><td class="${b.good ? "good" : "bad"}">${b.good ? "Buff" : "Debuff"}</td><td>${esc(b.desc)}${b.dps ? ` <span class="bad">(${b.dps}/s)</span>` : ""}</td><td>${from.join(" ") || '<span class="muted">-</span>'}</td></tr>`;
    }).join("") + `</table>`;

  P.player = () => `${crumbs("The player")}<h1>The player</h1><p class="lead">You are a merfolk diver. Here is every way you can move.</p>` +
    `<div class="grid">${W.characters.map((c) => `<div class="thing" style="min-height:170px"><span class="art" style="height:110px">${sprite(c.img, 96)}</span><span>${esc(titleCase(c.name.replace("mer_", "")))}</span><small>${esc(c.desc)}</small></div>`).join("")}</div>` +
    `<h2>Life & defense</h2>` + C.player.map((t) => `<div class="panel"><p>${fmt(t)}</p></div>`).join("");

  // ---------------- damage calculator
  /** Every creature attack with damage, for the "pick an attack" list (bosses first). */
  const ATTACKS = Object.values(creatures).filter((c) => damageRows(c).length)
    .sort((a, b) => (!!b.boss - !!a.boss) || ((a.boss_n || 99) - (b.boss_n || 99)) || creatureName(a).localeCompare(creatureName(b)))
    .flatMap((c) => damageRows(c).map(([k, v]) => ({ id: c.id, crab: /crab/.test(c.id), boss: !!c.boss, v,
      label: `${creatureName(c)}: ${C.damage_labels[k] || titleCase(k.replace(/_damage/, ""))} (${v})` })));
  const gearWith = (k) => Object.values(items).filter((i) => i[k]).map((i) => `${esc(i.name)} ${i[k]}%`).join(", ");
  P.calculator = () => {
    const field = (id, label, val, extra = "") => `<label class="calc-f"><span>${label}</span><input id="${id}" type="number" min="0" step="1" value="${val}" ${extra}></label>`;
    const tick = (id, label) => `<label class="calc-t"><input id="${id}" type="checkbox"> ${label}</label>`;
    return `${crumbs("Damage calculator")}<h1>Damage calculator</h1>` +
      `<p class="lead">Put in an attack's damage (or pick one), your defense and any damage reduction, and see exactly what each hit takes off you. It follows the game's own steps in the same order.</p>` +
      `<div class="panel" id="calc"><div class="calc-grid">` +
      `<label class="calc-f wide"><span>Pick an attack (optional)</span><select id="c-pick"><option value="">- type a number instead -</option>` +
      ATTACKS.map((a, i) => `<option value="${i}">${esc(a.label)}</option>`).join("") + `</select></label>` +
      field("c-hit", "Attack damage", 50) + field("c-def", "Your defense", 20) +
      field("c-red", `Damage reduction % <small class="muted">(max 90)</small>`, 0, 'max="90"') + field("c-life", "Your max life", 100) +
      field("c-block", "Block chance %", 0, 'max="100"') + field("c-dash", "Dash guard % (only while dashing)", 0, 'max="90"') +
      `</div><div class="calc-ticks">${tick("c-guard", "Guarded (Isopod set, after a hit): halves the damage")}${tick("c-crab", "Crabulet and the attacker is a crab: -50% before defense")}${tick("c-dashing", "I'm dashing")}</div>` +
      `<div id="c-out"></div></div>` +
      `<h2>How a hit is worked out</h2><ol>` +
      `<li><b>Crab resistance</b>: if the attacker is a crab and you wear the Crabulet, the hit is halved first.</li>` +
      `<li><b>Defense</b>: half your defense comes off the hit, but you always take at least 1% of the hit (and at least 1).</li>` +
      `<li><b>Guarded</b>: while the Isopod set's Guarded effect is on, what is left is halved.</li>` +
      `<li><b>Damage reduction</b>: a percentage taken off what is left (capped at 90%). From: ${gearWith("absorb") || "-"}. They add up.</li>` +
      `<li><b>Dash guard</b>: while you dash, another percentage off (capped at 90%). From: ${gearWith("dash_guard") || "-"}.</li>` +
      `<li>Every hit that lands does at least <b>1</b>.</li>` +
      `<li><b>Block</b>: a chance for the hit to do nothing at all. From: ${gearWith("block") || "-"}.</li></ol>` +
      `<p class="muted">Defense comes from armour, the Iron Shield / Shell Buckler and set bonuses: see <a href="#/items/Armour">Armour</a>. God mode and Creature Tank mode take no damage at all.</p>`;
  };
  function calcRun() {
    const box = document.getElementById("calc");
    if (!box) return;
    const v = (id) => Math.max(0, parseFloat(document.getElementById(id).value) || 0);
    const on = (id) => document.getElementById(id).checked;
    const hit = v("c-hit"), def = v("c-def"), red = Math.min(90, v("c-red")), life = Math.max(1, v("c-life"));
    const block = Math.min(100, v("c-block")), dg = Math.min(90, v("c-dash"));
    const steps = [];
    let a = hit;
    if (on("c-crab")) { a *= 0.5; steps.push(["Crabulet (crab attacker)", a]); }
    let d = Math.max(Math.max(1, a * 0.01), a - def * 0.5);
    steps.push([`Defense ${num(def)} (-${num(def / 2)}, floor ${num(Math.max(1, a * 0.01))})`, d]);
    if (on("c-guard")) { d = Math.max(1, d * 0.5); steps.push(["Guarded (x0.5)", d]); }
    if (red > 0) { d *= 1 - red / 100; steps.push([`Damage reduction ${num(red)}%`, d]); }
    if (on("c-dashing") && dg > 0) { d *= 1 - dg / 100; steps.push([`Dash guard ${num(dg)}%`, d]); }
    d = Math.max(1, d);
    const avg = d * (1 - block / 100);
    const hits = Math.ceil(life / d);
    const r1 = (x) => Math.round(x * 10) / 10;
    document.getElementById("c-out").innerHTML =
      `<div class="calc-res"><div><small>Each hit takes</small><b>${r1(d)}</b></div><div><small>Share of the attack you take</small><b>${hit ? Math.round(d / hit * 100) : 0}%</b></div>` +
      `<div><small>Hits to take you from ${num(life)} to 0</small><b>${hits}</b></div>` + (block ? `<div><small>Average a hit with ${num(block)}% block</small><b>${r1(avg)}</b></div>` : "") + `</div>` +
      `<table class="data"><tr><th>Step</th><th>Damage after it</th></tr><tr><td>Attack</td><td>${r1(hit)}</td></tr>${steps.map(([k, x]) => `<tr><td>${k}</td><td>${r1(x)}</td></tr>`).join("")}<tr><td><b>Final (at least 1)</b></td><td><b>${r1(d)}</b></td></tr></table>`;
  }
  document.addEventListener("input", (e) => {
    if (!e.target.closest || !e.target.closest("#calc")) return;
    if (e.target.id === "c-pick" && e.target.value !== "") {
      const a = ATTACKS[+e.target.value];
      document.getElementById("c-hit").value = a.v;
      document.getElementById("c-crab").disabled = !a.crab;
      if (!a.crab) document.getElementById("c-crab").checked = false;
    }
    calcRun();
  });
  document.addEventListener("change", (e) => { if (e.target.closest && e.target.closest("#calc")) calcRun(); });

  // ---------------- search
  const index = [];
  for (const m of W.music) index.push({ name: m.name, text: "", href: "#/music", art: () => `<span class="note">&#9835;</span>`, kind: "Music" });
  for (const i of Object.values(items)) index.push({ name: i.name, text: i.desc, href: `#/item/${i.id}`, art: () => sprite(i.img, 40), kind: `Item · ${i.class}` });
  for (const c of Object.values(creatures)) index.push({ name: creatureName(c), text: c.desc, href: `#/${c.boss ? "boss" : "creature"}/${c.id}`, art: () => critter(c, 48, { animate: false }), kind: c.boss ? "Boss" : `Creature · ${biomeName(c.biome)}` });
  for (const b of W.biomes) index.push({ name: b.title, text: b.summary, href: `#/biome/${b.id}`, art: () => "", kind: "Biome" });
  for (const b of W.buffs) index.push({ name: b.name, text: b.desc, href: "#/effects", art: () => sprite(b.img, 32), kind: "Status effect" });
  for (const t of W.tiles) index.push({ name: titleCase(t.name), text: t.desc, href: "#/blocks", art: () => "", kind: "Terrain" });
  for (const d of W.decor) index.push({ name: titleCase(d.name), text: d.desc, href: `#/decor/${d.kind || "other"}`, art: () => sprite(d.img, 40), kind: "Decor" });
  for (const c of W.coral) index.push({ name: c.name, text: c.desc + " coral " + c.cols.map((x) => x.name).join(" "), href: `#/coral#c-${c.id}`, art: () => sprite(c.cols[0].img, 40), kind: "Coral" });
  index.push({ name: "Mounts & pets", text: "mounts mount ride riding pets pet companion", href: "#/rides", art: () => "", kind: "Gallery" });
  index.push({ name: "Creatures in tanks", text: "aquarium fish tank fishbowl creatures", href: "#/aquarium", art: () => "", kind: "Gallery" });
  index.push({ name: "Furniture sets & lights", text: "furniture sets torches lanterns lamps lights rooms " + Object.values(FURN).join(" "), href: "#/furniture", art: () => "", kind: "Gallery" });
  index.push({ name: "Your character", text: "character creator hair style colours skin tail fins eyes customise", href: "#/looks", art: () => "", kind: "Guide" });
  index.push({ name: "Accessories", text: "accessories accessory pets minions table", href: "#/accessories", art: () => "", kind: "Guide" });
  index.push({ name: "Weapons by class", text: "melee ranged misc tidal use time weapons dps", href: "#/weapons", art: () => "", kind: "Guide" });
  index.push({ name: "Damage calculator", text: "damage calculator defense reduction armour block hits", href: "#/calculator", art: () => "", kind: "Tool" });
  index.push({ name: "Boss drops", text: "boss drops loot spoils trophies", href: "#/bossdrops", art: () => "", kind: "Guide" });
  for (const [id, pg] of Object.entries(C.pages)) index.push({ name: pg.title, text: JSON.stringify(pg), href: `#/page/${id}`, art: () => "", kind: "Guide" });

  P.search = (q) => {
    q = decodeURIComponent(q || "").trim().toLowerCase();
    if (!q) return P.home();
    const words = q.split(/\s+/);
    const hits = index.map((e) => {
      const n = e.name.toLowerCase(), t = (e.text || "").toLowerCase();
      if (!words.every((w) => n.includes(w) || t.includes(w))) return null;
      return [e, (n === q ? 100 : 0) + (n.startsWith(q) ? 40 : 0) + words.filter((w) => n.includes(w)).length * 10];
    }).filter(Boolean).sort((a, b) => b[1] - a[1]).slice(0, 80);
    return `${crumbs("Search")}<h1>Search: “${esc(q)}”</h1><p class="muted">${hits.length} result${hits.length === 1 ? "" : "s"}</p>` +
      hits.map(([e]) => `<a class="searchhit" href="${e.href}"><span class="art">${e.art()}</span><span><b>${esc(e.name)}</b><small>${esc(e.kind)}</small><small>${esc((e.text || "").slice(0, 170))}${(e.text || "").length > 170 ? "..." : ""}</small></span></a>`).join("");
  };

  // ---------------- music: one player for the whole page, so starting a song stops the last one
  P.music = () => `${crumbs("Music")}<h1>Music</h1>` + W.music.map((m, i) =>
    `<div class="track" data-i="${i}"><button class="play" aria-label="Play ${esc(m.name)}">&#9654;</button><b>${esc(m.name)}</b><span class="bar"><i></i></span><small></small></div>`).join("");
  const player = new Audio();
  player.preload = "none";
  let song = -1;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  function showSong() {
    document.querySelectorAll(".track").forEach((el) => {
      const on = +el.dataset.i === song, going = on && !player.paused, len = player.duration || 0, name = W.music[el.dataset.i].name;
      el.classList.toggle("on", on);
      const b = el.querySelector(".play");
      b.innerHTML = going ? "&#10074;&#10074;" : "&#9654;";
      b.setAttribute("aria-label", (going ? "Pause " : "Play ") + name);
      el.querySelector(".bar i").style.width = on && len ? `${player.currentTime / len * 100}%` : "0";
      el.querySelector("small").textContent = on && len ? `${clock(player.currentTime)} / ${clock(len)}` : "";
    });
  }
  function playSong(i) {
    if (i === song && !player.paused) { player.pause(); return; }
    if (i !== song) { song = i; player.src = W.music[i].src; }
    const p = player.play();
    if (p) p.catch(() => showSong());
    showSong();
  }
  ["play", "pause", "timeupdate", "loadedmetadata"].forEach((e) => player.addEventListener(e, showSong));
  player.addEventListener("ended", () => { song = -1; showSong(); });
  $page.addEventListener("click", (e) => {
    const row = e.target.closest(".track");
    if (!row) return;
    const bar = e.target.closest(".bar");
    if (e.target.closest(".play")) playSong(+row.dataset.i);
    else if (bar && +row.dataset.i === song && player.duration) {
      const box = bar.getBoundingClientRect();
      player.currentTime = (e.clientX - box.left) / box.width * player.duration;
    }
  });

  P.missing = () => `<h1>Page not found</h1><p>That page doesn't exist (yet). <a href="#/">Back to the start</a>.</p>`;

  // ------------------------------------------------------------------ router
  function render() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, anchor] = raw.split("#");
    const [route, ...args] = path.split("/");
    const fn = P[route || "home"];
    if (route !== "music") { player.pause(); song = -1; }
    $page.innerHTML = fn ? fn(...args) : P.missing();
    if (["weapons", "items", "accessories"].includes(route)) listed = [...new Set([...$page.querySelectorAll('td:nth-child(2) a[href^="#/item/"], a.thing[href^="#/item/"]')].map((a) => a.getAttribute("href").slice(7)))];
    document.querySelectorAll("#side a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#/" + path || (path === "" && a.getAttribute("href") === "#/")));
    document.body.classList.remove("menu");
    const name = $page.querySelector("h1");
    document.title = (name && route ? name.textContent + " - " : "") + "Abyssal O-Fish-ial Wiki";
    calcRun();
    watch.disconnect();
    $page.querySelectorAll("video.lazy").forEach((v) => watch.observe(v));
    if (anchor) { const el = document.getElementById(anchor); if (el) { el.scrollIntoView(); return; } }
    window.scrollTo(0, 0);
  }

  nav();
  window.addEventListener("hashchange", render);
  render();
  document.getElementById("foot").innerHTML = `Abyssal O-Fish-ial Wiki · generated from the game's data on ${esc(W.built)} · ${Object.keys(items).length} items · ${Object.keys(creatures).length} creatures · ${W.recipes.length} recipes`;
  const $s = document.getElementById("search");
  document.getElementById("search-form").addEventListener("submit", (e) => { e.preventDefault(); location.hash = "#/search/" + encodeURIComponent($s.value); });
  let t = 0;
  $s.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { if ($s.value.trim().length >= 2) location.hash = "#/search/" + encodeURIComponent($s.value); }, 250); });
  document.getElementById("menu-btn").addEventListener("click", () => document.body.classList.toggle("menu"));
  const fish = creatures.puffer_spotted || creatures.fish_yellow || Object.values(creatures)[0];
  document.getElementById("logo-fish").outerHTML = sprite(fish.img, 40);
  const bub = document.getElementById("bubbles");
  for (let i = 0; i < 26; i++) {
    const s = document.createElement("span"), r = 3 + Math.random() * 9;
    s.style.cssText = `left:${Math.random() * 100}%;width:${r}px;height:${r}px;animation-duration:${10 + Math.random() * 18}s;animation-delay:-${Math.random() * 25}s;--dx:${(Math.random() - 0.5) * 80}px`;
    bub.appendChild(s);
  }
})();
