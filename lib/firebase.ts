"use client";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyC-htk4jQkjKTLxQDTm6-iG5WAjHwOTHfM",
  authDomain: "campus-flow-df3c3.firebaseapp.com",
  projectId: "campus-flow-df3c3",
  storageBucket: "campus-flow-df3c3.firebasestorage.app",
  messagingSenderId: "249931198622",
  appId: "1:249931198622:web:b81d38dbf48145a9834b8f",
  measurementId: "G-MMWT30CZBL"
};
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firestore = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);
