const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const dark = document.documentElement.dataset.theme === "dark";
const tbtn = document.getElementById("theme-toggle");
if (tbtn) {
  tbtn.textContent = dark ? "Light" : "Dark";
  tbtn.addEventListener("click", () => {
    try { localStorage.setItem("theme", dark ? "light" : "dark"); } catch (e) {}
    location.reload();
  });
}
const content = document.getElementById("content");

/* reading progress bar */
const bar = document.getElementById("progress");
function onScroll() {
  const h = document.documentElement;
  const max = h.scrollHeight - h.clientHeight;
  bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
}
document.addEventListener("scroll", onScroll, { passive: true });
onScroll();

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

if (content) {
  /* callouts: Key takeaway = info style, Heads up = warning style */
  content.querySelectorAll("blockquote").forEach((bq) => {
    const lead = (bq.querySelector("strong")?.textContent || "").toLowerCase();
    if (/heads up|warning|caution|risk/.test(lead)) bq.classList.add("warn");
  });

  /* open external links in a new tab */
  content.querySelectorAll("a[href^='http']").forEach((a) => {
    if (!a.href.startsWith(location.origin)) {
      a.target = "_blank";
      a.rel = "noopener";
    }
  });

  /* table of contents with scroll spy */
  const toc = document.querySelector("#toc ul");
  const heads = [...content.querySelectorAll("h2")];
  if (toc && heads.length) {
    heads.forEach((h) => {
      h.id = h.id || slugify(h.textContent);
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${h.id}">${h.textContent}</a>`;
      toc.appendChild(li);
    });
    const links = [...toc.querySelectorAll("a")];
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + e.target.id));
          }
        });
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    heads.forEach((h) => spy.observe(h));
  }

  /* soft reveal of blocks as they scroll into view */
  if (!reduceMotion) {
    const reveal = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), reveal.unobserve(e.target))),
      { threshold: 0.08 }
    );
    content.querySelectorAll("h2, blockquote, table, ul, ol").forEach((el) => {
      el.classList.add("reveal");
      reveal.observe(el);
    });
  }
}

/* Mermaid diagrams: themed, labelled and animated */
async function renderDiagrams() {
  const found = [];
  document.querySelectorAll("pre > code.language-mermaid").forEach((c) =>
    found.push({ el: c.parentElement, text: c.textContent })
  );
  document.querySelectorAll("div.language-mermaid").forEach((d) => found.push({ el: d, text: d.textContent }));
  if (!found.length) return;

  const { default: mermaid } = await import("https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs");
  const t = dark
    ? { primaryColor: "#1b2250", primaryTextColor: "#e0e7ff", primaryBorderColor: "#818cf8", lineColor: "#22d3ee",
        secondaryColor: "#0f2a3a", tertiaryColor: "#121935", edgeLabelBackground: "#121935", clusterBkg: "#121935" }
    : { primaryColor: "#eef2ff", primaryTextColor: "#1e1b4b", primaryBorderColor: "#6366f1", lineColor: "#0891b2",
        secondaryColor: "#ecfeff", tertiaryColor: "#ffffff", edgeLabelBackground: "#ffffff", clusterBkg: "#f8fafc" };
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    themeVariables: { ...t, fontFamily: "Inter, system-ui, sans-serif", fontSize: "15px" },
    flowchart: { curve: "basis", htmlLabels: true, padding: 14, nodeSpacing: 46, rankSpacing: 56, useMaxWidth: true },
  });

  const labels = ["Architecture", "Flow", "Diagram"];
  const figures = found.map((f, i) => {
    const fig = document.createElement("figure");
    fig.className = "diagram";
    fig.style.margin = "2em 0";
    const tag = document.createElement("span");
    tag.className = "diagram-label";
    tag.textContent = labels[Math.min(i, labels.length - 1)];
    const holder = document.createElement("div");
    holder.className = "mermaid";
    holder.textContent = f.text;
    fig.append(tag, holder);
    f.el.replaceWith(fig);
    return fig;
  });

  await mermaid.run({ nodes: figures.map((f) => f.querySelector(".mermaid")) });

  /* stagger node appearance, then start the flowing-current animation when visible */
  const show = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        show.unobserve(e.target);
      }),
    { threshold: 0.25 }
  );
  figures.forEach((fig) => {
    fig.querySelectorAll(".node").forEach((n, i) => (n.style.transitionDelay = i * 90 + "ms"));
    show.observe(fig);
  });
}
renderDiagrams().catch((err) => console.warn("diagram rendering failed", err));
