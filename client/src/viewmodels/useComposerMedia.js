import { useCallback, useEffect, useRef, useState } from "react";
import { ComposerDictation } from "../models/ComposerDictation.js";

const MAX_IMAGES = 3;
const MAX_PAGE_URLS = 2;
const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

function newId() {
  return crypto.randomUUID();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = String(dataUrl).split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Draft text, image attachments, and composer dictation. */
export function useComposerMedia() {
  const [draftText, setDraftText] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [dictating, setDictating] = useState(false);
  const [interimDictation, setInterimDictation] = useState("");
  const [mediaError, setMediaError] = useState(null);
  const [pageLinks, setPageLinks] = useState([]);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const dictationRef = useRef(null);
  const dictatingRef = useRef(false);
  const liveDictationTextRef = useRef("");

  useEffect(() => {
    dictationRef.current = new ComposerDictation();
    return () => dictationRef.current?.stop();
  }, []);

  useEffect(() => {
    dictatingRef.current = dictating;
  }, [dictating]);

  const addImages = useCallback(async (fileList) => {
    setMediaError(null);
    const files = Array.from(fileList ?? []);
    if (!files.length) return;

    const room = MAX_IMAGES - attachments.length;
    if (room <= 0) {
      setMediaError("Maximum 3 images.");
      return;
    }

    const next = [];
    for (const file of files.slice(0, room)) {
      if (!ACCEPT.includes(file.type)) {
        setMediaError("Use JPEG, PNG, or WebP.");
        continue;
      }
      if (file.size > MAX_BYTES) {
        setMediaError("Each image must be under 4MB.");
        continue;
      }
      const base64 = await fileToBase64(file);
      next.push({
        id: newId(),
        previewUrl: URL.createObjectURL(file),
        base64,
      });
    }

    setAttachments((prev) => [...prev, ...next]);
  }, [attachments.length]);

  const removeImage = useCallback((id) => {
    setAttachments((prev) => {
      const item = prev.find((a) => a.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const clearAttachments = useCallback(() => {
    setAttachments((prev) => {
      for (const a of prev) URL.revokeObjectURL(a.previewUrl);
      return [];
    });
  }, []);

  const addPageUrl = useCallback((raw) => {
    setMediaError(null);
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) return false;

    if (pageLinks.length >= MAX_PAGE_URLS) {
      setMediaError("Maximum 2 page URLs.");
      return false;
    }

    let normalized;
    try {
      const u = new URL(trimmed);
      if (!["http:", "https:"].includes(u.protocol)) {
        setMediaError("Use http or https URLs.");
        return false;
      }
      normalized = u.toString();
    } catch {
      setMediaError("Enter a valid URL (include https://).");
      return false;
    }

    if (pageLinks.some((p) => p.url === normalized)) {
      setMediaError("That URL is already attached.");
      return false;
    }

    setPageLinks((prev) => [...prev, { id: newId(), url: normalized }]);
    setUrlDraft("");
    setShowUrlInput(false);
    return true;
  }, [pageLinks]);

  const removePageUrl = useCallback((id) => {
    setPageLinks((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addCurrentPage = useCallback(() => {
    if (typeof window === "undefined") return;
    addPageUrl(window.location.href);
  }, [addPageUrl]);

  const stopDictation = useCallback(() => {
    const dict = dictationRef.current;
    dict?.stop();
    const committed = liveDictationTextRef.current.trim();
    if (committed) {
      setDraftText(committed);
    }
    liveDictationTextRef.current = "";
    setInterimDictation("");
    dictatingRef.current = false;
    setDictating(false);
  }, []);

  const toggleDictation = useCallback(() => {
    const dict = dictationRef.current;
    if (!dict) return;

    if (dictatingRef.current) {
      stopDictation();
      return;
    }

    if (!dict.isSupported()) {
      setMediaError("Use Chrome for dictation.");
      return;
    }

    setMediaError(null);
    const seed = draftText.trim();
    liveDictationTextRef.current = seed;
    dictatingRef.current = true;
    setDictating(true);
    setInterimDictation(seed);

    dict.start({
      initialText: draftText,
      onInterim: (t) => {
        liveDictationTextRef.current = t;
        setInterimDictation(t);
      },
      onFinal: (t) => {
        liveDictationTextRef.current = t;
        setDraftText(t);
        setInterimDictation(t);
      },
      onError: (msg) => {
        if (msg === "no-speech" || msg === "aborted") return;
        setMediaError(msg);
        stopDictation();
      },
    });
  }, [draftText, stopDictation]);

  const resetAfterSend = useCallback(() => {
    dictationRef.current?.stop();
    liveDictationTextRef.current = "";
    dictatingRef.current = false;
    setDictating(false);
    setInterimDictation("");
    setDraftText("");
    clearAttachments();
    setPageLinks([]);
    setUrlDraft("");
    setShowUrlInput(false);
  }, [clearAttachments]);

  const canSend =
    draftText.trim().length > 0 ||
    interimDictation.trim().length > 0 ||
    attachments.length > 0 ||
    pageLinks.length > 0;

  return {
    draftText,
    setDraftText,
    attachments,
    addImages,
    removeImage,
    pageLinks,
    addPageUrl,
    removePageUrl,
    addCurrentPage,
    showUrlInput,
    setShowUrlInput,
    urlDraft,
    setUrlDraft,
    dictating,
    interimDictation,
    mediaError,
    setMediaError,
    toggleDictation,
    resetAfterSend,
    canSend,
  };
}