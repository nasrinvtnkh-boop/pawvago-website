/* PawVago "Which airlines will take my pet?" checker.
   Uses the same matcher as the homepage trip checker (airline-matcher.js) on the reviewed policy snapshot.
   Screening of published rules only: no route, seat, pet-space or price check. */
(function () {
  "use strict";
  const form = document.getElementById("pvt-form");
  const out = document.getElementById("pvt-results");
  if (!form || !out) return;
  const lang = form.dataset.lang === "fr" ? "fr" : "en";
  const base = form.dataset.airlineBase || "/airlines";
  const T = {
    en: {
      loading: "Loading airline rules…", error: "The airline rules could not be loaded. Please reload the page.",
      weight: "Enter your pet's weight.",
      potential: "Passes the first screen", review: "Fits the published rules: check the details", blocked: "Not under the published rules",
      cabin: "Cabin", hold: "Hold", max: kg => `max ${kg} kg`,
      summary: n => `${n} airline${n === 1 ? "" : "s"} could take your pet under ${n === 1 ? "its" : "their"} published rules. Open each one to check the details.`,
      showBlocked: n => `Show the ${n} airlines that do not fit`,
      note: "This screens published rules only. It does not check whether the airline flies your route, pet spaces on the flight or prices. Always book your pet with the airline.",
      full: "Check my whole trip: route, documents and entry rules"
    },
    fr: {
      loading: "Chargement des règles des compagnies…", error: "Les règles des compagnies n’ont pas pu être chargées. Rechargez la page.",
      weight: "Indiquez le poids de votre animal.",
      potential: "Passe le premier tri", review: "Compatible avec les règles publiées : vérifiez les détails", blocked: "Pas selon les règles publiées",
      cabin: "Cabine", hold: "Soute", max: kg => `max. ${kg} kg`,
      summary: n => `${n} compagnie${n > 1 ? "s" : ""} pourrai${n > 1 ? "ent" : "t"} accepter votre animal selon ${n > 1 ? "leurs" : "ses"} règles publiées. Ouvrez chacune pour vérifier les détails.`,
      showBlocked: n => `Voir les ${n} compagnies qui ne conviennent pas`,
      note: "Cet outil trie les règles publiées uniquement. Il ne vérifie pas si la compagnie dessert votre trajet, la place pour les animaux sur le vol ni les prix. Réservez toujours votre animal auprès de la compagnie.",
      full: "Vérifier tout mon voyage : itinéraire, documents et règles d’entrée"
    }
  }[lang];

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const slug = name => String(name).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const num = v => { const n = parseFloat(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };

  // Two official sources disagree for some departure countries (countries[].pet_entry.origin_advisories).
  const advisoriesFor = (from, to) => (snap.countries.find(c => c.code === to)?.pet_entry?.origin_advisories || [])
    .filter(a => (a.origins || []).includes(from));
  const advisoryBox = a => `<div class="pva-box" role="note"><h3>${esc(a.title[lang])}</h3><p>${esc(a.text[lang])}</p><p>` +
    a.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a>`).join(" · ") + "</p></div>";

  let snap = null;
  out.textContent = T.loading;
  fetch("/data/pet-policy-snapshot.json", {cache: "force-cache"})
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      snap = data;
      let names = null;
      try { names = new Intl.DisplayNames([lang], {type: "region"}); } catch (e) { names = null; }
      const countries = (data.countries || []).map(c => ({code: c.code, name: (names && names.of(c.code)) || c.name}))
        .sort((a, b) => a.name.localeCompare(b.name, lang));
      for (const sel of [form.elements.from, form.elements.to]) {
        for (const c of countries) sel.add(new Option(c.name, c.code));
      }
      form.hidden = false;
      out.textContent = "";
    })
    .catch(() => { out.textContent = T.error; });

  function card(entry) {
    const r = entry.best;
    const a = entry.airline;
    const scoped = r.method === "cabin" && a.cabin_regional_max_kg ? a.cabin_regional_max_kg+(lang==="fr" ? " kg régional / " : " kg regional / ")+a.cabin_max_kg+(lang==="fr"?" kg transatlantique":" kg transatlantic")
      : r.method === "hold" && a.hold?.regional_max_combined_kg ? a.hold.regional_max_combined_kg+(lang==="fr" ? " kg régional / " : " kg regional / ")+a.hold.max_combined_kg+(lang==="fr"?" kg transatlantique":" kg transatlantic")
      : r.method==="cabin" && a.cabin_max_kg_exclusive ? (lang==="fr" ? "moins de " : "less than ")+a.cabin_max_kg+" kg" : "";
    const kg = scoped ? " · "+scoped : r.max != null ? " · " + T.max(r.max) : "";
    // Skip "add more details" prompts: show the first reason about the airline itself (English only, from the matcher).
    const useful = (r.reasons || []).slice(r.advisory ? 1 : 0).find(t => !/^(Enter all three|Add the breed|Add the hard crate|Add three rigid|Complete all three)/.test(t));
    const review = r.kind === "review" && lang === "fr";
    const detail = lang === "en" ? useful
      : review && entry.airline.nonstop_only ? "Vols sans escale uniquement. Confirmez le trajet avec la compagnie."
      : review && r.method === "hold" && entry.airline.hold?.aircraft_only ? `Soute uniquement sur ${entry.airline.hold.aircraft_only}. Confirmez le type d’avion.` : "";
    const reason = detail ? `<small>${esc(detail)}</small>` : "";
    return `<div class="pvt-card"><a href="${esc(base)}/${esc(slug(entry.airline.name))}">${esc(entry.airline.name)}</a> · ${esc(T[r.method] || r.method)}${esc(kg)}${reason}</div>`;
  }

  form.addEventListener("submit", ev => {
    ev.preventDefault();
    if (!snap || !window.PawVagoAirMatcher) { out.textContent = T.error; return; }
    const f = form.elements;
    const petKg = num(f.petKg.value);
    if (!petKg || petKg <= 0) { out.textContent = T.weight; f.petKg.focus(); return; }
    const advisories = advisoriesFor(f.from.value, f.to.value);
    const result = window.PawVagoAirMatcher.evaluate(snap.airlines.filter(a => a.policy_status === "reviewed"), {
      petKg, cabinKg: num(f.cabinKg.value) || 0, crateKg: num(f.crateKg.value), species: f.species.value,
      breed: f.breed.value.trim(), snub: f.snub.checked, from: f.from.value || null, to: f.to.value || null,
      placement: f.placement.value, advisories
    });
    const g = result.groups;
    const group = (key, list) => list.length ? `<section class="pvt-group"><h3>${esc(T[key])} (${list.length})</h3>${list.map(card).join("")}</section>` : "";
    out.innerHTML = advisories.map(advisoryBox).join("") + `<div class="pva-box"><p><strong>${esc(T.summary(g.potential.length + g.review.length))}</strong></p>` +
      group("potential", g.potential) + group("review", g.review) +
      (g.blocked.length ? `<details><summary>${esc(T.showBlocked(g.blocked.length))}</summary>${g.blocked.map(card).join("")}</details>` : "") +
      `<p class="pva-note">${esc(T.note)}</p><p><a class="pva-cta" href="${lang === "fr" ? "/fr/" : "/"}#journey-lab">${esc(T.full)}</a></p></div>`;
    out.scrollIntoView({behavior: "smooth", block: "start"});
  });
})();
