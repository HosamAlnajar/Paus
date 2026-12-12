"use client";

import { useEffect, useState } from "react";

type Mode = "wakelock" | "video" | "pending" | "none";

/**
 * Keeps the display awake. Uses the Screen Wake Lock API when available (secure contexts only).
 * Over plain HTTP on the LAN it falls back to a hidden, muted, looping inline video started on the
 * first tap (NoSleep technique). `needsHint` is true when the Wake Lock API is unavailable.
 */
export function useWakeLock(): { mode: Mode; needsHint: boolean } {
  const [mode, setMode] = useState<Mode>("pending");
  const [needsHint, setNeedsHint] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;
    let cleanupVideo: (() => void) | null = null;

    const supported = window.isSecureContext && "wakeLock" in navigator;

    const requestLock = async () => {
      try {
        sentinel = await navigator.wakeLock.request("screen");
        if (!cancelled) setMode("wakelock");
      } catch {
        /* e.g. not visible / battery saver; retry on next visibility change */
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && supported) void requestLock();
    };

    const startVideo = () => {
      window.removeEventListener("pointerdown", startVideo);
      if (cancelled || cleanupVideo) return;
      cleanupVideo = startVideoFallback(() => !cancelled && setMode("video"));
    };

    if (supported) {
      void requestLock();
      document.addEventListener("visibilitychange", onVisible);
    } else {
      queueMicrotask(() => {
        if (!cancelled) setNeedsHint(true);
      });
      window.addEventListener("pointerdown", startVideo);
    }

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", startVideo);
      void sentinel?.release().catch(() => {});
      cleanupVideo?.();
    };
  }, []);

  return { mode, needsHint };
}

/** Creates a tiny looping video from a canvas and plays it muted + inline. */
function startVideoFallback(onPlaying: () => void): () => void {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  let tick = 0;
  const draw = () => {
    if (!ctx) return;
    tick = (tick + 1) % 2;
    ctx.fillStyle = tick ? "#faf7f0" : "#f9f6ef";
    ctx.fillRect(0, 0, 16, 16);
  };
  draw();
  const drawTimer = setInterval(draw, 500);

  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  video.setAttribute("aria-hidden", "true");
  Object.assign(video.style, {
    position: "fixed",
    width: "1px",
    height: "1px",
    bottom: "0",
    right: "0",
    opacity: "0.01",
    pointerEvents: "none",
  });
  document.body.appendChild(video);

  let objectUrl: string | null = null;
  const capture = (canvas as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream })
    .captureStream;
  if (!capture) {
    return () => {
      clearInterval(drawTimer);
      video.remove();
    };
  }
  const stream = capture.call(canvas, 2);

  const play = () =>
    video
      .play()
      .then(onPlaying)
      .catch(() => {});

  if (typeof MediaRecorder !== "undefined") {
    // Record ~1.5 s to a real media file so it loops like a normal video.
    try {
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        objectUrl = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
        video.srcObject = null;
        video.src = objectUrl;
        void play();
      };
      recorder.start();
      setTimeout(() => recorder.state === "recording" && recorder.stop(), 1500);
    } catch {
      /* fall back to the live stream below */
    }
  }
  video.srcObject = stream;
  void play();

  return () => {
    clearInterval(drawTimer);
    stream.getTracks().forEach((t) => t.stop());
    video.remove();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  };
}
