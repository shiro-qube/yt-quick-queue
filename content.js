(() => {
  "use strict";

  const CONFIG = {
    menuTimeoutMs: 1800,
    syncDebounceMs: 180,
    storageKeyWatchLater: "yt_qq_watch_later_ids_v1",
    storageKeyQueue: "yt_qq_queue_ids_v1"
  };

  const VIDEO_CARD_SELECTORS = [
    "yt-lockup-view-model",
    "ytm-shorts-lockup-view-model",
    "ytm-shorts-lockup-view-model-v2",
    "ytd-rich-item-renderer",
    "ytd-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-grid-video-renderer",
    "ytd-playlist-video-renderer",
    "ytd-playlist-panel-video-renderer"
  ].join(",");

  const THUMBNAIL_HOST_SELECTORS = [
    ".yt-lockup-view-model__content-image",
    "yt-thumbnail-view-model",
    ".shortsLockupViewModelHostThumbnailParentContainer",
    "ytd-thumbnail",
    "a#thumbnail"
  ];

  const MENU_BUTTON_SELECTORS = [
    "div.yt-lockup-metadata-view-model__menu-button button-view-model button",
    "div.ytLockupMetadataViewModelMenuButton button-view-model button",
    ".yt-lockup-metadata-view-model__menu-button button",
    ".ytLockupMetadataViewModelMenuButton button",
    ".yt-lockup-metadata-view-model-wiz__menu-button button",
    ".shortsLockupViewModelHostOutsideMetadataMenu button",
    '[class*="MenuButton" i] button',
    '[class*="menu-button"] button',
    "ytd-menu-renderer yt-icon-button#button button",
    "ytd-menu-renderer button#button",
    "ytd-menu-renderer button"
  ];

  const POPUP_MENU_ITEM_SELECTORS = [
    "ytd-popup-container yt-list-item-view-model",
    "ytd-popup-container ytd-menu-service-item-renderer",
    "ytd-popup-container tp-yt-paper-item",
    'ytd-popup-container [role="menuitem"]',
    "yt-contextual-sheet-layout yt-list-item-view-model",
    'yt-contextual-sheet-layout [role="menuitem"]',
    "tp-yt-iron-dropdown yt-list-item-view-model",
    "tp-yt-iron-dropdown ytd-menu-service-item-renderer",
    'tp-yt-iron-dropdown [role="menuitem"]'
  ].join(",");

  const KEYWORDS = {
    queue: [
      "キューに追加",
      "add to queue",
      "현재 재생목록에 추가",
      "添加到队列",
      "新增至待播清單",
      "añadir a la cola",
      "agregar a la fila",
      "ajouter à la file d'attente",
      "zur warteschlange hinzufügen",
      "adicionar à fila",
      "добавить в очередь",
      "aggiungi alla coda",
      "tambahkan ke antrean",
      "thêm vào danh sách chờ",
      "เพิ่มลงในคิว"
    ],
    watchLater: [
      "後で見る",
      "watch later",
      "나중에 볼 동영상",
      "稍后再看",
      "稍後觀看",
      "ver más tarde",
      "regarder plus tard",
      "später ansehen",
      "assistir mais tarde",
      "смотреть позже",
      "guarda più tardi",
      "tonton nanti",
      "xem sau",
      "ดูภายหลัง"
    ],
    removeHints: [
      "削除",
      "remove",
      "eliminar",
      "quitar",
      "supprimer",
      "entfernen",
      "remover",
      "удалить",
      "rimuovi",
      "hapus",
      "xóa",
      "ลบ",
      "삭제",
      "删除",
      "刪除"
    ]
  };

  let isRunning = false;
  let lastHandledTimestamp = 0;
  let suppressNextAltKeyup = false;

  // 状態管理用
  let watchLaterIds = loadIdSet(localStorage, CONFIG.storageKeyWatchLater);
  let queueIds = loadIdSet(sessionStorage, CONFIG.storageKeyQueue);
  let previousWlPageIds = new Set();
  let syncTimer = null;

  // --- ストレージ管理 ---

  function loadIdSet(storage, key) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveIdSet(storage, key, set) {
    try {
      storage.setItem(key, JSON.stringify(Array.from(set)));
    } catch {
      // ストレージ制限時はメモリ上のみ維持
    }
  }

  function saveWatchLaterIds() {
    saveIdSet(localStorage, CONFIG.storageKeyWatchLater, watchLaterIds);
  }

  function saveQueueIds() {
    saveIdSet(sessionStorage, CONFIG.storageKeyQueue, queueIds);
  }

  function setWatchLaterState(videoId, isSaved) {
    if (!videoId) return false;
    const had = watchLaterIds.has(videoId);
    if (isSaved && !had) {
      watchLaterIds.add(videoId);
      saveWatchLaterIds();
      return true;
    }
    if (!isSaved && had) {
      watchLaterIds.delete(videoId);
      saveWatchLaterIds();
      return true;
    }
    return false;
  }

  function addQueueId(videoId) {
    if (!videoId) return;
    if (!queueIds.has(videoId)) {
      queueIds.add(videoId);
      saveQueueIds();
    }
  }

  function clearQueueIds() {
    if (queueIds.size > 0) {
      queueIds.clear();
      saveQueueIds();
      scheduleSync(50);
    }
  }

  // 別タブでの「後で見る」変更をリアルタイム同期
  window.addEventListener("storage", (e) => {
    if (e.key === CONFIG.storageKeyWatchLater) {
      watchLaterIds = loadIdSet(localStorage, CONFIG.storageKeyWatchLater);
      scheduleSync();
    }
  });

  // ミニプレイヤーを閉じたとき / キューをクリアしたときの検知
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      const btn = target.closest("button");
      if (!btn) return;

      // ミニプレイヤーの閉じるボタン
      if (btn.closest("ytd-miniplayer")) {
        const label = (btn.getAttribute("aria-label") || "").toLowerCase();
        if (
          btn.classList.contains("ytp-miniplayer-close-button") ||
          label.includes("close") ||
          label.includes("閉じる")
        ) {
          clearQueueIds();
          return;
        }
      }

      // キューパネルの「クリア」ボタン
      if (btn.closest("ytd-playlist-panel-renderer")) {
        const text = `${btn.textContent || ""} ${btn.getAttribute("aria-label") || ""}`.toLowerCase();
        if (text.includes("clear") || text.includes("クリア")) {
          clearQueueIds();
        }
      }
    },
    true
  );

  // --- ショートカット操作ハンドラ ---

  window.addEventListener(
    "mousedown",
    (e) => {
      if (e.button !== 2) return;

      const isQueue = (e.shiftKey || e.ctrlKey) && !e.altKey;
      const isWatchLater = e.altKey && !e.shiftKey && !e.ctrlKey;

      if (!isQueue && !isWatchLater) return;

      const card = findVideoCard(e.target, e.clientX, e.clientY);
      if (!card) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      lastHandledTimestamp = Date.now();

      if (e.altKey) {
        suppressNextAltKeyup = true;
      }

      executeQuickAction(
        card,
        isQueue ? "queue" : "watchLater",
        e.clientX,
        e.clientY
      );
    },
    true
  );

  window.addEventListener(
    "contextmenu",
    (e) => {
      const isShortcut =
        (e.shiftKey || e.ctrlKey || e.altKey) &&
        findVideoCard(e.target, e.clientX, e.clientY);
      if (isShortcut || Date.now() - lastHandledTimestamp < 800) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener(
    "keyup",
    (e) => {
      if (e.key === "Alt" && suppressNextAltKeyup) {
        suppressNextAltKeyup = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  function findVideoCard(target, clientX, clientY) {
    if (target instanceof Element) {
      const direct = target.closest(VIDEO_CARD_SELECTORS);
      if (direct) return direct;
    }

    if (typeof clientX === "number" && typeof clientY === "number") {
      const elementsUnderCursor = document.elementsFromPoint(clientX, clientY);
      for (const el of elementsUnderCursor) {
        const card = el.closest(VIDEO_CARD_SELECTORS);
        if (card) return card;
      }
      for (const el of elementsUnderCursor) {
        const link = el.closest('a[href*="/watch?v="], a[href*="/shorts/"]');
        if (link) {
          const fallbackCard = link.closest(
            'yt-lockup-view-model, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, [class*="lockup-view-model"], ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer'
          );
          if (fallbackCard) return fallbackCard;
        }
      }
    }

    return null;
  }

  function extractVideoId(root) {
    if (!root) return null;

    // 要素自体の video-id 属性やリンクも確認
    const directAttrId = root.getAttribute?.("video-id");
    if (directAttrId && /^[a-zA-Z0-9_-]{11}$/.test(directAttrId)) {
      return directAttrId;
    }

    const links = root.querySelectorAll('a[href*="/watch?"], a[href*="/shorts/"]');
    for (const link of links) {
      const href = link.getAttribute("href");
      if (!href) continue;
      const match = href.match(/(?:\/watch\?(?:.*&)?v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      if (match) return match[1];
    }
    return null;
  }

  function simulateClick(el) {
    const target =
      el.querySelector(
        'button, [role="menuitem"], .yt-list-item-view-model__container'
      ) || el;
    const opts = { bubbles: true, cancelable: true, view: window };

    target.dispatchEvent(new PointerEvent("pointerdown", opts));
    target.dispatchEvent(new MouseEvent("mousedown", opts));
    target.dispatchEvent(new PointerEvent("pointerup", opts));
    target.dispatchEvent(new MouseEvent("mouseup", opts));
    target.click();
  }

  async function executeQuickAction(card, actionType, clientX, clientY) {
    if (isRunning) return;
    isRunning = true;

    const videoId = extractVideoId(card);
    document.documentElement.classList.add("yt-qq-hide-menu");

    try {
      card.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      card.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

      const menuBtn = await waitForMenuButton(card, 500);
      if (!menuBtn) {
        showToast(getMsg("actionFailed", "Option not available"), clientX, clientY, true);
        return;
      }

      document.querySelectorAll(POPUP_MENU_ITEM_SELECTORS).forEach((el) => {
        const dropdown = el.closest("tp-yt-iron-dropdown");
        if (
          dropdown &&
          (dropdown.style.display === "none" ||
            dropdown.getAttribute("aria-hidden") === "true")
        ) {
          el.dataset.ytQqStale = "1";
        }
      });

      simulateClick(menuBtn);

      const targetItem = await waitForTargetMenuItem(actionType, CONFIG.menuTimeoutMs);
      if (targetItem) {
        const isRemovingWl =
          actionType === "watchLater" && isRemoveWatchLaterMenuItem(targetItem);

        simulateClick(targetItem);

        if (actionType === "queue") {
          addQueueId(videoId);
          showToast(
            `✓ ${getMsg("addedToQueue", "Added to queue")}`,
            clientX,
            clientY,
            false
          );
        } else {
          setWatchLaterState(videoId, !isRemovingWl);
          const msg = isRemovingWl
            ? getMsg("removedFromWatchLater", "Removed from Watch Later")
            : getMsg("addedToWatchLater", "Saved to Watch Later");
          showToast(`✓ ${msg}`, clientX, clientY, false);
        }

        scheduleSync(60);
      } else {
        closeOpenMenu();
        showToast(getMsg("actionFailed", "Option not available"), clientX, clientY, true);
      }
    } catch (err) {
      closeOpenMenu();
      console.error("[YT Quick Queue] Error:", err);
    } finally {
      setTimeout(() => {
        document.documentElement.classList.remove("yt-qq-hide-menu");
        document
          .querySelectorAll("[data-yt-qq-stale]")
          .forEach((el) => delete el.dataset.ytQqStale);
        isRunning = false;
      }, 200);
    }
  }

  function isRemoveWatchLaterMenuItem(item) {
    const data = item.data || item.__data?.data;
    const actions = data?.serviceEndpoint?.playlistEditEndpoint?.actions;
    if (Array.isArray(actions)) {
      const hasRemove = actions.some((a) =>
        String(a?.action || "").includes("REMOVE")
      );
      if (hasRemove) return true;
    }

    const combinedText = `${item.textContent || ""} ${item.getAttribute("aria-label") || ""}`.toLowerCase();
    return KEYWORDS.removeHints.some((hint) => combinedText.includes(hint));
  }

  function getMsg(key, fallback) {
    try {
      return chrome.i18n.getMessage(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function findMenuButton(card) {
    for (const selector of MENU_BUTTON_SELECTORS) {
      const btn = card.querySelector(selector);
      if (btn) return btn;
    }
    const buttons = card.querySelectorAll("button");
    for (const btn of buttons) {
      if (btn.closest('[class*="menu" i], ytd-menu-renderer')) {
        return btn;
      }
    }
    return null;
  }

  function waitForMenuButton(card, timeoutMs) {
    return new Promise((resolve) => {
      const existing = findMenuButton(card);
      if (existing) return resolve(existing);

      const start = Date.now();
      const timer = setInterval(() => {
        const btn = findMenuButton(card);
        if (btn) {
          clearInterval(timer);
          resolve(btn);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          resolve(null);
        }
      }, 40);
    });
  }

  function waitForTargetMenuItem(actionType, timeoutMs) {
    return new Promise((resolve) => {
      const start = Date.now();

      const check = () => {
        const items = document.querySelectorAll(POPUP_MENU_ITEM_SELECTORS);
        for (const item of items) {
          if (item.closest("ytd-guide-renderer, ytd-mini-guide-renderer, #guide")) {
            continue;
          }
          if (
            item.closest('a[href*="/playlist?list=WL"]') ||
            item.querySelector('a[href*="/playlist?list=WL"]')
          ) {
            continue;
          }

          const dropdown = item.closest("tp-yt-iron-dropdown");
          if (
            dropdown &&
            (dropdown.style.display === "none" ||
              dropdown.getAttribute("aria-hidden") === "true")
          ) {
            continue;
          }

          const rect = item.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) {
            continue;
          }

          if (matchesAction(item, actionType)) {
            return item;
          }
        }
        return null;
      };

      const initial = check();
      if (initial) return resolve(initial);

      const timer = setInterval(() => {
        const found = check();
        if (found) {
          clearInterval(timer);
          resolve(found);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          resolve(null);
        }
      }, 40);
    });
  }

  function matchesAction(item, actionType) {
    const data = item.data || item.__data?.data;
    if (data) {
      const endpoint = data.serviceEndpoint || data.innertubeCommand || {};
      const iconType = data.icon?.iconType || "";

      if (actionType === "queue") {
        if (
          endpoint.addToQueueEndpoint ||
          iconType === "ADD_TO_QUEUE_TAIL" ||
          iconType === "QUEUE_PLAY_NEXT"
        ) {
          return true;
        }
      } else if (actionType === "watchLater") {
        if (
          endpoint.playlistEditEndpoint?.playlistId === "WL" ||
          iconType === "WATCH_LATER"
        ) {
          return true;
        }
      }
    }

    const paths = Array.from(item.querySelectorAll("svg path"))
      .map((p) => p.getAttribute("d") || "")
      .join(" ");

    if (paths) {
      if (actionType === "watchLater") {
        if (
          paths.includes("14.97 16.95") ||
          paths.includes("13.87V7h2v5.76") ||
          paths.includes("M12 2C6.5 2 2 6.5 2 12")
        ) {
          return true;
        }
      } else if (actionType === "queue") {
        if (
          paths.includes("M21 16h-7v-2h7v2") ||
          paths.includes("M4 10h12v2H4") ||
          paths.includes("M3 6h18v2H3")
        ) {
          return true;
        }
      }
    }

    const ariaLabels = Array.from(item.querySelectorAll("[aria-label]"))
      .map((el) => el.getAttribute("aria-label") || "")
      .join(" ");
    const combinedText = `${item.textContent || ""} ${item.getAttribute("aria-label") || ""} ${ariaLabels}`
      .trim()
      .toLowerCase();

    if (!combinedText) return false;

    const list = KEYWORDS[actionType] || [];
    return list.some((keyword) => combinedText.includes(keyword));
  }

  function closeOpenMenu() {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        keyCode: 27,
        bubbles: true
      })
    );
  }

  function showToast(message, x, y, isError) {
    const toast = document.createElement("div");
    toast.className = `yt-qq-toast ${isError ? "yt-qq-toast--error" : ""}`;
    toast.textContent = message;

    const posX = Math.min(Math.max(x + 12, 12), window.innerWidth - 220);
    const posY = Math.min(Math.max(y + 12, 12), window.innerHeight - 48);
    toast.style.left = `${posX}px`;
    toast.style.top = `${posY}px`;

    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add("yt-qq-toast--show");
    });

    setTimeout(() => {
      toast.classList.remove("yt-qq-toast--show");
      setTimeout(() => toast.remove(), 200);
    }, 1100);
  }

  // --- キュー＆後で見るの検知・バッジ表示処理 ---

  function isWatchLaterPlaylistPage() {
    if (location.pathname !== "/playlist") return false;
    return new URLSearchParams(location.search).get("list") === "WL";
  }

  function syncQueueFromDom() {
    const domQueueIds = new Set();
    let hasRenderedQueuePanel = false;

    const urlParams = new URLSearchParams(location.search);
    const isRegularPlaylist =
      urlParams.has("list") && urlParams.get("list") !== "WL";

    const panels = document.querySelectorAll(
      "ytd-miniplayer ytd-playlist-panel-renderer, ytd-watch-flexy ytd-playlist-panel-renderer"
    );

    for (const panel of panels) {
      if (panel.hasAttribute("hidden")) continue;

      const isMiniplayer = Boolean(panel.closest("ytd-miniplayer"));
      // 通常のプレイリスト再生ページでなければキューパネルとみなす
      if (!isMiniplayer && isRegularPlaylist) continue;

      const panelItems = panel.querySelectorAll("ytd-playlist-panel-video-renderer");
      if (panelItems.length > 0) {
        hasRenderedQueuePanel = true;
        for (const item of panelItems) {
          const id = extractVideoId(item);
          if (id) domQueueIds.add(id);
        }
      }
    }

    // ミニプレイヤー本体で再生中の動画IDも取得
    const miniplayer = document.querySelector("ytd-miniplayer");
    if (miniplayer && !miniplayer.hasAttribute("hidden")) {
      const activeMiniId = extractVideoId(miniplayer);
      if (activeMiniId) {
        domQueueIds.add(activeMiniId);
      }
    }

    let changed = false;

    // DOMで見つかったIDを追加
    for (const id of domQueueIds) {
      if (!queueIds.has(id)) {
        queueIds.add(id);
        changed = true;
      }
    }

    // キューパネルのリストが実際に展開・描画されているときだけ、リストから消えた動画を削除する
    // （パネルが折りたたまれているときは既存の記憶を消さない）
    if (hasRenderedQueuePanel && domQueueIds.size > 0) {
      for (const savedId of Array.from(queueIds)) {
        if (!domQueueIds.has(savedId)) {
          queueIds.delete(savedId);
          changed = true;
        }
      }
    }

    if (changed) {
      saveQueueIds();
    }

    return queueIds;
  }

  function syncWatchLaterFromDom() {
    let changed = false;

    // 1. 「後で見る」ページを開いているとき、画面内の動画IDを同期
    if (isWatchLaterPlaylistPage()) {
      const currentPageIds = new Set();
      const playlistItems = document.querySelectorAll(
        "ytd-browse ytd-playlist-video-renderer"
      );

      for (const item of playlistItems) {
        const id = extractVideoId(item);
        if (!id) continue;
        currentPageIds.add(id);
        if (!watchLaterIds.has(id)) {
          watchLaterIds.add(id);
          changed = true;
        }
      }

      // WLページ上で先ほどまで見えていたのにDOMから消えた動画（ユーザーが削除した動画）を反映
      if (previousWlPageIds.size > 0 && currentPageIds.size > 0) {
        for (const prevId of previousWlPageIds) {
          if (!currentPageIds.has(prevId) && watchLaterIds.has(prevId)) {
            watchLaterIds.delete(prevId);
            changed = true;
          }
        }
      }
      previousWlPageIds = currentPageIds;
    } else {
      previousWlPageIds.clear();
    }

    // 2. サムネイルホバー時の「後で見る」トグルボタン状態から自動同期
    const toggleButtons = document.querySelectorAll(
      "ytd-thumbnail-overlay-toggle-button-renderer"
    );
    for (const toggle of toggleButtons) {
      const card = toggle.closest(VIDEO_CARD_SELECTORS);
      if (!card) continue;
      const id = extractVideoId(card);
      if (!id) continue;

      const btn = toggle.querySelector("button, #button");
      const isToggled =
        toggle.hasAttribute("toggled") ||
        btn?.getAttribute("aria-pressed") === "true";

      if (isToggled && !watchLaterIds.has(id)) {
        watchLaterIds.add(id);
        changed = true;
      }
    }

    if (changed) {
      saveWatchLaterIds();
    }
  }

  function findBadgeHost(card) {
    for (const selector of THUMBNAIL_HOST_SELECTORS) {
      const host = card.querySelector(selector);
      if (host) return host;
    }
    return card;
  }

  function renderCardBadges(card, inQueue, inWatchLater) {
    const stateKey = `${inQueue ? 1 : 0}:${inWatchLater ? 1 : 0}`;
    if (card.dataset.ytQqBadgeState === stateKey) {
      if (!inQueue && !inWatchLater) return;
      if (card.querySelector(".yt-qq-badges")) return;
    }

    card.dataset.ytQqBadgeState = stateKey;

    const existing = card.querySelector(".yt-qq-badges");
    if (!inQueue && !inWatchLater) {
      if (existing) existing.remove();
      return;
    }

    const host = findBadgeHost(card);
    if (!host) return;

    if (getComputedStyle(host).position === "static") {
      host.classList.add("yt-qq-badge-host");
    }

    const container = existing || document.createElement("div");
    container.className = "yt-qq-badges";
    container.textContent = "";

    if (inQueue) {
      const badge = document.createElement("span");
      badge.className = "yt-qq-badge yt-qq-badge--queue";
      badge.textContent = getMsg("badgeQueue", "In Queue");
      container.appendChild(badge);
    }

    if (inWatchLater) {
      const badge = document.createElement("span");
      badge.className = "yt-qq-badge yt-qq-badge--wl";
      badge.textContent = getMsg("badgeWatchLater", "Watch Later");
      container.appendChild(badge);
    }

    if (!existing) {
      host.appendChild(container);
    }
  }

  function syncBadgesOnPage() {
    syncWatchLaterFromDom();
    const activeQueueIds = syncQueueFromDom();
    const onWlPage = isWatchLaterPlaylistPage();

    const cards = document.querySelectorAll(VIDEO_CARD_SELECTORS);
    for (const card of cards) {
      // キューパネル自体のリストアイテムにはバッジを出さない
      if (card.closest("ytd-playlist-panel-renderer")) {
        renderCardBadges(card, false, false);
        continue;
      }

      const videoId = extractVideoId(card);
      if (!videoId) {
        renderCardBadges(card, false, false);
        continue;
      }

      const inQueue = activeQueueIds.has(videoId);
      const inWatchLater = !onWlPage && watchLaterIds.has(videoId);

      renderCardBadges(card, inQueue, inWatchLater);
    }
  }

  function scheduleSync(delayMs = CONFIG.syncDebounceMs) {
    if (syncTimer) return;
    syncTimer = setTimeout(() => {
      syncTimer = null;
      syncBadgesOnPage();
    }, delayMs);
  }

  // DOM変更・属性変更・YouTube SPA遷移を監視
  const observer = new MutationObserver(() => {
    scheduleSync();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "active", "aria-hidden"]
  });

  window.addEventListener("yt-navigate-finish", () => {
    scheduleSync(100);
  });

  // 初回実行
  scheduleSync(100);
})();