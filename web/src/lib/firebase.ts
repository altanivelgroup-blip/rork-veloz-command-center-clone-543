import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";

const firebaseConfig = {
  apiKey: "AIzaSyBtLMurMcgPjiNs88gS54Dp1mzfco05Jfk",
  authDomain: "veloz-os.firebaseapp.com",
  projectId: "veloz-os",
  storageBucket: "veloz-os.firebasestorage.app",
  messagingSenderId: "516870994246",
  appId: "1:516870994246:web:87b4ac2753fa4f5707cd47",
} as const;

export const firebaseApp: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
