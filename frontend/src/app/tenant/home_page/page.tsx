"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import {
  CreditCard,
  Building2,
  Bell,
  CheckCircle2,
  ArrowUpRight,
  Clock,
  Droplets,
  Zap,
  Calendar,
  AlertCircle,
  Wallet,
  Wrench,
  MessageSquare,
  ArrowRight,
} from "lucide-react";

function AnimatedBalance({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (value > 0) {
      let start = 0;
      const end = value;
      const duration = 600;
      const increment = end / (duration / 16);

      const timer = setInterval(() => {
        start += increment;
        if (start >= end) {
          setDisplayValue(end);
          clearInterval(timer);
        } else {
          setDisplayValue(Math.floor(start));
        }
      }, 16);
      return () => clearInterval(timer);
    } else {
      setDisplayValue(0);
    }
  }, [value]);

  return <>₱{displayValue.toLocaleString()}</>;
}

export default function TenantDashboard() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [userName, setUserName] = useState("Resident");
  const [currentBill, setCurrentBill] = useState<any>(null);

  const [tenantData, setTenantData] = useState<{
    balanceDue: number;
    recentTransactions: any[];
    recentActivities: any[];
    status: string;
    roomNumber: string | null;
    unreadCount: number;
    announcements: any[];
  }>({
    balanceDue: 0,
    recentTransactions: [],
    recentActivities: [],
    status: "Pending",
    roomNumber: null,
    unreadCount: 0,
    announcements: [],
  });

  const fetchDashboardData = async () => {
    try {
      const [dashboardRes, unreadRes, announcementsRes, currentBillRes] =
        await Promise.all([
          api.get("/tenant/dashboard"),
          api
            .get("/tenant/chat/unread")
            .catch(() => ({ data: { unreadCount: 0 } })),
          api.get("/tenant/announcements").catch(() => ({ data: [] })),
          api.get("/tenant/bill/current").catch(() => ({ data: null })),
        ]);
      const { data } = dashboardRes;
      if (currentBillRes?.data) {
        setCurrentBill(currentBillRes.data);
      }
      setTenantData({
        balanceDue: parseFloat(data.balanceDue) || 0,
        status: data.status || "Pending",
        roomNumber: data.roomNumber,
        recentTransactions: (data.recentTransactions || []).map((tx: any) => ({
          id: tx.id,
          type: tx.amount_paid ? "payment" : "charge",
          description: tx.billing_month
            ? `${tx.billing_month} Statement`
            : tx.description || "Payment Received",
          paymentMethod: tx.payment_method || "E-Wallet",
          referenceNumber:
            tx.reference_number ||
            (tx.id ? `REF-${String(tx.id).padStart(6, "0")}` : "—"),
          invoiceNumber: tx.invoice_number || null,
          date:
            tx.payment_date || tx.created_at
              ? new Date(tx.payment_date || tx.created_at).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric", year: "numeric" },
                )
              : "N/A",
          amount: parseFloat(tx.amount_paid || tx.total_amount || 0),
          status:
            tx.status === "Verified" || tx.status === "Approved"
              ? "Verified"
              : tx.status || "Paid",
        })),
        recentActivities: (data.recentActivities || []).map((act: any) => ({
          id: act.id,
          title: act.title || "Account Update",
          detail: act.detail || "",
          category: act.category || "Account",
          status:
            act.status === "Verified" || act.status === "Approved"
              ? "Verified"
              : act.status || "Updated",
          date: act.date
            ? new Date(act.date).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })
            : "N/A",
        })),
        unreadCount: unreadRes.data?.unreadCount || 0,
        announcements: announcementsRes.data || [],
      });
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsMounted(true);
    if (typeof window !== "undefined") {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          const parsed = JSON.parse(userStr);
          if (parsed.name) setUserName(parsed.name);
        } catch (e) {}
      }
    }
    fetchDashboardData();

    const handleRefresh = () => {
      fetchDashboardData();
    };
    window.addEventListener("renttrack-refresh-data", handleRefresh);
    window.addEventListener("renttrack_refresh_all", handleRefresh);
    return () => {
      window.removeEventListener("renttrack-refresh-data", handleRefresh);
      window.removeEventListener("renttrack_refresh_all", handleRefresh);
    };
  }, []);

  const today = new Date();
  const billDueDate = currentBill?.dueDate
    ? new Date(currentBill.dueDate)
    : new Date(today.getFullYear(), today.getMonth() + 1, 5);
  const daysUntilDue = Math.ceil(
    (billDueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  const isOverdue =
    currentBill &&
    currentBill.remainingBalance > 0 &&
    (currentBill.status === "Overdue" || daysUntilDue < 0);
  const isDueSoon =
    currentBill &&
    currentBill.remainingBalance > 0 &&
    !isOverdue &&
    daysUntilDue <= 3;

  const totalPaidThisYear = (tenantData.recentTransactions || [])
    .filter(
      (tx: any) =>
        tx.type === "payment" &&
        (tx.status === "Paid" ||
          tx.status === "Approved" ||
          tx.status === "Verified"),
    )
    .reduce((sum: number, tx: any) => sum + (tx.amount || 0), 0);

  const latestAnnouncement =
    tenantData.announcements && tenantData.announcements.length > 0
      ? tenantData.announcements.find((a: any) => {
          if (!a?.created_at) return false;
          const ageMs = Date.now() - new Date(a.created_at).getTime();
          return ageMs >= 0 && ageMs < 24 * 60 * 60 * 1000;
        }) || null
      : null;

  const formatDueDateDisplay = (dateValue: any) => {
    if (!dateValue) return "5th of the month";
    try {
      const d = new Date(dateValue);
      if (isNaN(d.getTime())) return String(dateValue);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return String(dateValue);
    }
  };

  // SKELETON LOADER
  if (isLoading || !isMounted) {
    return (
      <div
        className="w-full flex-1 flex flex-col gap-5 pb-6 font-sans text-slate-900 dark:text-slate-100 animate-pulse"
        suppressHydrationWarning
      >
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-2">
            <div className="h-7 w-56 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>
            <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded-md"></div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-32 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>
            <div className="h-9 w-32 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>
          </div>
        </div>

        {/* 2-Column Responsive Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 xl:col-span-8 space-y-5">
            <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"></div>
            <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"></div>
          </div>
          <div className="lg:col-span-5 xl:col-span-4 space-y-5">
            <div className="h-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"></div>
            <div className="h-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"></div>
          </div>
        </div>
      </div>
    );
  }

  const remainingBalance = Number(
    currentBill?.remainingBalance ?? tenantData.balanceDue ?? 0,
  );
  const hasActiveBalance = remainingBalance > 0;

  return (
    <div
      className="w-full flex-1 flex flex-col gap-5 pb-8 font-sans text-slate-900 dark:text-slate-100"
      suppressHydrationWarning
    >
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
            Hello, {userName.split(" ")[0] || "Resident"}
          </h1>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            <Building2 className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>
              Assigned Room:{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {tenantData.roomNumber &&
                String(tenantData.roomNumber).trim() !== "" &&
                String(tenantData.roomNumber).toLowerCase() !== "null"
                  ? `Room ${tenantData.roomNumber}`
                  : "Not Assigned"}
              </strong>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track your monthly billing statement, verified payment receipts, and
            room notices.
          </p>
        </div>
      </div>

      {/* Critical Alert (Overdue, Due Soon or Announcement) */}
      {isOverdue && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900 dark:text-rose-200">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-bold text-rose-900 dark:text-rose-200">
                  Statement Overdue
                </span>
                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-200/60 dark:bg-rose-900/80 text-rose-900 dark:text-rose-200">
                  {currentBill?.month || "Current Cycle"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-300/90 mt-0.5">
                Balance of{" "}
                <strong className="font-mono font-bold text-rose-950 dark:text-rose-100">
                  ₱{remainingBalance.toLocaleString()}
                </strong>{" "}
                was due on {formatDueDateDisplay(currentBill?.dueDate)}. Settle
                now to maintain your active room reservation.
              </p>
            </div>
          </div>
          <Link
            href="/tenant/bill_and_payment"
            className="px-3.5 py-2 text-xs sm:text-[13px] font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors shrink-0 flex items-center gap-1.5 self-start sm:self-center shadow-xs"
          >
            <span>Settle via E-Wallet</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {!isOverdue && isDueSoon && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                  Invoice Due Soon
                </span>
                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200">
                  {currentBill?.month || "Current Cycle"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-amber-700 dark:text-amber-300/90 mt-0.5">
                Balance of{" "}
                <strong className="font-mono font-bold text-amber-950 dark:text-amber-100">
                  ₱{remainingBalance.toLocaleString()}
                </strong>{" "}
                is due on {formatDueDateDisplay(currentBill?.dueDate)} (
                {daysUntilDue} day{daysUntilDue === 1 ? "" : "s"} left).
              </p>
            </div>
          </div>
          <Link
            href="/tenant/bill_and_payment"
            className="px-3.5 py-2 text-xs sm:text-[13px] font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white transition-colors shrink-0 flex items-center gap-1.5 self-start sm:self-center shadow-xs"
          >
            <span>Pay Statement</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {latestAnnouncement && (
        <div className="bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 rounded-xl p-4 flex items-start gap-3 shadow-2xs">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                Notice
              </span>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                {latestAnnouncement.title}
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                &bull;{" "}
                {new Date(latestAnnouncement.created_at).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric", year: "numeric" },
                )}
              </span>
            </div>
            {latestAnnouncement.content && (
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap break-words">
                {latestAnnouncement.content}
              </p>
            )}
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              Posted by:{" "}
              {latestAnnouncement.created_by_name &&
              !latestAnnouncement.created_by_name
                .toLowerCase()
                .includes("master")
                ? latestAnnouncement.created_by_name
                : "Boarding House Management"}
            </p>
          </div>
        </div>
      )}

      {/* Main Dashboard*/}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Active Bill */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          {/* Active Monthly Billing Statement */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CreditCard className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    Current Statement &bull;{" "}
                    {currentBill?.month || "Active Billing Cycle"}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Invoice Ref:{" "}
                  <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                    {currentBill?.invoice_number ||
                      (currentBill?.id
                        ? `INV-${String(currentBill.id).padStart(6, "0")}`
                        : "No Pending Statement")}
                  </span>
                </p>
              </div>

              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider shrink-0 self-start sm:self-center ${
                  !currentBill?.hasBill
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    : remainingBalance <= 0 || currentBill.status === "Paid"
                      ? "bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-500/30"
                      : isOverdue
                        ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
                        : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30"
                }`}
              >
                {!currentBill?.hasBill
                  ? "Settled"
                  : remainingBalance <= 0
                    ? "Paid"
                    : currentBill.status || "Unpaid"}
              </span>
            </div>

            {/* Bill Summary Strip */}
            <div className="p-5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Amount Due
                </span>
                <div
                  className={`text-2xl sm:text-3xl font-black font-mono mt-0.5 ${
                    hasActiveBalance
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-teal-600 dark:text-teal-400"
                  }`}
                >
                  ₱{remainingBalance.toLocaleString()}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Due Date: {formatDueDateDisplay(currentBill?.dueDate)}
                  </span>
                </div>
              </div>

              <Link
                href="/tenant/bill_and_payment"
                className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 shrink-0 ${
                  hasActiveBalance
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                    : "bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-2xs"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {hasActiveBalance
                    ? "Pay via QR Ph / E-Wallet"
                    : "View Statement Breakdown"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Line-item statement breakdown */}
            <div className="p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Itemized Statement Breakdown
              </h3>

              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <span>Base Room Rent</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    ₱
                    {Number(currentBill?.breakdown?.rent || 0).toLocaleString()}
                  </dd>
                </div>

                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                    <span>Water Utility (Fixed Rate)</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    ₱
                    {Number(
                      currentBill?.hasBill
                        ? (currentBill?.breakdown?.water ?? 300)
                        : 300,
                    ).toLocaleString()}
                  </dd>
                </div>

                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    <span>Electricity Utility</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    ₱
                    {Number(
                      currentBill?.hasBill
                        ? (currentBill?.breakdown?.electricity ?? 500)
                        : 500,
                    ).toLocaleString()}
                  </dd>
                </div>

                {(currentBill?.additionalCharges &&
                currentBill.additionalCharges.length > 0
                  ? currentBill.additionalCharges
                  : (currentBill?.breakdown?.other || 0) > 0
                    ? [
                        {
                          label:
                            currentBill?.notes &&
                            currentBill.notes !== "Auto-generated bill"
                              ? currentBill.notes
                              : "Additional Charge",
                          amount: currentBill.breakdown.other,
                        },
                      ]
                    : []
                ).map(
                  (charge: { label: string; amount: number }, idx: number) => (
                    <div
                      key={idx}
                      className="py-2.5 flex items-center justify-between"
                    >
                      <dt className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                        <span className="truncate">{charge.label}</span>
                      </dt>
                      <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        ₱{Number(charge.amount || 0).toLocaleString()}
                      </dd>
                    </div>
                  ),
                )}

                <div className="pt-3 pb-1 flex items-center justify-between">
                  <dt className="font-bold text-slate-900 dark:text-slate-100">
                    Total Statement Amount
                  </dt>
                  <dd className="font-mono font-bold text-base text-slate-900 dark:text-slate-100">
                    ₱{Number(currentBill?.totalAmount || 0).toLocaleString()}
                  </dd>
                </div>

                <div className="pt-2 flex items-center justify-between text-teal-600 dark:text-teal-400">
                  <dt className="font-medium">Less: Total Payments Credited</dt>
                  <dd className="font-mono font-bold">
                    -₱{Number(currentBill?.amountPaid || 0).toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Payment History & Official Receipts */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4.5 h-4.5 text-teal-600 dark:text-teal-400" />
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Payment History &amp; Receipts
                </h2>
              </div>
              <Link
                href="/tenant/bill_and_payment"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                <span>View all in Billing</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="p-0">
              {tenantData.recentTransactions &&
              tenantData.recentTransactions.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tenantData.recentTransactions
                    .slice(0, 5)
                    .map((tx: any, idx: number) => (
                      <div
                        key={tx.id || idx}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {tx.description}
                            </p>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {tx.paymentMethod || "E-Wallet"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                            <span>{tx.referenceNumber}</span>
                            <span>&bull;</span>
                            <span>{tx.date}</span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                            ₱{Number(tx.amount || 0).toLocaleString()}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 dark:bg-teal-400"></span>
                            <span>{tx.status || "Verified"}</span>
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                  <Wallet className="w-8 h-8 opacity-40 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No payment records yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    Once you pay your rent or utilities via GCash, Maya, or cash
                    at the office, official receipts will be listed here.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT RAIL (lg:col-span-5 xl:col-span-4): Account Snapshot, Quick Actions & Recent Activity */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5">
          {/* Account Snapshot Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Account Overview
            </h2>

            <div className="mt-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Total Unsettled Balance
              </span>
              <div
                className={`text-2xl sm:text-3xl font-black font-mono mt-0.5 ${
                  tenantData.balanceDue > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                <AnimatedBalance value={tenantData.balanceDue} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {tenantData.balanceDue > 0
                  ? "Requires settlement to avoid late fees"
                  : "All current invoices are settled in full"}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Total Paid (Year)
                </span>
                <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5 block truncate">
                  ₱{totalPaidThisYear.toLocaleString()}
                </span>
              </div>

              <Link
                href="/tenant/my_room"
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition-colors block group"
              >
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                  My Room Unit
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 flex items-center justify-between">
                  <span className="truncate">
                    {tenantData.roomNumber
                      ? `Room ${tenantData.roomNumber}`
                      : "View Room"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            </div>
          </section>

          {/* Recent Activity Timeline */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Account Activity Log</span>
              </h2>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                {tenantData.recentActivities.length} event
                {tenantData.recentActivities.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="mt-3">
              {tenantData.recentActivities &&
              tenantData.recentActivities.length > 0 ? (
                <div className="space-y-3">
                  {tenantData.recentActivities
                    .slice(0, 5)
                    .map((act: any, i: number) => {
                      const isPositive =
                        act.status === "Verified" ||
                        act.status === "Paid" ||
                        act.status === "Resolved" ||
                        act.status === "Active";
                      const isWarning =
                        act.status === "Pending" ||
                        act.status === "In Progress" ||
                        act.status === "Partial";

                      return (
                        <div
                          key={act.id || i}
                          className="flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  isPositive
                                    ? "bg-teal-500"
                                    : isWarning
                                      ? "bg-amber-500"
                                      : "bg-slate-400"
                                }`}
                              />
                              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {act.title}
                              </p>
                            </div>
                            {act.detail && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-3 mt-0.5 line-clamp-2">
                                {act.detail}
                              </p>
                            )}
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 pl-3 block font-mono mt-0.5">
                              {act.date}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                              isPositive
                                ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400"
                                : isWarning
                                  ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {act.status}
                          </span>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="p-4 text-center text-slate-500 dark:text-slate-400">
                  <p className="text-xs">No recent account events</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
