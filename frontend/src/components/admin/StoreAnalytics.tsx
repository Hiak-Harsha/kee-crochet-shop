"use client";

import { useMemo, useState, useEffect } from "react";
import { Award, Download, Users, Ticket, RefreshCcw, CreditCard, TrendingUp } from "lucide-react";
import { Order, api } from "@/lib/api";

interface StoreAnalyticsProps {
  orders: Order[];
  stats: {
    total_sales: number;
    total_orders: number;
    average_order_value: number;
  };
}

interface ProductStat {
  title: string;
  count: number;
  revenue: number;
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? "");
  // Prevent CSV formula injection in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function StoreAnalytics({
  orders,
  stats,
}: StoreAnalyticsProps) {
  const [serverAnalytics, setServerAnalytics] = useState<any | null>(null);

  useEffect(() => {
    let active = true;
    api.admin.getAnalytics()
      .then((data) => {
        if (active && data) {
          setServerAnalytics(data);
        }
      })
      .catch(() => {
        // Fallback to client calculations
      });
    return () => { active = false; };
  }, []);

  const fallbackTopProducts: ProductStat[] = useMemo(() => {
    const productStats = new Map<string, ProductStat>();
    for (const order of orders) {
      if (order.status === "cancelled" || order.status === "refunded") continue;
      for (const item of order.items || []) {
        const key = item.product_id;
        const existing = productStats.get(key);
        if (existing) {
          existing.count += item.quantity;
          existing.revenue += item.total_price || (item.unit_price * item.quantity);
        } else {
          productStats.set(key, {
            title: item.product_title,
            count: item.quantity,
            revenue: item.total_price || (item.unit_price * item.quantity),
          });
        }
      }
    }
    return Array.from(productStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders]);

  const topProducts: ProductStat[] = serverAnalytics?.top_products?.length
    ? serverAnalytics.top_products.map((p: any) => ({
        title: p.title,
        count: p.units_sold,
        revenue: p.revenue,
      }))
    : fallbackTopProducts;

  const grossRevenue = serverAnalytics?.gross_revenue ?? stats.total_sales;
  const netRevenue = serverAnalytics?.net_revenue ?? stats.total_sales;
  const refunds = serverAnalytics?.refunds ?? 0;
  const customerCount = serverAnalytics?.customer_count ?? 0;
  const couponUsageCount = serverAnalytics?.coupon_usage_count ?? 0;
  const totalCouponDiscounts = serverAnalytics?.total_coupon_discounts ?? 0;
  const aov = serverAnalytics?.average_order_value ?? stats.average_order_value;

  const giftWrapOrders = orders.filter((o) => o.gift_wrap_fee > 0).length;
  const giftWrapPercentage = orders.length > 0 ? ((giftWrapOrders / orders.length) * 100).toFixed(1) : "0";

  const freeShippingOrders = orders.filter((o) => o.shipping_fee === 0).length;
  const freeShippingPercentage = orders.length > 0 ? ((freeShippingOrders / orders.length) * 100).toFixed(1) : "0";

  // COD vs Online Payment split
  const paymentSplit = useMemo(() => {
    let codCount = 0;
    let codRevenue = 0;
    let onlineCount = 0;
    let onlineRevenue = 0;
    for (const o of orders) {
      if (o.status === "cancelled" || o.status === "refunded") continue;
      if ((o.payment_method || "razorpay") === "cod") {
        codCount += 1;
        codRevenue += o.total;
      } else {
        onlineCount += 1;
        onlineRevenue += o.total;
      }
    }
    const totalCount = codCount + onlineCount;
    const onlinePct = totalCount > 0 ? Math.round((onlineCount / totalCount) * 100) : 0;
    const codPct = totalCount > 0 ? 100 - onlinePct : 0;
    return { codCount, codRevenue, onlineCount, onlineRevenue, onlinePct, codPct };
  }, [orders]);

  // Status counts
  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of orders) {
      map[o.status] = (map[o.status] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [orders]);

  // Last 7 days revenue bars
  const dailyRevenue = useMemo(() => {
    const days: { key: string; label: string; revenue: number; count: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-IN", { weekday: "short" });
      days.push({ key, label, revenue: 0, count: 0 });
    }
    for (const o of orders) {
      if (o.status === "cancelled" || o.status === "refunded") continue;
      const key = (o.created_at || "").slice(0, 10);
      const bucket = days.find((d) => d.key === key);
      if (bucket) {
        bucket.revenue += o.total;
        bucket.count += 1;
      }
    }
    const maxRev = Math.max(1, ...days.map((d) => d.revenue));
    return { days, maxRev };
  }, [orders]);

  const handleExportCsv = () => {
    const headers = [
      "Order Number",
      "Date",
      "Customer",
      "Phone",
      "City",
      "State",
      "PIN",
      "Status",
      "Payment Method",
      "Subtotal (INR)",
      "Gift Wrap (INR)",
      "Shipping (INR)",
      "Coupon Code",
      "Discount (INR)",
      "Total (INR)",
      "Tracking Number",
    ];
    const rows = orders.map((o) => [
      o.order_number,
      new Date(o.created_at).toISOString().slice(0, 10),
      o.shipping_address?.full_name || "",
      o.shipping_address?.phone || "",
      o.shipping_address?.city || "",
      o.shipping_address?.state || "",
      o.shipping_address?.postal_code || "",
      o.status,
      (o.payment_method || "razorpay").toUpperCase(),
      o.subtotal.toFixed(2),
      o.gift_wrap_fee.toFixed(2),
      o.shipping_fee.toFixed(2),
      o.coupon_code || "",
      o.coupon_discount.toFixed(2),
      o.total.toFixed(2),
      o.tracking_number || "",
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kee-crochet-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-foreground">Commerce Analytics & Trends</h2>
          <p className="text-xs text-foreground/60">Server-verified revenue, customer growth, payment splits, and exportable reports</p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={orders.length === 0}
          className="bg-white border border-secondary hover:bg-secondary/15 text-foreground text-xs font-bold px-4 py-2.5 rounded-full shadow-sm transition flex items-center gap-1.5 disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-primary" /> Export Orders CSV
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50">Gross Revenue</p>
          <p className="text-2xl font-black text-foreground mt-1">₹{grossRevenue.toFixed(2)}</p>
          <p className="text-[11px] text-emerald-600 font-bold mt-1">Server-verified sales</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50">Net Revenue</p>
          <p className="text-2xl font-black text-primary mt-1">₹{netRevenue.toFixed(2)}</p>
          <p className="text-[11px] text-foreground/50 font-semibold mt-1">Subtotal after discounts</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50">Average Order Value</p>
          <p className="text-2xl font-black text-foreground mt-1">₹{aov.toFixed(2)}</p>
          <p className="text-[11px] text-foreground/50 font-semibold mt-1">Per completed order</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50 flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> Customers
          </p>
          <p className="text-2xl font-black text-foreground mt-1">{customerCount}</p>
          <p className="text-[11px] text-foreground/50 font-semibold mt-1">Registered shoppers</p>
        </div>
      </div>

      {/* Secondary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50 flex items-center gap-1">
            <Ticket className="w-3.5 h-3.5" /> Coupon Discounts
          </p>
          <p className="text-xl font-black text-emerald-700 mt-1">₹{totalCouponDiscounts.toFixed(2)}</p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">{couponUsageCount} redemptions</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50 flex items-center gap-1">
            <RefreshCcw className="w-3.5 h-3.5" /> Refunds
          </p>
          <p className="text-xl font-black text-rose-700 mt-1">₹{refunds.toFixed(2)}</p>
          <p className="text-[11px] text-foreground/50 font-semibold mt-1">Total refunded value</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50">Gift Wrap Adoption</p>
          <p className="text-xl font-black text-purple-700 mt-1">{giftWrapPercentage}%</p>
          <p className="text-[11px] text-purple-600 font-semibold mt-1">{giftWrapOrders} orders gift-wrapped</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-secondary/40 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground/50">Free Shipping Ratio</p>
          <p className="text-xl font-black text-emerald-700 mt-1">{freeShippingPercentage}%</p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">Orders &gt;= ₹999</p>
        </div>
      </div>

      {/* 7-Day Revenue Chart & Payment Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm space-y-5">
          <h3 className="font-extrabold text-sm text-foreground flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Last 7 Days Revenue
          </h3>
          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-40 pt-4">
            {dailyRevenue.days.map((day) => {
              const heightPct = day.revenue > 0 ? Math.max(8, Math.round((day.revenue / dailyRevenue.maxRev) * 100)) : 4;
              return (
                <div key={day.key} className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="text-[9px] font-bold text-foreground/60">
                    {day.revenue > 0 ? `₹${Math.round(day.revenue)}` : ""}
                  </span>
                  <div className="w-full flex items-end justify-center h-28 bg-secondary/15 rounded-lg overflow-hidden p-0.5">
                    <div
                      className={`w-full rounded-md transition-all ${day.revenue > 0 ? "bg-primary" : "bg-secondary/40"}`}
                      style={{ height: `${heightPct}%` }}
                      title={`${day.label}: ₹${day.revenue.toFixed(2)} (${day.count} orders)`}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-foreground/60">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm space-y-5">
          <h3 className="font-extrabold text-sm text-foreground flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary" /> Payment Split
          </h3>
          <div className="space-y-4">
            <div className="w-full h-3 rounded-full bg-secondary/20 overflow-hidden flex">
              <div className="bg-primary h-full transition-all" style={{ width: `${paymentSplit.onlinePct}%` }} />
              <div className="bg-emerald-500 h-full transition-all" style={{ width: `${paymentSplit.codPct}%` }} />
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-bold text-foreground">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" /> Online (Razorpay)
                </span>
                <span className="font-black text-foreground">
                  {paymentSplit.onlinePct}% ({paymentSplit.onlineCount})
                </span>
              </div>
              <p className="text-[11px] text-foreground/55 pl-4">₹{paymentSplit.onlineRevenue.toFixed(2)}</p>

              <div className="flex items-center justify-between pt-2">
                <span className="flex items-center gap-2 font-bold text-foreground">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Cash on Delivery
                </span>
                <span className="font-black text-foreground">
                  {paymentSplit.codPct}% ({paymentSplit.codCount})
                </span>
              </div>
              <p className="text-[11px] text-foreground/55 pl-4">₹{paymentSplit.codRevenue.toFixed(2)}</p>
            </div>
          </div>

          {statusCounts.length > 0 && (
            <div className="pt-4 border-t border-secondary/20 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-foreground/50">Order Status Mix</p>
              <div className="flex flex-wrap gap-1.5">
                {statusCounts.map(([st, cnt]) => (
                  <span key={st} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-secondary/20 text-foreground/80">
                    {st.replace("_", " ")}: {cnt}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top Products Table */}
      <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm space-y-4">
        <h3 className="font-extrabold text-base text-foreground flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-500" /> Best Selling Crochet Creations
        </h3>

        {topProducts.length === 0 ? (
          <p className="text-xs text-foreground/50 py-8 text-center">No sales records to rank best sellers yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary/15 text-foreground/60 font-bold uppercase tracking-wider border-b border-secondary/30">
                <tr>
                  <th className="p-3">Rank</th>
                  <th className="p-3">Product Name</th>
                  <th className="p-3">Units Sold</th>
                  <th className="p-3 text-right">Revenue Generated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary/20">
                {topProducts.map((tp, idx) => (
                  <tr key={idx} className="hover:bg-secondary/5 transition">
                    <td className="p-3 font-bold text-foreground">
                      <span className="w-6 h-6 rounded-full bg-secondary/20 flex items-center justify-center text-xs font-black">
                        #{idx + 1}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-foreground">{tp.title}</td>
                    <td className="p-3 font-semibold text-foreground/80">{tp.count} units</td>
                    <td className="p-3 font-black text-foreground text-right">₹{tp.revenue.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
