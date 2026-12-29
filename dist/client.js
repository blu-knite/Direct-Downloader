import { useState as g, useMemo as le, useEffect as se, useLayoutEffect as ae, createElement as t, Fragment as ie } from "react";
import { createPortal as de } from "react-dom";
import { definePterodactylExtension as ce, useServerPermission as j, useExtensionAction as _, toast as u, httpErrorToHuman as G, http as ue } from "@pterodactyl/sdk";
const I = 100, fe = "direct-downloader:v1:", X = "openpull:v1:", L = (r) => `${fe}${r}`, x = { border: "1px solid var(--color-border, #374151)", borderRadius: 6, padding: "7px 11px", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", cursor: "pointer", fontSize: 13, fontWeight: 600 }, Y = { width: "100%", boxSizing: "border-box", padding: "9px 10px", borderRadius: 6, border: "1px solid var(--color-border, #374151)", background: "var(--color-input, #111827)", color: "var(--color-foreground, #f9fafb)", font: "inherit", fontSize: 13 }, S = { color: "var(--color-muted-foreground, #9ca3af)", fontSize: 12 };
function pe(r) {
  try {
    let n = localStorage.getItem(L(r));
    if (n === null) {
      const o = localStorage.getItem(`${X}${r}`);
      o !== null && (localStorage.setItem(L(r), o), localStorage.removeItem(`${X}${r}`), n = o);
    }
    const l = JSON.parse(n || "[]");
    return Array.isArray(l) ? l.filter((o) => o && typeof o == "object").slice(0, I).map((o) => o.state === "queued" ? { ...o, state: "failed", message: "Interrupted before the request was sent. Retry to submit it again." } : o) : [];
  } catch {
    return [];
  }
}
function J(r) {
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
  const n = j("file.create"), l = j("file.update"), o = n && l, f = r.server.attributes.uuid, C = r.directory || "/", [W, U] = g(!1), [A, H] = g("download"), [$, P] = g(""), [m, z] = g(""), [q, V] = g(!1), [b, K] = g(() => pe(f)), [h, N] = g(!1), [Q, D] = g("pending"), p = le(() => $.split(/\r?\n/).map((e) => e.trim()).filter(Boolean), [$]), k = (e) => {
    K(e);
    try {
      localStorage.setItem(L(f), JSON.stringify(e.slice(0, I)));
    } catch {
      u.error("Could not save Direct Downloader history in this browser.");
    }
  }, Z = (e) => ue.post(`/api/client/servers/${encodeURIComponent(f)}/files/pull`, {
    url: e.url,
    directory: e.directory,
    ...e.filename ? { filename: e.filename } : {},
    use_header: !0,
    foreground: e.foreground === !0
  }), O = () => {
    U(!0), H("download");
  }, B = async (e) => {
    var i;
    let s = e.url, a = null;
    try {
      const d = await fetch(e.url, { method: "GET", redirect: "follow", credentials: "omit", cache: "no-store" });
      try {
        await ((i = d.body) == null ? void 0 : i.cancel());
      } catch {
      }
      if (d.redirected && d.url && d.url !== e.url) {
        const y = J(d.url);
        if (!y) throw new Error("The link redirects to an address that is not allowed. Only HTTP/HTTPS addresses without credentials can be used.");
        s = y, a = `Redirect resolved to ${y}`;
      }
    } catch (d) {
      if (d instanceof Error && d.message.startsWith("The link redirects")) throw d;
      a = "Could not check redirects in this browser, so the link was sent as given.";
    }
    return await Z({ ...e, url: s }), { url: s, note: a };
  }, ee = _("pull remote files", async () => {
    if (!o) return u.error("You need file.create and file.update permissions to pull files.");
    if (!p.length) return u.error("Paste at least one HTTP or HTTPS URL.");
    const e = p.map(J);
    if (e.some((c) => !c)) return u.error("One or more lines are not valid HTTP/HTTPS URLs.");
    if (p.length > 1 && m.trim()) return u.error("A custom filename can only be used for a single URL.");
    if (m.trim() && (/[\\/\x00-\x1f]/.test(m) || m.trim() === "." || m.trim() === "..")) return u.error("The custom filename cannot contain path separators or control characters.");
    N(!0);
    const s = q, a = e.map((c) => ({
      id: ge(),
      url: c,
      directory: C,
      foreground: s,
      // Only a name the user typed is sent; otherwise Wings uses the server's filename.
      filename: p.length === 1 && m.trim() || null,
      state: "queued",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: s ? "Waiting for Wings to finish" : "Waiting to submit"
    }));
    let i = [...a, ...b].slice(0, I);
    k(i);
    for (const c of a) {
      try {
        const w = await B(c), v = c.foreground ? "Downloaded by Wings" : "Accepted by Wings";
        i = i.map((F) => F.id === c.id ? { ...F, url: w.url, state: c.foreground ? "completed" : "submitted", message: [v, w.note].filter(Boolean).join(" · ") } : F);
      } catch (w) {
        i = i.map((v) => v.id === c.id ? { ...v, state: "failed", message: G(w) } : v);
      }
      k(i);
    }
    N(!1);
    const d = (c) => {
      var w;
      return (w = i.find((v) => v.id === c.id)) == null ? void 0 : w.state;
    }, y = a.filter((c) => d(c) === "completed").length, T = a.filter((c) => d(c) === "submitted").length, E = a.length - y - T;
    y && u.success(`${y} file${y === 1 ? "" : "s"} downloaded.`), T && u.success(`${T} request${T === 1 ? "" : "s"} accepted by Wings.`), E && u.error(`${E} request${E === 1 ? "" : "s"} failed. See History to retry.`), P(""), z(""), await r.refresh();
  }), te = _("retry failed download", async (e) => {
    if (!o) return u.error("You need file.create and file.update permissions to pull files.");
    try {
      const s = await B(e), a = e.foreground === !0, i = a ? "Retry downloaded by Wings" : "Retry accepted by Wings";
      k(b.map((d) => d.id === e.id ? { ...d, url: s.url, state: a ? "completed" : "submitted", createdAt: (/* @__PURE__ */ new Date()).toISOString(), message: [i, s.note].filter(Boolean).join(" · ") } : d)), u.success(a ? "Downloaded by Wings." : "Retry accepted by Wings."), await r.refresh();
    } catch (s) {
      const a = G(s);
      k(b.map((i) => i.id === e.id ? { ...i, message: a } : i)), u.error(a);
    }
  }), R = () => {
    h || U(!1);
  };
  se(() => {
    if (!W) return;
    const e = (s) => {
      s.key === "Escape" && R();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [W, h]), ae(() => {
    if (!o) {
      D("inline");
      return;
    }
    const e = me();
    if (!e) {
      D("inline");
      return;
    }
    const s = be(e, O);
    return e.after(s), D("toolbar"), () => s.remove();
  }, [o, C]);
  const M = (e, s) => t("label", { style: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600 } }, e, s), oe = (e) => ({ completed: "#22c55e", submitted: "#84cc16", queued: "#60a5fa" })[e] || "#f59e0b", re = (e) => ({ completed: "Downloaded", submitted: "Accepted", queued: "Queued" })[e] || "Failed", ne = t(
    "div",
    { role: "presentation", onMouseDown: (e) => {
      e.target === e.currentTarget && R();
    }, style: { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.68)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } },
    t(
      "section",
      { role: "dialog", "aria-modal": "true", "aria-label": "Direct Downloader remote downloads", style: { width: "min(620px, 100%)", maxHeight: "min(85vh, 760px)", overflow: "auto", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", border: "1px solid var(--color-border, #374151)", borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,.45)", padding: 20 } },
      t("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 } }, t("div", null, t("div", { style: { fontSize: 18, fontWeight: 700 } }, "Direct Downloader"), t("div", { style: S }, `Download into ${C}`)), t("button", { type: "button", style: x, onClick: R, disabled: h, "aria-label": "Close" }, "✕")),
      t("div", { style: { display: "flex", gap: 8, borderBottom: "1px solid var(--color-border, #374151)", marginBottom: 16 } }, ...["download", "history"].map((e) => t("button", { key: e, type: "button", onClick: () => H(e), style: { ...x, border: 0, borderBottom: A === e ? "2px solid var(--color-primary, #3b82f6)" : "2px solid transparent", borderRadius: 0, background: "transparent" } }, e === "download" ? "New downloads" : `History (${b.length})`))),
      A === "download" ? t(
        "div",
        { style: { display: "grid", gap: 13 } },
        M("File URLs (one per line)", t("textarea", { value: $, onChange: (e) => P(e.target.value), rows: 6, placeholder: `https://example.com/mod.jar
https://example.com/config.zip`, style: { ...Y, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, monospace" } })),
        p.length === 1 ? M("Custom filename (optional)", t("input", { value: m, onChange: (e) => z(e.target.value), placeholder: "Use the filename the server sends", style: Y })) : null,
        t(
          "label",
          { style: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.4 } },
          t("input", { type: "checkbox", checked: q, onChange: (e) => V(e.target.checked), style: { marginTop: 3 } }),
          t("span", null, "Wait for each download to finish", t("div", { style: S }, "Shows the real result, but the Panel gives Wings about 15 seconds, so use it for small files. Turn it off to queue larger downloads in the background."))
        ),
        t("div", { style: S }, `${p.length} URL${p.length === 1 ? "" : "s"} · Destination: ${C}`),
        t("div", { style: { padding: 10, borderRadius: 6, background: "rgba(234,179,8,.09)", border: "1px solid rgba(234,179,8,.25)", fontSize: 12, lineHeight: 1.5 } }, "Security: only submit URLs from sources you trust. Wings fetches the URL from the node; do not use private/internal network addresses or untrusted redirects."),
        t("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, t("button", { type: "button", style: x, onClick: R, disabled: h }, "Cancel"), t("button", { type: "button", style: { ...x, background: "var(--color-primary, #2563eb)", borderColor: "var(--color-primary, #2563eb)", color: "#fff", opacity: h ? 0.65 : 1 }, onClick: ee, disabled: h || !o || !p.length }, h ? "Downloading…" : `Download ${p.length || ""}`))
      ) : t(
        "div",
        { style: { display: "grid", gap: 10 } },
        b.length === 0 ? t("p", { style: S }, "No download requests yet.") : null,
        ...b.map((e) => t(
          "div",
          { key: e.id, style: { padding: 11, border: "1px solid var(--color-border, #374151)", borderRadius: 7, display: "grid", gap: 6 } },
          t("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" } }, t("span", { style: { fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" } }, e.filename || ye(e.url) || e.url), t("span", { style: { fontSize: 11, color: oe(e.state), whiteSpace: "nowrap" } }, re(e.state))),
          t("div", { style: { ...S, overflowWrap: "anywhere" } }, e.url),
          t("div", { style: S }, `${e.directory} · ${new Date(e.createdAt).toLocaleString()} · ${e.message || ""}`),
          e.state === "failed" ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: x, onClick: () => te(e), disabled: !o }, "Retry")) : null
        )),
        b.length ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: x, onClick: () => {
          window.confirm("Clear Direct Downloader history for this server?") && k([]);
        } }, "Clear history")) : null
      ),
      t("div", { style: { ...S, marginTop: 16, borderTop: "1px solid var(--color-border, #374151)", paddingTop: 10 } }, "“Downloaded” means Wings reported the file was saved. “Accepted” means Wings queued the request and did not confirm the result.")
    )
  );
  return t(
    ie,
    null,
    Q === "inline" ? t(
      "div",
      { style: { display: "inline-flex", alignItems: "center", gap: 8 } },
      t("button", { type: "button", style: x, disabled: !o, title: o ? "Download remote files directly into this server" : "Requires file.create and file.update permissions", onClick: O }, "↓ From URL")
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
