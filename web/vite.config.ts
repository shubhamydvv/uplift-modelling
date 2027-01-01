import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative paths, so the built site works from any folder on any static host.
export default defineConfig({ base: "./", plugins: [react()] });
