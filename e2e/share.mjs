// Bouton « Partager » du téléphone : /partager pré-remplit l'envie et
// permet de choisir la liste. Usage : node e2e/share.mjs [baseUrl] [outDir]
import { chromium, devices } from "playwright";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "/tmp/shots-share";
fs.mkdirSync(OUT, { recursive: true });
const stamp = Date.now().toString(36);
const email = `parent-${stamp}@exemple.fr`;
const password = "sapin-de-noel-2026";
const errors = [];
const log = (...a) => console.log("•", ...a);
const browser = await chromium.launch();

async function context() {
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await ctx.newPage();
  if (process.env.VERCEL_SHARE) await page.goto(`${BASE}/?_vercel_share=${process.env.VERCEL_SHARE}`);
  page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
  return { ctx, page };
}
const shared =
  "/partager?" +
  new URLSearchParams({
    title: "Maison de poupée en bois | Smyths Toys France",
    text: "Regarde https://www.smythstoys.com/fr/fr-fr/jouets/p/123456",
  });

try {
  // Manifeste : installable et cible de partage.
  const { page } = await context();
  const manifest = await (await page.request.get(`${BASE}/manifest.webmanifest`)).json();
  if (manifest.share_target?.action !== "/partager") throw new Error("share_target absent du manifeste");
  log("manifeste ok", manifest.icons.length, "icônes");

  // Parent : compte, Noël, liste de sa fille.
  await page.goto(BASE + "/connexion?mode=inscription");
  await page.getByLabel("Prénom").fill("Junior");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20000 });
  await page.getByRole("button", { name: /Organiser un Noël/ }).click();
  await page.locator("dialog[open]").getByLabel("Nom").fill("Noël en famille");
  await page.locator("dialog[open]").getByRole("button", { name: "Créer le Noël" }).click();
  await page.waitForURL(/\/noel\//);
  await page.getByRole("button", { name: /Des enfants trop petits/ }).click();
  await page.locator("dialog[open]").getByLabel("Son prénom").fill("Léa");
  await page.locator("dialog[open]").getByRole("button", { name: "Créer sa liste" }).click();
  await page.getByRole("heading", { name: /La liste de Léa/ }).waitFor();

  // Partage depuis Smyths, déconnecté : connexion puis retour sur l'envie pré-remplie.
  const other = await context();
  await other.page.goto(BASE + shared);
  await other.page.waitForURL(/\/connexion/);
  await other.page.getByLabel("Adresse e-mail").fill(email);
  await other.page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await other.page.getByRole("button", { name: "Se connecter" }).click();
  await other.page.waitForURL(/\/partager\?/, { timeout: 20000 });
  const title = other.page.getByLabel("L’envie");
  await title.waitFor();
  if ((await title.inputValue()) !== "Maison de poupée en bois") throw new Error(`titre : ${await title.inputValue()}`);
  log("pré-rempli après connexion");

  // Premier partage : on choisit la liste de Léa, une seule fois.
  await other.page.getByRole("button", { name: "Léa" }).click();
  await other.page.waitForTimeout(400);
  await other.page.screenshot({ path: `${OUT}/partager.png` });
  await other.page.getByRole("button", { name: "Ajouter à la liste de Léa" }).click();
  await other.page.getByRole("heading", { name: /Ajouté à la liste de Léa/ }).waitFor();
  await other.page.screenshot({ path: `${OUT}/ajoute.png` });
  // Recharger ne l'ajoute pas deux fois.
  await other.page.reload();
  await other.page.getByRole("heading", { name: /Ajouté à la liste de Léa/ }).waitFor();
  log("ajouté sur la liste de Léa, sans doublon au rechargement");

  // Partages suivants : ajout direct, sans formulaire. Nom deviné depuis le lien.
  const smyths = "https://www.smythstoys.com/fr/fr-fr/jouets/lego/lego-friends-la-maison-d-autumn-42653/p/226118";
  await other.page.goto(BASE + "/partager?" + new URLSearchParams({ text: smyths }));
  await other.page.getByRole("heading", { name: /Ajouté à la liste de Léa/ }).waitFor();
  await other.page.getByText("Lego friends la maison d’autumn 42653").waitFor();
  log("deuxième partage ajouté en un geste");
  await other.page.getByRole("button", { name: "Annuler" }).click();
  await other.page.getByRole("button", { name: "Ajouter à la liste de Léa" }).waitFor();
  log("annulation ok");

  // Plusieurs liens d'un coup, depuis la liste de Léa.
  await other.page.goto(BASE + "/");
  await other.page.getByRole("link", { name: /Noël en famille/ }).first().click();
  await other.page.waitForURL(/\/noel\//);
  const url = new URL(other.page.url());
  await other.page.goto(BASE + "/partager/plusieurs?" + new URLSearchParams({ noel: url.pathname.split("/")[2] }));
  await other.page.getByRole("button", { name: "Léa" }).click();
  const area = other.page.getByLabel("Liens ou idées, un par ligne");
  await area.fill(`${smyths}\nhttps://www.amazon.fr/LEGO-Star-Wars-Faucon-Millenium/dp/B0CFW1ABCD\n- Un vélo rouge`);
  await other.page.getByRole("button", { name: "Ajouter à la sélection" }).click();
  await other.page.getByRole("button", { name: "Ajouter 3 envies à la liste de Léa" }).waitFor();
  await other.page.screenshot({ path: `${OUT}/plusieurs.png` });
  await other.page.getByRole("button", { name: "Ajouter 3 envies à la liste de Léa" }).click();
  await other.page.waitForURL(/\/noel\/.*liste=/);
  for (const t of ["Maison de poupée en bois", "Un vélo rouge", "LEGO Star Wars Faucon Millenium"]) await other.page.getByRole("heading", { name: t }).waitFor();
  await other.page.screenshot({ path: `${OUT}/liste-lea.png` });
  log("3 envies collées d'un coup");
  console.log(errors.length ? `ERREURS:\n${errors.join("\n")}` : "OK, aucune erreur");
} catch (e) {
  console.log("ÉCHEC", e.message, errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
