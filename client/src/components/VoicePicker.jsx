import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  accentBadge,
  filterVoices,
  flatGroupedVoices,
  genderShort,
  gradeTone,
  groupVoices,
} from "../utils/voiceGroups.js";

function VoiceInitial({ label }) {
  const ch = (label || "?").charAt(0).toUpperCase();
  return (
    <span className="voicePickerAvatar" aria-hidden>
      {ch}
    </span>
  );
}

/**
 * Searchable voice combobox (portal menu, keyboard nav).
 */
export default function VoicePicker({
  id: idProp,
  voices,
  value,
  onChange,
  disabled = false,
  onOpenChange,
}) {
  const reactId = useId();
  const id = idProp ?? `voice-picker-${reactId}`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(-1);
  const [menuRect, setMenuRect] = useState(null);

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const filtered = useMemo(
    () => filterVoices(voices, query),
    [voices, query]
  );
  const groups = useMemo(() => groupVoices(filtered), [filtered]);
  const flat = useMemo(() => flatGroupedVoices(groups), [groups]);
  const selected = voices?.find((v) => v.id === value);
  const total = voices?.length ?? 0;

  const setOpenSafe = useCallback(
    (next) => {
      setOpen(next);
      onOpenChange?.(next);
      if (!next) {
        setQuery("");
        setHighlight(-1);
      }
    },
    [onOpenChange]
  );

  const pick = useCallback(
    (voiceId) => {
      onChange(voiceId);
      setOpenSafe(false);
    },
    [onChange, setOpenSafe]
  );

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 8;
    const pad = 12;
    const availBelow = window.innerHeight - r.bottom - pad;
    const availAbove = r.top - pad;
    const preferBelow = availBelow >= 220 || availBelow >= availAbove;
    const maxList = Math.min(280, preferBelow ? availBelow - 88 : availAbove - 88);

    setMenuRect({
      top: preferBelow ? r.bottom + gap : undefined,
      bottom: preferBelow ? undefined : window.innerHeight - r.top + gap,
      left: Math.max(pad, Math.min(r.left, window.innerWidth - r.width - pad)),
      width: Math.min(r.width, window.innerWidth - pad * 2),
      maxList: Math.max(120, maxList),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuRect(null);
      return;
    }
    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const onDocPointer = (e) => {
      const menu = document.getElementById(`${id}-menu`);
      if (
        rootRef.current?.contains(e.target) ||
        menu?.contains(e.target)
      ) {
        return;
      }
      setOpenSafe(false);
    };
    document.addEventListener("mousedown", onDocPointer);
    return () => document.removeEventListener("mousedown", onDocPointer);
  }, [open, id, setOpenSafe]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => searchRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (highlight < 0 && flat.length) {
      const idx = flat.findIndex((v) => v.id === value);
      setHighlight(idx >= 0 ? idx : 0);
    } else if (highlight >= flat.length) {
      setHighlight(Math.max(0, flat.length - 1));
    }
  }, [open, flat, highlight, value]);

  useEffect(() => {
    if (!open || highlight < 0 || !listRef.current) return;
    const opt = listRef.current.querySelector(
      `[data-voice-index="${highlight}"]`
    );
    opt?.scrollIntoView({ block: "nearest" });
  }, [highlight, open]);

  const onSearchKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpenSafe(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(flat.length - 1, (h < 0 ? 0 : h) + 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(0, (h < 0 ? 0 : h) - 1));
      return;
    }
    if (e.key === "Enter" && highlight >= 0 && flat[highlight]) {
      e.preventDefault();
      pick(flat[highlight].id);
    }
  };

  const menu =
    open && menuRect
      ? createPortal(
          <div
            id={`${id}-menu`}
            className="voicePickerMenu"
            role="presentation"
            style={{
              top: menuRect.top,
              bottom: menuRect.bottom,
              left: menuRect.left,
              width: menuRect.width,
            }}
          >
            <div className="voicePickerMenuToolbar">
              <div className="voicePickerSearchWrap">
                <Search size={16} className="voicePickerSearchIcon" aria-hidden />
                <input
                  ref={searchRef}
                  id={`${id}-search`}
                  type="search"
                  className="voicePickerSearch"
                  placeholder="Search name, id, accent…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setHighlight(0);
                  }}
                  disabled={disabled}
                  autoComplete="off"
                  aria-controls={`${id}-listbox`}
                  aria-activedescendant={
                    highlight >= 0 && flat[highlight]
                      ? `${id}-opt-${flat[highlight].id}`
                      : undefined
                  }
                  onKeyDown={onSearchKeyDown}
                />
                {query && (
                  <button
                    type="button"
                    className="voicePickerClear"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      setHighlight(0);
                      searchRef.current?.focus();
                    }}
                  >
                    <X size={14} aria-hidden />
                  </button>
                )}
              </div>
              <p className="voicePickerResultCount" aria-live="polite">
                {flat.length === total
                  ? `${total} voices`
                  : `${flat.length} of ${total}`}
              </p>
            </div>

            <div
              ref={listRef}
              id={`${id}-listbox`}
              className="voicePickerList"
              role="listbox"
              aria-label="Kokoro voices"
              style={{ maxHeight: menuRect.maxList }}
            >
              {flat.length === 0 && (
                <div className="voicePickerEmpty">
                  <p>No matches for “{query.trim()}”</p>
                  <button
                    type="button"
                    className="voicePickerEmptyBtn"
                    onClick={() => setQuery("")}
                  >
                    Clear search
                  </button>
                </div>
              )}
              {(() => {
                let index = -1;
                return groups.map((group) => (
                  <section key={group.label} className="voicePickerGroup">
                    <h3 className="voicePickerGroupTitle">{group.short}</h3>
                    <ul className="voicePickerOptions">
                      {group.voices.map((v) => {
                        index += 1;
                        const i = index;
                        const isSelected = v.id === value;
                        const isHighlight = i === highlight;
                        return (
                          <li key={v.id}>
                            <button
                              type="button"
                              id={`${id}-opt-${v.id}`}
                              data-voice-index={i}
                              role="option"
                              aria-selected={isSelected}
                              className={[
                                "voicePickerOption",
                                isSelected && "voicePickerOptionSelected",
                                isHighlight && "voicePickerOptionHighlight",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              onMouseEnter={() => setHighlight(i)}
                              onClick={() => pick(v.id)}
                              disabled={disabled}
                            >
                              <VoiceInitial label={v.label} />
                              <span className="voicePickerOptionBody">
                                <span className="voicePickerOptionRow">
                                  <span className="voicePickerOptionLabel">
                                    {v.label}
                                  </span>
                                  <span className="voicePickerOptionMeta">
                                    <span
                                      className="voicePickerChip"
                                      title={v.accent}
                                    >
                                      {accentBadge(v.accent)}
                                    </span>
                                    <span className="voicePickerChip">
                                      {genderShort(v.gender)}
                                    </span>
                                    {v.grade && (
                                      <span
                                        className={`voicePickerGrade voicePickerGrade--${gradeTone(v.grade)}`}
                                      >
                                        {v.grade}
                                      </span>
                                    )}
                                  </span>
                                </span>
                                <span className="voicePickerOptionSub">
                                  {v.id}
                                </span>
                              </span>
                              {isSelected ? (
                                <Check
                                  size={18}
                                  className="voicePickerCheck"
                                  aria-hidden
                                />
                              ) : (
                                <span className="voicePickerCheckSlot" />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ));
              })()}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={rootRef}
      className={[
        "voicePicker",
        "voicePickerDropdown",
        open && "voicePickerOpen",
        disabled && "voicePickerDisabled",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        ref={triggerRef}
        id={id}
        className="voicePickerTrigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-listbox` : undefined}
        disabled={disabled}
        onClick={() => !disabled && setOpenSafe(!open)}
      >
        {selected ? (
          <VoiceInitial label={selected.label} />
        ) : (
          <span className="voicePickerAvatar voicePickerAvatarMuted">?</span>
        )}
        <span className="voicePickerTriggerBody">
          <span className="voicePickerTriggerLabel">
            {selected?.label ?? "Choose a voice"}
          </span>
          {selected && (
            <span className="voicePickerTriggerMeta">
              <span className="voicePickerChip">{accentBadge(selected.accent)}</span>
              <span className="voicePickerChip">{genderShort(selected.gender)}</span>
              {selected.grade && (
                <span
                  className={`voicePickerGrade voicePickerGrade--${gradeTone(selected.grade)}`}
                >
                  {selected.grade}
                </span>
              )}
              <span className="voicePickerTriggerId">{selected.id}</span>
            </span>
          )}
        </span>
        <ChevronDown size={18} className="voicePickerChevron" aria-hidden />
      </button>
      {menu}
    </div>
  );
}