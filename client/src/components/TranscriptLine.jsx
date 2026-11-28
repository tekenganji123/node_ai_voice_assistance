/** One turn in the live call transcript. */
export default function TranscriptLine({ role, text }) {
  const isUser = role === "user";

  return (
    <div className={`transcriptLine ${isUser ? "transcriptLineUser" : "transcriptLineAssistant"}`}>
      <span className="transcriptRole">{isUser ? "You" : "JARVIS"}</span>
      <p className="transcriptText">{text}</p>
    </div>
  );
}