// Vienna countdown — Scriptable widget
// Simon & Ellen. Home Screen and Lock Screen.
//
// If you paste this file by hand, set WEB_APP_URL to the live app address.
// Copying or downloading from the app fills that address in for you.

const WEB_APP_URL = "https://simonherzog.github.io/vienna-countdown/";
const TARGET_ISO = "2027-01-02T11:50:00+01:00";
const CITY = "Vienna";

const OBSIDIAN = new Color("#0B0C0E");
const PARCHMENT = new Color("#F2ECE1");
const GOLD = new Color("#C9A96E");
const ICE = new Color("#A8C6D4", 0.55);
const ICE_SOFT = new Color("#A8C6D4", 0.28);

function pad(value) {
  return String(value).padStart(2, "0");
}

function remaining(now, target) {
  const delta = target.getTime() - now.getTime();
  const arrived = delta <= 0;
  const total = Math.floor(Math.abs(delta) / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return { arrived: arrived, days: days, hours: hours, minutes: minutes };
}

function captionDate(iso) {
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return "";
  const day = match[3];
  const month = months[Number(match[2]) - 1] || "";
  return day + " " + month;
}

function flightCaption(iso) {
  const stamp = captionDate(iso);
  if (iso === "2027-01-02T11:50:00+01:00") return "OS 312 · " + stamp;
  return CITY.toUpperCase() + " · " + stamp;
}

function countdownLabel(parts) {
  if (parts.arrived) return "Together";
  if (parts.days === 0) return pad(parts.hours) + "h  " + pad(parts.minutes) + "m";
  return parts.days + "d  " + pad(parts.hours) + "h";
}

function detailLabel(parts, city) {
  if (parts.arrived) return "In " + city + " · Together";
  if (parts.days === 0) return "Final day · " + city;
  return parts.days + (parts.days === 1 ? " day" : " days");
}

function drawPlate(ctx, width, height, parts) {
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  ctx.setFillColor(OBSIDIAN);
  ctx.fillRect(new Rect(0, 0, width, height));

  const cx = width / 2;
  const cy = height * 0.46;
  const rings = [0.18, 0.28, 0.38, 0.48];
  for (let i = 0; i < rings.length; i++) {
    const r = Math.min(width, height) * rings[i];
    const path = new Path();
    path.addEllipse(new Rect(cx - r, cy - r * 0.92, r * 2, r * 1.84));
    ctx.addPath(path);
    ctx.setStrokeColor(i === 2 ? ICE : ICE_SOFT);
    ctx.setLineWidth(i === 2 ? 2.2 : 1.2);
    ctx.strokePath();
  }

  // Two nodes, closer together on the final approach.
  const spread = parts.arrived ? 0.04 : parts.days === 0 ? 0.08 : 0.16;
  const nodeR = Math.max(4, Math.min(width, height) * 0.018);
  const leftX = cx - width * spread;
  const rightX = cx + width * spread;
  const nodeY = cy;

  const link = new Path();
  link.move(new Point(leftX, nodeY));
  link.addLine(new Point(rightX, nodeY));
  ctx.addPath(link);
  ctx.setStrokeColor(new Color("#C9A96E", 0.7));
  ctx.setLineWidth(1.2);
  ctx.strokePath();

  const nodes = [leftX, rightX];
  for (let i = 0; i < nodes.length; i++) {
    const halo = new Path();
    halo.addEllipse(new Rect(nodes[i] - nodeR * 2.2, nodeY - nodeR * 2.2, nodeR * 4.4, nodeR * 4.4));
    ctx.addPath(halo);
    ctx.setStrokeColor(ICE);
    ctx.setLineWidth(1.1);
    ctx.strokePath();

    const core = new Path();
    core.addEllipse(new Rect(nodes[i] - nodeR, nodeY - nodeR, nodeR * 2, nodeR * 2));
    ctx.addPath(core);
    ctx.setFillColor(PARCHMENT);
    ctx.fillPath();
  }

  // Gold folio border.
  const inset = Math.max(8, Math.min(width, height) * 0.045);
  const border = new Path();
  border.addRect(new Rect(inset, inset, width - inset * 2, height - inset * 2));
  ctx.addPath(border);
  ctx.setStrokeColor(new Color("#C9A96E", 0.85));
  ctx.setLineWidth(1.6);
  ctx.strokePath();

  // Scale bar.
  const barY = height - inset - 16;
  const barX = inset + 10;
  const barW = Math.min(72, width * 0.22);
  const bar = new Path();
  bar.move(new Point(barX, barY));
  bar.addLine(new Point(barX + barW, barY));
  bar.move(new Point(barX, barY - 4));
  bar.addLine(new Point(barX, barY + 4));
  bar.move(new Point(barX + barW, barY - 4));
  bar.addLine(new Point(barX + barW, barY + 4));
  ctx.addPath(bar);
  ctx.setStrokeColor(new Color("#F2ECE1", 0.7));
  ctx.setLineWidth(1.2);
  ctx.strokePath();
}

function drawTextLine(ctx, text, x, y, font, color) {
  ctx.setFont(font);
  ctx.setTextColor(color);
  ctx.drawText(text, new Point(x, y));
}

function makeImage(family, parts, target) {
  let width = 474;
  let height = 474;
  if (family === "medium") {
    width = 1014;
    height = 474;
  } else if (family === "accessoryRectangular") {
    width = 516;
    height = 216;
  }

  const ctx = new DrawContext();
  ctx.size = new Size(width, height);
  drawPlate(ctx, width, height, parts);

  const label = countdownLabel(parts);
  const cap = flightCaption(TARGET_ISO);
  const cityLine = detailLabel(parts, CITY);

  if (family === "accessoryRectangular") {
    drawTextLine(ctx, label, 28, 28, Font.mediumSystemFont(42), PARCHMENT);
    drawTextLine(ctx, parts.arrived ? cityLine : cap, 28, 92, Font.regularSystemFont(22), GOLD);
    drawTextLine(ctx, "2.4 Å", width - 110, 28, Font.regularSystemFont(18), ICE);
  } else if (family === "medium") {
    drawTextLine(ctx, "SIMON & ELLEN", 36, 28, Font.mediumSystemFont(22), GOLD);
    drawTextLine(ctx, CITY.toUpperCase(), width - 220, 28, Font.regularSystemFont(20), ICE);
    drawTextLine(ctx, label, 36, height * 0.42, Font.lightSystemFont(64), PARCHMENT);
    drawTextLine(ctx, cityLine, 36, height * 0.42 + 78, Font.regularSystemFont(24), new Color("#F2ECE1", 0.72));
    drawTextLine(ctx, cap, 36, height - 58, Font.regularSystemFont(20), GOLD);
    drawTextLine(ctx, "50 Å", width - 150, height - 58, Font.regularSystemFont(18), new Color("#F2ECE1", 0.55));
  } else {
    drawTextLine(ctx, "VIENNA", 36, 28, Font.mediumSystemFont(20), GOLD);
    drawTextLine(ctx, "2.4 Å", width - 120, 28, Font.regularSystemFont(18), ICE);
    drawTextLine(ctx, label, 36, height * 0.58, Font.lightSystemFont(52), PARCHMENT);
    drawTextLine(ctx, parts.arrived ? cityLine : cap, 36, height * 0.58 + 64, Font.regularSystemFont(20), GOLD);
  }

  return ctx.getImage();
}

function safeWidgetUrl() {
  if (!WEB_APP_URL) return null;
  if (WEB_APP_URL.indexOf("https://") === 0 || WEB_APP_URL.indexOf("http://") === 0) return WEB_APP_URL;
  return null;
}

async function createWidget() {
  const target = new Date(TARGET_ISO);
  const now = new Date();
  const parts = remaining(now, target);
  const family = config.widgetFamily || "medium";
  const widget = new ListWidget();
  widget.backgroundColor = OBSIDIAN;
  widget.backgroundImage = makeImage(family, parts, target);
  widget.setPadding(0, 0, 0, 0);

  const url = safeWidgetUrl();
  if (url) widget.url = url;

  const refresh = new Date(now.getTime() + (parts.days === 0 && !parts.arrived ? 5 : 15) * 60 * 1000);
  widget.refreshAfterDate = refresh;
  return widget;
}

(async function () {
  const widget = await createWidget();
  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
})();
