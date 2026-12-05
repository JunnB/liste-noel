// Collage à imprimer : images auto, photo envoyée, adresse d'image, PDF A4.
// Usage : node e2e/collage.mjs [baseUrl] [outDir]
import { chromium, devices } from "playwright";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "/tmp/shots-collage";
fs.mkdirSync(OUT, { recursive: true });
const stamp = Date.now().toString(36);
const errors = [];
const log = (...a) => console.log("•", ...a);
const browser = await chromium.launch();

try {
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
  if (process.env.VERCEL_SHARE) await page.goto(`${BASE}/?_vercel_share=${process.env.VERCEL_SHARE}`);

  await page.goto(BASE + "/connexion?mode=inscription");
  await page.getByLabel("Prénom").fill("Junior");
  await page.getByLabel("Adresse e-mail").fill(`collage-${stamp}@exemple.fr`);
  await page.getByLabel("Mot de passe", { exact: true }).fill("sapin-de-noel-2026");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20000 });
  await page.getByRole("button", { name: /Organiser un Noël/ }).click();
  await page.locator("dialog[open]").getByLabel("Nom").fill("Noël en famille");
  await page.locator("dialog[open]").getByRole("button", { name: "Créer le Noël" }).click();
  await page.waitForURL(/\/noel\//);
  const eventId = new URL(page.url()).pathname.split("/")[2];
  await page.getByRole("button", { name: /Des enfants trop petits/ }).click();
  await page.locator("dialog[open]").getByLabel("Son prénom").fill("Léa");
  await page.locator("dialog[open]").getByRole("button", { name: "Créer sa liste" }).click();
  await page.getByRole("heading", { name: /La liste de Léa/ }).waitFor();

  // 7 jouets d'un coup : un lien LEGO (image automatique), le reste sans image.
  await page.goto(`${BASE}/partager/plusieurs?noel=${eventId}`);
  await page.getByRole("button", { name: "Léa" }).click();
  const lines = [
    "https://www.lego.com/fr-fr/product/millennium-falcon-75375",
    "Maison de poupée en bois",
    "Un vélo rouge",
    "Peluche licorne",
    "Puzzle 100 pièces",
    "Déguisement de fée",
    "Livre de contes",
  ];
  await page.getByLabel("Liens ou idées, un par ligne").fill(lines.join("\n"));
  await page.getByRole("button", { name: "Ajouter à la sélection" }).click();
  await page.getByRole("button", { name: "Ajouter 7 envies à la liste de Léa" }).click();
  await page.waitForURL(/liste=/);
  const kid = new URL(page.url()).searchParams.get("liste");
  await page.getByRole("link", { name: /Collage à imprimer/ }).click();
  await page.waitForURL(/\/collage/);
  await page.getByText("7 jouets sur 1 feuille A4").waitFor();
  log("collage : 7 jouets, 1 feuille");

  // Photo envoyée depuis le téléphone.
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 300 } });
  fs.writeFileSync(`${OUT}/photo.png`, png);
  await page.getByRole("button", { name: "Photo de « Maison de poupée en bois »" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Prendre ou choisir une photo" }).click();
  await (await chooser).setFiles(`${OUT}/photo.png`);
  await page.getByText("Photo ajoutée").waitFor({ timeout: 20000 });
  await page.locator('.collage-tile[aria-label*="Maison de poupée"] img').waitFor();
  log("photo envoyée");

  // Adresse d'image collée.
  await page.getByRole("button", { name: "Photo de « Peluche licorne »" }).click();
  await page.getByPlaceholder("https://…jpg", { exact: true }).fill("https://cdn.rebrickable.com/media/sets/75375-1.jpg");
  await page.getByRole("button", { name: "Utiliser" }).click();
  await page.locator('.collage-tile[aria-label*="Peluche licorne"] img').waitFor();
  log("adresse d'image ok");

  // Image automatique du lien LEGO (aperçu en tâche de fond).
  await page.locator('.collage-tile[aria-label*="Millennium"] img').waitFor({ timeout: 30000 }).then(
    () => log("image LEGO automatique"),
    () => log("image LEGO pas encore là (aperçu lent)"),
  );

  // Réponse de Claude ou Grok collée : chaque lien va sur son numéro.
  await page.getByRole("button", { name: "Copier la demande" }).waitFor();
  const before = await page.locator(".collage-tile img").count();
  await page.getByPlaceholder(/1\. https/).fill("Voici :\n1. https://cdn.rebrickable.com/media/sets/10281-1.jpg\n2. https://exemple.invalid/x.jpg\n3. rien");
  await page.getByRole("button", { name: "Ranger les images" }).click();
  await page.getByText(/1 image ajoutée, 1 lien/).waitFor({ timeout: 30000 });
  if ((await page.locator(".collage-tile img").count()) !== before + 1) throw new Error("image collée absente");
  log("réponse de l'IA rangée");

  // Retirer du collage puis remettre.
  await page.getByRole("button", { name: "Photo de « Livre de contes »" }).click();
  await page.getByRole("button", { name: "Retirer du collage" }).click();
  await page.getByText("6 jouets sur 1 feuille A4").waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/collage-ecran.png`, fullPage: true });

  // PDF tel qu'imprimé.
  const desk = await browser.newContext({ storageState: await ctx.storageState() });
  const p2 = await desk.newPage();
  await p2.goto(`${BASE}/noel/${eventId}/collage?liste=${kid}`);
  await p2.getByText("6 jouets sur 1 feuille A4").waitFor();
  await p2.waitForTimeout(2500);
  await p2.emulateMedia({ media: "print" });
  const pdf = await p2.pdf({ path: `${OUT}/collage.pdf`, preferCSSPageSize: true, printBackground: true });
  const pagesInPdf = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  log("PDF", pagesInPdf, "page(s)");
  if (pagesInPdf !== 1) throw new Error(`PDF : ${pagesInPdf} pages au lieu de 1`);
  await p2.setViewportSize({ width: 794, height: 1123 });
  await p2.screenshot({ path: `${OUT}/collage-print.png` });

  // Style scrapbooking : écriture à la main, photos penchées, scotch, dessins,
  // et rien qui déborde de la feuille.
  await p2.waitForFunction(() => document.querySelectorAll(".collage-tile img[data-cut]").length >= 2, null, { timeout: 20000 }).catch(() => {});
  const look = await p2.evaluate(async () => {
    await document.fonts.ready;
    const sheet = document.querySelector(".collage-sheet").getBoundingClientRect();
    const title = getComputedStyle(document.querySelector(".collage-head h2")).fontFamily;
    const tilts = [...document.querySelectorAll(".collage-glued")].map((g) => getComputedStyle(g).transform);
    const outside = [...document.querySelectorAll(".collage-glued")].filter((g) => {
      const r = g.getBoundingClientRect();
      return r.left < sheet.left || r.right > sheet.right || r.top < sheet.top || r.bottom > sheet.bottom;
    }).length;
    return {
      title,
      handFont: [...document.fonts].some((f) => /caveat/i.test(f.family) && f.status === "loaded"),
      tilted: tilts.filter((t) => t !== "none" && !t.startsWith("matrix(1, 0, 0, 1")).length,
      tiles: tilts.length,
      tapes: document.querySelectorAll(".collage-tape").length,
      cut: document.querySelectorAll(".collage-tile img[data-cut]").length,
      raw: document.querySelectorAll(".collage-tile img.collage-raw").length,
      sizes: [...document.querySelectorAll(".collage-glued")].map((g) => Math.round(g.getBoundingClientRect().width)).join(","),
      stickers: document.querySelectorAll(".collage-sticker").length,
      doodles: document.querySelectorAll(".collage-doodle").length,
      outside,
    };
  });
  log("scrapbook", JSON.stringify(look));
  if (!look.handFont) throw new Error("police manuscrite non chargée");
  if (look.tilted !== look.tiles) throw new Error("photos pas penchées");
  if (look.tapes === 0 || look.doodles === 0) throw new Error("ni scotch ni dessins");
  if (look.cut < 2) throw new Error(`jouets pas détourés (${look.cut})`);
  if (look.outside) throw new Error(`${look.outside} photo(s) débordent de la feuille`);
  console.log(errors.length ? `ERREURS:\n${errors.join("\n")}` : "OK, aucune erreur");
} catch (e) {
  console.log("ÉCHEC", e.message.slice(0, 600), errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
