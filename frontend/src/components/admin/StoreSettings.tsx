"use client";

import { useState, useEffect } from "react";
import { Shield, Truck, CreditCard, Cloud, Info, Check, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";

export default function StoreSettings() {
  const [freeThreshold, setFreeThreshold] = useState("999");
  const [standardFee, setStandardFee] = useState("60");
  const [giftWrapFee, setGiftWrapFee] = useState("50");
  const [deliveryEstimate, setDeliveryEstimate] = useState("3-5 business days");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      try {
        const data = await api.admin.getSettings();
        const ship = data?.shipping;
        if (ship) {
          if (ship.free_threshold !== undefined) setFreeThreshold(String(ship.free_threshold));
          if (ship.standard_fee !== undefined) setStandardFee(String(ship.standard_fee));
          if (ship.gift_wrap_unit_fee !== undefined) setGiftWrapFee(String(ship.gift_wrap_unit_fee));
          if (ship.delivery_estimate) setDeliveryEstimate(String(ship.delivery_estimate));
        }
      } catch (err: any) {
        setError(err.message || "Failed to load store settings.");
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess("");
    setError("");
    try {
      await api.admin.updateSetting(
        "shipping",
        {
          free_threshold: parseFloat(freeThreshold) || 999,
          standard_fee: parseFloat(standardFee) || 60,
          gift_wrap_unit_fee: parseFloat(giftWrapFee) || 50,
          processing_days: "1-2 business days",
          delivery_estimate: deliveryEstimate.trim() || "3-5 business days",
          supported_countries: ["IN"],
        },
        "General shipping fee rules and delivery timelines"
      );
      setSuccess("Store shipping & gift wrap rules saved live to the database.");
      setTimeout(() => setSuccess(""), 3500);
    } catch (err: any) {
      setError(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-foreground">Store Configuration & Policies</h2>
        <p className="text-xs text-foreground/60">Live server-authoritative shipping rates, gift wrap fees, and gateway health</p>
      </div>

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold p-3.5 rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" /> {success}
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold p-3.5 rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600" /> {error}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white p-6 sm:p-7 rounded-2xl border border-secondary/40 shadow-sm space-y-5">
        <h3 className="font-extrabold text-sm text-foreground flex items-center gap-2">
          <Truck className="w-4 h-4 text-primary" /> Authoritative Shipping & Packaging Rules
        </h3>

        {loading ? (
          <p className="text-xs text-foreground/50">Loading settings...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground/50">Free Shipping Threshold (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={freeThreshold}
                onChange={(e) => setFreeThreshold(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-secondary text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground/50">Standard Delivery Fee (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={standardFee}
                onChange={(e) => setStandardFee(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-secondary text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground/50">Gift Wrapping Fee / Item (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={giftWrapFee}
                onChange={(e) => setGiftWrapFee(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-secondary text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground/50">Delivery Estimate</label>
              <input
                type="text"
                value={deliveryEstimate}
                onChange={(e) => setDeliveryEstimate(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-secondary text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-xs text-amber-800 flex items-center gap-2 flex-1">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>Changes apply immediately to cart quotes, checkout totals, and free-shipping coupons.</span>
          </div>
          <button
            type="submit"
            disabled={saving || loading}
            className="bg-primary text-white hover:bg-primary/95 px-6 py-2.5 rounded-full text-xs font-bold shadow transition disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      {/* Service & Gateway Health */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-secondary/40 shadow-sm space-y-5">
        <h3 className="font-extrabold text-sm text-foreground flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-600" /> Gateway & Infrastructure Integrations
        </h3>

        <div className="divide-y divide-secondary/20 text-xs">
          <div className="py-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-foreground/40" /> Razorpay + Cash on Delivery
              </p>
              <p className="text-[11px] text-foreground/50">HMAC signature verification, webhook idempotency & COD support</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
              Active (INR)
            </span>
          </div>

          <div className="py-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-foreground/40" /> Storage Engine (PIL / WebP)
              </p>
              <p className="text-[11px] text-foreground/50">EXIF sanitization, WebP compression, and Cloudinary support</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
              Active
            </span>
          </div>

          <div className="py-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-foreground/40" /> Session Security & Token Rotation
              </p>
              <p className="text-[11px] text-foreground/50">Hashed OTPs, short-lived JWTs, audit logging & revocation table</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
              Enforced
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
