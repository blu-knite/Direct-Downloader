import { useState as y, useMemo as le, useEffect as se, useLayoutEffect as ae, createElement as t, Fragment as ie } from "react";
import { createPortal as de } from "react-dom";
import { definePterodactylExtension as ce, useServerPermission as _, useExtensionAction as X, toast as u, httpErrorToHuman as L, http as Y } from "@pterodactyl/sdk";
const U = 100, ue = "direct-downloader:v1:", G = "openpull:v1:", E = (r) => `${ue}${r}`, v = { border: "1px solid var(--color-border, #374151)", borderRadius: 6, padding: "7px 11px", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", cursor: "pointer", fontSize: 13, fontWeight: 600 }, J = { width: "100%", boxSizing: "border-box", padding: "9px 10px", borderRadius: 6, border: "1px solid var(--color-border, #374151)", background: "var(--color-input, #111827)", color: "var(--color-foreground, #f9fafb)", font: "inherit", fontSize: 13 }, x = { color: "var(--color-muted-foreground, #9ca3af)", fontSize: 12 };
function fe(r) {
  try {
    let n = localStorage.getItem(E(r));
    if (n === null) {
      const o = localStorage.getItem(`${G}${r}`);
      o !== null && (localStorage.setItem(E(r), o), localStorage.removeItem(`${G}${r}`), n = o);
    }
    const l = JSON.parse(n || "[]");
    return Array.isArray(l) ? l.filter((o) => o && typeof o == "object").slice(0, U).map((o) => o.state === "queued" ? { ...o, state: "failed", message: "Interrupted before the request was sent. Retry to submit it again." } : o) : [];
  } catch {
    return [];
  }
}
function pe(r) {
  try {
    const n = new URL(r.trim());
    return (n.protocol === "https:" || n.protocol === "http:") && !n.username && !n.password ? n.toString() : null;
  } catch {
    return null;
  }
}
function ye(r) {
  try {
    const n = new URL(r).pathname.split("/").filter(Boolean).pop();
    if (!n) return null;
    const l = decodeURIComponent(n).replace(/[\\/\x00-\x1f]/g, "_").trim();
    return l && l !== "." && l !== ".." ? l : null;
  } catch {
    return null;
  }
}
function ge() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function me() {
  const r = [...document.querySelectorAll("a, button")].filter((l) => l.textContent.trim() === "New file"), n = r.find((l) => !r.some((o) => o !== l && o.contains(l)));
  return !n || !n.parentElement || !n.parentElement.textContent.includes("New folder") ? null : n;
}
function be(r, n) {
  const l = r.cloneNode(!0);
  l.removeAttribute("href"), l.setAttribute("data-direct-downloader", "from-url");
  const o = document.createTreeWalker(l, NodeFilter.SHOW_TEXT);
  for (let f = o.nextNode(); f; f = o.nextNode())
    if (f.nodeValue.trim() === "New file") {
      f.nodeValue = "From URL";
      break;
    }
  return l.addEventListener("click", (f) => {
    f.preventDefault(), n();
  }), l;
}
function he({ data: r }) {
  const n = _("file.create"), l = _("file.update"), o = n && l, f = r.server.attributes.uuid, k = r.directory || "/", [W, A] = y(!1), [z, P] = y("download"), [D, q] = y(""), [g, H] = y(""), [N, V] = y(!1), [m, K] = y(() => fe(f)), [b, B] = y(!1), [Q, T] = y("pending"), p = le(() => D.split(/\r?\n/).map((e) => e.trim()).filter(Boolean), [D]), S = (e) => {
    K(e);
    try {
      localStorage.setItem(E(f), JSON.stringify(e.slice(0, U)));
    } catch {
      u.error("Could not save Direct Downloader history in this browser.");
    }
  }, Z = (e) => Y.post(`/api/client/servers/${encodeURIComponent(f)}/files/pull`, {
    url: e.url,
    directory: e.directory,
    ...e.filename ? { filename: e.filename } : {},
    use_header: !0,
    foreground: e.foreground === !0
  }), O = () => {
    A(!0), P("download");
  }, M = async (e) => {
    var i;
    let s = e.url, a = null;
    try {
      const { data: c } = await Y.post(`/api/client/servers/${encodeURIComponent(f)}/extensions/direct-downloader/resolve`, { url: e.url });
      s = c.url, s !== e.url && (a = `Redirect resolved to ${s}`);
    } catch (c) {
      if (((i = c == null ? void 0 : c.response) == null ? void 0 : i.status) === 404)
        a = "Redirect check is unavailable on this Panel, so the link was sent as given.";
      else
        throw new Error(L(c));
    }
    return await Z({ ...e, url: s }), { url: s, note: a };
  }, ee = X("pull remote files", async () => {
    if (!o) return u.error("You need file.create and file.update permissions to pull files.");
    if (!p.length) return u.error("Paste at least one HTTP or HTTPS URL.");
    const e = p.map(pe);
    if (e.some((d) => !d)) return u.error("One or more lines are not valid HTTP/HTTPS URLs.");
    if (p.length > 1 && g.trim()) return u.error("A custom filename can only be used for a single URL.");
    if (g.trim() && (/[\\/\x00-\x1f]/.test(g) || g.trim() === "." || g.trim() === "..")) return u.error("The custom filename cannot contain path separators or control characters.");
    B(!0);
    const s = N, a = e.map((d) => ({
      id: ge(),
      url: d,
      directory: k,
      foreground: s,
      // Only a name the user typed is sent; otherwise Wings uses the server's filename.
      filename: p.length === 1 && g.trim() || null,
      state: "queued",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: s ? "Waiting for Wings to finish" : "Waiting to submit"
    }));
    let i = [...a, ...m].slice(0, U);
    S(i);
    for (const d of a) {
      try {
        const h = await M(d), w = d.foreground ? "Downloaded by Wings" : "Accepted by Wings";
        i = i.map((F) => F.id === d.id ? { ...F, url: h.url, state: d.foreground ? "completed" : "submitted", message: [w, h.note].filter(Boolean).join(" · ") } : F);
      } catch (h) {
        i = i.map((w) => w.id === d.id ? { ...w, state: "failed", message: L(h) } : w);
      }
      S(i);
    }
    B(!1);
    const c = (d) => {
      var h;
      return (h = i.find((w) => w.id === d.id)) == null ? void 0 : h.state;
    }, R = a.filter((d) => c(d) === "completed").length, $ = a.filter((d) => c(d) === "submitted").length, I = a.length - R - $;
    R && u.success(`${R} file${R === 1 ? "" : "s"} downloaded.`), $ && u.success(`${$} request${$ === 1 ? "" : "s"} accepted by Wings.`), I && u.error(`${I} request${I === 1 ? "" : "s"} failed. See History to retry.`), q(""), H(""), await r.refresh();
  }), te = X("retry failed download", async (e) => {
    if (!o) return u.error("You need file.create and file.update permissions to pull files.");
    try {
      const s = await M(e), a = e.foreground === !0, i = a ? "Retry downloaded by Wings" : "Retry accepted by Wings";
      S(m.map((c) => c.id === e.id ? { ...c, url: s.url, state: a ? "completed" : "submitted", createdAt: (/* @__PURE__ */ new Date()).toISOString(), message: [i, s.note].filter(Boolean).join(" · ") } : c)), u.success(a ? "Downloaded by Wings." : "Retry accepted by Wings."), await r.refresh();
    } catch (s) {
      const a = L(s);
      S(m.map((i) => i.id === e.id ? { ...i, message: a } : i)), u.error(a);
    }
  }), C = () => {
    b || A(!1);
  };
  se(() => {
    if (!W) return;
    const e = (s) => {
      s.key === "Escape" && C();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [W, b]), ae(() => {
    if (!o) {
      T("inline");
      return;
    }
    const e = me();
    if (!e) {
      T("inline");
      return;
    }
    const s = be(e, O);
    return e.after(s), T("toolbar"), () => s.remove();
  }, [o, k]);
  const j = (e, s) => t("label", { style: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600 } }, e, s), oe = (e) => ({ completed: "#22c55e", submitted: "#84cc16", queued: "#60a5fa" })[e] || "#f59e0b", re = (e) => ({ completed: "Downloaded", submitted: "Accepted", queued: "Queued" })[e] || "Failed", ne = t(
    "div",
    { role: "presentation", onMouseDown: (e) => {
      e.target === e.currentTarget && C();
    }, style: { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.68)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } },
    t(
      "section",
      { role: "dialog", "aria-modal": "true", "aria-label": "Direct Downloader remote downloads", style: { width: "min(620px, 100%)", maxHeight: "min(85vh, 760px)", overflow: "auto", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", border: "1px solid var(--color-border, #374151)", borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,.45)", padding: 20 } },
      t("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 } }, t("div", null, t("div", { style: { fontSize: 18, fontWeight: 700 } }, "Direct Downloader"), t("div", { style: x }, `Download into ${k}`)), t("button", { type: "button", style: v, onClick: C, disabled: b, "aria-label": "Close" }, "✕")),
      t("div", { style: { display: "flex", gap: 8, borderBottom: "1px solid var(--color-border, #374151)", marginBottom: 16 } }, ...["download", "history"].map((e) => t("button", { key: e, type: "button", onClick: () => P(e), style: { ...v, border: 0, borderBottom: z === e ? "2px solid var(--color-primary, #3b82f6)" : "2px solid transparent", borderRadius: 0, background: "transparent" } }, e === "download" ? "New downloads" : `History (${m.length})`))),
      z === "download" ? t(
        "div",
        { style: { display: "grid", gap: 13 } },
        j("File URLs (one per line)", t("textarea", { value: D, onChange: (e) => q(e.target.value), rows: 6, placeholder: `https://example.com/mod.jar
https://example.com/config.zip`, style: { ...J, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, monospace" } })),
        p.length === 1 ? j("Custom filename (optional)", t("input", { value: g, onChange: (e) => H(e.target.value), placeholder: "Use the filename the server sends", style: J })) : null,
        t(
          "label",
          { style: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.4 } },
          t("input", { type: "checkbox", checked: N, onChange: (e) => V(e.target.checked), style: { marginTop: 3 } }),
          t("span", null, "Wait for each download to finish", t("div", { style: x }, "Shows the real result, but the Panel gives Wings about 15 seconds, so use it for small files. Turn it off to queue larger downloads in the background."))
        ),
        t("div", { style: x }, `${p.length} URL${p.length === 1 ? "" : "s"} · Destination: ${k}`),
        t("div", { style: { padding: 10, borderRadius: 6, background: "rgba(234,179,8,.09)", border: "1px solid rgba(234,179,8,.25)", fontSize: 12, lineHeight: 1.5 } }, "Security: only submit URLs from sources you trust. Wings fetches the URL from the node; do not use private/internal network addresses or untrusted redirects."),
        t("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, t("button", { type: "button", style: v, onClick: C, disabled: b }, "Cancel"), t("button", { type: "button", style: { ...v, background: "var(--color-primary, #2563eb)", borderColor: "var(--color-primary, #2563eb)", color: "#fff", opacity: b ? 0.65 : 1 }, onClick: ee, disabled: b || !o || !p.length }, b ? "Downloading…" : `Download ${p.length || ""}`))
      ) : t(
        "div",
        { style: { display: "grid", gap: 10 } },
        m.length === 0 ? t("p", { style: x }, "No download requests yet.") : null,
        ...m.map((e) => t(
          "div",
          { key: e.id, style: { padding: 11, border: "1px solid var(--color-border, #374151)", borderRadius: 7, display: "grid", gap: 6 } },
          t("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" } }, t("span", { style: { fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" } }, e.filename || ye(e.url) || e.url), t("span", { style: { fontSize: 11, color: oe(e.state), whiteSpace: "nowrap" } }, re(e.state))),
          t("div", { style: { ...x, overflowWrap: "anywhere" } }, e.url),
          t("div", { style: x }, `${e.directory} · ${new Date(e.createdAt).toLocaleString()} · ${e.message || ""}`),
          e.state === "failed" ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: v, onClick: () => te(e), disabled: !o }, "Retry")) : null
        )),
        m.length ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: v, onClick: () => {
          window.confirm("Clear Direct Downloader history for this server?") && S([]);
        } }, "Clear history")) : null
      ),
      t("div", { style: { ...x, marginTop: 16, borderTop: "1px solid var(--color-border, #374151)", paddingTop: 10 } }, "“Downloaded” means Wings reported the file was saved. “Accepted” means Wings queued the request and did not confirm the result.")
    )
  );
  return t(
    ie,
    null,
    Q === "inline" ? t(
      "div",
      { style: { display: "inline-flex", alignItems: "center", gap: 8 } },
      t("button", { type: "button", style: v, disabled: !o, title: o ? "Download remote files directly into this server" : "Requires file.create and file.update permissions", onClick: O }, "↓ From URL")
    ) : null,
    W ? de(ne, document.body) : null
  );
}
const Se = ce({
  setup({ slots: r }) {
    r.register("server.files.toolbar", he);
  }
});
export {
  Se as default
};
