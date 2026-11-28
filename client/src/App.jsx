import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./views/AppShell.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/chat" replace />} />
        <Route path="/chat" element={<AppShell />} />
        <Route path="/chat/:sessionId" element={<AppShell />} />
        <Route path="/voice" element={<AppShell />} />
        <Route path="/voice/:sessionId" element={<AppShell />} />
        <Route path="*" element={<Navigate to="/chat" replace />} />
      </Routes>
    </BrowserRouter>
  );
}