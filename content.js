(() => {
  "use strict";

  const CONFIG = {
    menuTimeoutMs: 1800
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
    ]
  };

  let isRunning = false;
  let lastHandledTimestamp = 0;
  let suppressNextAltKeyup = false;
  let lastUserScrollInputTime = 0;

  const markUserScrollInput = () => {
    lastUserScrollInputTime = Date.now();
  };

  window.addEventListener("wheel", markUserScrollInput, {
    passive: true,
    capture: true
  });
  window.addEventListener("touchstart", markUserScrollInput, {
    passive: true,
    capture: true
  });
  window.addEventListener("touchmove", markUserScrollInput, {
    passive: true,
    capture: true
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(
          e.key
        )
      ) {
        markUserScrollInput();
      }
    },
    { passive: true, capture: true }
  );

  window.addEventListener("yt-navigate-start", () => {
    document.documentElement.classList.remove("yt-qq-hide-menu");
    isRunning = false;
  });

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

  function createScrollGuard() {
    const lockedX = window.scrollX;
    const lockedY = window.scrollY;
    let active = true;

    const restoreScrollIfUnintended = () => {
      if (!active) return;
      if (Date.now() - lastUserScrollInputTime < 200) return;

      if (window.scrollX !== lockedX || window.scrollY !== lockedY) {
        window.scrollTo({
          left: lockedX,
          top: lockedY,
          behavior: "instant"
        });
      }
    };

    window.addEventListener("scroll", restoreScrollIfUnintended, {
      passive: true,
      capture: true
    });

    return {
      restoreNow: restoreScrollIfUnintended,
      release() {
        active = false;
        window.removeEventListener("scroll", restoreScrollIfUnintended, true);
      }
    };
  }

  function clearCardSelection(card, menuBtn, hadSelectionBefore) {
    if (menuBtn instanceof HTMLElement && document.activeElement === menuBtn) {
      menuBtn.blur();
    }
    if (
      document.activeElement instanceof HTMLElement &&
      card.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }

    const bubbleOpts = { bubbles: true, cancelable: true, view: window };
    const nonBubbleOpts = { bubbles: false, cancelable: true, view: window };

    if (menuBtn instanceof Element) {
      menuBtn.dispatchEvent(new MouseEvent("mouseout", bubbleOpts));
      menuBtn.dispatchEvent(new MouseEvent("mouseleave", nonBubbleOpts));
    }
    card.dispatchEvent(new MouseEvent("mouseout", bubbleOpts));
    card.dispatchEvent(new MouseEvent("mouseleave", nonBubbleOpts));

    if (!hadSelectionBefore) {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) {
        selection.removeAllRanges();
      }
    }
  }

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

    const scrollGuard = createScrollGuard();
    const initialSelection = window.getSelection();
    const hadSelectionBefore = Boolean(
      initialSelection && !initialSelection.isCollapsed
    );
    let menuBtn = null;

    document.documentElement.classList.add("yt-qq-hide-menu");

    try {
      card.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      card.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

      menuBtn = await waitForMenuButton(card, 500);
      if (!menuBtn) {
        showToast(getMsg("actionFailed", "Option not available"), clientX, clientY, true);
        return;
      }

      if (menuBtn instanceof HTMLElement) {
        menuBtn.focus({ preventScroll: true });
      }

      simulateClick(menuBtn);

      const targetItem = await waitForTargetMenuItem(actionType, CONFIG.menuTimeoutMs);
      if (targetItem) {
        simulateClick(targetItem);
        const msg =
          actionType === "queue"
            ? getMsg("addedToQueue", "Added to queue")
            : getMsg("addedToWatchLater", "Saved to Watch Later");
        showToast(`✓ ${msg}`, clientX, clientY, false);
      } else {
        closeOpenMenu();
        showToast(getMsg("actionFailed", "Option not available"), clientX, clientY, true);
      }
    } catch (err) {
      closeOpenMenu();
      console.error("[YT Quick Queue] Error:", err);
    } finally {
      clearCardSelection(card, menuBtn, hadSelectionBefore);

      setTimeout(() => {
        clearCardSelection(card, menuBtn, hadSelectionBefore);
      }, 120);

      setTimeout(() => {
        clearCardSelection(card, menuBtn, hadSelectionBefore);
        scrollGuard.restoreNow();
        scrollGuard.release();
        document.documentElement.classList.remove("yt-qq-hide-menu");
        isRunning = false;
      }, 260);
    }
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

          const container = item.closest(
            "tp-yt-iron-dropdown, yt-contextual-sheet-layout, yt-sheet-view-model"
          );
          if (
            container &&
            (container.style.display === "none" ||
              container.getAttribute("aria-hidden") === "true")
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
    const backdrop = document.querySelector("tp-yt-iron-overlay-backdrop.opened");
    if (backdrop instanceof HTMLElement) {
      backdrop.click();
      return;
    }

    const openDropdown = document.querySelector(
      'ytd-popup-container tp-yt-iron-dropdown:not([aria-hidden="true"]), ytd-popup-container yt-contextual-sheet-layout, ytd-popup-container yt-sheet-view-model'
    );
    if (openDropdown) {
      const opts = { bubbles: true, cancelable: true, view: window };
      document.body.dispatchEvent(new MouseEvent("mousedown", opts));
      document.body.dispatchEvent(new MouseEvent("mouseup", opts));
      document.body.click();
    }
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
})();