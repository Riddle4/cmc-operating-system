const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { URL } = require("node:url");

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");
const SESSION_COOKIE = "cmc_os_session";
const SESSION_MAX_AGE = 60 * 60 * 12;

const agents = [
  {
    id: "echo",
    name: "Echo",
    label: "E-mail intelligence",
    role: "Gestion des e-mails par l'IA",
    description:
      "Traitement, priorisation et reponses assistees pour les flux e-mail du CMC.",
    image: "/agents/echo.png",
    href: process.env.ECHO_URL || "https://agents-ia-dashboard.onrender.com",
    badge: "MAIL"
  },
  {
    id: "spectra",
    name: "Spectra",
    label: "Market intelligence",
    role: "Analyse du marche par l'IA",
    description:
      "Veille, signaux faibles et lecture strategique du marche autour des activites magie.",
    image: "/agents/spectra.png",
    href:
      process.env.SPECTRA_URL || "https://agents-ia-dashboard.onrender.com",
    badge: "SCAN"
  },
  {
    id: "nova",
    name: "Nova",
    label: "Social intelligence",
    role: "Community manager par l'IA",
    description:
      "Planification sociale, contenus, calendrier editorial et pilotage de publication.",
    image: "/agents/nova.png",
    href:
      process.env.NOVA_URL ||
      "https://nova-social-planner.onrender.com/dashboard",
    badge: "POST"
  }
];

function getSecret() {
  return process.env.CMC_SESSION_SECRET || "local-development-secret";
}

function sign(value) {
  return crypto
    .createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

function createSessionToken() {
  const issuedAt = Math.floor(Date.now() / 1000).toString();
  return `${issuedAt}.${sign(issuedAt)}`;
}

function isValidSessionToken(token) {
  if (!token) {
    return false;
  }

  const [issuedAt, signature] = token.split(".");
  const age = Math.floor(Date.now() / 1000) - Number(issuedAt);

  if (!issuedAt || !signature || !Number.isFinite(age)) {
    return false;
  }

  if (age < 0 || age > SESSION_MAX_AGE) {
    return false;
  }

  const expected = sign(issuedAt);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  return (
    providedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

function parseCookies(request) {
  return Object.fromEntries(
    String(request.headers.cookie || "")
      .split(";")
      .map((cookie) => cookie.trim())
      .filter(Boolean)
      .map((cookie) => {
        const index = cookie.indexOf("=");
        return [
          decodeURIComponent(cookie.slice(0, index)),
          decodeURIComponent(cookie.slice(index + 1))
        ];
      })
  );
}

function isAuthenticated(request) {
  return isValidSessionToken(parseCookies(request)[SESSION_COOKIE]);
}

function send(response, statusCode, body, contentType = "text/html") {
  response.writeHead(statusCode, {
    "Content-Type": `${contentType}; charset=utf-8`,
    "Cache-Control": "no-store",
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none';",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
  });
  response.end(body);
}

function redirect(response, location) {
  response.writeHead(303, { Location: location });
  response.end();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function layout({ title, body }) {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="Cockpit IA securise du Centre de Magie de la Cote">
    <link rel="stylesheet" href="/styles.css">
  </head>
  <body>
    ${body}
  </body>
</html>`;
}

function loginPage(error = "") {
  return layout({
    title: "CMC AI Operating System",
    body: `<main class="login-screen">
      <div class="ambient-grid"></div>
      <form class="login-panel" method="post" action="/login">
        <div class="login-mark" aria-hidden="true">OS</div>
        <div>
          <p class="eyebrow">Secure cloud cockpit</p>
          <h1>CMC AI Operating System</h1>
          <p class="login-copy">Acces centralise aux agents IA du Centre de Magie de la Cote.</p>
        </div>
        <label class="field">
          <span>Code d'acces</span>
          <input autocomplete="current-password" autofocus name="password" placeholder="Entrer le code securise" type="password">
        </label>
        ${error ? `<p class="form-error">${escapeHtml(error)}</p>` : ""}
        <button class="primary-action" type="submit">
          <span class="lock-glyph" aria-hidden="true"></span>
          Entrer dans le cockpit
        </button>
      </form>
    </main>`
  });
}

function dashboardPage() {
  const agentCards = agents
    .map(
      (agent) => `<article class="agent-card ${agent.id}">
        <a href="${escapeHtml(agent.href)}" rel="noreferrer" target="_blank">
          <div class="agent-media">
            <img alt="Agent IA ${escapeHtml(agent.name)}" src="${escapeHtml(agent.image)}">
            <div class="agent-status"><span></span>Operationnel</div>
          </div>
          <div class="agent-content">
            <div class="agent-title-row">
              <div>
                <p>${escapeHtml(agent.role)}</p>
                <h3>${escapeHtml(agent.name)}</h3>
              </div>
              <div class="agent-badge" aria-hidden="true">${escapeHtml(agent.badge)}</div>
            </div>
            <p class="agent-description">${escapeHtml(agent.description)}</p>
            <div class="launch-row">
              <span>Ouvrir l'agent</span>
              <span class="arrow-glyph" aria-hidden="true"></span>
            </div>
          </div>
        </a>
      </article>`
    )
    .join("");

  return layout({
    title: "Dashboard | CMC AI Operating System",
    body: `<main class="dashboard-screen">
      <div class="ambient-grid"></div>
      <header class="topbar">
        <div class="brand-block">
          <div class="brand-sigil" aria-hidden="true">CMC</div>
          <div>
            <p>Centre de Magie de la Cote</p>
            <h1>CMC AI Operating System</h1>
          </div>
        </div>
        <form action="/logout" method="post">
          <button class="ghost-action" type="submit">
            <span class="lock-glyph" aria-hidden="true"></span>
            Verrouiller
          </button>
        </form>
      </header>

      <section class="hero-band">
        <div>
          <p class="eyebrow">Command center</p>
          <h2>Vos agents IA, reunis dans un cockpit unique.</h2>
        </div>
        <div class="indicator-row" aria-label="Indicateurs systeme">
          <div class="indicator"><span>Agents actifs</span><strong>3</strong></div>
          <div class="indicator"><span>Acces securise</span><strong>12h</strong></div>
          <div class="indicator"><span>Mode</span><strong>Cloud</strong></div>
        </div>
      </section>

      <section class="agent-grid" aria-label="Agents IA disponibles">
        ${agentCards}
      </section>
    </main>`
  });
}

function servePublic(request, response, pathname) {
  const normalizedPath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, normalizedPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    send(response, 403, "Forbidden", "text/plain");
    return true;
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return false;
  }

  const contentType = filePath.endsWith(".css")
    ? "text/css"
    : filePath.endsWith(".png")
      ? "image/png"
      : "application/octet-stream";

  response.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff"
  });
  fs.createReadStream(filePath).pipe(response);
  return true;
}

function collectBody(request) {
  return new Promise((resolve) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10_000) {
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host}`);
  const pathname = url.pathname;

  if (servePublic(request, response, pathname)) {
    return;
  }

  if (request.method === "GET" && pathname === "/") {
    redirect(response, "/dashboard");
    return;
  }

  if (request.method === "GET" && pathname === "/login") {
    if (isAuthenticated(request)) {
      redirect(response, "/dashboard");
      return;
    }
    send(response, 200, loginPage());
    return;
  }

  if (request.method === "POST" && pathname === "/login") {
    const body = await collectBody(request);
    const form = new URLSearchParams(body);
    const password = form.get("password") || "";
    const expected = process.env.CMC_OS_PASSWORD || "cmc-ai-local";

    if (password !== expected) {
      send(response, 401, loginPage("Code d'acces incorrect."));
      return;
    }

    const secure = request.headers["x-forwarded-proto"] === "https";
    response.writeHead(303, {
      Location: "/dashboard",
      "Set-Cookie": `${SESSION_COOKIE}=${createSessionToken()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}${secure ? "; Secure" : ""}`
    });
    response.end();
    return;
  }

  if (request.method === "POST" && pathname === "/logout") {
    response.writeHead(303, {
      Location: "/login",
      "Set-Cookie": `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
    });
    response.end();
    return;
  }

  if (request.method === "GET" && pathname === "/dashboard") {
    if (!isAuthenticated(request)) {
      redirect(response, "/login");
      return;
    }
    send(response, 200, dashboardPage());
    return;
  }

  send(response, 404, "Not found", "text/plain");
});

server.listen(PORT, () => {
  console.log(`CMC AI Operating System listening on http://localhost:${PORT}`);
});
