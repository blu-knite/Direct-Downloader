import { useState as g, useMemo as le, useEffect as se, useLayoutEffect as ie, createElement as o, Fragment as ae } from "react";
import { createPortal as de } from "react-dom";
import { definePterodactylExtension as ce, useServerPermission as j, useExtensionAction as G, toast as f, httpErrorToHuman as L, http as V } from "@pterodactyl/sdk";
const F = 100, ue = "direct-downloader:v1:", X = "openpull:v1:", U = (n) => `${ue}${n}`, x = { border: "1px solid var(--color-border, #374151)", borderRadius: 6, padding: "7px 11px", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", cursor: "pointer", fontSize: 13, fontWeight: 600 }, Y = { width: "100%", boxSizing: "border-box", padding: "9px 10px", borderRadius: 6, border: "1px solid var(--color-border, #374151)", background: "var(--color-input, #111827)", color: "var(--color-foreground, #f9fafb)", font: "inherit", fontSize: 13 }, S = { color: "var(--color-muted-foreground, #9ca3af)", fontSize: 12 };
function fe(n) {
  try {
    let l = localStorage.getItem(U(n));
    if (l === null) {
      const t = localStorage.getItem(`${X}${n}`);
      t !== null && (localStorage.setItem(U(n), t), localStorage.removeItem(`${X}${n}`), l = t);
    }
    const r = JSON.parse(l || "[]");
    return Array.isArray(r) ? r.filter((t) => t && typeof t == "object").slice(0, F).map((t) => t.state === "queued" ? { ...t, state: "failed", message: "Interrupted before the request was sent. Retry to submit it again." } : t) : [];
  } catch {
    return [];
  }
}
function pe(n) {
  try {
    const l = new URL(n.trim());
    return (l.protocol === "https:" || l.protocol === "http:") && !l.username && !l.password ? l.toString() : null;
  } catch {
    return null;
  }
}
function ge(n) {
  try {
    const l = new URL(n).pathname.split("/").filter(Boolean).pop();
    if (!l) return null;
    const r = decodeURIComponent(l).replace(/[\\/\x00-\x1f]/g, "_").trim();
    return r && r !== "." && r !== ".." ? r : null;
  } catch {
    return null;
  }
}
function ye() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function me() {
  const n = [...document.querySelectorAll("a, button")].filter((r) => r.textContent.trim() === "New file"), l = n.find((r) => !n.some((t) => t !== r && t.contains(r)));
  return !l || !l.parentElement || !l.parentElement.textContent.includes("New folder") ? null : l;
}
const be = [
  { tag: "path", d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" },
  { tag: "polyline", points: "7 10 12 15 17 10" },
  { tag: "line", x1: "12", y1: "15", x2: "12", y2: "3" }
];
function he(n) {
  const l = "http://www.w3.org/2000/svg", r = n.querySelector("svg"), t = r || document.createElementNS(l, "svg");
  if (r)
    for (; r.firstChild; ) r.removeChild(r.firstChild);
  else
    t.setAttribute("width", "16"), t.setAttribute("height", "16");
  t.setAttribute("viewBox", "0 0 24 24"), t.setAttribute("fill", "none"), t.setAttribute("stroke", "currentColor"), t.setAttribute("stroke-width", "2"), t.setAttribute("stroke-linecap", "round"), t.setAttribute("stroke-linejoin", "round"), t.setAttribute("aria-hidden", "true"), t.setAttribute("class", "lucide lucide-download");
  for (const c of be) {
    const y = document.createElementNS(l, c.tag);
    for (const [C, R] of Object.entries(c)) C !== "tag" && y.setAttribute(C, R);
    t.appendChild(y);
  }
  r || n.insertBefore(t, n.firstChild);
}
function we(n, l) {
  const r = n.cloneNode(!0);
  r.removeAttribute("href"), r.setAttribute("data-direct-downloader", "from-url");
  const t = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
  for (let c = t.nextNode(); c; c = t.nextNode())
    if (c.nodeValue.trim() === "New file") {
      c.nodeValue = "From URL";
      break;
    }
  return he(r), r.addEventListener("click", (c) => {
    c.preventDefault(), l();
  }), r;
}
function ve({ data: n }) {
  const l = j("file.create"), r = j("file.update"), t = l && r, c = n.server.attributes.uuid, y = n.directory || "/", [C, R] = g(!1), [N, H] = g("download"), [$, P] = g(""), [m, q] = g(""), [z, J] = g(!1), [b, K] = g(() => fe(c)), [h, O] = g(!1), [Q, T] = g("pending"), p = le(() => $.split(/\r?\n/).map((e) => e.trim()).filter(Boolean), [$]), k = (e) => {
    K(e);
    try {
      localStorage.setItem(U(c), JSON.stringify(e.slice(0, F)));
    } catch {
      f.error("Could not save Direct Downloader history in this browser.");
    }
  }, Z = (e) => V.post(`/api/client/servers/${encodeURIComponent(c)}/files/pull`, {
    url: e.url,
    directory: e.directory,
    ...e.filename ? { filename: e.filename } : {},
    use_header: !0,
    foreground: e.foreground === !0
  }), B = () => {
    R(!0), H("download");
  }, M = async (e) => {
    var a;
    let s = e.url, i = null;
    try {
      const { data: u } = await V.post(`/api/client/servers/${encodeURIComponent(c)}/extensions/direct-downloader/resolve`, { url: e.url });
      s = u.url, s !== e.url && (i = `Redirect resolved to ${s}`);
    } catch (u) {
      if (((a = u == null ? void 0 : u.response) == null ? void 0 : a.status) === 404)
        i = "Redirect check is unavailable on this Panel, so the link was sent as given.";
      else
        throw new Error(L(u));
    }
    return await Z({ ...e, url: s }), { url: s, note: i };
  }, ee = G("pull remote files", async () => {
    if (!t) return f.error("You need file.create and file.update permissions to pull files.");
    if (!p.length) return f.error("Paste at least one HTTP or HTTPS URL.");
    const e = p.map(pe);
    if (e.some((d) => !d)) return f.error("One or more lines are not valid HTTP/HTTPS URLs.");
    if (p.length > 1 && m.trim()) return f.error("A custom filename can only be used for a single URL.");
    if (m.trim() && (/[\\/\x00-\x1f]/.test(m) || m.trim() === "." || m.trim() === "..")) return f.error("The custom filename cannot contain path separators or control characters.");
    O(!0);
    const s = z, i = e.map((d) => ({
      id: ye(),
      url: d,
      directory: y,
      foreground: s,
      // Only a name the user typed is sent; otherwise Wings uses the server's filename.
      filename: p.length === 1 && m.trim() || null,
      state: "queued",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: s ? "Waiting for Wings to finish" : "Waiting to submit"
    }));
    let a = [...i, ...b].slice(0, F);
    k(a);
    for (const d of i) {
      try {
        const w = await M(d), v = d.foreground ? "Downloaded by Wings" : "Accepted by Wings";
        a = a.map((E) => E.id === d.id ? { ...E, url: w.url, state: d.foreground ? "completed" : "submitted", message: [v, w.note].filter(Boolean).join(" · ") } : E);
      } catch (w) {
        a = a.map((v) => v.id === d.id ? { ...v, state: "failed", message: L(w) } : v);
      }
      k(a);
    }
    O(!1);
    const u = (d) => {
      var w;
      return (w = a.find((v) => v.id === d.id)) == null ? void 0 : w.state;
    }, D = i.filter((d) => u(d) === "completed").length, W = i.filter((d) => u(d) === "submitted").length, I = i.length - D - W;
    D && f.success(`${D} file${D === 1 ? "" : "s"} downloaded.`), W && f.success(`${W} request${W === 1 ? "" : "s"} accepted by Wings.`), I && f.error(`${I} request${I === 1 ? "" : "s"} failed. See History to retry.`), P(""), q(""), await n.refresh();
  }), te = G("retry failed download", async (e) => {
    if (!t) return f.error("You need file.create and file.update permissions to pull files.");
    try {
      const s = await M(e), i = e.foreground === !0, a = i ? "Retry downloaded by Wings" : "Retry accepted by Wings";
      k(b.map((u) => u.id === e.id ? { ...u, url: s.url, state: i ? "completed" : "submitted", createdAt: (/* @__PURE__ */ new Date()).toISOString(), message: [a, s.note].filter(Boolean).join(" · ") } : u)), f.success(i ? "Downloaded by Wings." : "Retry accepted by Wings."), await n.refresh();
    } catch (s) {
      const i = L(s);
      k(b.map((a) => a.id === e.id ? { ...a, message: i } : a)), f.error(i);
    }
  }), A = () => {
    h || R(!1);
  };
  se(() => {
    if (!C) return;
    const e = (s) => {
      s.key === "Escape" && A();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [C, h]), ie(() => {
    if (!t) {
      T("inline");
      return;
    }
    const e = me();
    if (!e) {
      T("inline");
      return;
    }
    const s = we(e, B);
    return e.after(s), T("toolbar"), () => s.remove();
  }, [t, y]);
  const _ = (e, s) => o("label", { style: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600 } }, e, s), oe = (e) => ({ completed: "#22c55e", submitted: "#84cc16", queued: "#60a5fa" })[e] || "#f59e0b", re = (e) => ({ completed: "Downloaded", submitted: "Accepted", queued: "Queued" })[e] || "Failed", ne = o(
    "div",
    { role: "presentation", onMouseDown: (e) => {
      e.target === e.currentTarget && A();
    }, style: { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.68)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } },
    o(
      "section",
      { role: "dialog", "aria-modal": "true", "aria-label": "Direct Downloader remote downloads", style: { width: "min(620px, 100%)", maxHeight: "min(85vh, 760px)", overflow: "auto", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", border: "1px solid var(--color-border, #374151)", borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,.45)", padding: 20 } },
      o("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 } }, o("div", null, o("div", { style: { fontSize: 18, fontWeight: 700 } }, "Direct Downloader"), o("div", { style: S }, `Download into ${y}`)), o("button", { type: "button", style: x, onClick: A, disabled: h, "aria-label": "Close" }, "✕")),
      o("div", { style: { display: "flex", gap: 8, borderBottom: "1px solid var(--color-border, #374151)", marginBottom: 16 } }, ...["download", "history"].map((e) => o("button", { key: e, type: "button", onClick: () => H(e), style: { ...x, border: 0, borderBottom: N === e ? "2px solid var(--color-primary, #3b82f6)" : "2px solid transparent", borderRadius: 0, background: "transparent" } }, e === "download" ? "New downloads" : `History (${b.length})`))),
      N === "download" ? o(
        "div",
        { style: { display: "grid", gap: 13 } },
        _("File URLs (one per line)", o("textarea", { value: $, onChange: (e) => P(e.target.value), rows: 6, placeholder: `https://example.com/mod.jar
https://example.com/config.zip`, style: { ...Y, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, monospace" } })),
        p.length === 1 ? _("Custom filename (optional)", o("input", { value: m, onChange: (e) => q(e.target.value), placeholder: "Use the filename the server sends", style: Y })) : null,
        o(
          "label",
          { style: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.4 } },
          o("input", { type: "checkbox", checked: z, onChange: (e) => J(e.target.checked), style: { marginTop: 3 } }),
          o("span", null, "Wait for each download to finish", o("div", { style: S }, "Shows the real result, but the Panel gives Wings about 15 seconds, so use it for small files. Turn it off to queue larger downloads in the background."))
        ),
        o("div", { style: S }, `${p.length} URL${p.length === 1 ? "" : "s"} · Destination: ${y}`),
        o("div", { style: { padding: 10, borderRadius: 6, background: "rgba(234,179,8,.09)", border: "1px solid rgba(234,179,8,.25)", fontSize: 12, lineHeight: 1.5 } }, "Security: only submit URLs from sources you trust. Wings fetches the URL from the node; do not use private/internal network addresses or untrusted redirects."),
        o("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, o("button", { type: "button", style: x, onClick: A, disabled: h }, "Cancel"), o("button", { type: "button", style: { ...x, background: "var(--color-primary, #2563eb)", borderColor: "var(--color-primary, #2563eb)", color: "#fff", opacity: h ? 0.65 : 1 }, onClick: ee, disabled: h || !t || !p.length }, h ? "Downloading…" : `Download ${p.length || ""}`))
      ) : o(
        "div",
        { style: { display: "grid", gap: 10 } },
        b.length === 0 ? o("p", { style: S }, "No download requests yet.") : null,
        ...b.map((e) => o(
          "div",
          { key: e.id, style: { padding: 11, border: "1px solid var(--color-border, #374151)", borderRadius: 7, display: "grid", gap: 6 } },
          o("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" } }, o("span", { style: { fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" } }, e.filename || ge(e.url) || e.url), o("span", { style: { fontSize: 11, color: oe(e.state), whiteSpace: "nowrap" } }, re(e.state))),
          o("div", { style: { ...S, overflowWrap: "anywhere" } }, e.url),
          o("div", { style: S }, `${e.directory} · ${new Date(e.createdAt).toLocaleString()} · ${e.message || ""}`),
          e.state === "failed" ? o("div", { style: { display: "flex", justifyContent: "flex-end" } }, o("button", { type: "button", style: x, onClick: () => te(e), disabled: !t }, "Retry")) : null
        )),
        b.length ? o("div", { style: { display: "flex", justifyContent: "flex-end" } }, o("button", { type: "button", style: x, onClick: () => {
          window.confirm("Clear Direct Downloader history for this server?") && k([]);
        } }, "Clear history")) : null
      ),
      o("div", { style: { ...S, marginTop: 16, borderTop: "1px solid var(--color-border, #374151)", paddingTop: 10 } }, "“Downloaded” means Wings reported the file was saved. “Accepted” means Wings queued the request and did not confirm the result.")
    )
  );
  return o(
    ae,
    null,
    Q === "inline" ? o(
      "div",
      { style: { display: "inline-flex", alignItems: "center", gap: 8 } },
      o("button", { type: "button", style: x, disabled: !t, title: t ? "Download remote files directly into this server" : "Requires file.create and file.update permissions", onClick: B }, "↓ From URL")
    ) : null,
    C ? de(ne, document.body) : null
  );
}
const ke = ce({
  setup({ slots: n }) {
    n.register("server.files.toolbar", ve);
  }
});
export {
  ke as default
};
