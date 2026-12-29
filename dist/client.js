import { useState as y, useMemo as te, useEffect as oe, useLayoutEffect as re, createElement as t, Fragment as ne } from "react";
import { createPortal as le } from "react-dom";
import { definePterodactylExtension as se, useServerPermission as M, useExtensionAction as j, toast as d, http as ae } from "@pterodactyl/sdk";
const F = 100, ie = "direct-downloader:v1:", _ = "openpull:v1:", I = (r) => `${ie}${r}`, h = { border: "1px solid var(--color-border, #374151)", borderRadius: 6, padding: "7px 11px", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", cursor: "pointer", fontSize: 13, fontWeight: 600 }, V = { width: "100%", boxSizing: "border-box", padding: "9px 10px", borderRadius: 6, border: "1px solid var(--color-border, #374151)", background: "var(--color-input, #111827)", color: "var(--color-foreground, #f9fafb)", font: "inherit", fontSize: 13 }, w = { color: "var(--color-muted-foreground, #9ca3af)", fontSize: 12 };
function de(r) {
  try {
    let n = localStorage.getItem(I(r));
    if (n === null) {
      const o = localStorage.getItem(`${_}${r}`);
      o !== null && (localStorage.setItem(I(r), o), localStorage.removeItem(`${_}${r}`), n = o);
    }
    const l = JSON.parse(n || "[]");
    return Array.isArray(l) ? l.filter((o) => o && typeof o == "object").slice(0, F).map((o) => o.state === "queued" ? { ...o, state: "failed", message: "Interrupted before the request was sent. Retry to submit it again." } : o) : [];
  } catch {
    return [];
  }
}
function ce(r) {
  try {
    const n = new URL(r.trim());
    return (n.protocol === "https:" || n.protocol === "http:") && !n.username && !n.password ? n.toString() : null;
  } catch {
    return null;
  }
}
function ue(r) {
  try {
    const n = new URL(r).pathname.split("/").filter(Boolean).pop();
    if (!n) return null;
    const l = decodeURIComponent(n).replace(/[\\/\x00-\x1f]/g, "_").trim();
    return l && l !== "." && l !== ".." ? l : null;
  } catch {
    return null;
  }
}
function fe() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function pe() {
  const r = [...document.querySelectorAll("a, button")].filter((l) => l.textContent.trim() === "New file"), n = r.find((l) => !r.some((o) => o !== l && o.contains(l)));
  return !n || !n.parentElement || !n.parentElement.textContent.includes("New folder") ? null : n;
}
function ye(r, n) {
  const l = r.cloneNode(!0);
  l.removeAttribute("href"), l.setAttribute("data-direct-downloader", "from-url");
  const o = document.createTreeWalker(l, NodeFilter.SHOW_TEXT);
  for (let u = o.nextNode(); u; u = o.nextNode())
    if (u.nodeValue.trim() === "New file") {
      u.nodeValue = "From URL";
      break;
    }
  return l.addEventListener("click", (u) => {
    u.preventDefault(), n();
  }), l;
}
function ge({ data: r }) {
  const n = M("file.create"), l = M("file.update"), o = n && l, u = r.server.attributes.uuid, S = r.directory || "/", [$, L] = y(!1), [U, A] = y("download"), [D, E] = y(""), [g, q] = y(""), [z, X] = y(!0), [m, Y] = y(() => de(u)), [b, H] = y(!1), [G, W] = y("pending"), p = te(() => D.split(/\r?\n/).map((e) => e.trim()).filter(Boolean), [D]), v = (e) => {
    Y(e);
    try {
      localStorage.setItem(I(u), JSON.stringify(e.slice(0, F)));
    } catch {
      d.error("Could not save Direct Downloader history in this browser.");
    }
  }, N = (e) => ae.post(`/api/client/servers/${encodeURIComponent(u)}/files/pull`, {
    url: e.url,
    directory: e.directory,
    ...e.filename ? { filename: e.filename } : {},
    use_header: !0,
    foreground: e.foreground === !0
  }), P = () => {
    L(!0), A("download");
  }, J = j("pull remote files", async () => {
    if (!o) return d.error("You need file.create and file.update permissions to pull files.");
    if (!p.length) return d.error("Paste at least one HTTP or HTTPS URL.");
    const e = p.map(ce);
    if (e.some((a) => !a)) return d.error("One or more lines are not valid HTTP/HTTPS URLs.");
    if (p.length > 1 && g.trim()) return d.error("A custom filename can only be used for a single URL.");
    if (g.trim() && (/[\\/\x00-\x1f]/.test(g) || g.trim() === "." || g.trim() === "..")) return d.error("The custom filename cannot contain path separators or control characters.");
    H(!0);
    const s = z, i = e.map((a) => ({
      id: fe(),
      url: a,
      directory: S,
      foreground: s,
      // Only a name the user typed is sent; otherwise Wings uses the server's filename.
      filename: p.length === 1 && g.trim() || null,
      state: "queued",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: s ? "Waiting for Wings to finish" : "Waiting to submit"
    }));
    let c = [...i, ...m].slice(0, F);
    v(c);
    for (const a of i) {
      try {
        await N(a), c = c.map((f) => f.id === a.id ? { ...f, state: a.foreground ? "completed" : "submitted", message: a.foreground ? "Downloaded by Wings" : "Accepted by Wings" } : f);
      } catch (f) {
        c = c.map((x) => x.id === a.id ? { ...x, state: "failed", message: (f == null ? void 0 : f.message) || "Request failed" } : x);
      }
      v(c);
    }
    H(!1);
    const B = (a) => {
      var f;
      return (f = c.find((x) => x.id === a.id)) == null ? void 0 : f.state;
    }, C = i.filter((a) => B(a) === "completed").length, R = i.filter((a) => B(a) === "submitted").length, T = i.length - C - R;
    C && d.success(`${C} file${C === 1 ? "" : "s"} downloaded.`), R && d.success(`${R} request${R === 1 ? "" : "s"} accepted by Wings.`), T && d.error(`${T} request${T === 1 ? "" : "s"} failed. See History to retry.`), E(""), q(""), await r.refresh();
  }), K = j("retry failed download", async (e) => {
    if (!o) return d.error("You need file.create and file.update permissions to pull files.");
    try {
      await N(e);
      const s = e.foreground === !0;
      v(m.map((i) => i.id === e.id ? { ...i, state: s ? "completed" : "submitted", createdAt: (/* @__PURE__ */ new Date()).toISOString(), message: s ? "Retry downloaded by Wings" : "Retry accepted by Wings" } : i)), d.success(s ? "Downloaded by Wings." : "Retry accepted by Wings."), await r.refresh();
    } catch (s) {
      const i = (s == null ? void 0 : s.message) || "Request failed";
      v(m.map((c) => c.id === e.id ? { ...c, message: i } : c)), d.error(i);
    }
  }), k = () => {
    b || L(!1);
  };
  oe(() => {
    if (!$) return;
    const e = (s) => {
      s.key === "Escape" && k();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [$, b]), re(() => {
    if (!o) {
      W("inline");
      return;
    }
    const e = pe();
    if (!e) {
      W("inline");
      return;
    }
    const s = ye(e, P);
    return e.after(s), W("toolbar"), () => s.remove();
  }, [o, S]);
  const O = (e, s) => t("label", { style: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600 } }, e, s), Q = (e) => ({ completed: "#22c55e", submitted: "#84cc16", queued: "#60a5fa" })[e] || "#f59e0b", Z = (e) => ({ completed: "Downloaded", submitted: "Accepted", queued: "Queued" })[e] || "Failed", ee = t(
    "div",
    { role: "presentation", onMouseDown: (e) => {
      e.target === e.currentTarget && k();
    }, style: { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.68)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } },
    t(
      "section",
      { role: "dialog", "aria-modal": "true", "aria-label": "Direct Downloader remote downloads", style: { width: "min(620px, 100%)", maxHeight: "min(85vh, 760px)", overflow: "auto", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", border: "1px solid var(--color-border, #374151)", borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,.45)", padding: 20 } },
      t("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 } }, t("div", null, t("div", { style: { fontSize: 18, fontWeight: 700 } }, "Direct Downloader"), t("div", { style: w }, `Download into ${S}`)), t("button", { type: "button", style: h, onClick: k, disabled: b, "aria-label": "Close" }, "✕")),
      t("div", { style: { display: "flex", gap: 8, borderBottom: "1px solid var(--color-border, #374151)", marginBottom: 16 } }, ...["download", "history"].map((e) => t("button", { key: e, type: "button", onClick: () => A(e), style: { ...h, border: 0, borderBottom: U === e ? "2px solid var(--color-primary, #3b82f6)" : "2px solid transparent", borderRadius: 0, background: "transparent" } }, e === "download" ? "New downloads" : `History (${m.length})`))),
      U === "download" ? t(
        "div",
        { style: { display: "grid", gap: 13 } },
        O("File URLs (one per line)", t("textarea", { value: D, onChange: (e) => E(e.target.value), rows: 6, placeholder: `https://example.com/mod.jar
https://example.com/config.zip`, style: { ...V, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, monospace" } })),
        p.length === 1 ? O("Custom filename (optional)", t("input", { value: g, onChange: (e) => q(e.target.value), placeholder: "Use the filename the server sends", style: V })) : null,
        t(
          "label",
          { style: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.4 } },
          t("input", { type: "checkbox", checked: z, onChange: (e) => X(e.target.checked), style: { marginTop: 3 } }),
          t("span", null, "Wait for each download to finish", t("div", { style: w }, "Shows the real result. Very large files can take a while; turn this off to queue them in the background."))
        ),
        t("div", { style: w }, `${p.length} URL${p.length === 1 ? "" : "s"} · Destination: ${S}`),
        t("div", { style: { padding: 10, borderRadius: 6, background: "rgba(234,179,8,.09)", border: "1px solid rgba(234,179,8,.25)", fontSize: 12, lineHeight: 1.5 } }, "Security: only submit URLs from sources you trust. Wings fetches the URL from the node; do not use private/internal network addresses or untrusted redirects."),
        t("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, t("button", { type: "button", style: h, onClick: k, disabled: b }, "Cancel"), t("button", { type: "button", style: { ...h, background: "var(--color-primary, #2563eb)", borderColor: "var(--color-primary, #2563eb)", color: "#fff", opacity: b ? 0.65 : 1 }, onClick: J, disabled: b || !o || !p.length }, b ? "Downloading…" : `Download ${p.length || ""}`))
      ) : t(
        "div",
        { style: { display: "grid", gap: 10 } },
        m.length === 0 ? t("p", { style: w }, "No download requests yet.") : null,
        ...m.map((e) => t(
          "div",
          { key: e.id, style: { padding: 11, border: "1px solid var(--color-border, #374151)", borderRadius: 7, display: "grid", gap: 6 } },
          t("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" } }, t("span", { style: { fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" } }, e.filename || ue(e.url) || e.url), t("span", { style: { fontSize: 11, color: Q(e.state), whiteSpace: "nowrap" } }, Z(e.state))),
          t("div", { style: { ...w, overflowWrap: "anywhere" } }, e.url),
          t("div", { style: w }, `${e.directory} · ${new Date(e.createdAt).toLocaleString()} · ${e.message || ""}`),
          e.state === "failed" ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: h, onClick: () => K(e), disabled: !o }, "Retry")) : null
        )),
        m.length ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: h, onClick: () => {
          window.confirm("Clear Direct Downloader history for this server?") && v([]);
        } }, "Clear history")) : null
      ),
      t("div", { style: { ...w, marginTop: 16, borderTop: "1px solid var(--color-border, #374151)", paddingTop: 10 } }, "“Downloaded” means Wings reported the file was saved. “Accepted” means Wings queued the request and did not confirm the result.")
    )
  );
  return t(
    ne,
    null,
    G === "inline" ? t(
      "div",
      { style: { display: "inline-flex", alignItems: "center", gap: 8 } },
      t("button", { type: "button", style: h, disabled: !o, title: o ? "Download remote files directly into this server" : "Requires file.create and file.update permissions", onClick: P }, "↓ From URL")
    ) : null,
    $ ? le(ee, document.body) : null
  );
}
const we = se({
  setup({ slots: r }) {
    r.register("server.files.toolbar", ge);
  }
});
export {
  we as default
};
