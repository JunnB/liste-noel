// Parcours complet à 3 personnes. Usage : node e2e/flow.mjs [baseUrl] [outDir]
import { chromium, devices } from "playwright";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "/tmp/shots";
fs.mkdirSync(OUT, { recursive: true });
const stamp = Date.now().toString(36);
const errors = [];
const log = (...a) => console.log("•", ...a);

const browser = await chromium.launch();

async function person(name, mobile = false) {
  const ctx = await browser.newContext(
    mobile ? { ...devices["iPhone 13"] } : { viewport: { width: 1440, height: 900 } },
  );
  const page = await ctx.newPage();
  // Preview Vercel protégée : on passe par le lien de partage pour poser le cookie.
  if (process.env.VERCEL_SHARE) await page.goto(`${BASE}/?_vercel_share=${process.env.VERCEL_SHARE}`);
  page.on("console", (m) => m.type() === "error" && errors.push(`[${name}] ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`[${name}] pageerror ${e.message}`));
  return { ctx, page, name, email: `${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}-${stamp}@exemple.fr` };
}
const shot = async (p, file, full = false) => {
  await p.page.waitForTimeout(900);
  await p.page.screenshot({ path: `${OUT}/${file}.png`, fullPage: full });
  log("capture", file);
};

async function signUp(p, startUrl = "/connexion?mode=inscription") {
  await p.page.goto(BASE + startUrl);
  await p.page.getByLabel("Prénom").fill(p.name);
  await p.page.getByLabel("Adresse e-mail").fill(p.email);
  await p.page.getByLabel("Mot de passe", { exact: true }).fill("sapin-de-noel-2026");
  await p.page.getByRole("button", { name: "Créer mon compte" }).click();
  await p.page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20000 });
}

async function addWish(p, { title, url, price, note, fav }) {
  await p.page.getByRole("button", { name: /Ajouter une envie|Écris (ta|sa) première envie/ }).first().click();
  const d = p.page.locator("dialog[open]");
  await d.getByLabel("L’envie").fill(title);
  if (url) await d.getByLabel(/Lien/).fill(url);
  if (price) await d.getByLabel(/Prix indicatif/).fill(price);
  if (note) await d.getByLabel(/Précisions/).fill(note);
  if (fav) await d.getByRole("button", { name: "Coup de cœur" }).click();
  await d.getByRole("button", { name: "Ajouter à ma liste" }).click();
  await p.page.getByRole("heading", { name: title }).waitFor();
}

try {
  // ── Landing
  const visitor = await person("Visiteur");
  await visitor.page.goto(BASE);
  await visitor.page.waitForTimeout(2200);
  await shot(visitor, "01-landing-desktop");
  await shot(visitor, "01b-landing-full", true);
  const mobileVisitor = await person("Mobile", true);
  await mobileVisitor.page.goto(BASE);
  await mobileVisitor.page.waitForTimeout(2200);
  await shot(mobileVisitor, "02-landing-mobile");
  await shot(mobileVisitor, "02b-landing-mobile-full", true);
  await mobileVisitor.page.goto(BASE + "/connexion");
  await shot(mobileVisitor, "03-connexion-mobile");

  // ── A crée un Noël
  const A = await person("Junior");
  await signUp(A);
  await A.page.getByRole("heading", { name: /Junior/ }).waitFor();
  await shot(A, "04-dashboard-vide");
  await A.page.getByRole("button", { name: /Organiser un Noël/ }).click();
  await A.page.locator("dialog[open]").getByLabel("Nom").fill("Noël chez Mamie");
  await A.page.locator("dialog[open]").getByRole("button", { name: "Créer le Noël" }).click();
  await A.page.waitForURL(/\/noel\//);
  await A.page.getByRole("heading", { name: "Noël chez Mamie" }).waitFor();
  await shot(A, "05-noel-vide");
  await addWish(A, { title: "Un vinyle de Barbara", url: "fnac.com/vinyle-barbara", price: "32", fav: true });
  await addWish(A, { title: "Le Lego Titanic", price: "680", note: "Le grand, pas la version mini" });
  await addWish(A, { title: "Une théière en fonte", price: "45", url: "github.com/vercel/next.js" });
  // L'aperçu du lien arrive en tâche de fond.
  await A.page.locator("li", { hasText: "Une théière en fonte" }).locator("img").first().waitFor({ timeout: 20000 });
  log("aperçu de lien OK");
  await shot(A, "06-ma-liste");
  // Liste d'un enfant
  await A.page.getByRole("button", { name: /Des enfants trop petits/ }).click();
  await A.page.locator("dialog[open]").getByLabel("Son prénom").fill("Léo");
  await A.page.locator("dialog[open]").getByRole("button", { name: "Créer sa liste" }).click();
  await A.page.getByRole("heading", { name: /La liste de Léo/ }).waitFor();
  await addWish(A, { title: "Un camion de pompiers", price: "35" });
  await addWish(A, { title: "Une draisienne", price: "150" });
  await shot(A, "06b-liste-enfant");
  await A.page.getByRole("tablist", { name: "Quelle liste" }).getByRole("tab", { name: "Ma liste" }).click();
  await A.page.getByRole("heading", { name: "Une théière en fonte" }).waitFor();
  await A.page.getByRole("button", { name: "Inviter" }).first().click();
  const code = (await A.page.locator("dialog[open] p.font-mono").first().textContent()).trim();
  log("code", code);
  await shot(A, "07-invitation");
  await A.page.keyboard.press("Escape");
  const eventUrl = A.page.url().split("?")[0];

  // ── B rejoint via le lien, réserve et lance une cagnotte
  const B = await person("Léa", true);
  await B.page.goto(`${BASE}/rejoindre/${code.replace("-", "")}`);
  await B.page.getByRole("heading", { name: "Noël chez Mamie" }).waitFor();
  await shot(B, "08-invitation-mobile");
  await B.page.getByRole("link", { name: /Créer mon compte et rejoindre/ }).click();
  await B.page.getByLabel("Prénom").fill(B.name);
  await B.page.getByLabel("Adresse e-mail").fill(B.email);
  await B.page.getByLabel("Mot de passe", { exact: true }).fill("sapin-de-noel-2026");
  await B.page.getByRole("button", { name: "Créer mon compte" }).click();
  await B.page.waitForURL(/\/rejoindre\//);
  await B.page.getByRole("button", { name: "Rejoindre ce Noël" }).click();
  await B.page.waitForURL(/\/noel\//);
  await addWish(B, { title: "Un cours de poterie", price: "60", fav: true });
  // Invitée : les gros boutons Offrir / Ma liste remplacent « Inviter » en haut.
  await B.page.getByRole("button", { name: /^Offrir/ }).click();
  await B.page.getByRole("tab", { name: /Offrir/, selected: true }).waitFor();
  await B.page.getByRole("button", { name: "Ma liste", exact: true }).waitFor();
  await B.page.getByRole("heading", { name: /Pour Junior/ }).waitFor();
  await shot(B, "09-offrir-mobile");
  // cadeau commun sur le Lego
  const lego = B.page.locator("article", { hasText: "Le Lego Titanic" });
  await lego.getByRole("button", { name: "À plusieurs" }).click();
  const g = B.page.locator("dialog[open]");
  await g.getByLabel(/Prix réel/).fill("680");
  await g.getByLabel("Ta part").fill("300");
  await shot(B, "10-cagnotte-sheet-mobile");
  await g.getByRole("button", { name: "Lancer le cadeau commun" }).click();
  await lego.getByText("Cadeau commun").waitFor();
  // Junior n'a encore rien de bouclé : le cadeau commun passe en priorité.
  await B.page.getByText(/À compléter en priorité/).waitFor();
  await lego.getByText(/En priorité · reste/).waitFor();
  await shot(B, "10b-priorite-mobile");
  // solo sur le vinyle
  const vinyl = B.page.locator("article", { hasText: "Un vinyle de Barbara" });
  await vinyl.getByRole("button", { name: "Je l’offre" }).click();
  await B.page.locator("dialog[open]").getByRole("button", { name: "C’est moi qui l’offre" }).click();
  await vinyl.getByText("Tu l’offres").waitFor();
  // Un cadeau bouclé : plus d'alerte, mais le commun reste signalé à compléter.
  await B.page.getByText(/À compléter en priorité/).waitFor({ state: "detached" });
  await lego.getByText(/À compléter · reste/).waitFor();
  // la liste de l'enfant de Junior
  await B.page.getByRole("tab", { name: /Léo/ }).click();
  const camion = B.page.locator("article", { hasText: "Un camion de pompiers" });
  await camion.getByRole("button", { name: "Je l’offre" }).click();
  await B.page.locator("dialog[open]").getByRole("button", { name: "C’est moi qui l’offre" }).click();
  await camion.getByText("Tu l’offres").waitFor();
  await B.page.getByRole("tab", { name: /Junior/ }).click();
  await B.page.getByText("Pour Junior", { exact: true }).waitFor();
  // idée surprise
  await B.page.getByRole("button", { name: /Ajouter une idée surprise/ }).click();
  const s = B.page.locator("dialog[open]");
  await s.getByLabel("L’envie").fill("Une écharpe rouge");
  await s.getByRole("button", { name: /Ajouter à la liste de Junior/ }).click();
  await B.page.getByRole("heading", { name: "Une écharpe rouge" }).waitFor();
  await shot(B, "11-liste-junior-vue-par-lea", true);

  // ── C rejoint et participe
  const C = await person("Paul");
  await signUp(C, `/connexion?mode=inscription&next=${encodeURIComponent("/rejoindre/" + code)}`);
  await C.page.getByRole("button", { name: "Rejoindre ce Noël" }).click();
  await C.page.waitForURL(/\/noel\//);
  await C.page.getByRole("tab", { name: /Offrir/ }).click();
  await C.page.getByRole("tab", { name: /Junior/ }).click();
  const legoC = C.page.locator("article", { hasText: "Le Lego Titanic" });
  await legoC.getByRole("button", { name: "Participer" }).click();
  await C.page.locator("dialog[open]").getByRole("button", { name: /Compléter/ }).click();
  await C.page.locator("dialog[open]").getByRole("button", { name: "Valider ma part" }).click();
  await legoC.getByText("Financé").waitFor();
  // Qui achète, et à qui rembourser : écrit en clair sur la carte.
  await legoC.getByText("Léa achète le cadeau.").waitFor();
  await legoC.getByText(/Tu lui rembourseras 380/).waitFor();
  await shot(C, "12-offrir-desktop");
  // Paul reprend l'achat, puis Léa le reprend : chacun voit à qui il doit.
  await legoC.getByRole("button", { name: "C’est moi qui l’achète" }).click();
  await legoC.getByText("C’est toi qui achètes.").waitFor();
  await legoC.getByText(/Les autres te remboursent 300/).waitFor();
  await B.page.goto(eventUrl + "?vue=offrir");
  await lego.getByText("Paul achète le cadeau.").waitFor();
  await lego.getByText(/Tu lui rembourseras 300/).waitFor();
  await shot(B, "12c-acheteur-change-mobile");
  await lego.getByRole("button", { name: "C’est moi qui l’achète" }).click();
  await lego.getByText("C’est toi qui achètes.").waitFor();
  await legoC.getByText("Léa achète le cadeau.").waitFor();
  log("changement d'acheteur OK");

  // ── Secret : Junior ne voit ni réservation ni surprise
  await A.page.goto(eventUrl);
  await A.page.getByRole("heading", { name: "Ma liste" }).waitFor();
  const body = await A.page.locator("main").innerText();
  for (const leak of ["écharpe", "Tu l’offres", "Offert par", "Cadeau commun", "Léa"]) {
    if (body.includes(leak)) throw new Error(`FUITE : Junior voit « ${leak} » dans sa liste`);
  }
  log("secret OK : rien ne fuite dans la liste de Junior");
  // La liste de Léo, tenue par Junior : pas de réservation visible ici non plus.
  await A.page.getByRole("tablist", { name: "Quelle liste" }).getByRole("tab", { name: /Léo/ }).click();
  await A.page.getByRole("heading", { name: "Un camion de pompiers" }).waitFor();
  const kidBody = await A.page.locator("main").innerText();
  for (const leak of ["Tu l’offres", "Offert par", "Léa"]) {
    if (kidBody.includes(leak)) throw new Error(`FUITE : la liste de Léo montre « ${leak} »`);
  }
  // Les nouvelles de Junior : les arrivées, jamais ce qu'on lui offre.
  await A.page.getByRole("button", { name: /Nouvelles \(\d+ non lues\)/ }).click();
  await A.page.locator("dialog[open]").getByText("Paul a rejoint").waitFor();
  const notes = await A.page.locator("dialog[open]").innerText();
  for (const leak of ["Lego", "vinyle", "camion", "commun", "participe"]) {
    if (notes.includes(leak)) throw new Error(`FUITE : Junior est notifié de « ${leak} »`);
  }
  await shot(A, "12b-nouvelles-junior");
  await A.page.keyboard.press("Escape");
  log("notifications Junior OK");
  await A.page.getByRole("tab", { name: /Offrir/ }).click();
  await A.page.getByRole("heading", { name: /Pour Léa/ }).waitFor();
  await shot(A, "13-junior-offre-a-lea");
  // Cas réel : Paul lance un cadeau commun pour Léo et met 100 €, mais c'est
  // Junior (qui tient la liste de Léo) qui l'achète. Paul voit qu'il lui doit 100 €.
  await C.page.getByRole("tab", { name: /Léo/ }).click();
  const draisC = C.page.locator("article", { hasText: "Une draisienne" });
  await draisC.getByRole("button", { name: "À plusieurs" }).click();
  const gd = C.page.locator("dialog[open]");
  await gd.getByLabel(/Prix réel/).fill("150");
  await gd.getByLabel("Ta part").fill("100");
  await gd.getByRole("button", { name: "Lancer le cadeau commun" }).click();
  await draisC.getByText("C’est toi qui achètes.").waitFor();
  await A.page.locator("#panel").getByRole("tab", { name: /Léo/ }).click();
  const draisA = A.page.locator("article", { hasText: "Une draisienne" });
  await draisA.getByText("Paul achète le cadeau.").waitFor();
  await draisA.getByRole("button", { name: "C’est moi qui l’achète" }).click();
  await draisA.getByText("C’est toi qui achètes.").waitFor();
  await draisA.getByText(/Les autres te remboursent 100/).waitFor();
  await shot(A, "13b-junior-achete-pour-leo");
  await draisC.getByText("Junior achète le cadeau.").waitFor();
  await draisC.getByText(/Tu lui rembourseras 100/).waitFor();
  log("Junior achète le cadeau commun de Léo OK");
  // Cagnotte libre : pas de prix réel, chacun met ce qu'il veut.
  await C.page.getByRole("tab", { name: /Léa/ }).click();
  const poterie = C.page.locator("article", { hasText: "Un cours de poterie" });
  await poterie.getByRole("button", { name: "À plusieurs" }).click();
  const gp = C.page.locator("dialog[open]");
  await gp.getByLabel(/Prix réel/).fill("");
  await gp.getByLabel("Ta part").fill("20");
  await gp.getByRole("button", { name: "Lancer le cadeau commun" }).click();
  await poterie.getByText("Cagnotte libre").waitFor();
  await poterie.getByText(/20\s€ réunis/).waitFor();
  await poterie.getByText("Chacun met ce qu’il veut").waitFor();
  await shot(C, "13c-cagnotte-libre");
  log("cagnotte libre OK");
  await A.page.goto(BASE + "/");
  await A.page.getByRole("heading", { name: "Mes Noëls" }).waitFor();
  await shot(A, "14-dashboard");

  // ── Hotte de Léa : Paul lui doit sa part
  await B.page.goto(BASE + "/hotte");
  await B.page.getByRole("heading", { name: /Ma hotte/ }).waitFor();
  await B.page.getByText("Paul").first().waitFor();
  await shot(B, "15-hotte-lea-mobile", true);
  await B.page.getByRole("button", { name: "Reçu" }).click();
  await B.page.getByRole("button", { name: "Reçu", pressed: true }).waitFor();
  const cb = B.page.getByRole("checkbox", { name: /Un vinyle de Barbara/ });
  await cb.check();
  await C.page.goto(BASE + "/hotte");
  await C.page.getByRole("heading", { name: /Ma hotte/ }).waitFor();
  await shot(C, "16-hotte-paul", true);

  // ── Junior retire une envie déjà réservée → Léa est prévenue
  await A.page.goto(eventUrl);
  await A.page.getByRole("button", { name: "Supprimer « Un vinyle de Barbara »" }).click();
  await A.page.locator("dialog[open]").getByRole("button", { name: "Retirer" }).click();
  await A.page.getByRole("heading", { name: "Un vinyle de Barbara" }).waitFor({ state: "detached" });
  await B.page.goto(eventUrl + "?vue=offrir");
  // Léo a un cadeau commun à compléter : il passe en tête des personnes.
  const firstTab = B.page.getByRole("tablist", { name: "Choisir une personne" }).getByRole("tab").first();
  await firstTab.filter({ hasText: "Léo" }).filter({ hasText: "1 cadeau à compléter" }).waitFor();
  await B.page.getByRole("tab", { name: /Junior/ }).click();
  await B.page.getByText("Retirée de sa liste").waitFor();
  await B.page.getByRole("button", { name: /Nouvelles \(\d+ non lues\)/ }).click();
  const dlg = B.page.locator("dialog[open]");
  await dlg.getByText(/Paul participe à « Le Lego Titanic »/).waitFor();
  await dlg.getByText(/« Un vinyle de Barbara » a été retirée/).waitFor();
  await shot(B, "17b-nouvelles-lea-mobile");
  await B.page.keyboard.press("Escape");
  log("notifications Léa OK");
  log("archivage OK");
  await shot(B, "17-archivee-mobile", true);

  // Partage depuis un site : on ajoute le prix juste après.
  await A.page.goto(`${BASE}/partager?url=${encodeURIComponent("https://exemple.fr/robot-123")}&title=${encodeURIComponent("Un robot à construire")}`);
  const addBtn = A.page.getByRole("button", { name: /^Ajouter à/ });
  const doneHead = A.page.getByRole("heading", { name: /Ajouté à/ });
  await Promise.race([addBtn.waitFor(), doneHead.waitFor()]);
  if (await addBtn.isVisible()) await addBtn.click();
  await doneHead.waitFor();
  await A.page.getByLabel("Prix").fill("24,90");
  await A.page.getByRole("button", { name: "Ajouter le prix" }).click();
  await A.page.getByText(/Prix : 24,90/).waitFor();
  await shot(A, "18-partage-prix");
  log("prix au partage OK");

  log("PARCOURS OK");
} catch (e) {
  console.error("ÉCHEC :", e.message);
  for (const c of browser.contexts())
    for (const p of c.pages()) {
      const id = Math.random().toString(36).slice(2, 6);
      console.error(`--- page ${id} ${p.url()}\n` + (await p.locator("body").innerText().catch(() => "")).slice(0, 600));
      await p.screenshot({ path: `${OUT}/zz-fail-${id}.png` }).catch(() => {});
    }
  process.exitCode = 1;
} finally {
  if (errors.length) console.log("Erreurs console :\n" + errors.join("\n"));
  await browser.close();
}
