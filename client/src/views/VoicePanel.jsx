import {
  Headphones,
  Link2,
  Phone,
  PhoneOff,
  Square,
  Waves,
} from "lucide-react";
import AccentButton from "../components/AccentButton.jsx";
import StatusPill from "../components/StatusPill.jsx";
import TranscriptLine from "../components/TranscriptLine.jsx";
import { useVoiceCallViewModel } from "../viewmodels/useVoiceCallViewModel.js";

const PHASE_COPY = {
  idle: "Press Start call when you're ready. Use Chrome for the most reliable microphone.",
  listening: "Speak clearly. I'll respond when you finish your thought.",
  thinking: "Reviewing your message and preparing a reply…",
  speaking: "Audio is playing — microphone is paused. Use Stop speaking to interrupt.",
};

/** Live voice call — professional layout, shared session with chat. */
export default function VoicePanel({
  sessionId,
  onSessionCreated,
  onTurnComplete,
}) {
  const { state, startCall, endCall, stopAssistantSpeaking } =
    useVoiceCallViewModel({ sessionId, onSessionCreated, onTurnComplete });

  const phaseHint = PHASE_COPY[state.phase] ?? PHASE_COPY.idle;
  const showStop = state.callActive && state.phase === "speaking";
  const hasTranscript = state.transcript.length > 0;

  return (
    <div className="voicePanel">
      <section className="voiceStage fadeIn" aria-live="polite">
        <div
          className={`voiceOrb voiceOrb--${state.phase} ${state.callActive ? "voiceOrb--live" : ""}`}
          aria-hidden
        >
          <Waves size={36} className="voiceOrbIcon" />
        </div>

        <p className="voiceEyebrow">Live session</p>
        <h1 className="voiceTitle">Voice call</h1>

        <StatusPill phase={state.phase} callActive={state.callActive} />

        <p className="voicePhaseCopy">{phaseHint}</p>

        {state.interimText && (
          <p className="voiceInterim">
            <span className="voiceInterimLabel">Hearing</span>
            {state.interimText}
          </p>
        )}

        <div className="voiceMetaRow">
          <span className="voiceMetaChip">
            <Headphones size={14} aria-hidden />
            Ollama + Kokoro
          </span>
          <span className="voiceMetaChip">
            <Link2 size={14} aria-hidden />
            Same thread as Chat
          </span>
        </div>
      </section>

      <details className="voiceGuide">
        <summary>Operator guide</summary>
        <ul className="voiceGuideList">
          <li>While JARVIS speaks, the mic is off to prevent echo.</li>
          <li>When you see Listening, the mic is open again.</li>
          <li>
            <strong>Stop speaking</strong> ends playback immediately and resumes
            listening.
          </li>
          <li>Transcript and history sync with the text chat for this session.</li>
        </ul>
      </details>

      {state.error && (
        <p className="voiceError" role="alert">
          {state.error}
        </p>
      )}

      <section className="voiceTranscriptCard" aria-label="Call transcript">
        <header className="voiceTranscriptHeader">
          <h2 className="voiceTranscriptTitle">Transcript</h2>
          {state.callActive && (
            <span className="voiceTranscriptLive">Live</span>
          )}
        </header>

        <div className="transcriptList">
          {!hasTranscript && !state.interimText && (
            <p className="transcriptEmpty">
              Exchanges appear here as you talk. Start the call to begin.
            </p>
          )}
          {state.transcript.map((line, i) => (
            <TranscriptLine key={i} role={line.role} text={line.text} />
          ))}
        </div>
      </section>

      <div className="voiceControls">
        {!state.callActive ? (
          <AccentButton
            primary
            onClick={startCall}
            className="voicePrimaryBtn"
          >
            <Phone size={18} style={{ marginRight: 8 }} aria-hidden />
            Start call
          </AccentButton>
        ) : (
          <div className="voiceControlCluster">
            {showStop && (
              <AccentButton
                primary
                onClick={stopAssistantSpeaking}
                className="voicePrimaryBtn"
              >
                <Square size={16} style={{ marginRight: 8 }} aria-hidden />
                Stop speaking
              </AccentButton>
            )}
            <AccentButton onClick={endCall} className="voiceSecondaryBtn">
              <PhoneOff size={18} style={{ marginRight: 8 }} aria-hidden />
              End call
            </AccentButton>
          </div>
        )}
      </div>
    </div>
  );
}