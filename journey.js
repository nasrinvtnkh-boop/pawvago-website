/* PawVago / official-source journey reference. This is NOT a live booking inventory. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const form = $("pvj-form");
  if (!form) return;

  // USDA APHIS state directory, with separately reviewed personal-dog entry summaries.
  const usStates = {
    "Alabama": ["https://agi.alabama.gov/animalindustries/animal-health/imports-requirements/", "Carry an official Certificate of Veterinary Inspection (CVI) documenting rabies vaccination when applicable. Alabama does not accept APHIS VS Form 7001 for this movement."],
    "Alaska": ["https://dec.alaska.gov/eh/vet/import/dog-cat-ferret/", "Carry a CVI from a licensed, accredited veterinarian issued within 30 days before entry. Check rabies vaccination requirements and any local rules."],
    "Arizona": ["https://agriculture.az.gov/sites/default/files/documents/AZ%20Dogs%20and%20Cats%20Entry%20Requirements_1.pdf", "Carry a CVI issued by an accredited veterinarian, valid for 30 days. It must document current rabies vaccination for dogs 12 weeks or older."],
    "Arkansas": ["https://codeofarrules.arkansas.gov/Rules/Rule?chapterID=3&levelType=section&partID=221&sectionID=63217&subChapterID=10&subPartID=9394&titleID=2", "Carry an official CVI and proof of rabies vaccination. Check the rule for three-year vaccine recognition and puppy provisions."],
    "California": ["https://www.cdfa.ca.gov/ahfss/Animal_Health/Entry_Requirements.html", "CDFA lists no additional import requirements for a pet dog that is not changing ownership. Check local rabies rules and any airline health certificate separately."],
    "Colorado": ["https://ag.colorado.gov/animals/import-requirements"],
    "Connecticut": ["https://portal.ct.gov/-/media/doag/state-vet/2024/ctimportrequirementsrevised2024.pdf", "Carry a veterinary health certificate issued no more than 30 days before entry and approved by the appropriate official in the state of origin."],
    "Delaware": ["https://regulations.delaware.gov/AdminCode/title3/900/904.pdf"],
    "Florida": ["https://www.fdacs.gov/Consumer-Resources/Animals/Animal-Movement/Dog-and-Cat-Movement-Requirements/Travel-of-Dogs-Cats-and-Pet-Birds-in-out-of-Florida-FAQ", "Florida lists a state health-certificate exemption for privately owned pets travelling with their owner. Check the state rabies requirements and whether the airline requires a CVI."],
    "Georgia": ["https://www.agr.georgia.gov/bringing-animals-georgia", "Carry proof of current, approved rabies vaccination. Georgia lists a separate CVI requirement for animals entering for sale, trade or exchange."],
    "Hawaii": ["https://hdoa.hawaii.gov/ai/aqs/aqs-info/", "For Direct Airport Release or 5 Day Or Less, prepare microchip identification, two rabies vaccination records, a passing FAVN rabies antibody test and its waiting period, a health certificate and import form AQS-279. Check the airport-specific checklist and submission deadlines. Direct release at Kona, Kahului or Lihue requires a Neighbor Island Inspection Permit."],
    "Idaho": ["https://agri.idaho.gov/main/animals/small-animal-species/small-animal-imports/"],
    "Illinois": ["https://agr.illinois.gov/animals/animalhealth/animal-import.html", "Carry a CVI issued within 30 days before entry. It must describe the dog and identify the destination. Follow the state rabies vaccination provisions."],
    "Indiana": ["https://www.in.gov/boah/indiana-entry-health-requirements/"],
    "Iowa": ["https://www.legis.iowa.gov/docs/iac/rule/02-05-2025.21.65.10.pdf", "Carry a CVI. Dogs aged 4 months or older must have a current rabies vaccination. The exhibition exception has separate conditions."],
    "Kansas": ["https://sos.ks.gov/publications/KAR/2022/2022_KAR_Volumes_Book_1.pdf", "Carry a CVI covering health, rabies exposure and rabies vaccination. Dogs under 3 months are exempt from the rabies vaccination provision."],
    "Kentucky": ["https://www.kyagr.com/statevet/animal-movement.html"],
    "Louisiana": ["https://www.interstatelivestock.com/regulations/KS/LA/CAN/653/4129/8634", "Carry a CVI issued within 30 days before entry and rabies vaccination documentation for dogs over 3 months old."],
    "Maine": ["https://www.maine.gov/dacf/ahw/animal_health/index.shtml"],
    "Maryland": ["https://mda.maryland.gov/AnimalHealth/Documents/Maryland%20Animal%20Import%20Regulations%202018-19%20DC.pdf"],
    "Massachusetts": ["https://www.mass.gov/info-details/importing-and-exporting-pets", "Carry a veterinary health certificate. For dogs over 6 months old, check the state vaccination requirements and timing."],
    "Michigan": ["https://www.michigan.gov/mdard/animals/id-movement"],
    "Minnesota": ["https://www.revisor.mn.gov/rules/1721.0500/", "Carry a CVI unless an exemption applies. Temporary entry with no ownership change is exempt when the dog leaves within 30 days."],
    "Mississippi": ["https://www.mbah.ms.gov/regulations/chapter-12/", "Carry proof of current rabies vaccination for dogs 3 months or older. A routine owner-accompanied visit is exempt from CVI requirements. Exhibition, ownership transfer, adoption and unaccompanied travel have separate requirements."],
    "Missouri": ["https://agriculture.mo.gov/animals/rules.php"],
    "Montana": ["https://liv.mt.gov/Animal-Health/Import-Requirements/index", "Carry proof of current rabies vaccination. Montana does not require a state health certificate for a personal pet travelling with its owner."],
    "Nebraska": ["https://nda.nebraska.gov/animal/imports/dogs-cats", "Carry a CVI issued by an accredited veterinarian within 30 days before entry. Check its rabies section, including the provisions for young puppies."],
    "Nevada": ["https://agri.nv.gov/Animals/Animal_Disease/Import_Requirements/"],
    "New Hampshire": ["https://www.gencourt.state.nh.us/rules/state_agencies/agr2100.html"],
    "New Jersey": ["https://www.nj.gov/health/vph/documents/requirements_importation_aug2017.pdf", "Carry a CVI signed by a veterinarian licensed in the state of origin within 30 days of travel. Local dog licensing has separate rabies rules."],
    "New Mexico": ["https://www.nmlbonline.com/import"],
    "New York": ["https://agriculture.ny.gov/animals/companion-animals"],
    "North Carolina": ["https://ncpublichealth.com/epi-sub/cd/diseases/importexport.html", "North Carolina does not require an interstate CVI for dogs. Age-eligible dogs must have current rabies vaccination at entry or receive it within one week of entry."],
    "North Dakota": ["https://www.ndda.nd.gov/divisions/animal-health/animal-movement-and-importation-requirements/dogs-cats-ferrets", "Carry current rabies vaccination proof for dogs over 12 weeks. A CVI is required if the stay exceeds 30 days."],
    "Ohio": ["https://codes.ohio.gov/ohio-administrative-code/rule-901:1-17-05", "Carry an interstate CVI. Dogs aged 12 weeks or older must be vaccinated against rabies and, if vaccinated, travel with the current NASPHV Form 51 certificate. Minimum age is 8 weeks with an exception for nursing puppies travelling with their mother."],
    "Oklahoma": ["https://ag.ok.gov/wp-content/uploads/2025/12/Animal-Import-Requirements.pdf", "Carry a CVI. For dogs aged 12 weeks or older, the CVI must include rabies vaccination details."],
    "Oregon": ["https://www.oregon.gov/oda/programs/AnimalHealthFeedsLivestockID/TravellingWithAnimals/Pages/Basics.aspx"],
    "Pennsylvania": ["https://www.pacodeandbulletin.gov/secure/pacode/data/007/chapter3/s3.91.html", "Carry a health certificate from a licensed veterinarian covering infectious disease and rabies exposure. See the state rule for exact certificate wording."],
    "Rhode Island": ["https://dem.ri.gov/natural-resources-bureau/agriculture-and-forest-environment/agriculture"],
    "South Carolina": ["https://www.clemson.edu/public/lph/ahp/import/index.html"],
    "South Dakota": ["https://aib.sd.gov/Dogs%20%26%20Cats%20Import%20Requirements.pdf", "South Dakota waives the CVI for dogs travelling with their owner and staying less than 30 days. Check vaccination documentation and restrictions in the state checklist."],
    "Tennessee": ["https://www.tn.gov/agriculture/animals/animal-movement-requirements/import-requirements1.html"],
    "Texas": ["https://www.dshs.texas.gov/notifiable-conditions/zoonosis-control/laws/animal-import-export-requirements", "Carry a current rabies certificate for dogs aged 12 weeks or older. Texas does not require a state CVI for dogs. Airlines may have separate certificate requirements."],
    "Utah": ["https://ag.utah.gov/farmers/animal-industry/animal-health-program/animal-import-requirements/"],
    "Vermont": ["https://agriculture.vermont.gov/"],
    "Virginia": ["https://www.vdacs.virginia.gov/animals-animal-admissions.shtml"],
    "Washington": ["https://app.leg.wa.gov/wac/default.aspx?cite=16-54-170", "Carry a CVI documenting rabies vaccination. The heartworm test exemption applies to dogs travelling with the same owner for over one month with no planned sale or ownership change."],
    "West Virginia": ["https://agriculture.wv.gov/divisions/animal-health/health-requirements-imports-fairs/"],
    "Wisconsin": ["https://datcp.wi.gov/Pages/Programs_Services/AnimalMovement.aspx"],
    "Wyoming": ["https://wlsb.state.wy.us/public/animal-health"]
  };

  const ui = {
    from: $("pvj-from"), to: $("pvj-to"), originCity: $("pvj-origin-city"),
    fromState: $("pvj-from-state"), toState: $("pvj-to-state"),
    destCity: $("pvj-dest-city"), date: $("pvj-date"), species: $("pvj-species"),
    weight: $("pvj-weight"), bag: $("pvj-bag"),
    crateWeight: $("pvj-crate-weight"), crateBox: $("pvj-crate-box"),
    results: $("pvj-results"),
    ruleCards: $("pvj-rule-cards"), audit: $("pvj-audit"),
    breed: $("pvj-breed"), snub: $("pvj-snub"), airTransport: $("pvj-air-transport"),
    carrierLabel: $("pvj-carrier-label"), placementHint: $("pvj-placement-hint"),
    directorySearch: $("pvj-directory-search"),
    directoryRegion: $("pvj-directory-region"),
    directoryCount: $("pvj-directory-count"), directoryMore: $("pvj-directory-more"),
    airlineName: $("pvj-airline-name"), airlineNames: $("pvj-airline-names")
  };
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
  const safeUrl = value => {
    try {
      const u = new URL(String(value));
      return u.protocol === "https:" ? u.href : "#";
    } catch (_) { return "#"; }
  };
  const formatKg = value => new Intl.NumberFormat("en-GB", {maximumFractionDigits:1}).format(value);
  const isoLocal = date => {
    const x = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
  };
  const today = new Date();
  const tripDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
  ui.date.min = isoLocal(today);
  ui.date.value = "";

  const setLabel = (id, value) => { const node=$(id); if(node)node.textContent=value; };
  const sourceLink = (url, label="View official source ↗") =>
    '<a class="pvj-source-link" target="_blank" rel="noopener noreferrer" href="' +
    safe(safeUrl(url)) + '">' + safe(label) + '</a>';
  const getMode = () => form.querySelector('input[name="pvj-mode"]:checked')?.value || "air";
  const getPlacement = () => form.querySelector('input[name="pvj-placement"]:checked')?.value || "cabin";
  const flatNosed = species => {
    if (ui.snub.checked) return true;
    // One shared breed classifier for every planner (breed-profile.js).
    return Boolean(window.PawVagoBreeds?.isBrachycephalic(species, ui.breed.value));
  };
  const modeLabels = {
    auto:"PawVago compares cabin and checked-hold airline policies automatically. Rigid crate details are separate from cabin bag details.",
    cabin:"Cabin: your pet stays in a compliant under-seat carrier.",
    hold:"Hold (checked baggage / AVIH): your pet travels in a ventilated, climate-controlled compartment. A rigid IATA-compliant crate is required.",
    cargo:"Air cargo (freight): separate handling and booking through a qualified animal transport provider; not booked with ordinary checked baggage."
  };
  let policy = null;

  let catalogLimit = Number.POSITIVE_INFINITY;
  const normalizeSearch = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
  const countryAliases = {
    AE: ["UAE", "امارات"], GB: ["UK", "Great Britain", "انگلیس", "بریتانیا"],
    NL: ["Holland", "هلند"], TR: ["Turkey", "Türkiye"], US: ["USA", "US", "امریکا", "آمریکا"]
  };
  const normalizeCountry = value => value.toLowerCase().normalize("NFKD")
    .replace(/\p{M}/gu, "").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ı/g, "i")
    .replace(/[^\p{L}\p{N}]/gu, "");

  function bindCountrySearch(select, city, countries) {
    const input = document.createElement("input");
    const list = document.createElement("ul");
    input.id = select.id + "-search";
    input.type = "search";
    input.required = true;
    input.autocomplete = "off";
    input.placeholder = "Type a country name";
    input.setAttribute("aria-label", select.getAttribute("aria-label"));
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", input.id + "-suggestions");
    input.setAttribute("aria-expanded", "false");
    list.id = input.id + "-suggestions";
    list.className = "city-suggestions";
    list.setAttribute("role", "listbox");
    list.hidden = true;
    select.before(input);
    select.parentElement.after(list);
    select.hidden = true;
    select.required = false;
    form.append(select);

    const localizedNames = new Map();
    const regionName = (code, lang) => {
      if (!localizedNames.has(lang)) {
        localizedNames.set(lang, typeof Intl.DisplayNames === "function" ?
          new Intl.DisplayNames([lang], {type:"region", fallback:"none"}) : null);
      }
      return localizedNames.get(lang)?.of(code);
    };
    const displayName = country => regionName(country.code, document.documentElement.lang || "en") || country.name;
    const entries = countries.map(country => ({
      country,
      names: [country.name, ...(countryAliases[country.code] || []),
        ...["en", "fa", "fr", "es", "de", "tr", "ar"].map(lang => regionName(country.code, lang))
      ].filter(Boolean).map(normalizeCountry)
    }));
    let matches = [], active = -1;

    function close() {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function validate() {
      input.setCustomValidity(input.value && !select.value ?
        (document.documentElement.lang === "fa" ? "کشور را از فهرست پیشنهادها انتخاب کنید." : "Choose a country from the suggestions.") : "");
    }
    function sync() {
      const country = countries.find(entry => entry.code === select.value);
      if (country) {
        input.value = displayName(country);
        close();
      }
      validate();
    }
    function pick(country) {
      select.value = country.code;
      sync();
      select.dispatchEvent(new Event("change", {bubbles:true}));
    }
    function showMatches() {
      const query = normalizeCountry(input.value);
      const lang = document.documentElement.lang || "en";
      matches = query ? entries.filter(entry => entry.names.some(name => name.startsWith(query)))
        .sort((a, b) => Number(b.names.includes(query)) - Number(a.names.includes(query)) ||
          displayName(a.country).localeCompare(displayName(b.country), lang))
        .slice(0, 7).map(entry => entry.country) : [];
      active = -1;
      input.removeAttribute("aria-activedescendant");
      list.replaceChildren(...matches.map((country, index) => {
        const option = document.createElement("li");
        option.id = list.id + "-" + index;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.textContent = displayName(country);
        option.addEventListener("pointerdown", event => event.preventDefault());
        option.addEventListener("click", () => pick(country));
        return option;
      }));
      list.hidden = !matches.length;
      input.setAttribute("aria-expanded", String(matches.length > 0));
    }

    select.addEventListener("change", sync);
    input.addEventListener("input", () => {
      if (select.value) {
        select.value = "";
        city.value = "";
        window.PawVagoCitySearch?.reset(city);
        select.dispatchEvent(new Event("change", {bubbles:true}));
      }
      validate();
      showMatches();
    });
    input.addEventListener("focus", () => { if (!select.value) showMatches(); });
    input.addEventListener("blur", close);
    input.addEventListener("keydown", event => {
      if (list.hidden || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (active >= 0 || matches.length === 1) pick(matches[Math.max(active, 0)]);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        active = active < 0 && step < 0 ? matches.length - 1 : (active + step + matches.length) % matches.length;
        Array.from(list.children).forEach((option, index) => option.setAttribute("aria-selected", String(active === index)));
        input.setAttribute("aria-activedescendant", list.children[active].id);
        list.children[active].scrollIntoView({block:"nearest"});
      }
    });
    new MutationObserver(() => {
      if (list.hidden) sync();
      else {
        validate();
        showMatches();
      }
    }).observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
    sync();
  }

  // One field per end of the route: the city search ("Paris, France") also sets the hidden country.
  function combinePlace(select, city) {
    const search = $(select.id + "-search");
    const row = search?.closest(".pvj-fields-two");
    row?.remove();
    if (search) { search.required = false; search.disabled = true; search.setCustomValidity(""); }
    city.required = true;
    city.dataset.combined = "1";
    city.placeholder = "City, country (e.g. Paris)";
    const check = () => city.setCustomValidity(city.value.trim() && !select.value ?
      ({fr:"Sélectionnez une ville dans les suggestions.", es:"Elige una ciudad de la lista de sugerencias.",
        fa:"شهر را از فهرست پیشنهادها انتخاب کنید."}[document.documentElement.lang] || "Choose a city from the suggestions.") : "");
    form.addEventListener("pawvago:restore", check);
    new MutationObserver(check).observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
    // Runs before the city search: a new search must not stay limited to the previously chosen country.
    form.addEventListener("input", event => {
      if (event.target !== city || !select.value) return;
      select.value = "";
      if (search) search.value = "";
      window.PawVagoCitySearch?.reset(city);
      select.dispatchEvent(new Event("change", {bubbles:true}));
    }, true);
    city.addEventListener("input", check);
    city.addEventListener("change", check);
    select.addEventListener("change", check);
    check();
  }
  const cityOnly = value => String(value || "").split(",")[0].trim();

  const shortNosedRows = (airline, species, breed, results, placement) => {
    if (!window.PawVagoAirMatcher?.shortNosedPolicy) return "";
    const fa = document.documentElement.lang === "fa";
    const labels = fa
      ? {eligible:"مجاز با شرایط",blocked:"غیرمجاز",restricted:"محدودیت دارد",unknown:"قانون نژاد منتشر نشده"}
      : {eligible:"Allowed with conditions",blocked:"Not allowed",restricted:"Restricted",unknown:"No breed rule published"};
    const explanations = fa
      ? {eligible:"وزن، ابعاد باکس و شرایط پرواز را بررسی کنید.",restricted:"پذیرش را برای همین نژاد و مسیر در منبع ایرلاین بررسی کنید.",unknown:"ایرلاین برای نژادهای پوزه‌کوتاه در این حالت قانون جداگانه‌ای منتشر نکرده است؛ پیش از رزرو تأیید کنید."}
      : {eligible:"Check weight, carrier dimensions and flight conditions.",restricted:"Check the airline’s rules for the exact breed and route.",unknown:"The airline publishes no separate rule for short-nosed breeds here; confirm before booking."};
    const modes = fa
      ? {cabin:"کابین کنار مسافر",hold:"سوت همراه مسافر",cargo:"کارگو با رزرو جدا"}
      : {cabin:"Passenger cabin",hold:"Checked hold",cargo:"Cargo · separate booking"};
    const title = fa ? "سفر با نژاد پوزه‌کوتاه" : "Short-nosed pet travel";
    const rows = Object.entries(modes).map(([mode,name]) => {
      const rule = window.PawVagoAirMatcher.shortNosedPolicy(airline,mode,species,breed);
      const result = results?.[mode];
      const outcome = result?.kind === "blocked" ? "blocked" : rule.status;
      const chosen = placement === mode || (placement === "auto" && mode !== "cargo");
      if (outcome === "unknown" && !chosen) return "";
      const reason = outcome === "blocked" ? result?.reasons[0] : explanations[outcome];
      const official = (result?.kind === "blocked" && rule.status !== "blocked") || outcome === "unknown"
        ? (mode === "hold" ? airline.hold?.source : airline.source)
        : rule.source;
      return '<li><div class="pvj-short-nosed-line"><strong>' + safe(name) +
        '</strong><span class="pvj-short-nosed-status pvj-short-nosed-' + outcome + '">' +
        safe(labels[outcome]) + '</span></div>' +
        (reason ? '<span class="pvj-short-nosed-reason">' + safe(reason) + '</span>' : '') +
        (official ? sourceLink(official,fa ? "منبع رسمی ↗" : "Official source ↗") : '') + '</li>';
    }).join("");
    if (!rows) return "";
    return '<div class="pvj-short-nosed"><strong class="pvj-short-nosed-title">' + safe(title) +
      (breed?.trim() ? ' · ' + safe(breed.trim()) : '') + '</strong><ul>' + rows + '</ul></div>';
  };

  const renderLibrary = () => {
    if (!policy) return;
    // The directory lists every reviewed guide. It is not a route search: route results come only from verified flights.
    const current = policy.airlines;
    ui.audit.innerHTML = '<strong>' + current.length + ' source-reviewed airline policies</strong>' +
      '<span>Airline review dates are shown individually</span>';
    const term = normalizeSearch(ui.directorySearch.value);
    const region = ui.directoryRegion.value || "all";
    const matches = current.filter(a => {
      const searchable = normalizeSearch([a.name,a.id,a.region,...(a.search_aliases||[])].join(' '));
      return (!term || searchable.includes(term)) &&
        (region === "all" || a.region === region);
    }).sort((a,b) => a.name.localeCompare(b.name, "en"));
    ui.directoryCount.textContent = "Showing " + Math.min(matches.length,catalogLimit) + " of " +
      matches.length + " matching airlines · " + current.length + " source-reviewed";
    ui.ruleCards.innerHTML = matches.length ? matches.slice(0,catalogLimit).map(a => {
      const hold = a.hold || {};
      const cabinAllowed = a.cabin_allowed === true;
      const cabinText = a.cabin_allowed === false ? "No ordinary pets" :
        a.cabin_domestic_weight_limit ? tFa("8 kg international / 12 kg within Italy", "۸ کیلوگرم بین‌المللی / ۱۲ کیلوگرم داخل ایتالیا") :
        a.cabin_regional_max_kg ? formatKg(a.cabin_regional_max_kg)+tFa(" kg regional / "," کیلوگرم منطقه‌ای / ")+formatKg(a.cabin_max_kg)+tFa(" kg transatlantic"," کیلوگرم فراآتلانتیک") :
        cabinAllowed && a.cabin_max_kg != null ? (a.cabin_max_kg_exclusive ? tFa("Less than ","کمتر از ") + formatKg(a.cabin_max_kg) + " kg" : formatKg(a.cabin_max_kg) + " kg max") :
        cabinAllowed ? "See published carrier conditions" : "Cabin service not documented";
      const cabinDetail = a.dimensions_cm ? a.dimensions_cm.join(" × ") + " cm carrier" :
        a.cabin_allowed === false ? "Assistance animals follow a separate policy" :
        a.cabin_dimension_variants?.length ? a.cabin_dimension_variants.map(v=>v.label+': '+v.dimensions_cm.join(' × ')+' cm').join(' · ') :
        a.cabin_max_linear_cm ? 'Carrier total dimensions: '+a.cabin_max_linear_cm+' cm maximum' : "Aircraft-specific carrier rules are detailed below";
      const holdText = a.cargo_only ? "Separate cargo service" :
        hold.allowed === false ? "Not offered" :
        hold.weight_label ? hold.weight_label :
        hold.regional_max_combined_kg ? formatKg(hold.regional_max_combined_kg)+tFa(" kg regional / "," کیلوگرم منطقه‌ای / ")+formatKg(hold.max_combined_kg)+tFa(" kg transatlantic"," کیلوگرم فراآتلانتیک") :
        hold.allowed === true && hold.max_combined_kg != null ? formatKg(hold.max_combined_kg) + " kg max" :
        hold.allowed === true ? (hold.weight_policy==='not_published' || hold.weight_policy==='no_fixed_limit' ? "No single published weight cap" : "Accepted in checked hold") : "Checked-hold service not documented";
      const holdDetail = a.cargo_only ? "Booked through a specialist cargo provider, not passenger baggage" :
        hold.allowed === false ? "Ordinary pets not accepted in checked hold" :
        hold.dimension_variants?.length ? hold.dimension_variants.map(v=>v.label+': '+v.dimensions_cm.join(' × ')+' cm').join(' · ') :
        (hold.dimensions_cm ? "Crate up to " + hold.dimensions_cm.join(" × ") + " cm; " : "") +
        (hold.weight_policy==='not_published' ? "Rigid crate and aircraft conditions determine acceptance" : "Operating flight and breed rules apply");
      return '<article class="pvj-rule-card">' +
        '<span class="pvj-rule-card-tag">Source-reviewed reference</span>' +
        '<div class="pvj-rule-card-name">' + safe(a.name) + '</div>' +
        '<small class="pvj-card-code">' + safe(a.id) + '</small>' +
        '<span class="pvj-card-region">' + safe(a.region) + '</span>' +
        shortNosedRows(a) +
        '<div class="pvj-card-mode">CABIN</div><div class="pvj-rule-card-unknown">' + safe(cabinText) + '</div>' +
        '<div class="pvj-rule-card-dim">' + safe(cabinDetail) + '</div>' +
        '<div class="pvj-card-hold"><div class="pvj-card-mode">CHECKED HOLD</div><strong>' +
        safe(holdText) + '</strong><small>' + safe(holdDetail) + '</small></div>' +
        '<div class="pvj-rule-card-note">' +
        'Published weight includes pet and carrier. Flight pet-space reservation is separate.</div>' +
        (a.notes ? '<p class="pvj-rule-card-note">' + safe(a.notes) + '</p>' : '') +
        '<small class="pvj-policy-chip">Reviewed ' + safe(a.reviewed_on) + '</small>' +
        '<a href="' + safe(safeUrl(a.source)) + '" target="_blank" rel="noopener noreferrer">Official policy ↗</a>' +
        (a.sources||[]).filter(url=>url!==a.source).map(url=>sourceLink(url,"More official sources ↗")).join('') +
        '<a class="pvj-card-choose" href="#journey-lab" data-pvj-pick="' + safe(a.id) +
        '">Compare automatically ↗</a></article>';
    }).join("") : '<p>No airlines matched these filters. Try another name, code or region.</p>';
    ui.directoryMore.hidden = matches.length <= catalogLimit;
    ui.directoryMore.textContent = "Show more airlines (" +
      (matches.length - Math.min(matches.length,catalogLimit)) + " remaining) ↓";
  };

  const stateOptions = '<option value="">Select state</option>' +
    Object.keys(usStates).map(state => '<option>' + safe(state) + '</option>').join("");
  [ui.fromState, ui.toState].forEach(select => { select.innerHTML = stateOptions; });
  const syncUsStates = () => {
    [[ui.from, ui.fromState], [ui.to, ui.toState]].forEach(([country, state]) => {
      const show = country.value === "US" && ui.species.value === "dog";
      state.closest("label").parentElement.hidden = !show;
      state.disabled = !show;
      if (!show) state.value = "";
    });
    $("pvj-us-states").hidden = ui.fromState.disabled && ui.toState.disabled;
  };

  const updatePreview = () => {
    syncUsStates();
    const countryFrom = policy?.countries.find(c => c.code === ui.from.value);
    const countryTo = policy?.countries.find(c => c.code === ui.to.value);
    const from = cityOnly(ui.originCity.value) || countryFrom?.name || "Departure";
    const to = cityOnly(ui.destCity.value) || countryTo?.name || "Arrival";
    setLabel("pvj-map-from", from);
    setLabel("pvj-map-to", to);
    setLabel("pvj-map-from-country", countryFrom?.name || "");
    setLabel("pvj-map-to-country", countryTo?.name || "");
    setLabel("pvj-mode-caption", ({air:"AIR ROUTE",rail:"RAIL JOURNEY",road:"ROAD JOURNEY"})[getMode()]);
    const isAir = getMode() === "air";
    const placement = getPlacement();
    ui.airTransport.hidden = !isAir;
    ui.crateBox.hidden = true; // crate size and weight come from each airline, not the form
    // Airline-only elements must not appear for rail or road journeys.
    const airlineBox = $("pvj-airline-box");
    if (airlineBox) { airlineBox.hidden = !isAir; airlineBox.style.display = isAir ? "" : "none"; }
    const mode = getMode();
    const submit = form.querySelector(".pvj-submit");
    const member = typeof user !== "undefined" && !!user;
    const saveLabel = ({fr:"Enregistrer ce voyage", es:"Guardar este viaje", fa:"ذخیرهٔ این سفر"})[document.documentElement.lang] || "Save this trip";
    if (submit) submit.innerHTML = safe(member ? saveLabel : ({air:"Compare airlines for my pet",rail:"Check train rules for my pet",road:"Plan my road trip"})[mode]) + ' <span aria-hidden="true">↗</span>';
    const dimsSummary = $("pvj-dims-summary");
    if (dimsSummary) dimsSummary.firstChild.textContent = mode === "air" ? "Cabin bag dimensions " : "Pet carrier dimensions ";
    ui.carrierLabel.textContent = mode === "air" ? "Cabin bag weight (kg)" : "Carrier weight (kg)";
    ui.placementHint.textContent = modeLabels[placement] || modeLabels.cabin;
  };

  let lastRoadKey = "", roadCache = null, roadTimer = 0, airToken = 0;
  /* Air results: stage 1 = verified route (live airline offers), stage 2 = pet policy. */
  const ROUTE_TEXT = {
    not_configured: ["Live flight checking is not connected yet, so PawVago cannot confirm any airline for this route.", "بررسی زندهٔ پروازها هنوز وصل نشده است، پس پاواگو نمی‌تواند هیچ ایرلاینی را برای این مسیر تأیید کند."],
    no_connection: ["The airlines' own offers show no direct or one-stop flight on this date.", "پیشنهادهای خود ایرلاین‌ها هیچ پرواز مستقیم یا با یک توقف در این تاریخ نشان نمی‌دهد."],
    no_airport: ["No airport was found for one of these cities. Choose the nearest city with an airport.", "برای یکی از این شهرها فرودگاهی پیدا نشد. نزدیک‌ترین شهر دارای فرودگاه را انتخاب کنید."],
    invalid: ["Check the cities and the travel date (today or later, within about 11 months).", "شهرها و تاریخ سفر را بررسی کنید (از امروز تا حدود ۱۱ ماه بعد)."],
    unavailable: ["The flight data service did not answer. Try again in a moment.", "سرویس دادهٔ پرواز پاسخ نداد. کمی بعد دوباره امتحان کنید."]
  };
  const tFa = (en, fa) => document.documentElement.lang === "fa" ? fa : en;
  // Airline offers give local airport time without a zone: show it exactly as given.
  const fmtTime = iso => /T(\d{2}:\d{2})/.exec(String(iso || ""))?.[1] || "";
  const routeBlock = r => {
    const kind = r.direct && r.connecting ? tFa("Direct and connecting flights", "پرواز مستقیم و با توقف") : r.direct ? tFa("Direct flight", "پرواز مستقیم") : tFa("Connecting flight", "پرواز با توقف");
    const its = (r.itineraries || []).slice(0, 2).map(it => '<li>' + it.segments.map(sg =>
      '<span class="pvj-route-seg"><strong>' + safe(/^[A-Z0-9]{2}$/.test(sg.operating.iata) && sg.operating_flight ? sg.operating.iata + " " + sg.operating_flight : sg.operating.name) + '</strong> ' + safe(sg.from + " → " + sg.to) + ' · ' + safe(fmtTime(sg.departing_at)) +
      (sg.codeshare ? ' · <em>' + safe(tFa("sold as ", "فروش با کد ") + sg.marketing.iata + " " + sg.marketing_flight + tFa(" (codeshare), operated by ", " (کدشر)، مجری: ") + sg.operating.name) + '</em>' : '') + '</span>').join(" ") +
      (it.connections.length ? ' <small>' + safe(tFa("via ", "از طریق ") + it.connections.join(", ")) + '</small>' : '') +
      (it.airport_changes?.length ? '<br><small class="pvj-match-warning">' + safe(it.airport_changes.map(c => tFa("Airport change: you land at " + c.arrive + " and the next flight leaves from " + c.depart + ". You must collect your pet and cross the city yourself.", "تغییر فرودگاه: در " + c.arrive + " فرود می‌آیید و پرواز بعدی از " + c.depart + " است. باید حیوان را تحویل بگیرید و خودتان بین دو فرودگاه جابه‌جا شوید.")).join(" ")) + '</small>' : '') +
      (it.other_operators?.length ? '<br><small class="pvj-match-warning">' + safe((n => tFa("Another airline (" + n.join(", ") + ") operates part of this trip; its pet rules must also accept your pet.", "بخشی از این سفر را ایرلاین دیگری (" + n.join("، ") + ") انجام می‌دهد؛ قوانین حیوان آن هم باید حیوان شما را بپذیرد."))(it.other_operator_names || it.other_operators)) + '</small>' : '') + '</li>').join("");
    return '<div class="pvj-route-info"><span class="pvj-route-badge">' + safe(tFa("Route verified · ", "مسیر تأییدشده · ") + kind) + '</span>' + (its ? '<ul>' + its + '</ul>' : '') + '</div>';
  };
  /* Flight distance: great-circle between airport coordinates (never a road distance). The direct
     distance is always shown when both cities have an airport; flown distances per itinerary only
     come from verified flights. */
  // Flight distance block: shared renderer in journey-ground.js (also used by the dashboard).
  const flightDistanceHtml = d => window.PawVagoGround ? window.PawVagoGround.flightDistanceHtml(d) : "";
  async function renderAirRoutes(p) {
    const box = $("pvj-air-box");
    if (!box || !window.PawVagoEngine) return;
    const token = ++airToken;
    const q = {fromCity: cityOnly(ui.originCity.value), fromCountry: p.from.code, toCity: cityOnly(ui.destCity.value), toCountry: p.to.code, date: ui.date.value};
    const [route, airportsList] = await Promise.all([window.PawVagoEngine.flightRoutes(q), window.PawVagoEngine.airportData().catch(() => null)]);
    if (token !== airToken || !box.isConnected) return;
    const distance = airportsList ? window.PawVagoEngine.flightDistance(airportsList, {fromCity: q.fromCity, from: q.fromCountry, toCity: q.toCity, to: q.toCountry}, route) : null;
    const distanceBlock = flightDistanceHtml(distance);
    // Dashboard only (CSS hides it on the homepage): the panel keeps the distance, airline results are further down.
    const seeBelow = '<p class="pvj-see-below"><a href="#pv-airline-results">' + safe(tFa("See the airlines for your pet below ↓", "ایرلاین‌های مناسب حیوان شما را پایین‌تر ببینید ↓")) + '</a></p>';
    const preferred = normalizeSearch(ui.airlineName?.value.trim() || "");
    const all = window.PawVagoEngine.operators("air", {from: p.from.code, to: p.to.code, includeCeased: true}, {policy, route}).items;
    const items = preferred ? all.filter(i => normalizeSearch([i.id, i.name, ...(i.policy?.search_aliases || [])].join(" ")).includes(preferred)) : all;
    const checked = route.checked_at ? new Date(route.checked_at).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "";
    const sourceNote = '<p class="pvj-docs-footnote">' + safe(tFa("Route source: ", "منبع مسیر: ") + (route.source || "Duffel") + (checked ? tFa(" · checked ", " · بررسی‌شده در ") + checked : "") +
      tFa(". Flights sold for " + ui.date.value + "; pet space is not reserved.", ". پروازهای قابل فروش برای " + ui.date.value + "؛ جای حیوان رزرو نمی‌شود.")) + '</p>';
    if (route.status !== "verified" || !items.length) {
      const why = route.status === "verified" ? [tFa("None of the airlines on this route matches \"" + ui.airlineName.value.trim() + "\".", "هیچ‌کدام از ایرلاین‌های این مسیر با «" + ui.airlineName.value.trim() + "» جور نیست.")]
        : (ROUTE_TEXT[route.status] || ROUTE_TEXT.unavailable).map(String);
      const lookup = preferred && route.status !== "verified" ? policy.airlines.filter(a => normalizeSearch([a.id, a.name, ...(a.search_aliases || [])].join(" ")).includes(preferred)).slice(0, 1) : [];
      box.innerHTML = distanceBlock + '<div class="pvj-diagnostic pvj-caution pvj-no-route"><strong>' + safe(window.PawVagoEngine.NO_ROUTE_MESSAGE) + '</strong><p>' + safe(tFa(why[0], why[1] || why[0])) + '</p></div>' +
        (route.status === "verified" || route.status === "no_connection" ? sourceNote : "") +
        lookup.map(a => '<div class="pvj-diagnostic"><strong>' + safe(a.name + tFa(" — pet policy lookup only", " — فقط مشاهدهٔ قوانین حیوان")) + '</strong><p>' +
          safe(tFa("You asked for this airline by name. Its route is not verified for this date.", "این ایرلاین را با نام جست‌وجو کردید. مسیر آن برای این تاریخ تأیید نشده است.")) + '</p>' +
          sourceLink(a.source, tFa("Official " + a.name + " animal transport rules ↗", "قوانین رسمی " + a.name + " ↗")) + '</div>').join("");
      return;
    }
    const withPolicy = items.filter(i => i.policy), noPolicy = items.filter(i => !i.policy);
    const routeOf = new Map(items.map(i => [i.id, i.route]));
    const adjusted = withPolicy.map(i => {
      const a = i.policy;
      if (a.id === "DL" && p.toHawaii) return {...a, cabin_allowed: false};
      if (a.id === "WN" && p.mainlandHawaiiRoute) return {...a, cabin_allowed: false, hold: {...a.hold, allowed: false}};
      return a;
    });
    const analysis = window.PawVagoAirMatcher.evaluate(adjusted, {petKg: p.petKg, cabinKg: p.carrierKg, crateKg: p.crateKg, species: p.species,
      cabinDims: p.dims, crateDims: p.crateDims, cabinDimensionsPartial: p.dimensionsPartial, crateDimensionsPartial: p.crateDimsPartial,
      breed: ui.breed.value, snub: p.snub, from: p.from.code, to: p.to.code, placement: p.placement, autoCarrier: true,
      advisories: p.advisories});
    // Official sources disagree on this route: compliance-engine.js holds the wording for every language.
    const advisoryHtml = (r, variant) => window.PawVagoCompliance.advisoryHtml((p.advisories || []).find(a => a.id === r.advisory), variant);
    const carrierFacts = (airline, petKg, placement, cabin) => {
      const n = v => Number(v) > 0 ? Number(v) : null, kg = v => (Math.round(v * 10) / 10) + " kg", cm = d => d.join(" × ") + " cm";
      const rows = [];
      if ((placement === "cabin" || placement === "auto") && airline.cabin_allowed === true) {
        const max = n(airline.cabin_domestic_weight_limit ? cabin.max : airline.cabin_max_kg), parts = [];
        if (airline.cabin_regional_max_kg) parts.push(tFa("Pet + carrier: ", "حیوان + کیف: ")+kg(airline.cabin_regional_max_kg)+tFa(" regional / "," منطقه‌ای / ")+kg(max)+tFa(" transatlantic; confirm the route"," فراآتلانتیک؛ مسیر را تأیید کنید"));
        else if (airline.cabin_max_kg_exclusive) parts.push(tFa("Pet + carrier strictly less than ", "حیوان + کیف کمتر از ") + kg(max));
        else if (max) parts.push(tFa("Pet + carrier up to ", "حیوان + کیف تا ") + kg(max) + (petKg < max ? tFa(" (carrier up to " + kg(max - petKg) + " for your pet)", " (برای حیوان شما کیف تا " + kg(max - petKg) + ")") : ""));
        if (airline.cabin_domestic_weight_limit) parts.push(tFa("Limit includes food; confirm aircraft and pet space.", "وزن غذا نیز محاسبه می‌شود؛ هواپیما و ظرفیت را تأیید کنید."));
        if (Array.isArray(airline.dimensions_cm)) parts.push(tFa("carrier max ", "حداکثر ابعاد کیف ") + cm(airline.dimensions_cm));
        (airline.cabin_dimension_variants || []).forEach(v => parts.push(v.label + ": " + cm(v.dimensions_cm)));
        if (n(airline.cabin_max_linear_cm)) parts.push(tFa("length + width + height up to ", "مجموع طول، عرض و ارتفاع تا ") + n(airline.cabin_max_linear_cm) + " cm");
        if (!Array.isArray(airline.dimensions_cm) && !(airline.cabin_dimension_variants || []).length && !n(airline.cabin_max_linear_cm)) parts.push(tFa("carrier size not published", "ابعاد کیف منتشر نشده"));
        rows.push([tFa("Cabin carrier", "کیف کابین"), parts.join(" · ")]);
      }
      const hold = airline.hold || {};
      if ((placement === "hold" || placement === "auto") && hold.allowed === true) {
        const max = n(hold.max_combined_kg), parts = [];
        if (hold.regional_max_combined_kg) parts.push(tFa("Pet + crate: ", "حیوان + باکس: ")+kg(hold.regional_max_combined_kg)+tFa(" regional / "," منطقه‌ای / ")+kg(max)+tFa(" transatlantic; confirm the route"," فراآتلانتیک؛ مسیر را تأیید کنید"));
        else if (max) parts.push(tFa("Pet + crate up to ", "حیوان + باکس تا ") + kg(max));
        if (Array.isArray(hold.dimensions_cm)) parts.push(tFa("crate max ", "حداکثر ابعاد باکس ") + cm(hold.dimensions_cm));
        (hold.dimension_variants || []).forEach(v => parts.push(v.label + ": " + cm(v.dimensions_cm)));
        if (n(hold.max_linear_cm)) parts.push(tFa("length + width + height up to ", "مجموع طول، عرض و ارتفاع تا ") + n(hold.max_linear_cm) + " cm");
        parts.push(tFa("rigid IATA crate your pet can stand and turn around in", "باکس سخت استاندارد IATA که حیوان در آن بایستد و بچرخد"));
        rows.push([tFa("Hold crate", "باکس بار"), parts.join(" · ")]);
      }
      return rows.length ? '<dl class="pvj-carrier-facts">' + rows.map(([k, v]) => '<div><dt>' + safe(k) + '</dt><dd>' + safe(v) + '</dd></div>').join("") + '</dl>' : "";
    };
    const showStatus = r => r.kind === "potential" ? "Passes initial policy screen" : r.kind === "review" ? "Check further" : "Not suitable under listed policy";
    const statusHtml = r => r.advisory ? advisoryHtml(r, "label") : safe(showStatus(r));
    const card = entry => {
      const {airline, best, cabin, hold} = entry;
      const detail = p.placement === "auto" ? '<div class="pvj-match-card-mode"><span class="pvj-match-mode-pill"><strong>Cabin:</strong> ' + statusHtml(cabin) +
        '</span><span class="pvj-match-mode-pill"><strong>Hold:</strong> ' + statusHtml(hold) + '</span>' +
        '<span class="pvj-match-mode-pill"><strong>Cargo:</strong> ' + safe(airline.cargo?.source ? "Separate freight booking; see airline cargo rules" : "Not assessed") + '</span></div>' : "";
      const refUrl = best.method === "hold" ? (airline.hold?.source || airline.source) : airline.source;
      const reasons = best.advisory ? best.reasons.slice(1) : best.reasons; // the advisory reason is shown above, translated
      const explanation = '<p>' + safe(reasons[0] || "Contact the operating airline for confirmation.") + '</p>' +
        (reasons.slice(1, 3).length ? '<p>' + reasons.slice(1, 3).map(safe).join(" · ") + '</p>' : '') + detail +
        (airline.notes ? '<p class="pvj-match-warning">' + safe(airline.notes) + '</p>' : '');
      return '<article class="pvj-match-card pvj-match-' + safe(best.kind) + '" data-airline="' + safe(airline.id) + '">' +
        '<div class="pvj-match-card-head"><h4>' + safe(airline.name) + '</h4>' +
        (p.snub && !best.advisory ? "" : '<span class="pvj-match-card-tag">' + (best.advisory ? advisoryHtml(best, "label") : safe((best.method === "hold" ? "Checked hold" : "Cabin") + " · " + showStatus(best))) + '</span>') + '</div>' +
        (best.advisory ? '<p class="pvj-match-advisory">' + advisoryHtml(best, "reason") + '</p>' : "") +
        routeBlock(routeOf.get(airline.id)) + carrierFacts(airline, p.petKg, p.placement, cabin) +
        (p.snub ? shortNosedRows(airline, p.species, ui.breed.value, {cabin, hold}, p.placement) + '<details class="pvj-short-nosed-details"><summary>' +
          safe(tFa("Weight, carrier and flight details", "جزئیات وزن، باکس و پرواز")) + '</summary>' + explanation + '</details>' : explanation) +
        (airline.reviewed_on ? '<small class="pvj-policy-chip">Reviewed ' + safe(airline.reviewed_on) + '</small>' : '') +
        (refUrl ? sourceLink(refUrl, "Official " + airline.name + " animal transport rules ↗") : '') + '</article>';
    };
    const unknownCard = i => '<article class="pvj-match-card pvj-match-review" data-airline="' + safe(i.id) + '"><div class="pvj-match-card-head"><h4>' + safe(i.name) +
      '</h4><span class="pvj-match-card-tag">' + safe(tFa("Pet policy not verified", "قوانین حیوان تأیید نشده")) + '</span></div>' + routeBlock(i.route) +
      '<p>' + safe(tFa("Not verified - contact the operator. PawVago has not reviewed this airline's pet rules.", "تأیید نشده - با شرکت هواپیمایی تماس بگیرید. پاواگو قوانین حیوان این ایرلاین را بررسی نکرده است.")) + '</p></article>';
    const {potential, review, blocked} = analysis.groups;
    const group = (title, list, html) => list.length ? '<div class="pvj-match-group-heading"><span>' + safe(title) + '</span><small>' + list.length + '</small></div><div class="pvj-match-list">' + html + '</div>' : '';
    box.innerHTML = distanceBlock + seeBelow + '<div class="pvj-match-overview"><div><strong>' + items.length + '</strong><small>' + safe(tFa("Airlines flying this route", "ایرلاین‌های این مسیر")) + '</small></div>' +
      '<div><strong>' + potential.length + '</strong><small>' + safe(tFa("Pet accepted (initial screen)", "پذیرش حیوان (بررسی اولیه)")) + '</small></div>' +
      '<div><strong>' + (review.length + noPolicy.length) + '</strong><small>' + safe(tFa("To confirm with the airline", "نیازمند تأیید ایرلاین")) + '</small></div>' +
      '<div><strong>' + blocked.length + '</strong><small>' + safe(tFa("Pet not accepted", "عدم پذیرش حیوان")) + '</small></div></div>' + sourceNote +
      '<p class="pvj-match-warning">' + safe(analysis.warning) + '</p>' +
      group(tFa("Route available, pet accepted (initial screen)", "مسیر موجود، پذیرش حیوان (بررسی اولیه)"), potential, potential.map(card).join("")) +
      group(tFa("Route available, pet acceptance to confirm", "مسیر موجود، پذیرش حیوان نیازمند تأیید"), review, review.map(card).join("")) +
      group(tFa("Route available, pet policy not verified", "مسیر موجود، قوانین حیوان تأیید نشده"), noPolicy, noPolicy.map(unknownCard).join("")) +
      (blocked.length ? '<details class="pvj-match-blocked-list"><summary>' + safe(tFa("Route available, pet not accepted", "مسیر موجود، عدم پذیرش حیوان")) + ' (' + blocked.length + ')</summary><div class="pvj-match-list" style="margin-top:12px">' + blocked.map(card).join("") + '</div></details>' : '');
    return withPolicy.length > 0;
  }

  // An incomplete form has no result card. Keep genuine errors and guidance when available.
  const setIdleResults = message => {
    const hint = document.createElement("p");
    hint.className = "pvj-result-placeholder pvj-idle-placeholder";
    hint.textContent = message;
    ui.results.replaceChildren(hint);
  };

  // Only keep a known campaign source, never the URL, itinerary or free text.
  const source = (new URLSearchParams(location.search).get("utm_source") || "").toLowerCase();
  const channel = ["instagram","facebook","youtube","reddit","google","partner"].includes(source) ? source : "unknown";
  function submittedCheck() {
    const id = typeof user !== "undefined" && user?.id;
    return async () => {
      if (!id || typeof sb === "undefined" || !sb || typeof user === "undefined" || user?.id !== id) return;
      try {
        const session = await sb.auth.getSession();
        if (session.data?.session?.user?.id !== id) return;
        const {error} = await sb.rpc("record_first_trip_check", {p_channel: channel});
        if (error) console.warn("Trip check metric unavailable");
      } catch { /* The planner remains usable offline. */ }
    };
  }
  const render = (onComplete = null) => {
    if (!policy) return;
    let airJob = null;

    const from = policy.countries.find(c => c.code === ui.from.value);
    const to = policy.countries.find(c => c.code === ui.to.value);
    const mode = getMode();
    const placement = getPlacement();
    const species = ui.species.value;
    const snub = flatNosed(species);
    const petKg = Number(ui.weight.value);
    const carrierKg = 0; // not asked: each airline's carrier limits are shown instead
    const totalKg = petKg + carrierKg;
    const dimsInput = ["", "", ""];
    const dimensionsComplete = dimsInput.every(s => String(s).trim() !== "");
    const dimensionsPartial = dimsInput.some(s => String(s).trim() !== "") && !dimensionsComplete;
    const dims = dimensionsComplete ? dimsInput.map(Number) : null;
    if (!from || !to || !(petKg > 0) || !ui.date.value) {
      setIdleResults("Enter the departure, destination, travel date and your pet’s weight to compare airlines automatically.");
      return;
    }
    const crateValue = "";
    const crateKg = crateValue ? Number(crateValue) : null;
    const crateRaw = ["", "", ""];
    const crateDimsComplete = crateRaw.every(v => String(v).trim() !== "");
    const crateDimsPartial = crateRaw.some(v => String(v).trim() !== "") && !crateDimsComplete;
    const crateDims = crateDimsComplete ? crateRaw.map(Number) : null;
    const invalidDimensions = (dims && dims.some(x => !Number.isFinite(x) || x <= 0)) ||
      (crateDims && crateDims.some(x => !Number.isFinite(x) || x <= 0));
    if ((crateKg !== null && (!Number.isFinite(crateKg) || crateKg <= 0)) || invalidDimensions) {
      ui.results.innerHTML = '<p class="pvj-result-placeholder">Enter positive, valid weights and dimensions to compare airline rules.</p>';
      return;
    }
    updatePreview();

    const usDogArrival = to.code === "US" && species === "dog";
    const domesticUs = from.code === "US" && to.code === "US";
    const arrivalState = usDogArrival ? ui.toState.value : "";
    const departureState = domesticUs ? ui.fromState.value : "";
    const stateEntry = usStates[arrivalState];
    const sameState = Boolean(arrivalState && arrivalState === departureState);
    const toHawaii = arrivalState === "Hawaii" && !sameState;
    const mainlandHawaiiRoute = domesticUs && departureState &&
      ((departureState === "Hawaii") !== (arrivalState === "Hawaii")) && arrivalState;
    const northAmerica = ['US','CA','MX'].includes(to.code);
    // Puerto Rico and the U.S. Virgin Islands are U.S. territory: CDC dog-import rules apply on
    // arrival from abroad, but not between the U.S. mainland and these territories.
    const usJurisdiction = country => country.code === "US" || Boolean(country.us_territory);
    const cdcDogEntry = species === "dog" && usJurisdiction(to) && !usJurisdiction(from);
    const fromUsTerritory = Boolean(from.us_territory) && to.code === "US";
    // Guadeloupe, Martinique, French Guiana and French Saint-Martin are part of the EU for pet travel.
    const euZone = country => country.region === "EU" || Boolean(country.eu_territory);
    // Destinations outside the EU, Great Britain and North America use their own official checklist.
    const regionalEntry = (['Caribbean','South America','Central America','Middle East','Asia','Oceania','Africa','Europe (non-EU)'].includes(to.region) ||
      to.code === "TR") && !to.eu_territory;
    const internationalRegionalEntry = regionalEntry && from.code !== to.code;
    const entry = to.pet_entry?.source_origins && !to.pet_entry.source_origins.includes(from.code) ? null : to.pet_entry;
    const compliance = window.PawVagoCompliance;
    const regionalItems = !internationalRegionalEntry ? []
      : compliance?.entryLines ? compliance.entryLines(entry, from.code).map(line => document.documentElement.lang === "fa" ? line.fa : line.en)
      : (from.code === "US" && entry?.us_checklist) || entry?.checklist || [];
    // Two official sources disagree for this route (e.g. USA to the UAE): warn in the results, the airline cards and the checklist.
    const advisories = internationalRegionalEntry && entry && compliance?.advisories ? compliance.advisories(policy, from.code, to.code) : [];
    const regionalSource = internationalRegionalEntry
      ? entry?.source || (from.code === "US" ? entry?.us_source : null)
      : null;
    const source = regionalEntry ? regionalSource : domesticUs && usDogArrival ? "https://www.aphis.usda.gov/pet-travel/state-to-state" : northAmerica ? policy.official_sources[to.code.toLowerCase()] :
      to.region === "GB" ? policy.official_sources.gb : policy.official_sources.eu;
    const usToCanadaDog = from.code === "US" && to.code === "CA" && species === "dog";
    const toCanada = to.code === "CA" && from.code !== "CA";
    const canadaItems = species === "cat" ? [
      "Cat aged 3 months or older: carry a veterinarian's rabies vaccination certificate in English or French that clearly identifies the cat",
      "Kittens younger than 3 months are not subject to Canadian import restrictions; carry proof of age"
    ] : usToCanadaDog ? [
      "Personal dog travelling with you, aged 3 months or older: carry a current rabies vaccination certificate in English or French from a licensed veterinarian that identifies your dog",
      "Dog younger than 3 months: carry proof of age from a veterinarian; rabies vaccination is not required for Canadian entry",
      "If the dog is travelling unaccompanied or for sale, adoption or another commercial purpose, check the separate Canadian import requirements"
    ] : [
      "Personal dog aged 3 months or older: carry a valid rabies vaccination certificate in English or French that identifies the dog, unless it comes from a country Canada designates as rabies-free (check the CFIA pet import tool)",
      "Dog younger than 3 months: carry proof of age from a veterinarian; rabies vaccination is not required for Canadian entry",
      "Dog younger than 8 months travelling without its owner: also carry a Veterinary Certificate of Health",
      "Commercial dogs (sale, breeding, adoption, rescue) from countries at high risk for dog rabies cannot enter Canada"
    ];
    const usCatArrival = species === "cat" && to.code === "US" && !usJurisdiction(from);
    // Mexico: the reviewed SENASICA checklist, with its own list for departures from the United States.
    const toMexico = to.code === "MX" && from.code !== "MX";
    const mexicoItems = toMexico && compliance?.entryLines ? compliance.entryLines(to.pet_entry, from.code).map(line => line.en) : [];
    const docItems = regionalEntry ? [...regionalItems] : toCanada ? [...canadaItems] : mexicoItems.length ? mexicoItems : domesticUs && usDogArrival ? [] : usCatArrival ? [
      "CDC has no federal rabies-vaccination requirement for pet cats, but the cat must look healthy on arrival",
      "Many U.S. states require rabies vaccination for cats; check the destination state's rules"
    ] : northAmerica ? [
      "Check official destination entry requirements for your pet's species, age, origin and travel history",
      "Confirm required health, vaccination and identification documents with the destination authority"
    ] : [
      "Identification microchip (record must match pet)",
      "Valid rabies vaccination (check microchip/vaccination dates)"
    ];
    const euDepart = euZone(from);
    const euArrive = euZone(to) || to.region === "EU-associated";
    if (cdcDogEntry) {
      docItems.push("Every dog entering the U.S. must be at least 6 months old, have an ISO-compatible microchip, look healthy on arrival and travel with a CDC Dog Import Form receipt");
      docItems.push("If the dog was in a CDC high-risk country for dog rabies in the last six months, extra rabies documents apply (U.S.-vaccinated or foreign-vaccinated rules); use the CDC requirements tool");
    }
    if (cdcDogEntry && to.us_territory) docItems.push("A dog vaccinated outside the U.S. that was in a CDC high-risk country in the last six months cannot enter through " + to.name + ": there is no CDC-registered animal care facility in U.S. territories");
    if (stateEntry?.[1] && !sameState && (domesticUs || toHawaii)) docItems.push(stateEntry[1]);
    // EU (Regulation (EU) 2026/131) and Great Britain: a rabies antibody test is needed from unlisted countries.
    const euThirdCountryEntry = euArrive && !euDepart && from.region !== "EU-associated" && from.code !== to.code;
    const euTitreExempt = (policy.eu_requirements?.titre_exempt_origins || []).includes(from.code);
    const gbEntry = to.region === "GB" && from.region !== "GB";
    // Asked for by both the EU (from outside the EU) and GOV.UK.
    const declaration = "Signed declaration that the trip is not commercial: the pet is not for sale or transfer";
    const gbListed = euZone(from) || (policy.gb_requirements?.listed_origins || []).includes(from.code);
    if (northAmerica || regionalEntry) { /* Country-specific official tools above replace the EU checklist. */ }
    else if ((euDepart || from.region === "EU-associated") && euArrive) docItems.push("Valid EU pet passport (or the equivalent passport issued in " + from.name + ")");
    else if (euThirdCountryEntry) {
      docItems.push(declaration);
      docItems.push("EU animal health certificate issued or endorsed by an official veterinarian in " + from.name + " (or a valid EU pet passport), with rabies vaccination given after microchipping and at least 21 days before entry");
      docItems.push(euTitreExempt
        ? "No rabies antibody test needed: " + from.name + " is on the EU exemption list (applies if the pet has only been in listed countries or the EU)"
        : "If a new rabies antibody test is required: sample at least 30 days after primary vaccination and at least 90 days before issuance of the EU health certificate (result at least 0.5 IU/ml). No 90-day wait for a pet habitually resident in the EU returning with a favourable result recorded in its passport before leaving the EU. A satisfactory result does not need repeating if rabies boosters have stayed valid without a gap.");
    }
    else if (gbEntry) {
      docItems.push("Valid approved pet travel document for Great Britain");
      docItems.push(declaration);
      docItems.push(gbListed
        ? "No rabies blood test needed: " + from.name + " is a listed country for Great Britain"
        : "Rabies blood test at least 30 days after vaccination, then wait 3 months from the blood sample before entering Great Britain");
    }
    else docItems.push("Check health certificate / pet passport requirements for your departure country");
    if (to.dog_tapeworm_hours && species === "dog")
      docItems.push("Vet-administered tapeworm treatment 24–120 hours before arrival");
    if (mode === "air") {
      if (placement === "hold" || placement === "auto") {
        docItems.push("Review cabin versus checked-hold options and get written airline approval");
        docItems.push("Rigid IATA-compliant crate if travelling in the hold: adequate standing, turning and lying space");
        docItems.push("Confirm approved hold pet space and applicable aircraft and transit restrictions");
        docItems.push("Vet fitness assessment and breed/temperature restrictions");
      } else if (placement === "cargo") {
        docItems.push("Choose a specialist live-animal air freight operator and obtain written quote");
        docItems.push("Confirm cargo acceptance, approved route and animal handling arrangements");
        docItems.push("Approved rigid crate and veterinary fitness assessment");
      } else {
        docItems.push("Airline approval for pet, carrier and specific flight");
      }
    }

    const notes = [];
    if (from.code === to.code) notes.push("Domestic journeys can follow different rules. Check national and carrier requirements.");
    if (species === "dog" && usJurisdiction(from) && usJurisdiction(to) && from.code !== to.code)
      notes.push("Travel between the U.S. mainland and a U.S. territory generally does not require CDC dog-import documents. Territory and state entry rules still apply.");
    if (to.eu_territory) notes.push(to.name + " is part of the EU for pet travel: EU pet rules apply on arrival.");
    if (euArrive && !euDepart && !euThirdCountryEntry) notes.push("Entry from outside the EU can require an official health certificate and, depending on origin and history, a rabies antibody test. Check the official country-entry tool.");
    if (species === "dog" && to.dog_tapeworm_hours) notes.push("Tapeworm treatment must be done by a veterinarian in the 24–120 hours before entry.");
    const startDate = new Date(ui.date.value + "T12:00:00");
    if (!northAmerica && !regionalEntry && (startDate.getTime() - Date.now()) / 86400000 < 21)
      notes.push("If this is a primary rabies vaccination, the minimum 21-day waiting period may affect this departure date.");
    if (to.region === "GB" && from.region !== "GB")
      notes.push("Great Britain requires an approved air route; ordinary pets entering GB on commercial flights normally travel as cargo, not passenger cabin or checked hold baggage.");
    if (mode === "air") {
      notes.push("Flight eligibility, route acceptance and pet-space availability are NOT checked or reserved by this tool.");
      if (placement === "hold") notes.push("Checked-hold transport (AVIH) is different from a separate cargo shipment. Confirm the kennel is ventilated, safe and large enough for your pet to stand, turn and lie down.");
      if (placement === "cargo") notes.push("Cargo requires a freight booking/agent; do not assume the chosen passenger airline offers it.");
      if (snub) notes.push("Short-nosed breeds can face increased breathing and heat risks in transit. Obtain a veterinary assessment and written carrier approval; an airline may refuse transport.");
    }
    else if (mode === "rail") notes.push("Train timetables, prices and pet spaces are not checked. Book your pet's ticket together with your own where the operator requires it.");
    else notes.push("Border, ferry and tunnel rules for pets are not checked here. Carry your pet's documents in the car.");

    const pieces = [];
    const status = (title, content, cls="pvj-caution") => {
      pieces.push('<div class="pvj-diagnostic ' + cls + '"><strong>' + safe(title) + '</strong><p>' + safe(content) + '</p></div>');
    };

    // First in the panel, before the free-account card that members-gate.js adds after the heading.
    advisories.forEach(a => pieces.push(compliance.advisoryHtml(a, "full")));
    pieces.push('<div class="pvj-results-head"><span>Personalised screening</span><span class="pvj-policy-chip">Reviewed ' + safe(policy.reviewed_on) + '</span></div>');

    if (internationalRegionalEntry) {
      const title = to.name + " entry documents";
      status(title, regionalItems.length
        ? "Review the destination checklist and verify the conditions for your pet and departure country in the official source."
        : "PawVago does not yet have a verified checklist for this departure country and destination.");
      const restriction = (entry?.restrictions || []).find(rule => rule.origins?.includes(from.code));
      if (restriction) status(to.name + ": entry restriction for pets from " + from.name, restriction.note, "pvj-danger");
    }

    if (usDogArrival) {
      if (!arrivalState) {
        status("Select the destination state", "State entry documents vary. Choose the U.S. destination state above.");
      } else {
        const [url, summary] = stateEntry;
        const description = sameState ? "For a trip entirely within one state, check local and carrier rules."
          : fromUsTerritory ? "Travel from a U.S. territory generally does not require CDC dog-import documents. Use the state source below to verify the destination state's requirements."
          : !domesticUs && !toHawaii ? "U.S. federal entry requirements apply. Use the state source below to verify any additional requirements for dogs arriving from abroad."
          : summary ? "The checklist below covers personal dogs travelling with their owners. Verify any age, timing or purpose exceptions in the state source."
          : "Open the official state source for the required documents. A state-specific checklist has yet to be verified.";
        status(arrivalState + " dog travel documents", description);
        pieces.push(sourceLink(url, arrivalState + " entry requirements ↗"));
      }
    }

    if (mode === "air") {
      if (usDogArrival) status("Cabin and checked hold", "The operating airline sets transport rules for the flight, carrier and breed. State admission documents are required separately where applicable.", "pvj-caution");
      if (toHawaii || mainlandHawaiiRoute) {
        status("Hawaii flight restrictions", "Hawaii services have airline-specific route exceptions. Confirm the operating flight and pet space before booking.");
      }
      if (placement === "cargo") {
        const cargoCarrier = normalizeSearch(ui.airlineName?.value);
        const provider = cargoCarrier && policy.airlines.find(a =>
          [a.id, a.name].some(name => normalizeSearch(name) === cargoCarrier));
        if (provider && snub) pieces.push(shortNosedRows(provider,species,ui.breed.value));
        if (provider?.cargo?.source) {
          status(provider.name + " live-animal cargo", provider.cargo.notes);
          pieces.push(sourceLink(provider.cargo.source, "Official " + provider.name + " cargo rules ↗"));
        }
        status("Air freight requires a separate service and booking",
          "Cargo involves a qualified animal freight operator. PawVago cannot match cargo flights, quotes or accepted breeds with the current data.",
          "pvj-caution");
        if (to.region === "GB") status("Great Britain: check an approved cargo route",
          "For ordinary commercial flights into Great Britain, companion animals normally travel as freight cargo. Confirm approved carrier and routes.",
          "pvj-caution");
        pieces.push(sourceLink(policy.cargo_info?.source || policy.official_sources.gb_routes,"View official guidance on cargo / approved routes ↗"));
      } else if (!window.PawVagoAirMatcher) {
        status("Airline comparison unavailable",
          "The airline matching module could not be loaded. Do not make decisions using incomplete results.","pvj-danger");
      } else {
        // Two separate stages: (1) only airlines with a verified flight on this route and date,
        // (2) each one's reviewed pet policy. An airline never appears just because PawVago has a
        // guide for it. The route check runs after the page renders (see airJob below).
        pieces.push('<div id="pvj-air-box" class="pvj-air-routes" aria-live="polite"><p class="pvj-ground-loading">' +
          safe(document.documentElement.lang === "fa" ? "در حال بررسی پروازهای واقعی این مسیر در این تاریخ…" : "Checking which airlines fly this route on this date…") + '</p></div>');
        airJob = () => renderAirRoutes({from, to, species, petKg, carrierKg, crateKg, dims, crateDims, dimensionsPartial,
          crateDimsPartial, snub, placement, toHawaii, mainlandHawaiiRoute, advisories});
      }
    } else if (mode === "rail") {
      pieces.push('<div id="pvj-rail-box" class="pvj-ground" aria-live="polite"><p class="pvj-ground-loading">Loading train operator rules…</p></div>');
    } else {
      pieces.push('<div class="pvj-ground"><div id="pvj-road-box" aria-live="polite"></div>' + (window.PawVagoGround ? window.PawVagoGround.roadTips({snub}) : "") + '</div>');
    }

    // Everything about documents (checklist, 'Before you book', official sources) in one block, so the
    // dashboard can show it in its documents section (dashboard-docs.js). Visitors see it here unchanged.
    const docStart = pieces.length;
    if (docItems.length) pieces.push('<div class="pvj-docs"><h4>Document preparation checklist</h4><p>Tick items as you verify them; this checklist is saved only on this screen.</p>' +
      advisories.map(a => compliance.advisoryHtml(a, "short")).join("") +
      docItems.map((item, i) => '<label><input type="checkbox" data-pvj-doc="' + i + '"><span>' + safe(item) + '</span></label>').join("") +
      '<progress id="pvj-doc-meter" value="0" max="' + docItems.length + '" aria-label="Checklist progress"></progress>' +
      '<div id="pvj-doc-progress" class="pvj-doc-progress" aria-live="polite">0 of ' + docItems.length + ' items checked</div></div>');

    if (notes.length) pieces.push('<div class="pvj-diagnostic pvj-caution"><strong>Before you book</strong><p>' + notes.map(safe).join("<br>") + '</p></div>');
    const regionalLabel = !source ? "" : /aphis\.usda\.gov/.test(source) ? "USDA guidance for " + to.name + " ↗"
      : /micor\.agriculture\.gov\.au/.test(source) ? "Australian government summary of " + to.name + " import rules ↗"
      : /mpi\.govt\.nz/.test(source) && to.code !== "NZ" ? "New Zealand government guidance for " + to.name + " ↗"
      : /publishing\.service\.gov\.uk/.test(source) ? "UK government export guidance for " + to.name + " ↗"
      : source === entry?.source ? to.name + " official entry guidance ↗" : "USDA guidance for " + to.name + " ↗";
    if (source) pieces.push(sourceLink(source, regionalEntry ? regionalLabel : northAmerica ? "Destination official pet entry rules ↗" : to.region === "GB" ? "Great Britain official entry rules ↗" : "EU official pet travel rules ↗"));
    if ((internationalRegionalEntry || toMexico) && from.code === "US" && entry?.us_source && entry.us_source !== source)
      pieces.push(sourceLink(entry.us_source, "USDA guidance for travel from the United States ↗"));
    if (cdcDogEntry && to.us_territory) pieces.push(sourceLink(policy.official_sources.us, "CDC dog import rules ↗"));
    if (internationalRegionalEntry) (entry?.restrictions || []).filter(rule => rule.origins?.includes(from.code) && rule.source && rule.source !== source)
      .forEach(rule => pieces.push(sourceLink(rule.source, to.name + " entry restriction source ↗")));
    if (toCanada) pieces.push(sourceLink("https://inspection.canada.ca/en/animal-health/terrestrial-animals/imports/import-policies/general/reference-document", "CFIA import conditions for dogs and cats ↗"));
    if (usCatArrival) pieces.push(sourceLink("https://wwwnc.cdc.gov/travel/yellowbook/2018/conveyance-transportation-issues/taking-animals-animal-products-across-international-borders", "CDC guidance on cats entering the U.S. ↗"));
    if (usToCanadaDog) pieces.push(sourceLink("https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-canada", "USDA guidance for dogs travelling to Canada ↗"));
    if (mode === "air" && toHawaii)
      pieces.push(sourceLink("https://www.delta.com/us/en/pet-travel/overview", "Delta pet travel to Hawaii ↗"));
    if (mode === "air" && mainlandHawaiiRoute)
      pieces.push(sourceLink("https://support.southwest.com/helpcenter/article/traveling-with-pets-destination-information", "Southwest Hawaii pet restrictions ↗"));
    if (euThirdCountryEntry && policy.eu_requirements?.titre_exempt_source) pieces.push(sourceLink(policy.eu_requirements.titre_exempt_source, "EU list of countries exempt from the rabies antibody test ↗"));
    if (gbEntry && !gbListed && policy.gb_requirements?.blood_test_source) pieces.push(sourceLink(policy.gb_requirements.blood_test_source, "Great Britain rabies blood test rules ↗"));
    if (internationalRegionalEntry && entry?.extra_sources?.length) entry.extra_sources.filter(url => url !== source).slice(0, 2)
      .forEach(url => pieces.push(sourceLink(url, to.name + " supporting official source ↗")));
    if (to.region === "GB") pieces.push(sourceLink(policy.official_sources.gb_routes, "Approved routes into Great Britain ↗"));
    pieces.push('<p class="pvj-docs-footnote">Reference data last manually reviewed ' + safe(policy.reviewed_on) + '. Official sources may change without notice. No live inventory, veterinarian assessment, border clearance or booking is provided.</p>');
    pieces.push('<div class="pvj-doc-pack">' + pieces.splice(docStart).join("") + '</div>');
    ui.results.innerHTML = pieces.join("");
    window.pvChecklistMail?.(ui.results,{from:from.code,to:to.code,species,mode});
    const result = ui.results.querySelector(".pvj-doc-pack");
    const complete = () => {
      if (result?.isConnected && result.querySelector("[data-pvj-doc]")) onComplete?.();
    };
    if (airJob) airJob().then(ok => { if (ok) complete(); });
    const ground = window.PawVagoGround;
    // Same shared trip context as the dashboard (travel-engine.js).
    const groundTrip = window.PawVagoEngine.context({mode,from:from.code,to:to.code,fromName:from.name,toName:to.name,species,
      breed:ui.breed.value,snub,petKg,carrierKg,dims,date:ui.date.value,
      originCity:cityOnly(ui.originCity.value),destCity:cityOnly(ui.destCity.value)});
    if (mode === "rail") {
      const box = $("pvj-rail-box");
      if (ground) ground.railHtml(groundTrip).then(html => { if (box.isConnected) {
        box.innerHTML = html;
        if (box.querySelector(".pvj-ground-card")) complete();
      } });
      else box.textContent = "Train operator rules could not be loaded.";
    } else if (mode === "road" && ground) {
      const key = JSON.stringify([groundTrip.originCity,groundTrip.destCity,from.code,to.code]);
      if (key !== lastRoadKey || !roadCache) { lastRoadKey = key; roadCache = null; }
      const box = $("pvj-road-box");
      clearTimeout(roadTimer);
      if (roadCache) { box.innerHTML = roadCache; complete(); }
      else {
        box.innerHTML = '<p class="pvj-ground-loading">Calculating the road route…</p>';
        // Wait until typing stops so the map services are not called on every keystroke.
        roadTimer = setTimeout(() => ground.loadRoad(box, groundTrip).then(() => {
          if (box.isConnected && lastRoadKey === key && box.querySelector(".pvj-ground-stats")) {
            roadCache = box.innerHTML;
            complete();
          }
        }), 700);
      }
    }
    const checks = Array.from(ui.results.querySelectorAll("[data-pvj-doc]"));
    const meter = $("pvj-doc-meter");
    const count = $("pvj-doc-progress");
    checks.forEach(box => box.addEventListener("change", () => {
      const n = checks.filter(x => x.checked).length;
      meter.value = n;
      count.textContent = n + " of " + checks.length + " items checked";
    }));
  };

  async function fromDirectory() {
    // Directory pages use /?place=paris#journey-lab. Guides and airline pages put the same choice inside the fragment
    // (/#journey-lab?place=paris, /#journey-lab?airline=AF), so they create no extra URL for search engines.
    const [anchor, choice = ""] = location.hash.split("?");
    if (anchor !== "#journey-lab") return;
    const chosen = new URLSearchParams(choice);
    const airline = policy.airlines.find(a => a.id === chosen.get("airline"));
    if (airline && ui.airlineName && !ui.airlineName.value) ui.airlineName.value = airline.name;
    const listed = new URLSearchParams(location.search).get("place");
    const slug = listed || chosen.get("place");
    if (!slug || !/^[a-z0-9-]{1,60}$/.test(slug)) return;
    if (listed && typeof journeyStep === "function") journeyStep("places_to_planner");
    if (slug === "directory") return;
    try {
      const response = await fetch("/data/places-cities.json");
      if (!response.ok) return;
      const cities = await response.json();
      const city = Object.hasOwn(cities, slug) && cities[slug];
      if (!city || ui.destCity.value || ui.to.value || !policy.countries.some(c => c.code === city.country_code)) return;
      ui.to.value = city.country_code;
      ui.destCity.value = city.name + ", " + city.country_name;
      ui.to.dispatchEvent(new Event("change", {bubbles:true}));
    } catch (_) { /* The empty destination remains editable offline. */ }
  }

  async function init() {
    try {
      // Relative URL works both at a domain root and under a Vercel preview path.
      // If an edge rewrite returns HTML instead of JSON, try the bundled snapshot.
      // Shared travel engine: one validated load (with the bundled fallback) for every planner.
      if (!window.PawVagoEngine) throw new Error("Travel engine not loaded");
      const data = await window.PawVagoEngine.policy();
      if (!data?.countries?.length || !data?.airlines?.length || !data.reviewed_on || !data.official_sources?.eu)
        throw new Error("Policy data invalid");
      policy = {...data, airlines:window.PawVagoEngine.airlines(data, {includeCeased: true})};
      const countryOptions = [...data.countries].sort((a,b) => a.name.localeCompare(b.name, "en")).map(c =>
        '<option value="' + safe(c.code) + '">' + safe(c.name) + '</option>').join("");
      const chooseCountry = '<option value="" selected disabled>Select country</option>';
      ui.from.innerHTML = chooseCountry + countryOptions;
      ui.to.innerHTML = chooseCountry + countryOptions;
      ui.from.value = "";
      ui.to.value = "";
      bindCountrySearch(ui.from, ui.originCity, data.countries);
      bindCountrySearch(ui.to, ui.destCity, data.countries);
      combinePlace(ui.from, ui.originCity);
      combinePlace(ui.to, ui.destCity);
      ui.directoryRegion.innerHTML = '<option value="all">All regions</option>' +
        [...new Set(policy.airlines.map(a => a.region || "Other"))].sort().map(region =>
          '<option value="' + safe(region) + '">' + safe(region) + '</option>').join("");

      if (ui.airlineNames) ui.airlineNames.innerHTML = policy.airlines
        .slice().sort((a,b)=>a.name.localeCompare(b.name,"en"))
        .map(a => '<option value="' + safe(a.name) + '"></option>').join("");
      renderLibrary();
      updatePreview();
      setIdleResults("Complete your journey details to see personalized travel guidance.");
      window.PawVagoMembers?.ready?.();
      fromDirectory();
    } catch (error) {
      console.error("PawVago source-verified policy data:", error);
      ui.ruleCards.textContent = "Official-source reference data could not be loaded. Please use official airline websites before booking.";
      ui.audit.textContent = "Policy data unavailable";
      ui.results.textContent = "Policy checks cannot be completed at the moment. Do not rely on saved or cached rules.";
    }
  }


  form.addEventListener("submit", event => {
    event.preventDefault();
    if (form.reportValidity()) {
      render(submittedCheck());
      if (!(typeof user !== "undefined" && user)) {
        requestAnimationFrame(() => ui.results.scrollIntoView({block:"start", behavior:"smooth"}));
      }
    }
  });
  // The directory no longer narrows itself to the route's continents (that looked like a route search).
  const syncRouteRegions = () => { if (policy) renderLibrary(); };

  const rerender = () => {syncRouteRegions();updatePreview();if(policy && form.checkValidity())render();else if(policy) setIdleResults(document.documentElement.lang==='fa' ? 'مشخصات سفر را کامل کنید تا نتیجهٔ متناسب با مبدأ و مقصد جدید نمایش داده شود.' : 'Complete the journey details to see results for the selected departure and destination.');};
  form.addEventListener("pawvago:restore", rerender);
  [ui.from,ui.to,ui.fromState,ui.toState,ui.originCity,ui.destCity,ui.date,ui.species,ui.weight,
    ui.bag,ui.crateWeight,ui.breed,ui.snub,ui.airlineName,
    $("pvj-length"),$("pvj-width"),$("pvj-height"),
    $("pvj-crate-length"),$("pvj-crate-width"),$("pvj-crate-height")
  ].forEach(el => {
    // Blur fires change between pointerdown and click. Replacing the result card
    // again for the same value would discard the first tap on its sign-up button.
    let renderedValue;
    if (el.matches('input:not([type="checkbox"])')) {
      el.addEventListener("input", () => { renderedValue = el.value; rerender(); });
    }
    el.addEventListener("change", () => {
      const duplicate = renderedValue === el.value;
      renderedValue = undefined;
      if (!duplicate) rerender();
    });
  });
  form.querySelectorAll('input[name="pvj-mode"],input[name="pvj-placement"]').forEach(el =>
    el.addEventListener("change",rerender));
  [ui.directorySearch,ui.directoryRegion].forEach(el => {
    el.addEventListener(el === ui.directorySearch ? "input" : "change", () => {
      catalogLimit = Number.POSITIVE_INFINITY;
      renderLibrary();
    });
  });
  ui.directoryMore.addEventListener("click",() => {catalogLimit += 24;renderLibrary();});
  ui.ruleCards.addEventListener("click",event => {
    const anchor=event.target.closest("[data-pvj-pick]");
    if (!anchor) return;
    const air=form.querySelector('input[name="pvj-mode"][value="air"]');
    const auto=form.querySelector('input[name="pvj-placement"][value="auto"]');
    if (air) air.checked=true;
    if (auto) auto.checked=true;
    if (ui.airlineName) ui.airlineName.value=anchor.dataset.pvjPick;
    rerender();
  });

  window.PawVagoCitySearch?.bind(ui.originCity, ui.from);
  window.PawVagoCitySearch?.bind(ui.destCity, ui.to);
  init();
})();


