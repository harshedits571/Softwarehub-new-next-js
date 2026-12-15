"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { usePathname, useRouter } from "next/navigation";
import { auth, firestore } from "../utils/firebase";

export interface UserProfile {
  name?: string;
  username?: string;
  email?: string;
  joinedAt?: string;
  isPaid?: boolean;
  role?: string;
  permissions?: Record<string, boolean>;
  isBanned?: boolean;
  avatarUrl?: string;
  isVerified?: boolean;
  onboardingDone?: boolean;
  purchased?: Record<string, boolean>;
  freeDownloads?: Record<string, any>;
  ratings?: Record<string, any>;
  favorites?: Record<string, any>;
  isCreatorApproved?: boolean;
  creatorDetails?: {
    bio?: string;
    displayName?: string;
    avatarUrl?: string;
    bannerUrl?: string;
    supportEmail?: string;
    paymentDetails?: {
      razorpayAccountId?: string;
      stripeAccountId?: string;
    };
  };
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userProfile: null,
  loading: true,
  logout: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let unsubscribeDatabase: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      
      // Cleanup previous database listener
      if (unsubscribeDatabase) {
        unsubscribeDatabase();
        unsubscribeDatabase = null;
      }

      if (user) {
        // Subscribe to Firestore users/{uid} document
        const docRef = doc(firestore, "users", user.uid);
        const unsubscribe = onSnapshot(
          docRef,
          (snapshot) => {
            if (snapshot.exists()) {
              setUserProfile(snapshot.data() as UserProfile);
            } else {
              setUserProfile(null);
            }
            setLoading(false);
          },
          (error) => {
            console.error("Error loading user profile:", error);
            setLoading(false);
          }
        );
        unsubscribeDatabase = unsubscribe;
      } else {
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeDatabase) {
        unsubscribeDatabase();
      }
    };
  }, []);

  const logout = async () => {
    await signOut(auth);
  };

  const isProfileComplete = Boolean(
    userProfile?.username && (userProfile?.onboardingDone || userProfile?.isVerified)
  );
  const needsOnboarding = Boolean(!loading && currentUser && !isProfileComplete);
  const isBlockedOutsideAuth = needsOnboarding && pathname !== "/auth";

  useEffect(() => {
    if (isBlockedOutsideAuth) {
      router.replace("/auth?onboarding=1");
    }
  }, [isBlockedOutsideAuth, router]);

  return (
    <AuthContext.Provider value={{ currentUser, userProfile, loading, logout }}>
      {isBlockedOutsideAuth ? (
        <div className="min-h-screen w-full bg-[#141415] text-[#ededed] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#19191b] border border-white/[0.1] p-6 shadow-2xl text-center space-y-4">
            <div className="mx-auto w-11 h-11 rounded-xl bg-[#4f8df5]/15 border border-[#4f8df5]/30 flex items-center justify-center text-[#4f8df5] text-lg font-semibold">
              @
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider font-mono text-[#e5a93c]">
                Verification Required
              </p>
              <h1 className="text-xl font-medium tracking-[-0.02em] text-[#ededed]">
                Create your username &amp; verify email
              </h1>
              <p className="text-xs text-[#a1a1a6] leading-relaxed">
                To protect accounts and unlock your profile, you must claim a{" "}
                <span className="font-mono text-[#ededed]">@username</span> and verify your email
                with a 6-digit OTP before accessing the website.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => router.replace("/auth?onboarding=1")}
                className="w-full h-10 rounded-xl bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-xs transition-colors cursor-pointer"
              >
                Create username &amp; verify →
              </button>
              <button
                type="button"
                onClick={logout}
                className="w-full h-9 rounded-xl bg-transparent hover:bg-white/[0.05] text-[#85858b] hover:text-[#ededed] text-xs transition-colors cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
