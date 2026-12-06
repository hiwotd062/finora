
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBfaPl-j8bedj1PL4PVdIujFKPtUTccJoI",
  authDomain: "finora-5ba87.firebaseapp.com",
  projectId: "finora-5ba87",
  storageBucket: "finora-5ba87.firebasestorage.app",
  messagingSenderId: "585400007184",
  appId: "1:585400007184:web:7e8d5f44603da03adee895",
  measurementId: "G-VTZQZF15TJ"
}; const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
