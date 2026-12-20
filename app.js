(function () {
  const DEFAULT_TARGET = "2027-01-02T11:50:00+01:00";
  const DEFAULT_CITY = "Vienna";
  const DEFAULT_ZONE = "Europe/Vienna";
  const JOURNEY_START = Date.parse("2026-12-20T00:00:00+01:00");
  const STORAGE = {
    theme: "vienna.theme",
    target: "vienna.target",
    city: "vienna.city",
    zone: "vienna.zone",
    journey: "vienna.journeyStart",
    a2hs: "vienna.a2hsDismissed",
  };

  const els = {
    days: document.getElementById("days"),
    hours: document.getElementById("hours"),
    minutes: document.getElementById("minutes"),
    seconds: document.getElementById("seconds"),
    units: document.getElementById("units"),
    together: document.getElementById("together"),
    summary: document.getElementById("live-summary"),
    viennaTime: document.getElementById("vienna-time"),
    viennaZone: document.getElementById("vienna-zone"),
    newyorkTime: document.getElementById("newyork-time"),
    newyorkZone: document.getElementById("newyork-zone"),
    arrival: document.getElementById("arrival"),
    theme: document.getElementById("theme-toggle"),
    widgetOpen: document.getElementById("widget-open"),
    widgetSheet: document.getElementById("widget-sheet"),
    widgetClose: document.getElementById("widget-close"),
    copy: document.getElementById("copy-script"),
    download: document.getElementById("download-script"),
    copyStatus: document.getElementById("copy-status"),
    previewCount: document.getElementById("preview-count"),
    editOpen: document.getElementById("edit-open"),
    editSheet: document.getElementById("edit-sheet"),
    editClose: document.getElementById("edit-close"),
    editForm: document.getElementById("edit-form"),
    editCity: document.getElementById("edit-city"),
    editWhen: document.getElementById("edit-when"),
    editZone: document.getElementById("edit-zone"),
    editReset: document.getElementById("edit-reset"),
    a2hs: document.getElementById("a2hs"),
    a2hsDismiss: document.getElementById("a2hs-dismiss"),
    canvas: document.getElementById("artwork"),
  };

  const state = {
    targetIso: DEFAULT_TARGET,
    targetMs: Date.parse(DEFAULT_TARGET),
    city: DEFAULT_CITY,
    zone: DEFAULT_ZONE,
    journeyStart: JOURNEY_START,
    theme: "plate",
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function cleanCity(value) {
    return String(value || "")
      .replace(/[^\p{L}\p{M} .'-]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 32);
  }

  function parseTarget(value) {
    if (typeof value !== "string" || value.length > 40) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
    const ms = Date.parse(value);
    if (!Number.isFinite(ms)) return null;
    return { iso: value, ms };
  }

  function readParams() {
    const params = new URLSearchParams(window.location.search);
    const target = parseTarget(params.get("to") || "");
    const city = cleanCity(params.get("city") || "");
    return { target, city };
  }

  function loadState() {
    const params = readParams();
    const storedTarget = parseTarget(localStorage.getItem(STORAGE.target) || "");
    const storedCity = cleanCity(localStorage.getItem(STORAGE.city) || "");
    const storedZone = localStorage.getItem(STORAGE.zone);
    const storedJourney = Number(localStorage.getItem(STORAGE.journey));
    const theme = localStorage.getItem(STORAGE.theme);

    const chosen = params.target || storedTarget || parseTarget(DEFAULT_TARGET);
    state.targetIso = chosen.iso;
    state.targetMs = chosen.ms;
    state.city = params.city || storedCity || DEFAULT_CITY;
    state.zone = storedZone === "America/New_York" || storedZone === "Europe/Vienna" ? storedZone : DEFAULT_ZONE;
    state.journeyStart = Number.isFinite(storedJourney) ? storedJourney : JOURNEY_START;
    if (state.targetIso === DEFAULT_TARGET && !params.target) state.journeyStart = JOURNEY_START;
    state.theme = theme === "folio" ? "folio" : "plate";

    if (params.target || params.city) persist();
  }

  function persist() {
    localStorage.setItem(STORAGE.target, state.targetIso);
    localStorage.setItem(STORAGE.city, state.city);
    localStorage.setItem(STORAGE.zone, state.zone);
    localStorage.setItem(STORAGE.journey, String(state.journeyStart));
    localStorage.setItem(STORAGE.theme, state.theme);
  }

  function syncUrl() {
    const url = new URL(window.location.href);
    if (state.targetIso === DEFAULT_TARGET && state.city === DEFAULT_CITY) {
      url.searchParams.delete("to");
      url.searchParams.delete("city");
    } else {
      url.searchParams.set("to", state.targetIso);
      url.searchParams.set("city", state.city);
    }
    const next = url.pathname + url.search + url.hash;
    window.history.replaceState(null, "", next);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme === "folio" ? "folio" : "plate";
    const folio = state.theme === "folio";
    els.theme.textContent = folio ? "Plate" : "Folio";
    els.theme.setAttribute("aria-pressed", folio ? "true" : "false");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", folio ? "#F3EEE4" : "#0B0C0E");
  }

  function zoneAbbreviation(timeZone, date) {
    const offset = offsetForZone(timeZone, date.getTime());
    if (timeZone === "Europe/Vienna") return offset === "+02:00" ? "CEST" : "CET";
    if (timeZone === "America/New_York") return offset === "-04:00" ? "EDT" : "EST";
    return offset;
  }

  function partsInZone(date, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const bag = {};
    fmt.formatToParts(date).forEach((part) => {
      bag[part.type] = part.value;
    });
    bag.timeZoneName = zoneAbbreviation(timeZone, date);
    return bag;
  }

  function formatArrival(ms, zone, city) {
    const date = new Date(ms);
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "short",
    });
    const bag = {};
    fmt.formatToParts(date).forEach((part) => {
      bag[part.type] = part.value;
    });
    const zoneName = zone === "Europe/Vienna" || zone === "America/New_York"
      ? zoneAbbreviation(zone, date)
      : bag.timeZoneName;
    const stamp = `${bag.day} ${bag.month} ${bag.year} · ${bag.hour}:${bag.minute} ${zoneName}`.toUpperCase();
    const isDefault = state.targetIso === DEFAULT_TARGET && city === DEFAULT_CITY;
    if (isDefault) return `${stamp} · OS 312 → VIE`;
    return `${stamp} · ${city.toUpperCase()}`;
  }

  function splitDuration(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return { days, hours, minutes, seconds };
  }

  function progressNow(now) {
    const start = Math.min(state.journeyStart, state.targetMs - 1);
    if (now <= start) return 0;
    if (now >= state.targetMs) return 1;
    return (now - start) / (state.targetMs - start);
  }

  function render(now) {
    const vienna = partsInZone(new Date(now), "Europe/Vienna");
    const york = partsInZone(new Date(now), "America/New_York");
    els.viennaTime.textContent = `${vienna.hour}:${vienna.minute}`;
    els.viennaZone.textContent = vienna.timeZoneName;
    els.newyorkTime.textContent = `${york.hour}:${york.minute}`;
    els.newyorkZone.textContent = york.timeZoneName;
    els.arrival.textContent = formatArrival(state.targetMs, state.zone, state.city);

    const delta = state.targetMs - now;
    const together = delta <= 0;
    document.body.classList.toggle("is-together", together);
    els.together.hidden = !together;

    const span = splitDuration(together ? now - state.targetMs : delta);
    els.days.textContent = pad(span.days);
    els.hours.textContent = pad(span.hours);
    els.minutes.textContent = pad(span.minutes);
    els.seconds.textContent = pad(span.seconds);

    const dayWord = span.days === 1 ? "day" : "days";
    els.summary.textContent = together
      ? `Together in ${state.city} for ${span.days} ${dayWord}.`
      : `${span.days} ${dayWord}, ${span.hours} hours until ${state.city}.`;

    if (together) {
      els.previewCount.textContent = "Together";
    } else if (span.days === 0) {
      els.previewCount.textContent = `${pad(span.hours)}h ${pad(span.minutes)}m`;
    } else {
      els.previewCount.textContent = `${span.days}d ${pad(span.hours)}h`;
    }
  }

  function zonedInputValue(ms, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const bag = {};
    fmt.formatToParts(new Date(ms)).forEach((part) => {
      bag[part.type] = part.value;
    });
    return `${bag.year}-${bag.month}-${bag.day}T${bag.hour}:${bag.minute}`;
  }

  function offsetForZone(timeZone, utcGuess) {
    const date = new Date(utcGuess);
    try {
      const fmt = new Intl.DateTimeFormat("en-US", {
        timeZone,
        timeZoneName: "shortOffset",
        hour: "2-digit",
      });
      const name = fmt.formatToParts(date).find((part) => part.type === "timeZoneName");
      const raw = name ? name.value : "GMT";
      const match = raw.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
      if (match) return `${match[1]}${pad(match[2])}:${match[3] || "00"}`;
    } catch (error) {
      // Fall through to a part-based offset.
    }

    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const bag = {};
    parts.forEach((part) => {
      bag[part.type] = part.value;
    });
    const asUTC = Date.UTC(+bag.year, +bag.month - 1, +bag.day, +bag.hour, +bag.minute, +bag.second);
    const minutes = Math.round((asUTC - date.getTime()) / 60000);
    const sign = minutes >= 0 ? "+" : "-";
    const abs = Math.abs(minutes);
    return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
  }

  function localToIso(localValue, timeZone) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localValue);
    if (!match) return null;
    const guess = Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]);
    let offset = offsetForZone(timeZone, guess);
    let iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00${offset}`;
    // One correction pass for offsets that change across the guessed instant.
    const parsed = Date.parse(iso);
    offset = offsetForZone(timeZone, parsed);
    iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00${offset}`;
    return parseTarget(iso);
  }

  function openSheet(dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function closeSheet(dialog) {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  function isStandalone() {
    return window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  }

  function isIosSafari() {
    const ua = window.navigator.userAgent;
    const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const webkit = /WebKit/.test(ua);
    const other = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    return iOS && webkit && !other;
  }

  function setupHomeScreenHint() {
    const dismissed = localStorage.getItem(STORAGE.a2hs) === "1";
    els.a2hs.hidden = !(isIosSafari() && !isStandalone() && !dismissed);
  }

  async function widgetSource() {
    const response = await fetch("./vienna-countdown-widget.js", { cache: "no-store" });
    if (!response.ok) throw new Error("Widget script unavailable");
    let text = await response.text();
    const appUrl = new URL("./", window.location.href).href;
    if (!/^https?:$/.test(window.location.protocol)) throw new Error("Unsupported origin");
    text = text.replace(/const WEB_APP_URL = "[^"]*";/, `const WEB_APP_URL = ${JSON.stringify(appUrl)};`);
    text = text.replace(/const TARGET_ISO = "[^"]*";/, `const TARGET_ISO = ${JSON.stringify(state.targetIso)};`);
    text = text.replace(/const CITY = "[^"]*";/, `const CITY = ${JSON.stringify(state.city)};`);
    return text;
  }

  function setCopyStatus(message) {
    els.copyStatus.textContent = message;
  }

  async function copyScript() {
    try {
      const text = await widgetSource();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      els.copy.textContent = "Copied";
      setCopyStatus("Copied");
      window.setTimeout(() => {
        els.copy.textContent = "Copy Widget Script";
      }, 1800);
    } catch (error) {
      setCopyStatus("Copy failed");
    }
  }

  async function downloadScript() {
    try {
      const text = await widgetSource();
      const blob = new Blob([text], { type: "text/javascript" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "vienna-countdown-widget.js";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setCopyStatus("Downloaded");
    } catch (error) {
      setCopyStatus("Download failed");
    }
  }

  function fillEditForm() {
    els.editCity.value = state.city;
    els.editZone.value = state.zone;
    els.editWhen.value = zonedInputValue(state.targetMs, state.zone);
  }

  function bind() {
    els.theme.addEventListener("click", () => {
      state.theme = state.theme === "folio" ? "plate" : "folio";
      persist();
      applyTheme();
      artwork.redraw();
    });

    els.widgetOpen.addEventListener("click", () => {
      setCopyStatus("");
      openSheet(els.widgetSheet);
    });
    els.widgetClose.addEventListener("click", () => closeSheet(els.widgetSheet));
    els.copy.addEventListener("click", copyScript);
    els.download.addEventListener("click", downloadScript);

    els.editOpen.addEventListener("click", () => {
      fillEditForm();
      openSheet(els.editSheet);
    });
    els.editClose.addEventListener("click", () => closeSheet(els.editSheet));
    els.editReset.addEventListener("click", () => {
      state.targetIso = DEFAULT_TARGET;
      state.targetMs = Date.parse(DEFAULT_TARGET);
      state.city = DEFAULT_CITY;
      state.zone = DEFAULT_ZONE;
      state.journeyStart = JOURNEY_START;
      persist();
      syncUrl();
      fillEditForm();
      render(Date.now());
      artwork.redraw();
    });
    els.editForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const city = cleanCity(els.editCity.value) || DEFAULT_CITY;
      const zone = els.editZone.value === "America/New_York" ? "America/New_York" : "Europe/Vienna";
      const parsed = localToIso(els.editWhen.value, zone);
      if (!parsed) return;
      const changed = parsed.iso !== state.targetIso || city !== state.city;
      state.targetIso = parsed.iso;
      state.targetMs = parsed.ms;
      state.city = city;
      state.zone = zone;
      if (changed && parsed.iso !== DEFAULT_TARGET) state.journeyStart = Date.now();
      if (parsed.iso === DEFAULT_TARGET && city === DEFAULT_CITY) state.journeyStart = JOURNEY_START;
      persist();
      syncUrl();
      render(Date.now());
      artwork.redraw();
      closeSheet(els.editSheet);
    });

    els.a2hsDismiss.addEventListener("click", () => {
      localStorage.setItem(STORAGE.a2hs, "1");
      els.a2hs.hidden = true;
    });

    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
      state.reducedMotion = event.matches;
    });
  }

  loadState();
  applyTheme();
  setupHomeScreenHint();

  const artwork = window.ViennaArtwork.mount(els.canvas, () => ({
    progress: progressNow(Date.now()),
    theme: state.theme,
    reducedMotion: state.reducedMotion,
  }));

  bind();
  render(Date.now());
  window.setInterval(() => render(Date.now()), 250);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
