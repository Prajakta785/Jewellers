// src/firebase.js
import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDIEOatomMbVZnor_xEMtJZ1M5CokL8Fds",
  authDomain: "jewellery-a2ccc.firebaseapp.com",
  projectId: "jewellery-a2ccc",
  storageBucket: "jewellery-a2ccc.firebasestorage.app",
  messagingSenderId: "265296615104",
  appId: "1:265296615104:web:191f54cc38b248a78fff25",
  measurementId: "G-S0WWXMZ9DK"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export let analytics = null;
isSupported().then((yes) => {
  if (yes) analytics = getAnalytics(app);
});

export default app;
