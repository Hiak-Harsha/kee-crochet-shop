"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { User, ShoppingBag, Send, Upload, Sparkles, Check, ShieldCheck, Heart, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import { api, buildWhatsAppUrl } from "@/lib/api";
import { getWishlist, toggleWishlist, WishlistItem } from "@/lib/wishlist";
import Link from "next/link";

import { Suspense } from "react";

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "orders";

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab === "auth" ? "orders" : initialTab);
  
  // Auth Form States
  const [authTab, setAuthTab] = useState<"login" | "register" | "otp" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetSuccess, setResetSuccess] = useState("");
  const [fullName, setFullName] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null); // To assist testing
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Customer Data States
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  
  // Custom Design Request States
  const [customDesc, setCustomDesc] = useState("");
  const [customColors, setCustomColors] = useState("");
  const [customRefImages, setCustomRefImages] = useState<string[]>([]);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [customSuccess, setCustomSuccess] = useState(false);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  const [error, setError] = useState("");

  const syncCartBadge = async () => {
    try {
      const cartData = await api.cart.get();
      const qty = (cartData?.items || []).reduce((acc, it) => acc + it.quantity, 0);
      localStorage.setItem("cart_count", String(qty));
      window.dispatchEvent(new Event("cart-updated"));
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    const syncWishlist = () => setWishlist(getWishlist());
    syncWishlist();
    window.addEventListener("wishlist-updated", syncWishlist);
    return () => window.removeEventListener("wishlist-updated", syncWishlist);
  }, []);

  const loadOrders = async () => {
    setLoadingOrders(true);
    setError("");
    try {
      const data = await api.orders.list();
      setOrders(data || []);
    } catch (e: any) {
      console.error("Failed to load backend orders", e);
      setError("Failed to retrieve your order history. Please check your connection.");
      setOrders([]);
    }
    setLoadingOrders(false);
  };

  useEffect(() => {
    const handleUnauthorized = () => {
      setIsLoggedIn(false);
      setAuthTab("login");
      setActiveTab("orders");
    };
    window.addEventListener("unauthorized", handleUnauthorized);

    const token = localStorage.getItem("access_token");
    if (token) {
      setIsLoggedIn(true);
      loadOrders();
    } else {
      setIsLoggedIn(false);
      if (searchParams.get("tab") === "auth") {
        setAuthTab("login");
      }
    }

    return () => {
      window.removeEventListener("unauthorized", handleUnauthorized);
    };
  }, [searchParams]);

  // Load Google Identity Services dynamically
  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    script.onload = () => {
      const gWindow = window as any;
      if (gWindow.google) {
        gWindow.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: any) => {
            setAuthLoading(true);
            setAuthError("");
            try {
              const tokens = await api.auth.googleLogin(response.credential);
              localStorage.setItem("access_token", tokens.access_token);
              localStorage.setItem("refresh_token", tokens.refresh_token);
              setIsLoggedIn(true);
              loadOrders();
            } catch (err: any) {
              setAuthError(err.message || "Google Sign-in failed");
            } finally {
              setAuthLoading(false);
            }
          },
        });

        const googleBtnEl = document.getElementById("google-signin-btn-container");
        if (googleBtnEl) {
          gWindow.google.accounts.id.renderButton(googleBtnEl, {
            theme: "outline",
            size: "large",
            width: 380,
          });
        }
      }
    };

    return () => {
      script.remove();
    };
  }, []);

  // Handle standard registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const tokens = await api.auth.register({ email, password, full_name: fullName });
      if (tokens && tokens.access_token) {
        localStorage.setItem("access_token", tokens.access_token);
        localStorage.setItem("refresh_token", tokens.refresh_token);
        setIsLoggedIn(true);
        loadOrders();
      }
    } catch (err: any) {
      const msg = err.message || "Registration failed";
      setAuthError(msg);
      if (msg.toLowerCase().includes("sent to your email") || msg.toLowerCase().includes("activate") || msg.toLowerCase().includes("verify")) {
        setAuthTab("otp");
        setOtpRequested(true);
      }
    }
    setAuthLoading(false);
  };

  // Handle standard login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const tokens = await api.auth.login({ email, password });
      localStorage.setItem("access_token", tokens.access_token);
      localStorage.setItem("refresh_token", tokens.refresh_token);
      setIsLoggedIn(true);
      
      const payload = JSON.parse(atob(tokens.access_token.split(".")[1]));
      if (payload.role === "admin") {
        router.push("/admin");
      } else {
        loadOrders();
        syncCartBadge();
      }
    } catch (err: any) {
      const msg = err.message || "Invalid email or password";
      setAuthError(msg);
      if (msg.toLowerCase().includes("not verified") || msg.toLowerCase().includes("verification code")) {
        setAuthTab("otp");
        setOtpRequested(true);
      }
    }
    setAuthLoading(false);
  };

  // Request email OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setAuthError("Email or phone number is required");
      return;
    }
    setAuthLoading(true);
    setAuthError("");
    try {
      const resp = await api.auth.requestOtp({ identifier: email });
      setOtpRequested(true);
      if (resp.dev_code) {
        setDevOtp(resp.dev_code);
      }
    } catch (err: any) {
      setAuthError(err.message || "OTP request failed");
    }
    setAuthLoading(false);
  };

  // Verify email OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const tokens = await api.auth.verifyOtp({ identifier: email, code: otpCode });
      localStorage.setItem("access_token", tokens.access_token);
      localStorage.setItem("refresh_token", tokens.refresh_token);
      setIsLoggedIn(true);
      loadOrders();
      syncCartBadge();
    } catch (err: any) {
      setAuthError(err.message || "Invalid OTP code");
    }
    setAuthLoading(false);
  };

  // Upload reference image for custom request
  const handleCustomRefUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRef(true);
    setError("");
    try {
      const res = await api.products.uploadCustomRequestImage(file);
      setCustomRefImages((prev) => [...prev, res.url]);
    } catch (err: any) {
      setError(err.message || "Failed to upload reference image. Make sure it's JPEG/PNG/WebP under 5MB.");
    } finally {
      setUploadingRef(false);
    }
  };

  // Submit custom design request
  const handleCustomRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDesc) return;
    setAuthLoading(true);
    setError("");
    try {
      await api.products.createCustomRequest({
        description: customDesc,
        color_palette: customColors.trim() || null,
        reference_images: customRefImages,
      });
      setCustomSuccess(true);
      setCustomDesc("");
      setCustomColors("");
      setCustomRefImages([]);
      setTimeout(() => setCustomSuccess(false), 4000);
    } catch (err: any) {
      console.error("Failed to submit custom request:", err);
      setError(err.message || "Failed to submit custom request.");
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 flex-1">
        {!isLoggedIn ? (
          /* Unauthenticated Auth Forms */
          <div className="max-w-md mx-auto bg-white p-8 rounded-cozy border border-secondary/50 shadow-md space-y-6 my-10">
            {/* Tab switch */}
            <div className="grid grid-cols-3 bg-secondary/30 p-1 rounded-full text-center text-sm font-bold border border-secondary/40">
              <button
                onClick={() => { setAuthTab("login"); setAuthError(""); }}
                className={`py-1.5 rounded-full transition ${authTab === "login" ? "bg-primary text-white" : "text-foreground/80"}`}
              >
                Sign In
              </button>
              <button
                onClick={() => { setAuthTab("otp"); setAuthError(""); }}
                className={`py-1.5 rounded-full transition ${authTab === "otp" ? "bg-primary text-white" : "text-foreground/80"}`}
              >
                OTP Code
              </button>
              <button
                onClick={() => { setAuthTab("register"); setAuthError(""); }}
                className={`py-1.5 rounded-full transition ${authTab === "register" ? "bg-primary text-white" : "text-foreground/80"}`}
              >
                Sign Up
              </button>
            </div>

            {authError && (
              <div className="bg-rose-50 border border-rose-100 text-rose-800 text-xs font-bold p-3 rounded-xl">
                {authError}
              </div>
            )}

            {/* Email/Password Login */}
            {authTab === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/75">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/75">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                    placeholder="••••••••"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow text-sm transition"
                >
                  {authLoading ? "Signing In..." : "Sign In with Email"}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthTab("reset"); setAuthError(""); setResetSuccess(""); setOtpRequested(false); }}
                  className="w-full text-center text-xs font-semibold text-primary hover:underline"
                >
                  Forgot password? Reset with OTP
                </button>
              </form>
            )}

            {/* Forgot Password (OTP Verified Reset) */}
            {authTab === "reset" && (
              <div className="space-y-4">
                {resetSuccess && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold p-3 rounded-xl">
                    {resetSuccess}
                  </div>
                )}
                {!otpRequested ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <p className="text-xs text-foreground/70">Enter your account email or phone number to receive a 6-digit password reset code.</p>
                    <input
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                      placeholder="you@example.com"
                    />
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow text-sm transition"
                    >
                      {authLoading ? "Sending Code..." : "Send Reset Code"}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setAuthLoading(true);
                      setAuthError("");
                      setResetSuccess("");
                      try {
                        const resp = await api.auth.resetPassword({
                          identifier: email,
                          code: otpCode,
                          new_password: newPassword,
                        });
                        setResetSuccess(resp.message);
                        setOtpCode("");
                        setNewPassword("");
                        setTimeout(() => setAuthTab("login"), 1500);
                      } catch (err: any) {
                        setAuthError(err.message || "Failed to reset password.");
                      } finally {
                        setAuthLoading(false);
                      }
                    }}
                    className="space-y-3"
                  >
                    {devOtp && (
                      <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-mono p-2.5 rounded-xl">
                        Dev reset code: <strong>{devOtp}</strong>
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP code"
                      className="w-full p-3 rounded-xl border border-secondary bg-white text-sm"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 8 characters)"
                      className="w-full p-3 rounded-xl border border-secondary bg-white text-sm"
                    />
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow text-sm transition"
                    >
                      {authLoading ? "Resetting..." : "Update Password"}
                    </button>
                  </form>
                )}
                <button
                  type="button"
                  onClick={() => { setAuthTab("login"); setAuthError(""); }}
                  className="w-full text-center text-xs font-semibold text-foreground/60 hover:text-primary"
                >
                  ← Back to Sign In
                </button>
              </div>
            )}

            {/* OTP Code Login */}
            {authTab === "otp" && (
              <div className="space-y-4">
                {!otpRequested ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-foreground/75">Email or Phone Number</label>
                      <input
                        type="text"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                        placeholder="you@example.com or +919876543210"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow text-sm transition"
                    >
                      {authLoading ? "Requesting..." : "Send Verification Code"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-foreground/75">6-Digit Verification Code</label>
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm text-center font-bold tracking-widest"
                        placeholder="000000"
                      />
                    </div>
                    {devOtp && process.env.NODE_ENV !== "production" && (
                      <p className="text-[10px] bg-yellow-50 text-yellow-800 p-2 rounded-lg font-bold border border-yellow-200">
                        Dev Sandbox Bypass Code: <span className="font-mono text-xs">{devOtp}</span>
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow text-sm transition"
                    >
                      {authLoading ? "Verifying..." : "Verify and Login"}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Email/Password Signup */}
            {authTab === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/75">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                    placeholder="e.g. Madhav Nair"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/75">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/75">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                    placeholder="At least 8 characters"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold shadow text-sm transition"
                >
                  {authLoading ? "Creating Account..." : "Create Account"}
                </button>
              </form>
            )}

            {/* OAuth Separator & Google Sign In */}
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-secondary/50"></div>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-wider">
                <span className="bg-white px-2 text-foreground/50">Or continue with</span>
              </div>
            </div>

            <div className="flex justify-center w-full">
              <div id="google-signin-btn-container" className="w-full"></div>
            </div>
            
            {!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
              <button
                type="button"
                onClick={async () => {
                  setAuthLoading(true);
                  setAuthError("");
                  try {
                    const tokens = await api.auth.googleLogin("mock_google_token");
                    localStorage.setItem("access_token", tokens.access_token);
                    localStorage.setItem("refresh_token", tokens.refresh_token);
                    setIsLoggedIn(true);
                    loadOrders();
                  } catch (err: any) {
                    setAuthError(err.message || "Google Sign-In failed");
                  } finally {
                    setAuthLoading(false);
                  }
                }}
                className="w-full flex items-center justify-center gap-3 border border-secondary bg-white hover:bg-secondary/10 py-2.5 rounded-full font-bold shadow-sm text-xs transition text-foreground/70"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#EA4335"
                    d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114A5.99 5.99 0 0 1 8 12.5a5.99 5.99 0 0 1 5.991-6.013c1.558 0 2.902.593 3.924 1.555l3.125-3.124C19.123 3.121 16.745 2 13.99 2A10 10 0 0 0 4 12a10 10 0 0 0 10 10c5.56 0 10-4.05 10-10 0-.68-.08-1.336-.24-1.715H12.24Z"
                  />
                </svg>
                Sign In with Google
              </button>
            )}
          </div>
        ) : (
          /* Authenticated Customer Dashboard */
          <div className="space-y-6">
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
                <span>⚠️</span> {error}
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar Navigation */}
            <div className="lg:col-span-1 bg-white p-6 rounded-cozy border border-secondary/50 h-fit space-y-4 shadow-sm">
              <div className="flex items-center space-x-3 pb-4 border-b border-secondary/30">
                <div className="bg-primary/10 text-primary p-2.5 rounded-full">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-extrabold text-sm text-foreground">Welcome Back!</h2>
                  <p className="text-xs text-foreground/60">Kee Crochet Member</p>
                </div>
              </div>

              <div className="flex flex-col space-y-1 pt-2">
                <button
                  onClick={() => setActiveTab("orders")}
                  className={`text-left text-sm py-2 px-4 rounded-xl font-bold transition flex items-center gap-2 ${activeTab === "orders" ? "bg-primary text-white shadow-sm" : "hover:bg-secondary/20 text-foreground/80"}`}
                >
                  <ShoppingBag className="w-4 h-4" /> My Orders
                </button>
                <button
                  onClick={() => setActiveTab("custom")}
                  className={`text-left text-sm py-2 px-4 rounded-xl font-bold transition flex items-center gap-2 ${activeTab === "custom" ? "bg-primary text-white shadow-sm" : "hover:bg-secondary/20 text-foreground/80"}`}
                >
                  <Sparkles className="w-4 h-4" /> Request Custom Design
                </button>
              </div>
            </div>

            {/* Dashboard Contents */}
            <div className="lg:col-span-3">
              {/* Tab 1: Order History list */}
              {activeTab === "orders" && (
                <div className="bg-white p-6 rounded-cozy border border-secondary/50 shadow-sm space-y-6">
                  <h2 className="text-xl font-extrabold text-foreground border-b border-secondary/30 pb-4">My Order History</h2>
                  
                  {loadingOrders ? (
                    <div className="flex justify-center py-10">
                      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="text-center py-12 text-foreground/50 text-sm">
                      No orders placed yet.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {orders.map((o) => (
                        <div key={o.id} className="border border-secondary/50 p-6 rounded-2xl space-y-4 bg-yarn-cream/5">
                          <div className="flex justify-between items-center flex-wrap gap-4 border-b border-secondary/30 pb-3 text-xs sm:text-sm">
                            <div>
                              <p className="font-bold text-foreground">Order ID: {o.order_number}</p>
                              <p className="text-foreground/50 text-[10px] mt-0.5">Placed on {new Date(o.created_at).toLocaleDateString()}</p>
                            </div>
                            
                            {/* Tracking Status Badge */}
                            <div className="flex items-center gap-2">
                              <span className="font-bold px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider bg-secondary/40 text-foreground/70">
                                {o.payment_method === "cod" ? "COD" : "Online"}
                              </span>
                              <span className={`font-bold px-3 py-1 rounded-full text-xs uppercase tracking-wider ${o.status === "completed" ? "bg-emerald-100 text-emerald-800" : o.status === "shipped" ? "bg-blue-100 text-blue-800" : o.status === "packed" ? "bg-yellow-100 text-yellow-800" : "bg-neutral-100 text-neutral-800"}`}>
                                {o.status}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            {o.items?.map((item: any, i: number) => (
                              <div key={i} className="flex justify-between text-sm">
                                <span className="text-foreground/80 font-medium">{item.product_title} x{item.quantity}</span>
                                <span className="font-bold text-foreground">₹{item.unit_price * item.quantity}</span>
                              </div>
                            ))}
                          </div>

                          {/* Tracker Bar */}
                          <div className="pt-4 border-t border-secondary/20 flex justify-between items-center text-xs text-foreground/50">
                            <div className="flex items-center space-x-1 font-bold text-primary">
                              <Check className="w-4 h-4" /> <span>Authorized</span>
                            </div>
                            <div className={`flex items-center space-x-1 font-bold ${["packed", "shipped", "completed"].includes(o.status) ? "text-primary" : ""}`}>
                              {["packed", "shipped", "completed"].includes(o.status) && <Check className="w-4 h-4" />}
                              <span>Packed</span>
                            </div>
                            <div className={`flex items-center space-x-1 font-bold ${["shipped", "completed"].includes(o.status) ? "text-primary" : ""}`}>
                              {["shipped", "completed"].includes(o.status) && <Check className="w-4 h-4" />}
                              <span>Shipped</span>
                            </div>
                          </div>

                          {(o.courier_name || o.tracking_number) && (
                            <div className="bg-sky-50 border border-sky-100 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900">
                              <span>
                                <strong>{o.courier_name || "Courier"}:</strong> {o.tracking_number || "Updating"}
                              </span>
                              {o.tracking_url && (
                                <a
                                  href={o.tracking_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary font-bold hover:underline"
                                >
                                  Track Package →
                                </a>
                              )}
                            </div>
                          )}

                          <div className="flex justify-end pt-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.orders.downloadInvoice(o.id, o.order_number);
                                } catch (err: any) {
                                  setError(err.message || "Failed to download invoice PDF.");
                                }
                              }}
                              className="text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 px-4 py-1.5 rounded-full transition"
                            >
                              Download Invoice PDF
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Custom Order Request Form */}
              {activeTab === "custom" && (
                <div className="bg-white p-6 sm:p-8 rounded-cozy border border-secondary/50 shadow-sm space-y-6">
                  <h2 className="text-xl font-extrabold text-foreground border-b border-secondary/30 pb-4">Request Custom Crochet Design</h2>
                  
                  {customSuccess && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
                      <ShieldCheck className="w-6 h-6 text-emerald-600" /> Custom quote submitted! Kee will review your specifications and contact you on WhatsApp/Email in 24 hours.
                    </div>
                  )}

                  <form onSubmit={handleCustomRequestSubmit} className="space-y-6">
                    <p className="text-sm text-foreground/75 leading-relaxed bg-primary/5 p-4 rounded-xl border border-primary/10">
                      Looking for custom color combinations or something completely original (e.g. customized name bouquet, custom mascot plushie)? Describe your design below and upload a sketch or Pinterest reference photo.
                    </p>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-foreground/75">Design Specifications *</label>
                      <textarea
                        rows={4}
                        required
                        placeholder="Describe the shapes, elements, flowers, size, and packaging you have in mind..."
                        value={customDesc}
                        onChange={(e) => setCustomDesc(e.target.value)}
                        className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-foreground/75">Color Palette Choices</label>
                      <input
                        type="text"
                        placeholder="e.g. Pastel Pink stems with a Butter Yellow wrapper"
                        value={customColors}
                        onChange={(e) => setCustomColors(e.target.value)}
                        className="w-full p-3 rounded-xl border border-secondary bg-white focus:outline-none focus:ring-2 focus:ring-primary/45 text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-foreground/75">Reference Image Upload (Optional)</label>
                      <label className="border-2 border-dashed border-secondary/60 hover:border-primary p-6 rounded-xl flex flex-col items-center justify-center bg-secondary/5 transition cursor-pointer">
                        <Upload className="w-8 h-8 text-secondary mb-2" />
                        <span className="text-xs font-bold text-foreground/60">
                          {uploadingRef ? "Uploading photo..." : "Click to upload reference photo (JPEG/PNG/WebP, max 5MB)"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleCustomRefUpload}
                          disabled={uploadingRef}
                          className="hidden"
                        />
                      </label>
                      {customRefImages.length > 0 && (
                        <p className="text-[11px] font-bold text-emerald-700">
                          ✓ {customRefImages.length} reference image(s) attached
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={authLoading || uploadingRef}
                        className="bg-primary text-white hover:bg-primary/95 px-8 py-3 rounded-full font-bold shadow text-sm transition flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" /> Submit Custom Design Request
                      </button>
                      <a
                        href={buildWhatsAppUrl(
                          `Hi Kee Crochet! I'd like a custom crochet order.\nDetails: ${customDesc || "(I'll share details)"}\nColors: ${customColors || "Open to suggestions"}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-emerald-600 text-white hover:bg-emerald-700 px-6 py-3 rounded-full font-bold shadow text-sm transition flex items-center gap-1.5"
                      >
                        Chat on WhatsApp
                      </a>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

        {/* Saved Wishlist Section (accessible anytime, no login required) */}
        {wishlist.length > 0 && (
          <section className="mt-12 bg-white p-6 sm:p-8 rounded-cozy border border-secondary/50 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-secondary/30 pb-3">
              <h2 className="text-lg font-extrabold text-foreground flex items-center gap-2">
                <Heart className="w-5 h-5 text-rose-500 fill-rose-500" /> Saved Wishlist ({wishlist.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {wishlist.map((item) => (
                <div key={item.id} className="border border-secondary/40 rounded-2xl p-4 flex flex-col justify-between gap-3 bg-yarn-cream/10">
                  <Link href={`/products/${item.slug}`} className="space-y-1 hover:text-primary transition">
                    <p className="font-bold text-sm text-foreground line-clamp-1">{item.title}</p>
                    <p className="text-xs font-extrabold text-primary">₹{Number(item.price).toFixed(0)}</p>
                  </Link>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/products/${item.slug}`}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      View Item →
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(item)}
                      className="text-foreground/40 hover:text-rose-600 transition p-1"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex flex-col min-h-screen items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-foreground/75 font-semibold">Loading Dashboard...</p>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}
