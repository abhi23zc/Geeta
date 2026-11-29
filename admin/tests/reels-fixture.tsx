import React from "react";
import { createRoot } from "react-dom/client";
import type { User } from "firebase/auth";
import { ReelsWorkspace } from "../src/reels";
import "../src/style.css";
const user = {
  uid: "browser-test",
  getIdToken: async () => "test-token",
} as unknown as User;
createRoot(document.getElementById("root")!).render(
  <main>
    <ReelsWorkspace user={user} />
  </main>,
);
