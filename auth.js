import {
  GoogleAuthProvider,
  signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  doc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// SIGN UP
export async function registerUser(name, email, password) {
  try {
    const result = await createUserWithEmailAndPassword(
      auth, email, password
    );

    await setDoc(doc(db, "users", result.user.uid), {
      name: name,
      email: email,
      createdAt: new Date().toISOString()
    });

    return { success: true, message: "Account created successfully!" };

  } catch (error) {
    return { success: false, message: error.message };
  }
}

// LOGIN
export async function loginUser(email, password) {
  try {
    await signInWithEmailAndPassword(auth, email, password);

    return { success: true, message: "Login successful!" };

  } catch (error) {
    return { success: false, message: error.message };
  }
}

// LOGOUT
export async function logoutUser() {
  try {
    await signOut(auth);
    return { success: true, message: "Logged out successfully!" };
  } catch (error) {
    return { success: false, message: error.message };
  }
}
// GOOGLE LOGIN
export async function googleLogin() {
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);

    return {
      success: true,
      message: "Google login successful!"
    };
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}
