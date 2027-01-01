import "@fontsource-variable/urbanist";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./kit/kit.css";
import "./theme.css";

createRoot(document.getElementById("root")!).render(<App />);
