"use client";

import { useState, useEffect } from "react";
import { Star, Sparkles, AlertCircle, MessageSquare, Check, EyeOff, Flag } from "lucide-react";
import { api, Product } from "@/lib/api";

interface ReviewModeratorProps {
  products: Product[];
}

interface AdminReviewItem {
  id: string;
  product_id: string;
  product_title: string;
  user_name: string;
  rating: number;
  comment: string;
  is_verified_purchase?: boolean;
  is_approved?: boolean;
  is_flagged?: boolean;
  created_at: string;
}

export default function ReviewModerator({ products }: ReviewModeratorProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>("all");
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAllReviews = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.admin.getReviews();
      setReviews(data || []);
    } catch (err: any) {
      console.error("Failed to load reviews:", err);
      setError(err.message || "Failed to load reviews.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllReviews();
  }, []);

  const visibleReviews =
    selectedProductId === "all"
      ? reviews
      : reviews.filter((r) => r.product_id === selectedProductId);

  const handleModerate = async (reviewId: string, payload: { is_approved?: boolean; is_flagged?: boolean }) => {
    setModeratingId(reviewId);
    setError("");
    setSuccess("");
    try {
      await api.admin.moderateReview(reviewId, payload);
      setSuccess("Review moderation saved.");
      await loadAllReviews();
      setTimeout(() => setSuccess(""), 2500);
    } catch (err: any) {
      setError(err.message || "Failed to moderate review.");
    } finally {
      setModeratingId(null);
    }
  };

  const handleSummarizeReviews = async () => {
    const targetProd = selectedProductId === "all" ? visibleReviews[0]?.product_id : selectedProductId;
    if (!targetProd) return;
    setSummarizing(true);
    setError("");
    try {
      const res = await api.ai.summarizeReviews(targetProd);
      setAiSummary(res?.summary || res?.sentiment || "Reviews analyzed successfully.");
    } catch (err: any) {
      setError(err.message || "Failed to summarize reviews with AI.");
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-foreground">Review Moderator</h2>
          <p className="text-xs text-foreground/60">Approve, hide, flag verified customer reviews, and generate AI summaries</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedProductId}
            onChange={(e) => {
              setSelectedProductId(e.target.value);
              setAiSummary(null);
            }}
            className="bg-white border border-secondary text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/45"
          >
            <option value="all">All Products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>

          <button
            onClick={handleSummarizeReviews}
            disabled={summarizing || visibleReviews.length === 0}
            className="bg-primary text-white text-xs font-bold px-4 py-2 rounded-full shadow hover:bg-primary/95 transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {summarizing ? "Analyzing..." : "AI Sentiment"}
          </button>
        </div>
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

      {aiSummary && (
        <div className="bg-gradient-to-r from-primary/10 via-secondary/15 to-primary/5 p-5 rounded-2xl border border-primary/20 space-y-2">
          <div className="flex items-center gap-1.5 font-extrabold text-sm text-foreground">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>AI Review Insights & Sentiment</span>
          </div>
          <p className="text-xs text-foreground/80 leading-relaxed whitespace-pre-wrap">{aiSummary}</p>
        </div>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-xs text-foreground/50">
            Fetching customer reviews...
          </div>
        ) : visibleReviews.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-secondary/40 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-foreground/30 mx-auto" />
            <p className="font-bold text-sm text-foreground">No reviews found</p>
            <p className="text-xs text-foreground/50">Verified purchasers will be able to share feedback after delivery.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleReviews.map((rev) => (
              <div key={rev.id} className="bg-white p-5 rounded-2xl border border-secondary/40 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-xs text-foreground">{rev.user_name}</p>
                    <p className="text-[10px] text-foreground/50">{rev.product_title}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {rev.is_verified_purchase && (
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold">
                          Verified
                        </span>
                      )}
                      {rev.is_approved === false && (
                        <span className="text-[10px] text-gray-700 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded font-bold">
                          Hidden
                        </span>
                      )}
                      {rev.is_flagged && (
                        <span className="text-[10px] text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-bold">
                          Flagged
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < rev.rating ? "fill-current" : "text-gray-200"}`}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-xs text-foreground/80 leading-relaxed italic">
                  &ldquo;{rev.comment}&rdquo;
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-secondary/20">
                  <span className="text-[10px] text-foreground/40 font-mono">{rev.created_at}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={moderatingId === rev.id}
                      onClick={() => handleModerate(rev.id, { is_approved: rev.is_approved === false ? true : false })}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-lg border border-secondary hover:bg-secondary/15 flex items-center gap-1 disabled:opacity-50"
                    >
                      {rev.is_approved === false ? <><Check className="w-3 h-3 text-emerald-600" /> Approve</> : <><EyeOff className="w-3 h-3" /> Hide</>}
                    </button>
                    <button
                      type="button"
                      disabled={moderatingId === rev.id}
                      onClick={() => handleModerate(rev.id, { is_flagged: !rev.is_flagged })}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 flex items-center gap-1 disabled:opacity-50"
                    >
                      <Flag className="w-3 h-3" /> {rev.is_flagged ? "Unflag" : "Flag"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
