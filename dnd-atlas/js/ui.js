/*
 * ui.js — общие DOM-помощники: экранирование, уведомления, диалоги, аватары, иконки.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function el(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  // --- Уведомления --------------------------------------------------------
  let toastTimer = null;
  function toast(message, kind) {
    const root = document.getElementById("toasts");
    if (!root) return;
    const node = el(`<div class="toast toast-${kind || "info"}">${esc(message)}</div>`);
    root.appendChild(node);
    requestAnimationFrame(() => node.classList.add("show"));
    clearTimeout(toastTimer);
    setTimeout(() => {
      node.classList.remove("show");
      setTimeout(() => node.remove(), 300);
    }, 3200);
  }

  // --- Модальные окна -----------------------------------------------------
  function openModal(opts) {
    const root = document.getElementById("modal-root");
    if (!root) return null;
    const { title, body, footer, wide, onClose } = opts || {};
    root.innerHTML = "";
    const wrap = el(`<div class="modal-backdrop">
      <div class="modal ${wide ? "modal-wide" : ""}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h2>${esc(title || "")}</h2>
          <button class="icon-btn modal-close" aria-label="Закрыть">×</button>
        </div>
        <div class="modal-body">${body || ""}</div>
        <div class="modal-foot">${footer || ""}</div>
      </div>
    </div>`);
    root.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => {
      wrap.classList.remove("show");
      setTimeout(() => { if (root.contains(wrap)) root.innerHTML = ""; if (onClose) onClose(); }, 200);
    };
    wrap.querySelector(".modal-close").addEventListener("click", close);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    const onKey = (e) => { if (e.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } };
    document.addEventListener("keydown", onKey);
    return { root: wrap, close, body: wrap.querySelector(".modal-body"), foot: wrap.querySelector(".modal-foot") };
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  function confirmDialog(title, text, confirmLabel) {
    return new Promise((resolve) => {
      const m = openModal({
        title,
        body: `<p class="modal-text">${esc(text)}</p>`,
        footer: `<button class="btn btn-ghost" data-role="cancel">Отмена</button>
                 <button class="btn btn-danger" data-role="ok">${esc(confirmLabel || "Удалить")}</button>`,
      });
      m.foot.querySelector('[data-role="cancel"]').addEventListener("click", () => { m.close(); resolve(false); });
      m.foot.querySelector('[data-role="ok"]').addEventListener("click", () => { m.close(); resolve(true); });
    });
  }

  // --- Переключатели режимов ---------------------------------------------
  function setMode(mode) {
    document.body.dataset.mode = mode;
  }

  // --- Аватар -------------------------------------------------------------
  function initials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function hashHue(str) {
    let h = 0;
    for (let i = 0; i < String(str).length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h % 360;
  }

  function avatarHtml(doc, cls) {
    const c = cls || "avatar";
    const name = (doc && doc.name) || "";
    const src = doc && doc.avatar;
    if (src) {
      return `<div class="${c}"><img src="${esc(src)}" alt="${esc(name)}" loading="lazy" onerror="this.parentNode.classList.add('avatar-fallback');this.remove()"></div>`;
    }
    const hue = hashHue(name || "hero");
    return `<div class="${c} avatar-fallback" style="--hue:${hue}"><span>${esc(initials(name))}</span></div>`;
  }

  // --- Иконки (inline SVG) ------------------------------------------------
  const paths = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    book: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4Z"/><path d="M4 16a4 4 0 0 1 4-4h12"/>',
    sword: '<path d="m14 4 6 6-9 9-3 1 1-3 9-9Z"/><path d="m3 21 4-4"/>',
    shield: '<path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6Z"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="7" rx="1"/><path d="M8 16h8v5H8z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    key: '<circle cx="8" cy="8" r="4"/><path d="m11 11 8 8M17 19l2-2M15 17l2-2"/>',
  };

  function icon(name, size) {
    const p = paths[name] || "";
    return `<svg class="ico" width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  }

  // Свежий корень представления: старые обработчики умирают вместе с элементом.
  function fresh(root) {
    const host = root || document.getElementById("view");
    if (!host) return null;
    host.innerHTML = "";
    const child = document.createElement("div");
    child.className = "view-inner";
    host.appendChild(child);
    return child;
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
  }

  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  Codex.ui = { esc, el, toast, openModal, closeModal, confirmDialog, avatarHtml, initials, icon, fmtDate, plural, setMode, hashHue, fresh };
})();