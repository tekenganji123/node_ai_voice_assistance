import { Brain, Circle, Mic, Volume2 } from "lucide-react";

const PHASE_CONFIG = {
  idle: { label: "Standby", Icon: Circle, micOn: false },
  listening: { label: "Listening", Icon: Mic, micOn: true },
  thinking: { label: "Processing", Icon: Brain, micOn: false },
  speaking: { label: "Speaking", Icon: Volume2, micOn: false },
};

/** Call phase indicator with live mic state. */
export default function StatusPill({ phase, callActive = false }) {
  const cfg = PHASE_CONFIG[phase] ?? {
    label: phase,
    Icon: Circle,
    micOn: false,
  };
  const { label, Icon, micOn } = cfg;
  const live = callActive && phase !== "idle";

  return (
    <div className="statusPill">
      <span className={`statusPillPhase ${live ? "statusPillPhaseLive" : ""}`}>
        <Icon size={16} className="statusPillIcon" aria-hidden />
        {label}
        <span
          className={`statusDot ${live ? "statusDotLive" : ""}`}
          aria-hidden
        />
      </span>
      {callActive && (
        <span className={`micStateBadge ${micOn ? "micStateOn" : "micStateOff"}`}>
          Mic {micOn ? "on" : "off"}
        </span>
      )}
    </div>
  );
}