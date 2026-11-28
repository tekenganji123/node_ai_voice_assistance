/** Initial MVVM state for the live call screen */
export const initialVoiceCallState = {
  phase: "idle",
  sessionId: null,
  transcript: [],
  interimText: "",
  error: null,
  callActive: false,
};

export function voiceCallReducer(state, action) {
  switch (action.type) {
    case "SET_PHASE":
      return { ...state, phase: action.phase };
    case "SET_SESSION":
      return { ...state, sessionId: action.sessionId };
    case "SET_INTERIM":
      return { ...state, interimText: action.text };
    case "ADD_LINE":
      return {
        ...state,
        transcript: [...state.transcript, { role: action.role, text: action.text }],
      };
    case "SET_ERROR":
      return { ...state, error: action.message };
    case "CLEAR_ERROR":
      return { ...state, error: null };
    case "CALL_START":
      return {
        ...initialVoiceCallState,
        callActive: true,
        phase: "listening",
      };
    case "CALL_END":
      return {
        ...state,
        callActive: false,
        phase: "idle",
        interimText: "",
      };
    case "RESET_TRANSCRIPT":
      return { ...state, transcript: [] };
    default:
      return state;
  }
}