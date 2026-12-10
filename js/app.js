/* PokéDex Clã — Pokédex + montador de times por clã para PokeTibia. Sem dependências. */
(function () {
  "use strict";
  const P = window.POKEMON;
  const BY_ID = new Map(P.map((p) => [p.id, p]));
  const TYPES = window.TYPES;
  const STAT_PT = { hp: "HP", atk: "Ataque", def: "Defesa", spa: "Atq. Esp.", spd: "Def. Esp.", spe: "Velocidade" };
  const SHINY = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  P.forEach((p) => (p.bst = Object.values(p.stats).reduce((a, b) => a + b, 0)));

  // ---------- estado salvo ----------
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem("pkx." + k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem("pkx." + k, JSON.stringify(v)),
  };
  let clans = store.get("clans", null) || structuredClone(window.DEFAULT_CLANS);
  let team = store.get("team", { name: "", clan: clans[0].id, members: [] });
  let shiny = false;

  const clanById = (id) => clans.find((c) => c.id === id);
  const clansOf = (p) => clans.filter((c) => p.types.some((t) => c.types.includes(t)));
  const inClan = (p, clan) => !!clan && p.types.some((t) => clan.types.includes(t));

  // ---------- helpers de UI ----------
  const typeBadge = (t, extra = "") =>
    `<span class="tb" style="background:${window.TYPE_COLOR[t]}" title="${window.TYPE_PT[t]}">${t}${extra}</span>`;
  const badges = (types) => `<div class="badges">${types.map((t) => typeBadge(t)).join("")}</div>`;
  const spriteUrl = (p) => (shiny ? SHINY + p.id + ".png" : "sprites/" + p.id + ".png");
  const img = (p, cls = "sp") =>
    `<img class="${cls}" loading="lazy" alt="${esc(p.name)}" src="${spriteUrl(p)}" onerror="this.onerror=null;this.src='sprites/${p.id}.png'">`;
  const fmtMult = (m) => (m === 0.25 ? "¼" : m === 0.5 ? "½" : m === 0.125 ? "⅛" : String(m)) + "x";
  const multClass = (m) => (m >= 4 ? "m4" : m >= 2 ? "m2" : m === 0 ? "m0" : m <= 0.25 ? "m025" : m < 1 ? "m05" : "");
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.h);
    toast.h = setTimeout(() => (t.hidden = true), 2200);
  }

  // Defesa: multiplicador recebido por cada tipo de ataque.
  const defenseOf = (types) => Object.fromEntries(TYPES.map((a) => [a, window.effMulti(a, types)]));
  // Ataque (STAB): melhor multiplicador que os tipos do Pokémon causam contra cada tipo puro.
  const bestStab = (atkTypes, defTypes) => Math.max(...atkTypes.map((a) => window.effMulti(a, defTypes)));

  // ---------- abas ----------
  function showTab(name) {
    $$("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    $$(".tab").forEach((s) => s.classList.toggle("active", s.id === "tab-" + name));
    if (name === "team") renderTeam();
  }
  $("#tabs").addEventListener("click", (e) => e.target.dataset.tab && showTab(e.target.dataset.tab));

  // ---------- filtros da Pokédex ----------
  function fillSelects() {
    const opts = TYPES.map((t) => `<option value="${t}">${t[0].toUpperCase() + t.slice(1)} (${window.TYPE_PT[t]})</option>`).join("");
    $("#f-type").insertAdjacentHTML("beforeend", opts);
    $("#f-type2").insertAdjacentHTML("beforeend", `<option value="-">Tipo único (puro)</option>` + opts);
    $("#c-t1").innerHTML = opts;
    $("#c-t2").insertAdjacentHTML("beforeend", opts);
    for (let g = 1; g <= 9; g++) $("#f-gen").insertAdjacentHTML("beforeend", `<option value="${g}">Geração ${g}</option>`);
    renderClanSelects();
  }
  function renderClanSelects() {
    const o = clans.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.types.join("/")})</option>`).join("");
    const f = $("#f-clan").value;
    $("#f-clan").innerHTML = `<option value="">Qualquer clã</option>` + o;
    $("#f-clan").value = clanById(f) ? f : "";
    $("#t-clan").innerHTML = `<option value="">(Sem clã)</option>` + o;
    if (team.clan && !clanById(team.clan)) team.clan = "";
    $("#t-clan").value = team.clan;
  }

  function formOk(p, mode) {
    const t = p.tags;
    switch (mode) {
      case "base": return !t.includes("form");
      case "all": return !t.includes("form") || t.includes("mega") || t.includes("regional");
      case "mega": return t.includes("mega");
      case "regional": return t.includes("regional");
      default: return true;
    }
  }

  function filterList({ q = "", type = "", type2 = "", gen = "", clan = null, forms = "all", final = false }) {
    q = q.trim().toLowerCase();
    const num = /^\d+$/.test(q) ? +q : null;
    return P.filter((p) => {
      if (num !== null ? p.dex !== num : q && !p.name.toLowerCase().includes(q) && !p.key.includes(q)) return false;
      if (type && !p.types.includes(type)) return false;
      if (type2 === "-" && p.types.length !== 1) return false;
      if (type2 && type2 !== "-" && !p.types.includes(type2)) return false;
      if (gen && p.gen !== +gen) return false;
      if (clan && !inClan(p, clan)) return false;
      if (!formOk(p, forms)) return false;
      if (final && !p.tags.includes("final")) return false;
      return true;
    });
  }

  function sortList(list, by) {
    const s = [...list];
    if (by === "name") s.sort((a, b) => a.name.localeCompare(b.name));
    else if (by === "bst") s.sort((a, b) => b.bst - a.bst);
    else if (by !== "dex") s.sort((a, b) => b.stats[by] - a.stats[by]);
    return s;
  }

  function card(p) {
    const tags = [];
    if (p.tags.includes("mega")) tags.push(`<span class="tag">MEGA</span>`);
    if (p.tags.includes("regional")) tags.push(`<span class="tag">REGIONAL</span>`);
    if (p.tags.includes("legendary")) tags.push(`<span class="tag leg">LENDÁRIO</span>`);
    if (p.tags.includes("mythical")) tags.push(`<span class="tag leg">MÍTICO</span>`);
    return `<div class="card" data-id="${p.id}">
      <span class="no">#${String(p.dex).padStart(4, "0")}</span>
      <button class="add" data-add="${p.id}" title="Adicionar ao time">+</button>
      ${img(p)}
      <div class="nm">${esc(p.name)}</div>
      ${badges(p.types)}
      ${tags.length ? `<div class="badges" style="margin-top:4px">${tags.join("")}</div>` : ""}
    </div>`;
  }

  function renderDex() {
    const list = sortList(
      filterList({
        q: $("#q").value, type: $("#f-type").value, type2: $("#f-type2").value, gen: $("#f-gen").value,
        clan: clanById($("#f-clan").value), forms: $("#f-forms").value, final: $("#f-final").checked,
      }),
      $("#f-sort").value
    );
    $("#dex-count").textContent = `${list.length} Pokémon`;
    $("#dex-grid").innerHTML = list.map(card).join("");
  }
  let dexTimer;
  ["#q", "#f-type", "#f-type2", "#f-gen", "#f-clan", "#f-forms", "#f-sort", "#f-final"].forEach((s) =>
    $(s).addEventListener("input", () => { clearTimeout(dexTimer); dexTimer = setTimeout(renderDex, 80); })
  );
  $("#f-shiny").addEventListener("change", (e) => { shiny = e.target.checked; renderDex(); renderTeam(); });
  $("#dex-grid").addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) return addToTeam(+add.dataset.add);
    const c = e.target.closest(".card");
    if (c) openPokemon(+c.dataset.id);
  });

  // ---------- detalhe ----------
  function groupDefense(types) {
    const d = defenseOf(types);
    const groups = { 4: [], 2: [], 1: [], 0.5: [], 0.25: [], 0: [] };
    for (const [t, m] of Object.entries(d)) {
      const k = m >= 4 ? 4 : m >= 2 ? 2 : m === 1 ? 1 : m === 0 ? 0 : m >= 0.5 ? 0.5 : 0.25;
      groups[k].push([t, m]);
    }
    return groups;
  }

  function defenseHtml(types) {
    const g = groupDefense(types);
    const row = (label, k, color) =>
      g[k].length
        ? `<div class="mrow"><h4 style="color:${color}">${label}</h4><div class="badges">${g[k].map(([t, m]) => typeBadge(t, `<span class="mult">${fmtMult(m)}</span>`)).join("")}</div></div>`
        : "";
    return (
      row("Fraqueza 4x (super efetivo duplo)", 4, "#f87171") +
      row("Fraqueza 2x (super efetivo)", 2, "#fca5a5") +
      row("Neutro 1x", 1, "#9ca3af") +
      row("Resiste ½x (pouco efetivo)", 0.5, "#86efac") +
      row("Resiste ¼x", 0.25, "#4ade80") +
      row("Imune 0x (não afeta)", 0, "#67e8f9")
    );
  }

  function offenseHtml(types) {
    let html = "";
    for (const a of types) {
      const se = [], nve = [], none = [];
      for (const d of TYPES) {
        const m = window.eff(a, d);
        if (m > 1) se.push(d); else if (m === 0) none.push(d); else if (m < 1) nve.push(d);
      }
      html += `<div class="mrow"><h4>Golpes ${typeBadge(a)}</h4>
        <div class="badges" style="margin-bottom:3px"><b style="color:#86efac;font-size:12px;margin-right:4px">Super efetivo em:</b>${se.map((t) => typeBadge(t)).join("") || "—"}</div>
        <div class="badges" style="margin-bottom:3px"><b style="color:#fca5a5;font-size:12px;margin-right:4px">Pouco efetivo em:</b>${nve.map((t) => typeBadge(t)).join("") || "—"}</div>
        ${none.length ? `<div class="badges"><b style="color:#67e8f9;font-size:12px;margin-right:4px">Não afeta:</b>${none.map((t) => typeBadge(t)).join("")}</div>` : ""}
      </div>`;
    }
    return html;
  }

  // Avalia um time/Pokémon contra um clã inteiro (tipos do clã atacando e sendo atacados).
  function vsClan(members, clan) {
    const off = clan.types.reduce((s, ct) => s + Math.min(2, Math.max(...members.map((m) => bestStab(m.types, [ct])))), 0) / clan.types.length;
    let dsum = 0, n = 0, weak = 0, res = 0;
    for (const ct of clan.types)
      for (const m of members) {
        const v = window.effMulti(ct, m.types);
        dsum += v; n++;
        if (v > 1) weak++; else if (v < 1) res++;
      }
    const def = dsum / n;
    const ratio = off / Math.max(def, 0.25);
    return { off, def, weak, res, ratio };
  }
  const verdict = (r) =>
    r >= 1.6 ? `<span class="sum-good">Grande vantagem</span>` : r >= 1.2 ? `<span class="sum-good">Vantagem</span>` :
    r > 0.85 ? `<span>Equilibrado</span>` : r > 0.6 ? `<span class="sum-bad">Desvantagem</span>` : `<span class="sum-bad">Grande desvantagem</span>`;

  function openPokemon(id) {
    const p = BY_ID.get(id);
    const max = 255;
    const statColor = (v) => (v >= 120 ? "#22c55e" : v >= 90 ? "#84cc16" : v >= 60 ? "#eab308" : "#ef4444");
    const line = P.filter((x) => x.evo === p.evo && (!x.tags.includes("form") || x.tags.includes("mega") || x.tags.includes("regional")));
    const myClans = clansOf(p);
    const vs = clans.map((c) => ({ c, r: vsClan([p], c) })).sort((a, b) => b.r.ratio - a.r.ratio);
    $("#modal-body").innerHTML = `
      <div class="mhead">
        ${img(p)}
        <div>
          <div style="color:var(--muted)">#${String(p.dex).padStart(4, "0")} · Geração ${p.gen}</div>
          <h2>${esc(p.name)}</h2>
          ${badges(p.types)}
          <div style="margin-top:6px;color:var(--muted);font-size:13px">Habilidades: ${p.abilities.map(esc).join(", ")}</div>
          <div style="margin-top:4px;font-size:13px">Clã: ${myClans.length ? myClans.map((c) => `<b style="color:${c.color}">${esc(c.name)}</b>`).join(", ") : "<i>nenhum</i>"}</div>
          <button style="margin-top:8px" data-add="${p.id}">+ Adicionar ao time</button>
        </div>
      </div>
      <div class="stats">${Object.entries(p.stats).map(([k, v]) =>
        `<span>${STAT_PT[k]}</span><b>${v}</b><div class="bar"><i style="width:${(v / max) * 100}%;background:${statColor(v)}"></i></div>`).join("")}
        <span><b>Total</b></span><b>${p.bst}</b><span></span></div>
      <h3>🛡️ Defesa — dano que ele recebe</h3>
      ${defenseHtml(p.types)}
      <h3>⚔️ Ataque — golpes do mesmo tipo (STAB)</h3>
      ${offenseHtml(p.types)}
      <h3>🏰 Contra cada clã</h3>
      <div class="scroll"><table class="analysis"><tr><th>Clã</th><th>Seu ataque</th><th>Dano recebido</th><th>Resultado</th></tr>
      ${vs.map(({ c, r }) => `<tr><td class="name"><b style="color:${c.color}">${esc(c.name)}</b> ${c.types.map((t) => typeBadge(t)).join("")}</td>
        <td>${r.off.toFixed(2)}x</td><td>${r.def.toFixed(2)}x</td><td>${verdict(r.ratio)}</td></tr>`).join("")}
      </table></div>
      ${line.length > 1 ? `<h3>Linha evolutiva e formas</h3><div class="evo">${line.map((x) =>
        `<div data-open="${x.id}">${img(x)}<br>${esc(x.name)}</div>`).join("")}</div>` : ""}
    `;
    $("#modal").hidden = false;
  }
  $("#modal-close").addEventListener("click", () => ($("#modal").hidden = true));
  $("#modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") $("#modal").hidden = true;
    const o = e.target.closest("[data-open]");
    if (o) openPokemon(+o.dataset.open);
    const a = e.target.closest("[data-add]");
    if (a) addToTeam(+a.dataset.add);
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && ($("#modal").hidden = true));

  // ---------- time ----------
  const saveTeam = () => store.set("team", team);
  function addToTeam(id) {
    if (team.members.length >= 6) return toast("O time já tem 6 Pokémon. Remova um primeiro.");
    if (team.members.includes(id)) return toast("Esse Pokémon já está no time.");
    team.members.push(id);
    saveTeam();
    renderTeam();
    toast(`${BY_ID.get(id).name} adicionado ao time (${team.members.length}/6)`);
  }

  function renderTeam() {
    const clan = clanById(team.clan);
    const mem = team.members.map((id) => BY_ID.get(id)).filter(Boolean);
    $("#t-name").value = team.name || "";
    $("#t-clan").value = team.clan || "";
    $("#t-clanbar").innerHTML = clan
      ? `Tipos do clã <b style="color:${clan.color}">${esc(clan.name)}</b>: ${clan.types.map((t) => typeBadge(t)).join(" ")} — Pokémon fora desses tipos ficam marcados em amarelo.`
      : "Escolha um clã para filtrar os Pokémon e ver sugestões.";

    let slots = "";
    for (let i = 0; i < 6; i++) {
      const p = mem[i];
      if (!p) { slots += `<div class="slot"><div class="empty">Vaga ${i + 1}<br>vazia</div></div>`; continue; }
      const off = clan && !inClan(p, clan);
      slots += `<div class="slot filled ${off ? "offclan" : ""}">
        <button class="rm" data-rm="${i}" title="Remover">×</button>
        <img class="sp" data-open="${p.id}" src="${spriteUrl(p)}" onerror="this.onerror=null;this.src='sprites/${p.id}.png'" alt="">
        <div style="font-weight:600;font-size:13px">${esc(p.name)}</div>${badges(p.types)}
        ${off ? `<div class="warn">⚠ fora do clã</div>` : ""}</div>`;
    }
    $("#t-slots").innerHTML = slots;
    renderPicker();
    renderAnalysis(mem, clan);
    renderSuggestions(mem, clan);
    renderSaved();
  }

  function renderPicker() {
    const clan = clanById(team.clan);
    const list = filterList({ q: $("#tp-q").value, clan: $("#tp-clan").checked ? clan : null, final: $("#tp-final").checked, forms: "all" })
      .sort((a, b) => b.bst - a.bst)
      .slice(0, 300);
    $("#tp-list").innerHTML = list.map((p) => `<div class="pick" data-add="${p.id}" title="${esc(p.name)} — total ${p.bst}">
      ${img(p)}<div>${esc(p.name)}</div>${badges(p.types)}</div>`).join("") || `<div class="hint">Nada encontrado.</div>`;
  }
  ["#tp-q", "#tp-clan", "#tp-final"].forEach((s) => $(s).addEventListener("input", renderPicker));

  function teamDefense(mem) {
    return TYPES.map((a) => {
      const ms = mem.map((p) => window.effMulti(a, p.types));
      return { a, ms, weak: ms.filter((m) => m > 1).length, res: ms.filter((m) => m < 1).length };
    });
  }

  function renderAnalysis(mem, clan) {
    if (!mem.length) {
      $("#t-def").innerHTML = `<tr><td class="hint">Adicione Pokémon ao time para ver a análise.</td></tr>`;
      $("#t-off").innerHTML = "";
      $("#t-vsclan").innerHTML = "";
      return;
    }
    // Defesa
    const rows = teamDefense(mem);
    let h = `<tr><th>Ataque</th>${mem.map((p) => `<th title="${esc(p.name)}">${img(p)}</th>`).join("")}<th>Fracos</th><th>Resistem</th></tr>`;
    for (const r of rows) {
      const alert = r.weak >= 3 || (r.weak >= 2 && r.res === 0);
      h += `<tr><td class="name">${typeBadge(r.a)}</td>${r.ms.map((m) => `<td class="${multClass(m)}">${m === 1 ? "" : fmtMult(m)}</td>`).join("")}
        <td class="${alert ? "alert sum-bad" : ""}">${r.weak || ""}</td><td class="${r.res ? "sum-good" : ""}">${r.res || ""}</td></tr>`;
    }
    $("#t-def").innerHTML = h;
    const problems = rows.filter((r) => r.weak >= 3 || (r.weak >= 2 && r.res === 0));
    // Ofensiva
    const stabTypes = [...new Set(mem.flatMap((p) => p.types))];
    const off = TYPES.map((d) => ({ d, m: bestStab(stabTypes, [d]) }));
    const se = off.filter((o) => o.m > 1).length;
    const bad = off.filter((o) => o.m < 1);
    $("#t-off").innerHTML = `<div class="off-grid">${off.map((o) =>
      `<div class="off-cell ${o.m > 1 ? "se" : o.m < 1 ? "nve" : "neu"}">${typeBadge(o.d)}<b>${fmtMult(o.m)}</b></div>`).join("")}</div>
      <p class="summary">Golpes STAB do time: ${stabTypes.map((t) => typeBadge(t)).join(" ")}<br>
      Super efetivo contra <b class="sum-good">${se}/18</b> tipos.
      ${bad.length ? `Sem bom dano contra: ${bad.map((o) => typeBadge(o.d)).join(" ")}` : ""}
      ${problems.length ? `<br><span class="sum-bad">⚠ Fraqueza do time:</span> ${problems.map((r) => typeBadge(r.a)).join(" ")} — muitos membros levam dano extra desses tipos e quase ninguém resiste.` : `<br><span class="sum-good">✓ Nenhuma fraqueza grave compartilhada.</span>`}</p>`;
    // Contra clãs
    const vs = clans.map((c) => ({ c, r: vsClan(mem, c) })).sort((a, b) => b.r.ratio - a.r.ratio);
    $("#t-vsclan").innerHTML = `<tr><th>Clã inimigo</th><th>Seu dano médio</th><th>Dano que você recebe</th><th>Membros fracos / resistentes</th><th>Resultado</th></tr>` +
      vs.map(({ c, r }) => `<tr${clan && c.id === clan.id ? ' style="opacity:.6"' : ""}><td class="name"><b style="color:${c.color}">${esc(c.name)}</b> ${c.types.map((t) => typeBadge(t)).join("")}</td>
        <td>${r.off.toFixed(2)}x</td><td>${r.def.toFixed(2)}x</td><td><span class="sum-bad">${r.weak}</span> / <span class="sum-good">${r.res}</span></td><td>${verdict(r.ratio)}</td></tr>`).join("");
  }

  function renderSuggestions(mem, clan) {
    const usedDex = new Set(mem.map((p) => p.dex));
    const pool = P.filter((p) => p.tags.includes("final") && formOk(p, "all") && !usedDex.has(p.dex) && (!clan || inClan(p, clan)));
    const rows = mem.length ? teamDefense(mem) : [];
    const stabTypes = [...new Set(mem.flatMap((p) => p.types))];
    const curOff = Object.fromEntries(TYPES.map((d) => [d, mem.length ? bestStab(stabTypes, [d]) : 1]));
    const scored = pool.map((c) => {
      let score = c.bst / 120;
      const fixes = [], covers = [];
      for (const r of rows) {
        const m = window.effMulti(r.a, c.types);
        const exposed = r.weak - r.res;
        if (exposed >= 1) {
          if (m < 1) { score += m === 0 ? 3 : m <= 0.25 ? 2.5 : 2; fixes.push(r.a); }
          else if (m > 1) score -= 2 * (m >= 4 ? 1.5 : 1);
        } else if (m > 1) score -= m >= 4 ? 1 : 0.4;
      }
      for (const d of TYPES)
        if (curOff[d] <= 1 && bestStab(c.types, [d]) > 1) { score += mem.length ? 1.2 : 0.3; covers.push(d); }
      return { c, score, fixes, covers };
    });
    scored.sort((a, b) => b.score - a.score);
    const out = [];
    const seenDex = new Set();
    for (const s of scored) { if (seenDex.has(s.c.dex)) continue; seenDex.add(s.c.dex); out.push(s); if (out.length >= 18) break; }
    $("#t-suggest").innerHTML = out.map(({ c, fixes, covers }) => `<div class="pick" data-add="${c.id}" title="Total ${c.bst}">
      ${img(c)}<div>${esc(c.name)}</div>${badges(c.types)}
      ${fixes.length ? `<div class="why">resiste ${fixes.slice(0, 4).join(", ")}</div>` : ""}
      ${mem.length && covers.length ? `<div class="why" style="color:#93c5fd">cobre ${covers.slice(0, 4).join(", ")}</div>` : ""}
    </div>`).join("") || `<div class="hint">Sem sugestões.</div>`;
  }

  $("#tab-team").addEventListener("click", (e) => {
    const rm = e.target.closest("[data-rm]");
    if (rm) { team.members.splice(+rm.dataset.rm, 1); saveTeam(); return renderTeam(); }
    const a = e.target.closest("[data-add]");
    if (a) return addToTeam(+a.dataset.add);
    const o = e.target.closest("[data-open]");
    if (o) return openPokemon(+o.dataset.open);
    const ld = e.target.closest("[data-load]");
    if (ld) { const s = store.get("saved", [])[+ld.dataset.load]; team = structuredClone(s); saveTeam(); renderTeam(); return toast("Time carregado"); }
    const del = e.target.closest("[data-del]");
    if (del) { const s = store.get("saved", []); s.splice(+del.dataset.del, 1); store.set("saved", s); return renderSaved(); }
  });
  $("#t-clan").addEventListener("change", (e) => { team.clan = e.target.value; saveTeam(); renderTeam(); });
  $("#t-name").addEventListener("input", (e) => { team.name = e.target.value; saveTeam(); });
  $("#t-clear").addEventListener("click", () => { team.members = []; team.name = ""; saveTeam(); renderTeam(); });
  $("#t-save").addEventListener("click", () => {
    if (!team.members.length) return toast("Time vazio.");
    const s = store.get("saved", []);
    const name = team.name || `Time ${s.length + 1}`;
    const i = s.findIndex((x) => x.name === name);
    const entry = { ...structuredClone(team), name };
    if (i >= 0) s[i] = entry; else s.push(entry);
    store.set("saved", s);
    team.name = name; saveTeam();
    renderTeam();
    toast("Time salvo!");
  });
  // Código do time: "PKX|clã|id-id-id|nome" — dá para mandar no Discord/WhatsApp do clã.
  const teamCode = () => ["PKX", team.clan || "", team.members.join("-"), (team.name || "").replace(/\|/g, "/")].join("|");
  async function copyText(t) {
    if (window.desktop) return window.desktop.copy(t);
    try { await navigator.clipboard.writeText(t); }
    catch { const ta = document.createElement("textarea"); ta.value = t; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
  }
  $("#t-share").addEventListener("click", async () => {
    if (!team.members.length) return toast("Time vazio.");
    await copyText(teamCode());
    toast("Código do time copiado! Cole no Discord/WhatsApp do clã.");
  });
  $("#t-import").addEventListener("click", () => {
    const box = $("#t-importbox");
    box.hidden = !box.hidden;
    if (!box.hidden) $("#t-code").focus();
  });
  $("#t-code-ok").addEventListener("click", () => {
    const m = $("#t-code").value.trim().match(/^PKX\|([^|]*)\|([\d-]*)\|?(.*)$/);
    if (!m) return toast("Código inválido. Ele começa com PKX|");
    team = { clan: clanById(m[1]) ? m[1] : "", members: m[2].split("-").filter(Boolean).map(Number).filter((id) => BY_ID.has(id)).slice(0, 6), name: m[3] || "" };
    saveTeam();
    $("#t-code").value = "";
    $("#t-importbox").hidden = true;
    renderTeam();
    toast("Time importado!");
  });
  function renderSaved() {
    const s = store.get("saved", []);
    $("#t-saved").innerHTML = s.length ? s.map((t, i) => {
      const c = clanById(t.clan);
      return `<div class="saved"><div class="t"><b>${esc(t.name)}</b><br><small style="color:${c ? c.color : "var(--muted)"}">${c ? esc(c.name) : "sem clã"}</small></div>
        ${t.members.map((id) => BY_ID.get(id)).filter(Boolean).map((p) => img(p)).join("")}
        <span style="flex:1"></span><button data-load="${i}">Carregar</button><button class="ghost" data-del="${i}">Excluir</button></div>`;
    }).join("") : `<div class="hint">Nenhum time salvo ainda.</div>`;
  }
  // ---------- tabela de tipos ----------
  function renderChart() {
    let h = `<thead><tr><th></th>${TYPES.map((t) => `<th>${typeBadge(t)}</th>`).join("")}</tr></thead><tbody>`;
    for (const a of TYPES) {
      h += `<tr><th>${typeBadge(a)}</th>`;
      for (const d of TYPES) {
        const m = window.eff(a, d);
        h += `<td class="${multClass(m)}" title="${a} → ${d}: ${fmtMult(m)}">${m === 1 ? "" : fmtMult(m)}</td>`;
      }
      h += "</tr>";
    }
    $("#chart").innerHTML = h + "</tbody>";
  }
  function renderCalc() {
    const t = [$("#c-t1").value, $("#c-t2").value].filter(Boolean);
    const types = [...new Set(t)];
    const ex = P.filter((p) => !p.tags.includes("form") && p.types.length === types.length && types.every((x) => p.types.includes(x))).slice(0, 12);
    $("#c-out").innerHTML = `<div style="margin-bottom:8px">${badges(types)}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px" class="calc">
      <div><h3 style="font-size:14px">🛡️ Defendendo</h3>${defenseHtml(types)}</div>
      <div><h3 style="font-size:14px">⚔️ Atacando (STAB)</h3>${offenseHtml(types)}</div></div>
      ${ex.length ? `<h4 style="color:var(--muted)">Pokémon com essa combinação:</h4><div class="evo">${ex.map((x) => `<div data-open="${x.id}">${img(x)}<br>${esc(x.name)}</div>`).join("")}</div>` : `<p class="hint">Nenhum Pokémon tem exatamente essa combinação.</p>`}`;
  }
  ["#c-t1", "#c-t2"].forEach((s) => $(s).addEventListener("input", renderCalc));
  $("#c-out").addEventListener("click", (e) => { const o = e.target.closest("[data-open]"); if (o) openPokemon(+o.dataset.open); });

  // ---------- clãs & config ----------
  function renderClans() {
    $("#clan-list").innerHTML = clans.map((c, i) => `<div class="clan-row" data-i="${i}">
      <input type="color" value="${c.color}" data-f="color">
      <input class="cn" value="${esc(c.name)}" data-f="name">
      <div class="typepick">${TYPES.map((t) => `<span class="tb ${c.types.includes(t) ? "on" : ""}" data-t="${t}" style="background:${window.TYPE_COLOR[t]}">${t}</span>`).join("")}</div>
      <button class="ghost" data-delclan="${i}" title="Excluir clã">🗑</button></div>`).join("");
    $("#s-immune").checked = window.SETTINGS.immunityAs !== 0;
  }
  function clansChanged() { store.set("clans", clans); renderClanSelects(); renderDex(); }
  $("#clan-list").addEventListener("input", (e) => {
    const row = e.target.closest(".clan-row"); if (!row) return;
    const c = clans[+row.dataset.i];
    c[e.target.dataset.f] = e.target.value;
    clansChanged();
  });
  $("#clan-list").addEventListener("click", (e) => {
    const row = e.target.closest(".clan-row"); if (!row) return;
    const c = clans[+row.dataset.i];
    if (e.target.dataset.t) {
      const t = e.target.dataset.t;
      c.types = c.types.includes(t) ? c.types.filter((x) => x !== t) : [...c.types, t];
      if (!c.types.length) { c.types = [t]; return toast("O clã precisa de pelo menos 1 tipo."); }
      e.target.classList.toggle("on", c.types.includes(t));
      clansChanged();
    } else if (e.target.dataset.delclan) {
      if (clans.length <= 1) return toast("Precisa ter pelo menos 1 clã.");
      if (!confirm(`Excluir o clã ${c.name}?`)) return;
      clans.splice(+e.target.dataset.delclan, 1);
      clansChanged(); renderClans();
    }
  });
  $("#clan-add").addEventListener("click", () => {
    clans.push({ id: "c" + Date.now().toString(36), name: "Novo clã", types: ["normal"], color: "#888888" });
    clansChanged(); renderClans();
  });
  $("#clan-reset").addEventListener("click", () => {
    if (!confirm("Restaurar os clãs padrão? Suas edições serão perdidas.")) return;
    clans = structuredClone(window.DEFAULT_CLANS);
    clansChanged(); renderClans();
  });
  $("#s-immune").addEventListener("change", (e) => {
    window.SETTINGS.immunityAs = e.target.checked ? 0.5 : 0;
    localStorage.setItem("pkx.settings", JSON.stringify(window.SETTINGS));
    renderChart(); renderCalc(); renderTeam();
    toast(e.target.checked ? "Imunidades agora contam como 0,5x" : "Imunidades oficiais (0x)");
  });

  // ---------- início ----------
  fillSelects();
  renderDex();
  renderChart();
  renderCalc();
  renderClans();
  renderTeam();
})();
