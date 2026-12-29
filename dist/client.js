import { useState as b, useMemo as _, useEffect as G, createElement as t } from "react";
import { definePterodactylExtension as J, useServerPermission as H, useExtensionAction as P, toast as i, http as X } from "@pterodactyl/sdk";
const D = 100, K = "direct-downloader:v1:", j = "openpull:v1:", T = (o) => `${K}${o}`, m = { border: "1px solid var(--color-border, #374151)", borderRadius: 6, padding: "7px 11px", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", cursor: "pointer", fontSize: 13, fontWeight: 600 }, B = { width: "100%", boxSizing: "border-box", padding: "9px 10px", borderRadius: 6, border: "1px solid var(--color-border, #374151)", background: "var(--color-input, #111827)", color: "var(--color-foreground, #f9fafb)", font: "inherit", fontSize: 13 }, h = { color: "var(--color-muted-foreground, #9ca3af)", fontSize: 12 };
function Q(o) {
  try {
    let a = localStorage.getItem(T(o));
    if (a === null) {
      const r = localStorage.getItem(`${j}${o}`);
      r !== null && (localStorage.setItem(T(o), r), localStorage.removeItem(`${j}${o}`), a = r);
    }
    const u = JSON.parse(a || "[]");
    return Array.isArray(u) ? u.filter((r) => r && typeof r == "object").slice(0, D).map((r) => r.state === "queued" ? { ...r, state: "failed", message: "Interrupted before the request was sent. Retry to submit it again." } : r) : [];
  } catch {
    return [];
  }
}
function O(o) {
  try {
    const a = new URL(o.trim());
    return (a.protocol === "https:" || a.protocol === "http:") && !a.username && !a.password ? a.toString() : null;
  } catch {
    return null;
  }
}
function I(o) {
  try {
    const a = new URL(o).pathname.split("/").filter(Boolean).pop();
    if (!a) return null;
    const u = decodeURIComponent(a).replace(/[\\/\x00-\x1f]/g, "_").trim();
    return u && u !== "." && u !== ".." ? u : null;
  } catch {
    return null;
  }
}
function V() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function Z({ data: o }) {
  const a = H("file.create"), u = H("file.update"), r = a && u, S = o.server.attributes.uuid, R = o.directory || "/", [C, U] = b(!1), [L, z] = b("download"), [k, W] = b(""), [p, q] = b(""), [y, M] = b(() => Q(S)), [g, A] = b(!1), l = _(() => k.split(/\r?\n/).map((e) => e.trim()).filter(Boolean), [k]), v = (e) => {
    M(e);
    try {
      localStorage.setItem(T(S), JSON.stringify(e.slice(0, D)));
    } catch {
      i.error("Could not save Direct Downloader history in this browser.");
    }
  }, E = (e) => X.post(`/api/client/servers/${encodeURIComponent(S)}/files/pull`, { url: e.url, directory: e.directory, ...e.filename ? { filename: e.filename } : {} }), N = P("pull remote files", async () => {
    if (!r) return i.error("You need file.create and file.update permissions to pull files.");
    if (!l.length) return i.error("Paste at least one HTTP or HTTPS URL.");
    const e = l.map(O);
    if (e.some((c) => !c)) return i.error("One or more lines are not valid HTTP/HTTPS URLs.");
    if (l.length > 1 && p.trim()) return i.error("A custom filename can only be used for a single URL.");
    if (p.trim() && (/[\\/\x00-\x1f]/.test(p) || p.trim() === "." || p.trim() === "..")) return i.error("The custom filename cannot contain path separators or control characters.");
    A(!0);
    const n = e.map((c, s) => ({ id: V(), url: c, filename: l.length === 1 ? p.trim() || null : I(c), directory: R, state: "queued", createdAt: (/* @__PURE__ */ new Date()).toISOString(), message: "Waiting to submit" }));
    let d = [...n, ...y].slice(0, D);
    v(d);
    for (const c of n) {
      try {
        await E(c), d = d.map((s) => s.id === c.id ? { ...s, state: "submitted", message: "Accepted by Wings" } : s);
      } catch (s) {
        d = d.map((w) => w.id === c.id ? { ...w, state: "failed", message: (s == null ? void 0 : s.message) || "Request failed" } : w);
      }
      v(d);
    }
    A(!1);
    const f = n.filter((c) => {
      var s;
      return ((s = d.find((w) => w.id === c.id)) == null ? void 0 : s.state) === "submitted";
    }).length, $ = n.length - f;
    f && i.success(`${f} download request${f === 1 ? "" : "s"} accepted by Wings.`), $ && i.error(`${$} request${$ === 1 ? "" : "s"} failed. See History to retry.`), W(""), q(""), await o.refresh();
  }), Y = P("retry failed download", async (e) => {
    if (!r) return i.error("You need file.create and file.update permissions to pull files.");
    try {
      await E(e), v(y.map((n) => n.id === e.id ? { ...n, state: "submitted", createdAt: (/* @__PURE__ */ new Date()).toISOString(), message: "Retry accepted by Wings" } : n)), i.success("Retry accepted by Wings."), await o.refresh();
    } catch (n) {
      const d = (n == null ? void 0 : n.message) || "Request failed";
      v(y.map((f) => f.id === e.id ? { ...f, message: d } : f)), i.error(d);
    }
  }), x = () => {
    g || U(!1);
  };
  G(() => {
    if (!C) return;
    const e = (n) => {
      n.key === "Escape" && x();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [C, g]);
  const F = (e, n) => t("label", { style: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600 } }, e, n);
  return t(
    "div",
    { style: { display: "inline-flex", alignItems: "center", gap: 8 } },
    t("button", { type: "button", style: m, disabled: !r, title: r ? "Download remote files directly into this server" : "Requires file.create and file.update permissions", onClick: () => {
      U(!0), z("download");
    } }, "↓ From URL"),
    C ? t(
      "div",
      { role: "presentation", onMouseDown: (e) => {
        e.target === e.currentTarget && x();
      }, style: { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.68)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } },
      t(
        "section",
        { role: "dialog", "aria-modal": "true", "aria-label": "Direct Downloader remote downloads", style: { width: "min(620px, 100%)", maxHeight: "min(85vh, 760px)", overflow: "auto", background: "var(--color-card, #1f2937)", color: "var(--color-foreground, #f9fafb)", border: "1px solid var(--color-border, #374151)", borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,.45)", padding: 20 } },
        t("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 } }, t("div", null, t("div", { style: { fontSize: 18, fontWeight: 700 } }, "Direct Downloader"), t("div", { style: h }, `Download into ${R}`)), t("button", { type: "button", style: m, onClick: x, disabled: g, "aria-label": "Close" }, "✕")),
        t("div", { style: { display: "flex", gap: 8, borderBottom: "1px solid var(--color-border, #374151)", marginBottom: 16 } }, ...["download", "history"].map((e) => t("button", { key: e, type: "button", onClick: () => z(e), style: { ...m, border: 0, borderBottom: L === e ? "2px solid var(--color-primary, #3b82f6)" : "2px solid transparent", borderRadius: 0, background: "transparent" } }, e === "download" ? "New downloads" : `History (${y.length})`))),
        L === "download" ? t(
          "div",
          { style: { display: "grid", gap: 13 } },
          F("File URLs (one per line)", t("textarea", { value: k, onChange: (e) => W(e.target.value), rows: 6, placeholder: `https://example.com/mod.jar
https://example.com/config.zip`, style: { ...B, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, monospace" } })),
          l.length === 1 ? F("Custom filename (optional)", t("input", { value: p, onChange: (e) => q(e.target.value), placeholder: I(O(l[0]) || "") || "Use filename from URL", style: B })) : null,
          t("div", { style: h }, `${l.length} URL${l.length === 1 ? "" : "s"} · Destination: ${R}`),
          t("div", { style: { padding: 10, borderRadius: 6, background: "rgba(234,179,8,.09)", border: "1px solid rgba(234,179,8,.25)", fontSize: 12, lineHeight: 1.5 } }, "Security: only submit URLs from sources you trust. Wings fetches the URL from the node; do not use private/internal network addresses or untrusted redirects."),
          t("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, t("button", { type: "button", style: m, onClick: x, disabled: g }, "Cancel"), t("button", { type: "button", style: { ...m, background: "var(--color-primary, #2563eb)", borderColor: "var(--color-primary, #2563eb)", color: "#fff", opacity: g ? 0.65 : 1 }, onClick: N, disabled: g || !r || !l.length }, g ? "Submitting…" : `Download ${l.length || ""}`))
        ) : t(
          "div",
          { style: { display: "grid", gap: 10 } },
          y.length === 0 ? t("p", { style: h }, "No download requests yet.") : null,
          ...y.map((e) => t(
            "div",
            { key: e.id, style: { padding: 11, border: "1px solid var(--color-border, #374151)", borderRadius: 7, display: "grid", gap: 6 } },
            t("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" } }, t("span", { style: { fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" } }, e.filename || I(e.url) || e.url), t("span", { style: { fontSize: 11, color: e.state === "submitted" ? "#22c55e" : e.state === "queued" ? "#60a5fa" : "#f59e0b", whiteSpace: "nowrap" } }, e.state === "submitted" ? "Accepted" : e.state === "queued" ? "Queued" : "Failed")),
            t("div", { style: { ...h, overflowWrap: "anywhere" } }, e.url),
            t("div", { style: h }, `${e.directory} · ${new Date(e.createdAt).toLocaleString()} · ${e.message || ""}`),
            e.state === "failed" ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: m, onClick: () => Y(e), disabled: !r }, "Retry")) : null
          )),
          y.length ? t("div", { style: { display: "flex", justifyContent: "flex-end" } }, t("button", { type: "button", style: m, onClick: () => {
            window.confirm("Clear Direct Downloader history for this server?") && v([]);
          } }, "Clear history")) : null
        ),
        t("div", { style: { ...h, marginTop: 16, borderTop: "1px solid var(--color-border, #374151)", paddingTop: 10 } }, "Accepted means Wings accepted the request; it does not confirm that the remote transfer has finished.")
      )
    ) : null
  );
}
const oe = J({
  setup({ slots: o }) {
    o.register("server.files.toolbar", Z);
  }
});
export {
  oe as default
};
