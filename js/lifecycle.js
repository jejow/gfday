export function createLifecycle(label = "app") {
  const timeouts = new Set();
  const intervals = new Set();
  const animationFrames = new Set();
  const cleanups = new Set();
  let disposed = false;

  function timeout(callback, delay = 0) {
    if (disposed) return null;
    const id = window.setTimeout(() => {
      timeouts.delete(id);
      if (!disposed) callback();
    }, delay);
    timeouts.add(id);
    return id;
  }

  function clearTimeoutId(id) {
    if (id === null || id === undefined) return;
    window.clearTimeout(id);
    timeouts.delete(id);
  }

  function interval(callback, delay) {
    if (disposed) return null;
    const id = window.setInterval(() => {
      if (!disposed) callback();
    }, delay);
    intervals.add(id);
    return id;
  }

  function clearIntervalId(id) {
    if (id === null || id === undefined) return;
    window.clearInterval(id);
    intervals.delete(id);
  }

  function animationFrame(callback) {
    if (disposed) return null;
    const id = window.requestAnimationFrame((timestamp) => {
      animationFrames.delete(id);
      if (!disposed) callback(timestamp);
    });
    animationFrames.add(id);
    return id;
  }

  function cancelAnimationFrameId(id) {
    if (id === null || id === undefined) return;
    window.cancelAnimationFrame(id);
    animationFrames.delete(id);
  }

  function listen(target, type, handler, options) {
    if (disposed || !target?.addEventListener) return () => {};
    const optionObject =
      options && typeof options === "object" ? options : null;
    const once = optionObject?.once === true;
    const signal = optionObject?.signal || null;
    let active = true;
    let abortHandler = null;
    let cleanup = () => {};

    const forget = () => {
      cleanups.delete(cleanup);
      if (signal && abortHandler) {
        signal.removeEventListener("abort", abortHandler);
        abortHandler = null;
      }
    };
    const invoke = function (event) {
      if (typeof handler === "function") {
        return handler.call(this, event);
      }
      return handler?.handleEvent?.(event);
    };
    const registeredHandler = once
      ? function (event) {
          if (!active) return;
          active = false;
          // Browser sudah menghapus listener `once` sebelum handler berjalan.
          // Lepaskan juga closure cleanup agar target tidak tertahan lifecycle.
          forget();
          return invoke.call(this, event);
        }
      : handler;

    cleanup = () => {
      if (!active) return;
      active = false;
      target.removeEventListener(type, registeredHandler, options);
      forget();
    };

    if (signal?.aborted) return () => {};
    target.addEventListener(type, registeredHandler, options);
    cleanups.add(cleanup);
    if (signal) {
      abortHandler = () => {
        if (!active) return;
        active = false;
        cleanups.delete(cleanup);
        signal.removeEventListener("abort", abortHandler);
        abortHandler = null;
      };
      signal.addEventListener("abort", abortHandler, { once: true });
      // Menutup race kecil bila signal dibatalkan tepat setelah listener target
      // ditambahkan tetapi sebelum handler abort terpasang.
      if (signal.aborted) abortHandler();
    }
    return cleanup;
  }

  function add(cleanup) {
    if (typeof cleanup !== "function") return () => {};
    if (disposed) {
      cleanup();
      return () => {};
    }
    cleanups.add(cleanup);
    return () => cleanups.delete(cleanup);
  }

  function child(childLabel) {
    const childLifecycle = createLifecycle(`${label}:${childLabel}`);
    add(() => childLifecycle.dispose());
    return childLifecycle;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    timeouts.forEach((id) => window.clearTimeout(id));
    intervals.forEach((id) => window.clearInterval(id));
    animationFrames.forEach((id) => window.cancelAnimationFrame(id));
    timeouts.clear();
    intervals.clear();
    animationFrames.clear();

    [...cleanups].reverse().forEach((cleanup) => {
      try {
        cleanup();
      } catch (error) {
        console.warn(`Cleanup gagal (${label}):`, error);
      }
    });
    cleanups.clear();
  }

  function getStats() {
    return {
      timeouts: timeouts.size,
      intervals: intervals.size,
      animationFrames: animationFrames.size,
      cleanups: cleanups.size,
      disposed,
    };
  }

  return {
    timeout,
    clearTimeout: clearTimeoutId,
    interval,
    clearInterval: clearIntervalId,
    animationFrame,
    cancelAnimationFrame: cancelAnimationFrameId,
    listen,
    add,
    child,
    dispose,
    getStats,
    get disposed() {
      return disposed;
    },
  };
}

export function wait(lifecycle, delay) {
  return new Promise((resolve) => lifecycle.timeout(resolve, delay));
}
