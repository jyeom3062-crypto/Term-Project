import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCxKa_Txat6CBp_sqG65sTGMLn-s5_FiTw",
  authDomain: "travel-planner-10dfa.firebaseapp.com",
  projectId: "travel-planner-10dfa",
  storageBucket: "travel-planner-10dfa.firebasestorage.app",
  messagingSenderId: "524357796718",
  appId: "1:524357796718:web:6f85d126abd5a60cbb777f"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);