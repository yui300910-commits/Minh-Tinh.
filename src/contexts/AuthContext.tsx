import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ADMIN_EMAIL, isValidUsername, usernameToEmail } from '../lib/constants';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import type { AppNotification, Dossier, UserAccount, Wallet } from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profile: UserAccount | null;
  wallet: Wallet | null;
  myDossiers: Dossier[];
  approvedDossiers: Dossier[];
  notifications: AppNotification[];
  unreadCount: number;
  registerPlayer: (username: string, password: string) => Promise<void>;
  loginPlayer: (username: string, password: string) => Promise<void>;
  loginAdminGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authErrorCode: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserAccount | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [myDossiers, setMyDossiers] = useState<Dossier[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);

  const isAdmin = Boolean(
    user &&
      user.emailVerified === true &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setWallet(null);
        setMyDossiers([]);
        setNotifications([]);
        return;
      }

      const isAdminEmail =
        nextUser.emailVerified === true &&
        nextUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

      // Ensure account & wallet docs exist for Google Admin login
      if (isAdminEmail) {
        try {
          const userRef = doc(db, 'users', nextUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const now = new Date().toISOString();
            await setDoc(userRef, {
              uid: nextUser.uid,
              username: 'quan_tri_vien',
              role: 'admin',
              createdAt: now,
              updatedAt: now,
            });
          }
          const walletRef = doc(db, 'wallets', nextUser.uid);
          const wSnap = await getDoc(walletRef);
          if (!wSnap.exists()) {
            await setDoc(walletRef, {
              uid: nextUser.uid,
              username: 'quan_tri_vien',
              balance: 0,
              updatedAt: new Date().toISOString(),
            });
          }
        } catch (err) {
          console.error('Admin profile init error:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Subscribe to current user's private profile, wallet, dossiers, notifications
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserAccount);
        } else {
          setProfile(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      },
    );

    const unsubWallet = onSnapshot(
      doc(db, 'wallets', uid),
      (snap) => {
        if (snap.exists()) {
          setWallet(snap.data() as Wallet);
        } else {
          setWallet(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `wallets/${uid}`);
      },
    );

    const dossiersQ = query(
      collection(db, 'dossiers'),
      where('ownerUid', '==', uid),
      limit(50),
    );
    const unsubDossiers = onSnapshot(
      dossiersQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Dossier, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setMyDossiers(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'dossiers');
      },
    );

    const notifsQ = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', uid),
      limit(40),
    );
    const unsubNotifs = onSnapshot(
      notifsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setNotifications(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      },
    );

    return () => {
      unsubProfile();
      unsubWallet();
      unsubDossiers();
      unsubNotifs();
    };
  }, [authReady, user]);

  const registerPlayer = async (username: string, password: string) => {
    setAuthErrorCode(null);
    const clean = username.trim().toLowerCase();
    if (!isValidUsername(clean)) {
      throw new Error(
        'Tên đăng nhập từ 3–32 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.',
      );
    }
    if (password.length < 6) {
      throw new Error('Mật khẩu cần tối thiểu 6 ký tự.');
    }

    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        usernameToEmail(clean),
        password,
      );
      const now = new Date().toISOString();
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        username: clean,
        role: 'player',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'wallets', cred.user.uid), {
        uid: cred.user.uid,
        username: clean,
        balance: 0,
        updatedAt: now,
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setAuthErrorCode(code);
      if (code === 'auth/email-already-in-use') {
        throw new Error('Tên đăng nhập này đã được sử dụng.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Phương thức đăng nhập bằng Tên đăng nhập/Mật khẩu (Email/Password) chưa được bật trên Firebase Console. Vui lòng bật trong Authentication → Sign-in method.',
        );
      }
      if (code === 'auth/weak-password') {
        throw new Error('Mật khẩu quá yếu. Vui lòng chọn tối thiểu 6 ký tự.');
      }
      throw new Error('Không thể đăng ký tài khoản. Vui lòng kiểm tra lại.');
    }
  };

  const loginPlayer = async (username: string, password: string) => {
    setAuthErrorCode(null);
    const clean = username.trim().toLowerCase();
    if (!isValidUsername(clean)) {
      throw new Error('Tên đăng nhập không hợp lệ.');
    }
    try {
      await signInWithEmailAndPassword(auth, usernameToEmail(clean), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setAuthErrorCode(code);
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Phương thức đăng nhập bằng Tên đăng nhập/Mật khẩu (Email/Password) chưa được bật trên Firebase Console.',
        );
      }
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        throw new Error('Sai tên đăng nhập hoặc mật khẩu.');
      }
      throw new Error('Không thể đăng nhập. Vui lòng thử lại.');
    }
  };

  const loginAdminGoogle = async () => {
    setAuthErrorCode(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (
        !cred.user.emailVerified ||
        cred.user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
      ) {
        await signOut(auth);
        throw new Error(
          `Quyền quản trị chỉ dành duy nhất cho tài khoản ${ADMIN_EMAIL}. Người chơi vui lòng đăng nhập bằng Tên đăng nhập & Mật khẩu.`,
        );
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes(ADMIN_EMAIL)) {
        throw err;
      }
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Bạn đã đóng cửa sổ đăng nhập Google.');
      }
      throw new Error('Đăng nhập Google không thành công. Vui lòng thử lại.');
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const approvedDossiers = myDossiers.filter((d) => d.status === 'approved');
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        profile,
        wallet,
        myDossiers,
        approvedDossiers,
        notifications,
        unreadCount,
        registerPlayer,
        loginPlayer,
        loginAdminGoogle,
        logout,
        authErrorCode,
        clearAuthError: () => setAuthErrorCode(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
