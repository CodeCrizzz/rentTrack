"use client";

import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import api from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import QRCode from "qrcode";
import { buildDynamicQrPhPayload } from "@/lib/qrph";
import { downloadOfficialReceiptDocx } from "@/lib/official-receipt-docx";
import {
  CreditCard,
  Calendar,
  Clock,
  CheckCircle2,
  FileText,
  Wallet,
  Download,
  Search,
  QrCode,
  Banknote,
  ArrowLeft,
  Check,
  ChevronRight,
  ShieldCheck,
  Upload,
  ScanLine,
  RefreshCw,
  Copy,
  X,
  Mail,
  Landmark,
} from "lucide-react";
import { toast } from "sonner";

type CheckoutStep = "overview" | "details" | "qrph";

const PAYMONGO_PAYMENT_METHODS = [
  {
    id: "gcash",
    label: "GCash",
    category: "E-Wallet",
    description: "Pay via GCash mobile wallet",
  },
  {
    id: "maya",
    label: "Maya",
    category: "E-Wallet",
    description: "Pay via Maya wallet or account",
  },
  {
    id: "grab_pay",
    label: "GrabPay",
    category: "E-Wallet",
    description: "Pay via GrabPay wallet",
  },
  {
    id: "qrph",
    label: "QR Ph",
    category: "QR Code",
    description: "Any PH bank or e-wallet app",
  },
  {
    id: "bpi",
    label: "BPI Online",
    category: "Online Banking",
    description: "Direct debit via BPI account",
  },
  {
    id: "ubp",
    label: "UnionBank Online",
    category: "Online Banking",
    description: "Direct debit via UnionBank",
  },
  {
    id: "card",
    label: "Credit / Debit Card",
    category: "Card",
    description: "Visa, Mastercard, or JCB",
  },
] as const;

// Per-channel presentation used by the success modal so the confirmation
// matches the online payment method the tenant actually selected.
const ONLINE_METHOD_DETAILS = {
  gcash: {
    label: "GCash",
    category: "E-Wallet",
    icon: Wallet,
    description:
      "Your GCash wallet payment was confirmed and posted to your RentTrack account.",
    ring: "bg-sky-500/15 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400 ring-sky-500/10",
    badge:
      "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-500/30",
    accent: "text-sky-600 dark:text-sky-400",
  },
  maya: {
    label: "Maya",
    category: "E-Wallet",
    icon: Wallet,
    description:
      "Your Maya wallet payment was confirmed and posted to your RentTrack account.",
    ring: "bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 ring-emerald-500/10",
    badge:
      "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30",
    accent: "text-emerald-600 dark:text-emerald-400",
  },
  grab_pay: {
    label: "GrabPay",
    category: "E-Wallet",
    icon: Wallet,
    description:
      "Your GrabPay wallet payment was confirmed and posted to your RentTrack account.",
    ring: "bg-green-500/15 dark:bg-green-500/20 text-green-600 dark:text-green-400 ring-green-500/10",
    badge:
      "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/30",
    accent: "text-green-600 dark:text-green-400",
  },
  qrph: {
    label: "QR Ph",
    category: "QR Code",
    icon: QrCode,
    description:
      "Your QR Ph payment was confirmed by your bank or e-wallet app and posted to your RentTrack account.",
    ring: "bg-indigo-500/15 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 ring-indigo-500/10",
    badge:
      "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-500/30",
    accent: "text-indigo-600 dark:text-indigo-400",
  },
  bpi: {
    label: "BPI Online",
    category: "Online Banking",
    icon: Landmark,
    description:
      "Your BPI Online payment was confirmed and posted to your RentTrack account.",
    ring: "bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 ring-rose-500/10",
    badge:
      "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/30",
    accent: "text-rose-600 dark:text-rose-400",
  },
  ubp: {
    label: "UnionBank Online",
    category: "Online Banking",
    icon: Landmark,
    description:
      "Your UnionBank Online payment was confirmed and posted to your RentTrack account.",
    ring: "bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 ring-amber-500/10",
    badge:
      "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/30",
    accent: "text-amber-600 dark:text-amber-400",
  },
  card: {
    label: "Credit / Debit Card",
    category: "Card",
    icon: CreditCard,
    description:
      "Your card payment was authorized and posted to your RentTrack account.",
    ring: "bg-violet-500/15 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400 ring-violet-500/10",
    badge:
      "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-200 dark:border-violet-500/30",
    accent: "text-violet-600 dark:text-violet-400",
  },
} as const;

type OnlineMethodId = keyof typeof ONLINE_METHOD_DETAILS;

const normalizeOnlineMethodId = (raw?: string | null): OnlineMethodId => {
  const value = (raw || "").toLowerCase();
  if (value.includes("gcash")) return "gcash";
  if (value.includes("maya")) return "maya";
  if (value.includes("grab")) return "grab_pay";
  if (value.includes("bpi")) return "bpi";
  if (value.includes("union") || value === "ubp" || value.includes("ubp"))
    return "ubp";
  if (value.includes("card")) return "card";
  return "qrph";
};

const CHANNEL_THEME: Record<
  OnlineMethodId,
  { hero: string; button: string; soft: string }
> = {
  gcash: {
    hero: "bg-gradient-to-br from-sky-500 to-blue-600 text-white",
    button: "bg-sky-600 hover:bg-sky-700",
    soft: "bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300",
  },
  maya: {
    hero: "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white",
    button: "bg-emerald-600 hover:bg-emerald-700",
    soft: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300",
  },
  grab_pay: {
    hero: "bg-gradient-to-br from-green-500 to-green-700 text-white",
    button: "bg-green-600 hover:bg-green-700",
    soft: "bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/30 text-green-700 dark:text-green-300",
  },
  qrph: {
    hero: "bg-gradient-to-br from-indigo-500 to-indigo-700 text-white",
    button: "bg-indigo-600 hover:bg-indigo-700",
    soft: "bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300",
  },
  bpi: {
    hero: "bg-gradient-to-br from-rose-600 to-red-700 text-white",
    button: "bg-rose-600 hover:bg-rose-700",
    soft: "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300",
  },
  ubp: {
    hero: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
    button: "bg-amber-600 hover:bg-amber-700",
    soft: "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300",
  },
  card: {
    hero: "bg-gradient-to-br from-violet-600 to-purple-700 text-white",
    button: "bg-violet-600 hover:bg-violet-700",
    soft: "bg-violet-50 dark:bg-violet-500/10 border-violet-200 dark:border-violet-500/30 text-violet-700 dark:text-violet-300",
  },
};

interface PendingQrPhSettlement {
  billId: number;
  amount: number;
  method: string;
  confirmed: boolean;
  referenceNumber?: string;
  startedAt: number;
  confirmedAt?: number;
  settleAt?: number;
  paidAt?: string;
  merchant?: string;
  invoice?: string;
}

const PENDING_QRPH_KEY = "renttrack_pending_qrph_bill";

const resolveReceiptUrl = (url?: string | null): string | null => {
  if (!url) return null;
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:")
  ) {
    return url;
  }
  const base = process.env.NEXT_PUBLIC_API_URL
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/?$/, "")
    : typeof window !== "undefined"
      ? `http://${window.location.hostname}:5000`
      : "http://localhost:5000";
  return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
};

const formatDate = (
  dateString: string | null | undefined,
  options?: Intl.DateTimeFormatOptions,
) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "N/A";
  return date.toLocaleDateString(
    undefined,
    options || { month: "short", day: "numeric", year: "numeric" },
  );
};

const formatPhp = (value: number) =>
  Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const normalizePaymentMethodLabel = (rawMethod?: string | null): string => {
  const raw = (rawMethod || "").trim();
  if (!raw) return "E-Wallet";
  const lower = raw.toLowerCase();
  if (lower === "cash") return "Cash";
  if (
    lower.includes("e-wallet") ||
    lower.includes("ewallet") ||
    lower.includes("gcash") ||
    lower.includes("qrph") ||
    lower.includes("qr ph") ||
    lower === "online"
  ) {
    return "E-Wallet";
  }
  return raw;
};

const defaultBill = {
  month: "No bill yet",
  dueDate: null,
  totalAmount: 0,
  amountPaid: 0,
  remainingBalance: 0,
  status: "No bill yet",
  tenantName: "Resident",
  roomNumber: null,
  breakdown: { rent: 0, water: 0, electricity: 0, other: 0, penalty: 0 },
  creationDay: 1,
  hasBill: false,
};

const clearPendingStorage = () => {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(PENDING_QRPH_KEY);
    localStorage.removeItem(PENDING_QRPH_KEY);
  } catch (e) {}
};

const readPendingStorage = (): PendingQrPhSettlement | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      sessionStorage.getItem(PENDING_QRPH_KEY) ||
      localStorage.getItem(PENDING_QRPH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingQrPhSettlement;
  } catch (e) {
    return null;
  }
};

export default function TenantPayments() {
  const [payments, setPayments] = useState<any[]>([]);
  const [currentBill, setCurrentBill] = useState<any>(defaultBill);
  const [summary, setSummary] = useState({
    monthTotal: 0,
    yearTotal: 0,
    txCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [residentName, setResidentName] = useState("Resident");

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy] = useState("date_desc");

  // Multi-step QRPh checkout states
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>("overview");
  // Alternate online-payment layout: "desktop" = two-column checkout, "compact" = stacked card
  const [detailsLayout, setDetailsLayout] = useState<"desktop" | "compact">(
    "desktop",
  );
  const [selectedPaymongoMethod, setSelectedPaymongoMethod] =
    useState<string>("gcash");
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const [generatedQrDataUrl, setGeneratedQrDataUrl] = useState("");
  const [qrDownloadCount, setQrDownloadCount] = useState(0);
  const [adminQrCode, setAdminQrCode] = useState<string | null>(null);

  // Card checkout fields
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");

  // Success modal shown upon confirmed QRPh payment settlement
  const [viewingPayment, setViewingPayment] = useState<any | null>(null);

  const [successModalData, setSuccessModalData] = useState<{
    amount: number;
    referenceNumber: string;
    invoiceNumber: string;
    paidAt: string;
    merchant: string;
    paymentMethodId?: OnlineMethodId;
  } | null>(null);

  // Optional receipt email request from the success modal
  const [sendReceiptChecked, setSendReceiptChecked] = useState(false);
  const [receiptEmail, setReceiptEmail] = useState("");
  const [isSendingReceipt, setIsSendingReceipt] = useState(false);
  const [receiptSent, setReceiptSent] = useState(false);

  // Delayed auto-settlement after returning to RentTrack
  const [pendingSettlement, setPendingSettlement] =
    useState<PendingQrPhSettlement | null>(null);
  const [secondsUntilSettled, setSecondsUntilSettled] = useState<number>(0);
  const [isCompletingPayment, setIsCompletingPayment] = useState(false);
  const isProcessingRef = useRef(false);

  const hasActiveBill = Boolean(
    currentBill &&
    (currentBill.id || currentBill.invoice_number) &&
    currentBill.status !== "Clear" &&
    currentBill.status?.toLowerCase() !== "no bill yet" &&
    currentBill.hasBill !== false,
  );

  const statementPeriodMonth = hasActiveBill
    ? currentBill.month || "No bill yet"
    : "No bill yet";
  const statementPeriodStatus = hasActiveBill
    ? currentBill.status
    : "No bill yet";
  const invoiceDisplay =
    currentBill?.invoice_number ||
    (currentBill?.id
      ? `INV-${String(currentBill.id).padStart(6, "0")}`
      : "INV-PENDING");
  const totalToPay = Number(currentBill?.remainingBalance || 0);
  const formattedTotalToPay = formatPhp(totalToPay);
  const simulatedWalletBalance = formatPhp(Math.max(25000, totalToPay + 5000));

  // Channel branding shown in the success modal (falls back to the tenant's
  // current selection, then QR Ph).
  const successMethodId =
    successModalData?.paymentMethodId ||
    normalizeOnlineMethodId(selectedPaymongoMethod);
  const successMethod =
    ONLINE_METHOD_DETAILS[successMethodId] || ONLINE_METHOD_DETAILS.qrph;
  const SuccessMethodIcon = successMethod.icon;
  const pendingMethodId = normalizeOnlineMethodId(pendingSettlement?.method);
  const pendingMethodLabel =
    (ONLINE_METHOD_DETAILS[pendingMethodId] || ONLINE_METHOD_DETAILS.qrph).label;
  const selectedChannelMeta =
    ONLINE_METHOD_DETAILS[normalizeOnlineMethodId(selectedPaymongoMethod)] ||
    ONLINE_METHOD_DETAILS.qrph;

  const fetchPaymentData = useCallback(async () => {
    try {
      const [billResponse, paymentsResponse, qrResponse] = await Promise.all([
        api.get("/tenant/bill/current").catch(() => ({ data: null })),
        api.get("/tenant/payments").catch(() => ({ data: [] })),
        api.get("/tenant/gcash-qr").catch(() => ({ data: null })),
      ]);

      if (billResponse.data) {
        setCurrentBill(billResponse.data);
        if (billResponse.data.tenantName) {
          setResidentName(billResponse.data.tenantName);
        }
      }

      if (qrResponse?.data) {
        const qr =
          qrResponse.data.qrphQrCode || qrResponse.data.gcashQrCode || null;
        setAdminQrCode(qr);
      }

      const fetchedPayments = paymentsResponse.data || [];
      setPayments(fetchedPayments);

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      let mTotal = 0;
      let yTotal = 0;

      fetchedPayments.forEach((p: any) => {
        if (
          p.status === "Paid" ||
          p.status === "Approved" ||
          p.status === "Verified"
        ) {
          const pDate = new Date(p.date || p.created_at);
          if (pDate.getFullYear() === currentYear) {
            yTotal += Number(p.amount || 0);
            if (pDate.getMonth() === currentMonth)
              mTotal += Number(p.amount || 0);
          }
        }
      });

      setSummary({
        monthTotal: mTotal,
        yearTotal: yTotal,
        txCount: fetchedPayments.length,
      });
    } catch (error) {
      console.error("Critical error fetching payment data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const autoSettlePayment = useCallback(
    async (
      targetBillId: number,
      targetAmount: number,
      referenceNumber?: string,
      methodId: OnlineMethodId = "qrph",
    ) => {
      if (isProcessingRef.current || !targetBillId) return;

      try {
        isProcessingRef.current = true;
        setIsCompletingPayment(true);

        const response = await api.post("/tenant/pay/qrph", {
          bill_id: targetBillId,
          amount: targetAmount,
          payment_method: "E-Wallet",
        });

        // The server generates the authoritative 10-digit reference. Show that
        // same value in the success dialog and in the payment history.
        const settledRef =
          response?.data?.reference_number || response?.data?.referenceNumber;
        if (settledRef) {
          setSuccessModalData((prev) =>
            prev
              ? {
                  ...prev,
                  referenceNumber: String(settledRef),
                  paymentMethodId: prev.paymentMethodId || methodId,
                }
              : prev,
          );
        }

        clearPendingStorage();
        setPendingSettlement(null);
        setSecondsUntilSettled(0);
        await fetchPaymentData();

        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("renttrack-refresh-counts"));
          window.dispatchEvent(new Event("renttrack-refresh-data"));
          window.dispatchEvent(new Event("renttrack_refresh_all"));
        }

        const settledMethod =
          ONLINE_METHOD_DETAILS[methodId] || ONLINE_METHOD_DETAILS.qrph;
        toast.success(`${settledMethod.label} Payment Settled!`, {
          description: `Your balance is now ₱0, status is Paid, and payment method is recorded as ${settledMethod.label}.`,
        });
      } catch (error: any) {
        console.error("Auto-settle payment error:", error);
        if (
          error?.response?.data?.message?.includes(
            "already been completely settled",
          )
        ) {
          clearPendingStorage();
          setPendingSettlement(null);
          setSecondsUntilSettled(0);
          await fetchPaymentData();
        } else {
          toast.error(
            "Could not finalize settlement yet. Click Refresh Now to retry.",
          );
        }
      } finally {
        setIsCompletingPayment(false);
        isProcessingRef.current = false;
      }
    },
    [fetchPaymentData],
  );

  // Initial load: hydrate user name, fetch billing data, and resume any confirmed settlement
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const userStr = localStorage.getItem("user");
        if (userStr) {
          const parsed = JSON.parse(userStr);
          if (parsed?.name) setResidentName(parsed.name);
        }
      } catch (e) {}
    }

    fetchPaymentData();

    const handleRefresh = () => {
      fetchPaymentData();
    };
    window.addEventListener("renttrack-refresh-data", handleRefresh);
    window.addEventListener("renttrack_refresh_all", handleRefresh);
    return () => {
      window.removeEventListener("renttrack-refresh-data", handleRefresh);
      window.removeEventListener("renttrack_refresh_all", handleRefresh);
    };
  }, [fetchPaymentData]);

  // Sync pending confirmed settlement from storage upon return or reload
  useEffect(() => {
    const syncConfirmedPending = () => {
      if (isProcessingRef.current) return;
      const pending = readPendingStorage();
      if (!pending || !pending.billId) return;

      // Expire stale items older than 30 mins
      if (Date.now() - pending.startedAt > 30 * 60 * 1000) {
        clearPendingStorage();
        return;
      }

      if (pending.confirmed) {
        setPendingSettlement(pending);
        setCheckoutStep("overview");

        // Display celebratory Successful Message modal upon returning to payment section
        const txVal = pending.referenceNumber || "REF-CONFIRMED";
        setSuccessModalData({
          amount: pending.amount,
          referenceNumber: txVal,
          invoiceNumber: pending.invoice || invoiceDisplay || "INV-ONLINE",
          paidAt:
            pending.paidAt ||
            new Date().toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }),
          merchant: pending.merchant || "RentTrack",
          paymentMethodId: normalizeOnlineMethodId(pending.method),
        });

        // Trigger immediate settlement update
        autoSettlePayment(
          pending.billId,
          pending.amount,
          pending.referenceNumber,
          normalizeOnlineMethodId(pending.method),
        );
      }
    };

    syncConfirmedPending();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncConfirmedPending();
      }
    };

    window.addEventListener("focus", syncConfirmedPending);
    window.addEventListener("storage", syncConfirmedPending);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("focus", syncConfirmedPending);
      window.removeEventListener("storage", syncConfirmedPending);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Reset the receipt form whenever a new success modal is shown
  useEffect(() => {
    if (successModalData) {
      setSendReceiptChecked(false);
      setReceiptEmail("");
      setReceiptSent(false);
    }
  }, [successModalData]);

  // Delayed settlement ticker while on overview
  useEffect(() => {
    if (checkoutStep !== "overview" || !pendingSettlement?.confirmed) return;

    const settleTarget =
      pendingSettlement.settleAt ||
      (pendingSettlement.confirmedAt || pendingSettlement.startedAt) + 8000;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((settleTarget - Date.now()) / 1000));
      setSecondsUntilSettled(rem);
      if (rem <= 0 && !isProcessingRef.current) {
        autoSettlePayment(
          pendingSettlement.billId,
          pendingSettlement.amount,
          pendingSettlement.referenceNumber,
          normalizeOnlineMethodId(pendingSettlement.method),
        );
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [checkoutStep, pendingSettlement, autoSettlePayment]);

  const saveConfirmedPendingSettlement = (refNo: string) => {
    if (!currentBill?.id) return null;
    const now = Date.now();
    const paidAtStr = new Date().toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const payload: PendingQrPhSettlement = {
      billId: currentBill.id,
      amount: totalToPay,
      method: selectedPaymongoMethod,
      confirmed: true,
      referenceNumber: refNo,
      startedAt: now,
      confirmedAt: now,
      settleAt: now + 8000,
      paidAt: paidAtStr,
      merchant: "RentTrack",
      invoice: invoiceDisplay,
    };
    if (typeof window !== "undefined") {
      try {
        const serialized = JSON.stringify(payload);
        sessionStorage.setItem(PENDING_QRPH_KEY, serialized);
        localStorage.setItem(PENDING_QRPH_KEY, serialized);
      } catch (e) {}
    }
    setPendingSettlement(payload);
    setCheckoutStep("overview");
    setSuccessModalData({
      amount: totalToPay,
      referenceNumber: refNo,
      invoiceNumber: invoiceDisplay || "INV-ONLINE",
      paidAt: paidAtStr,
      merchant: "RentTrack",
      paymentMethodId: normalizeOnlineMethodId(selectedPaymongoMethod),
    });
    setSecondsUntilSettled(8);
    autoSettlePayment(
      currentBill.id,
      totalToPay,
      refNo,
      normalizeOnlineMethodId(selectedPaymongoMethod),
    );
    return payload;
  };

  // Final action for the channel-specific checkout screens. The server still
  // issues the authoritative reference number during settlement.
  const handleConfirmChannelPayment = () => {
    if (!currentBill?.id || totalToPay <= 0 || isCompletingPayment) return;
    const provisionalRef = String(
      Math.floor(1000000000 + Math.random() * 9000000000),
    );
    saveConfirmedPendingSettlement(provisionalRef);
  };

  const handleSubmitCardPayment = () => {
    const digits = cardNumber.replace(/\s+/g, "");
    if (!cardName.trim()) {
      toast.error("Enter the cardholder name.");
      return;
    }
    if (digits.length < 12) {
      toast.error("Enter a valid card number.");
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
      toast.error("Enter the expiry date as MM/YY.");
      return;
    }
    if (!/^\d{3,4}$/.test(cardCvv.trim())) {
      toast.error("Enter a valid CVV.");
      return;
    }
    handleConfirmChannelPayment();
  };

  const handleStartPayNow = () => {
    if (!hasActiveBill || totalToPay <= 0) return;
    setHasAcceptedTerms(false);
    setCheckoutStep("details");
    if (typeof window !== "undefined")
      window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleProceedToQrPh = async () => {
    if (!hasAcceptedTerms || !currentBill?.id) return;

    // Only the QR Ph channel renders a scannable code. Wallet, bank, and card
    // channels open their own dedicated checkout screens.
    if (normalizeOnlineMethodId(selectedPaymongoMethod) !== "qrph") {
      setCheckoutStep("qrph");
      if (typeof window !== "undefined")
        window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const trimmedAdminQr = adminQrCode?.trim() || "";
    const isAdminEmvString = trimmedAdminQr.startsWith("000201");

    // Generate EMVCo-compliant Philippine QR Ph dynamic payload
    const qrPayloadUrl = buildDynamicQrPhPayload({
      amount: totalToPay,
      invoiceNumber: invoiceDisplay,
      billingPeriod: statementPeriodMonth,
      baseEmvString: isAdminEmvString ? trimmedAdminQr : undefined,
    });

    try {
      const dataUrl = await QRCode.toDataURL(qrPayloadUrl, {
        width: 340,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#0F172A",
          light: "#FFFFFF",
        },
      });
      setGeneratedQrDataUrl(dataUrl);
      setQrDownloadCount(0);
      setCheckoutStep("qrph");
      if (typeof window !== "undefined")
        window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (trimmedAdminQr && !isAdminEmvString) {
        setGeneratedQrDataUrl(
          resolveReceiptUrl(trimmedAdminQr) || trimmedAdminQr,
        );
        setQrDownloadCount(0);
        setCheckoutStep("qrph");
        if (typeof window !== "undefined")
          window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      console.error("Failed to generate QRPh code:", err);
      toast.error("Failed to generate QRPh QR code. Please try again.");
    }
  };

  const handleDownloadQrPhScreenshot = () => {
    if (!generatedQrDataUrl) return;

    const canvas = document.createElement("canvas");
    canvas.width = 560;
    canvas.height = 760;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clean white standee background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle outer border
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

    // Top tri-color QR Ph accent bar
    ctx.fillStyle = "#E11D48";
    ctx.fillRect(12, 12, (canvas.width - 24) / 3, 10);
    ctx.fillStyle = "#0057E7";
    ctx.fillRect(12 + (canvas.width - 24) / 3, 12, (canvas.width - 24) / 3, 10);
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(
      12 + ((canvas.width - 24) * 2) / 3,
      12,
      (canvas.width - 24) / 3,
      10,
    );

    // QR Ph title
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QR Ph", canvas.width / 2, 74);

    ctx.fillStyle = "#64748B";
    ctx.font = "600 15px system-ui, -apple-system, sans-serif";
    ctx.fillText("Philippine National QR Code Standard", canvas.width / 2, 100);

    const qrImg = new Image();
    qrImg.onload = () => {
      const qrSize = 360;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 128;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Small QR Ph badge in center
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(canvas.width / 2 - 40, qrY + qrSize / 2 - 18, 80, 36);
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 2;
      ctx.strokeRect(canvas.width / 2 - 38, qrY + qrSize / 2 - 16, 76, 32);
      ctx.fillStyle = "#0057E7";
      ctx.font = "bold 17px system-ui, -apple-system, sans-serif";
      ctx.fillText("QRPh", canvas.width / 2, qrY + qrSize / 2 + 6);

      // Divider line
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(60, 520);
      ctx.lineTo(canvas.width - 60, 520);
      ctx.stroke();

      // Total Amount directly below QR code
      ctx.fillStyle = "#64748B";
      ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
      ctx.fillText("TOTAL AMOUNT", canvas.width / 2, 560);

      ctx.fillStyle = "#0F172A";
      ctx.font = "900 38px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(`PHP ${formattedTotalToPay}`, canvas.width / 2, 608);

      // Company name below Total Amount
      ctx.fillStyle = "#0057E7";
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillText("RentTrack", canvas.width / 2, 668);

      ctx.fillStyle = "#64748B";
      ctx.font = "600 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${invoiceDisplay} · ${statementPeriodMonth}`,
        canvas.width / 2,
        700,
      );

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `RentTrack-QRPh-${invoiceDisplay}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setQrDownloadCount((c) => c + 1);
      toast.success("QRPh QR Code screenshot saved!", {
        description:
          "Open GCash, tap the QR button, and scan or upload this QRPh screenshot.",
      });
    };
    qrImg.src = generatedQrDataUrl;
  };

  const filteredPayments = useMemo(() => {
    return payments
      .filter((p) => {
        const isApproved =
          p.status === "Paid" ||
          p.status === "Approved" ||
          p.status === "Verified" ||
          !p.status;
        const isPendingOrRejected =
          p.status === "Pending" ||
          p.status === "Pending Verification" ||
          p.status === "Rejected";
        if (!isApproved || isPendingOrRejected) return false;

        const txNum = (
          p.reference_number ||
          p.referenceNumber ||
          p.reference_number ||
          p.referenceNumber ||
          `REF-${p.id}`
        ).toString();

        const matchesSearch =
          !searchQuery.trim() ||
          txNum.toLowerCase().includes(searchQuery.trim().toLowerCase());

        return matchesSearch;
      })
      .sort((a, b) => {
        const dateA = new Date(a.date || a.created_at).getTime();
        const dateB = new Date(b.date || b.created_at).getTime();
        if (sortBy === "date_desc") return dateB - dateA;
        if (sortBy === "date_asc") return dateA - dateB;
        if (sortBy === "amount_desc")
          return Number(b.amount || 0) - Number(a.amount || 0);
        if (sortBy === "amount_asc")
          return Number(a.amount || 0) - Number(b.amount || 0);
        return 0;
      });
  }, [payments, searchQuery, sortBy]);

  const lastPaymentText = useMemo(() => {
    if (!payments || payments.length === 0) return "No payments made yet";
    const sorted = [...payments].sort((a, b) => {
      const timeA = new Date(
        a.date || a.payment_date || a.created_at || 0,
      ).getTime();
      const timeB = new Date(
        b.date || b.payment_date || b.created_at || 0,
      ).getTime();
      return timeB - timeA;
    });
    const latest = sorted[0];
    const rawDate = latest?.date || latest?.payment_date || latest?.created_at;
    const formatted = formatDate(rawDate);
    if (!formatted || formatted === "N/A") return "No payments made yet";
    return `Last Payment Made on ${formatted}`;
  }, [payments]);

  // Skeleton Loader
  if (isLoading) {
    return (
      <div className="w-full space-y-4 font-sans text-slate-900 dark:text-slate-100 animate-pulse">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="h-7 w-64 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>
            <div className="h-3.5 w-80 bg-slate-200 dark:bg-slate-800 rounded-md mt-2"></div>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-xs flex items-center justify-between"
            >
              <div className="space-y-1.5 flex-1">
                <div className="h-2.5 w-24 bg-slate-200 dark:bg-slate-800 rounded"></div>
                <div className="h-6 w-32 bg-slate-200 dark:bg-slate-800 rounded-md"></div>
                <div className="h-2.5 w-20 bg-slate-200 dark:bg-slate-800 rounded"></div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0"></div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3.5 h-[518px]"></div>
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs h-[518px]"></div>
        </div>
      </div>
    );
  }

  // PAYMENT DETAILS & TERMS CONFIRMATION PAGE
  if (checkoutStep === "details") {
    return (
      <div className="w-full max-w-[1400px] mx-auto py-2 space-y-5 font-sans text-slate-900 dark:text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCheckoutStep("overview")}
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Bills</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Payment Details
            </span>
            {/* Layout switcher: stacked classic card vs. two-column checkout */}
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 p-0.5"
              role="group"
              aria-label="Payment layout style"
            >
              <button
                type="button"
                onClick={() => setDetailsLayout("desktop")}
                aria-pressed={detailsLayout === "desktop"}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  detailsLayout === "desktop"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setDetailsLayout("compact")}
                aria-pressed={detailsLayout === "compact"}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  detailsLayout === "compact"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Compact
              </button>
            </div>
          </div>
        </div>

        {detailsLayout === "compact" ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden"
          >
            {/* Header Banner */}
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Online Payment
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                  Total Amount
                </span>
                <span className="text-2xl font-black font-mono text-teal-600 dark:text-teal-400">
                  PHP {formattedTotalToPay}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Transaction Account Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-sm">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Biller
                  </span>
                  <p className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
                    RentTrack
                  </p>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Invoice Number
                  </span>
                  <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {invoiceDisplay}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tenant Account
                  </span>
                  <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {residentName}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Unit / Period
                  </span>
                  <p className="font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                    {currentBill.roomNumber &&
                    String(currentBill.roomNumber).trim() !== "" &&
                    String(currentBill.roomNumber).toLowerCase() !== "null"
                      ? `Room ${currentBill.roomNumber}`
                      : "Not Assigned"}{" "}
                    · {statementPeriodMonth}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Due Date
                  </span>
                  <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                    {formatDate(currentBill.dueDate)}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Settlement Method
                  </span>
                  <p className="font-bold text-indigo-600 dark:text-indigo-300 mt-0.5">
                    {PAYMONGO_PAYMENT_METHODS.find(
                      (m) => m.id === selectedPaymongoMethod,
                    )?.label || selectedChannelMeta.label}
                  </p>
                </div>
              </div>

              {/* PayMongo Online Payment Method Selector */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Select Online Payment Method
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Choose an e-wallet, online bank, QR Ph, or card supported
                      by PayMongo.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 shrink-0">
                    PayMongo
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PAYMONGO_PAYMENT_METHODS.map((method) => {
                    const isSelected = selectedPaymongoMethod === method.id;
                    const Icon =
                      method.category === "E-Wallet"
                        ? Wallet
                        : method.category === "Online Banking"
                          ? Landmark
                          : method.category === "QR Code"
                            ? QrCode
                            : CreditCard;

                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setSelectedPaymongoMethod(method.id)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                          isSelected
                            ? "border-indigo-600 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-600/30 dark:ring-indigo-400/30"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <Icon className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {method.label}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                              {method.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {method.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Itemized Transaction Breakdown */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-sm">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-800">
                  Transaction Summary
                </h2>
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Room Rent</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      PHP {formatPhp(currentBill.breakdown?.rent || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Water Bill</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      PHP {formatPhp(currentBill.breakdown?.water || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Electricity Bill</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      PHP {formatPhp(currentBill.breakdown?.electricity || 0)}
                    </span>
                  </div>
                  {(currentBill.additionalCharges &&
                  currentBill.additionalCharges.length > 0
                    ? currentBill.additionalCharges
                    : (currentBill.breakdown?.other || 0) > 0
                      ? [
                          {
                            label: "Additional Charge",
                            amount: currentBill.breakdown.other,
                          },
                        ]
                      : []
                  ).map(
                    (
                      charge: { label: string; amount: number },
                      idx: number,
                    ) => (
                      <div
                        key={idx}
                        className="flex justify-between items-center text-slate-600 dark:text-slate-300"
                      >
                        <span>{charge.label}</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          PHP {formatPhp(charge.amount || 0)}
                        </span>
                      </div>
                    ),
                  )}
                  {Number(currentBill.amountPaid || 0) > 0 && (
                    <div className="flex justify-between items-center text-teal-600 dark:text-teal-400 font-semibold">
                      <span>Less: Previous Payments</span>
                      <span className="font-mono font-bold">
                        -PHP {formatPhp(currentBill.amountPaid)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-baseline">
                  <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Total Amount
                  </span>
                  <span className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                    PHP {formattedTotalToPay}
                  </span>
                </div>
              </div>

              {/* Checkbox and proceed button */}
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-5">
                <label className="flex items-start gap-3 cursor-pointer select-none group">
                  <input
                    type="checkbox"
                    checked={hasAcceptedTerms}
                    onChange={(e) => setHasAcceptedTerms(e.target.checked)}
                    className="mt-1 h-4.5 w-4.5 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-500 focus:ring-indigo-500 cursor-pointer shrink-0"
                  />
                  <span className="text-sm text-slate-600 dark:text-slate-200 leading-relaxed group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                    I have reviewed the payment transaction above and accepted
                    the{" "}
                    <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      Terms and Conditions
                    </strong>{" "}
                    and{" "}
                    <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      Privacy Policy
                    </strong>{" "}
                    for processing my {selectedChannelMeta.label} payment to
                  RentTrack.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!hasAcceptedTerms}
                  onClick={handleProceedToQrPh}
                  className={`w-full py-3.5 px-5 rounded-xl font-extrabold text-base transition-all flex items-center justify-center gap-3 ${
                    hasAcceptedTerms
                      ? "bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-lg cursor-pointer"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed"
                  }`}
                >
                  <span>Proceed to Payment</span>
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          /* ALTERNATE TWO-COLUMN CHECKOUT LAYOUT */
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 sm:gap-5 items-start">
            {/* Left column: method selection + transaction review */}
            <div className="sm:col-span-3 space-y-4">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden"
              >
                <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Step 1 · Payment method
                    </p>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 mt-0.5">
                      How would you like to pay?
                    </h2>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 shrink-0">
                    PayMongo
                  </span>
                </div>

                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PAYMONGO_PAYMENT_METHODS.map((method) => {
                    const isSelected = selectedPaymongoMethod === method.id;
                    const Icon =
                      method.category === "E-Wallet"
                        ? Wallet
                        : method.category === "Online Banking"
                          ? Landmark
                          : method.category === "QR Code"
                            ? QrCode
                            : CreditCard;

                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setSelectedPaymongoMethod(method.id)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                          isSelected
                            ? "border-indigo-600 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-600/30 dark:ring-indigo-400/30"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <Icon className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {method.label}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                              {method.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {method.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden"
              >
                <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Step 2 · Review details
                  </p>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 mt-0.5">
                    Confirm your transaction
                  </h2>
                </div>

                <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Biller
                    </span>
                    <p className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
                      RentTrack
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Invoice Number
                    </span>
                    <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {invoiceDisplay}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Tenant Account
                    </span>
                    <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {residentName}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Unit / Period
                    </span>
                    <p className="font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                      {currentBill.roomNumber &&
                      String(currentBill.roomNumber).trim() !== "" &&
                      String(currentBill.roomNumber).toLowerCase() !== "null"
                        ? `Room ${currentBill.roomNumber}`
                        : "Not Assigned"}{" "}
                      · {statementPeriodMonth}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Due Date
                    </span>
                    <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                      {formatDate(currentBill.dueDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Settlement Method
                    </span>
                    <p className="font-bold text-indigo-600 dark:text-indigo-300 mt-0.5">
                      {PAYMONGO_PAYMENT_METHODS.find(
                        (m) => m.id === selectedPaymongoMethod,
                      )?.label || selectedChannelMeta.label}
                    </p>
                  </div>
                </div>
              </motion.div>

              <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/70 dark:border-teal-500/30 text-[11px] text-teal-800 dark:text-teal-300">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Your payment is processed over an encrypted connection. A
                  reference number is generated after the transaction is
                  confirmed, and a receipt can be downloaded or emailed to you.
                </p>
              </div>
            </div>

            {/* Right column: sticky bill summary */}
            <div className="sm:col-span-2 space-y-4 sm:sticky sm:top-4">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg overflow-hidden"
              >
                <div className="px-5 py-5 bg-slate-900 dark:bg-slate-950 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                    Amount to pay
                  </p>
                  <p className="text-2xl md:text-3xl xl:text-4xl font-black font-mono tracking-tight mt-1">
                    PHP {formattedTotalToPay}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-300 font-mono">
                    <span>{invoiceDisplay}</span>
                    <span className="text-slate-500">·</span>
                    <span>{statementPeriodMonth}</span>
                  </div>
                </div>

                <div className="p-5 space-y-2.5 text-sm">
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Room Rent</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      PHP {formatPhp(currentBill.breakdown?.rent || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Water Bill</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      PHP {formatPhp(currentBill.breakdown?.water || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                    <span>Electricity Bill</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      PHP {formatPhp(currentBill.breakdown?.electricity || 0)}
                    </span>
                  </div>
                  {(currentBill.additionalCharges &&
                  currentBill.additionalCharges.length > 0
                    ? currentBill.additionalCharges
                    : (currentBill.breakdown?.other || 0) > 0
                      ? [
                          {
                            label: "Additional Charge",
                            amount: currentBill.breakdown.other,
                          },
                        ]
                      : []
                  ).map(
                    (
                      charge: { label: string; amount: number },
                      idx: number,
                    ) => (
                      <div
                        key={idx}
                        className="flex justify-between items-center text-slate-600 dark:text-slate-300"
                      >
                        <span>{charge.label}</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          PHP {formatPhp(charge.amount || 0)}
                        </span>
                      </div>
                    ),
                  )}
                  {Number(currentBill.amountPaid || 0) > 0 && (
                    <div className="flex justify-between items-center text-teal-600 dark:text-teal-400 font-semibold">
                      <span>Less: Previous Payments</span>
                      <span className="font-mono font-bold">
                        -PHP {formatPhp(currentBill.amountPaid)}
                      </span>
                    </div>
                  )}

                  <div className="pt-3 mt-1 border-t border-slate-200 dark:border-slate-800 flex justify-between items-baseline">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Total Amount
                    </span>
                    <span className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      PHP {formattedTotalToPay}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Paying with
                        </p>
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {PAYMONGO_PAYMENT_METHODS.find(
                            (m) => m.id === selectedPaymongoMethod,
                          )?.label || "GCash"}
                        </p>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  </div>
                </div>
              </motion.div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 space-y-4">
                <label className="flex items-start gap-3 cursor-pointer select-none group">
                  <input
                    type="checkbox"
                    checked={hasAcceptedTerms}
                    onChange={(e) => setHasAcceptedTerms(e.target.checked)}
                    className="mt-1 h-4.5 w-4.5 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-500 focus:ring-indigo-500 cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-200 leading-relaxed group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                    I have reviewed the payment transaction above and accepted
                    the{" "}
                    <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      Terms and Conditions
                    </strong>{" "}
                    and{" "}
                    <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      Privacy Policy
                    </strong>{" "}
                    for processing my {selectedChannelMeta.label} payment to
                  RentTrack.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!hasAcceptedTerms}
                  onClick={handleProceedToQrPh}
                  className={`w-full py-3.5 px-5 rounded-xl font-extrabold text-base transition-all flex items-center justify-center gap-3 ${
                    hasAcceptedTerms
                      ? "bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-lg cursor-pointer"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed"
                  }`}
                >
                  <span>Proceed to Payment</span>
                  <ChevronRight className="w-4.5 h-4.5" />
                </button>

                <p className="text-[10px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
                  {normalizeOnlineMethodId(selectedPaymongoMethod) === "qrph"
                    ? "You will be shown a QR Ph code to scan in your bank or e-wallet app."
                    : normalizeOnlineMethodId(selectedPaymongoMethod) === "card"
                      ? "You will enter your card details on a secure checkout screen."
                      : normalizeOnlineMethodId(selectedPaymongoMethod) ===
                            "bpi" ||
                          normalizeOnlineMethodId(selectedPaymongoMethod) ===
                            "ubp"
                        ? `You will receive the ${selectedChannelMeta.label} transfer details on the next screen.`
                        : `You will continue to a secure ${selectedChannelMeta.label} checkout screen.`}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // CHANNEL-SPECIFIC ONLINE PAYMENT SCREEN
  if (checkoutStep === "qrph") {
    const channelId = normalizeOnlineMethodId(selectedPaymongoMethod);
    const channel = ONLINE_METHOD_DETAILS[channelId];
    const theme = CHANNEL_THEME[channelId];
    const ChannelIcon = channel.icon;
    const isWallet =
      channelId === "gcash" || channelId === "maya" || channelId === "grab_pay";
    const isBank = channelId === "bpi" || channelId === "ubp";
    const bankAccount =
      channelId === "bpi" ? "1234-5678-9012" : "1098-7654-3210";
    const channelLabel = isBank
      ? "Online banking"
      : isWallet
        ? "E-Wallet checkout"
        : channelId === "card"
          ? "Card checkout"
          : "QR Ph checkout";

    const copyValue = (value: string, label: string) => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(value);
        toast.success(`${label} copied!`);
      }
    };

    return (
      <div className="w-full flex-1 min-h-[calc(100vh-6.2rem)] flex flex-col items-center justify-start sm:justify-center py-4 font-sans text-slate-900 dark:text-slate-100">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg mx-auto space-y-4"
        >
          {/* Context bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCheckoutStep("details")}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to payment details</span>
            </button>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${theme.soft}`}
            >
              {channel.label}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Channel hero */}
            <div className={`px-6 py-5 ${theme.hero}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/20 flex items-center justify-center">
                    <ChannelIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">
                      {channelLabel}
                    </p>
                    <h2 className="text-lg font-black leading-tight">
                      {channel.label}
                    </h2>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 border border-white/20">
                  Secure
                </span>
              </div>

              <div className="mt-5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">
                  Amount to pay
                </p>
                <p className="text-3xl font-black font-mono tracking-tight">
                  PHP {formattedTotalToPay}
                </p>
                <p className="text-[11px] font-mono text-white/80 mt-1">
                  {invoiceDisplay} · {statementPeriodMonth}
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* E-Wallet flow: GCash, Maya, GrabPay */}
              {isWallet && (
                <>
                  <div className="space-y-3">
                    {[
                      `Open your ${channel.label} app and sign in.`,
                      `Choose Pay QR or Send Money, then enter PHP ${formattedTotalToPay}.`,
                      `Review the merchant RentTrack and authorize the payment.`,
                    ].map((step, index) => (
                      <div key={index} className="flex items-start gap-3">
                        <div
                          className={`w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-black shrink-0 ${theme.soft}`}
                        >
                          {index + 1}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                          {step}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div
                    className={`p-3.5 rounded-xl border space-y-2 text-xs ${theme.soft}`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="opacity-80">Paying from</span>
                      <span className="font-bold">{channel.label} Wallet</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="opacity-80">Reference</span>
                      <span className="font-mono font-bold">{invoiceDisplay}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmChannelPayment}
                    disabled={isCompletingPayment}
                    className={`w-full py-3.5 px-4 rounded-xl text-white text-sm font-extrabold shadow-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${theme.button}`}
                  >
                    {isCompletingPayment
                      ? "Confirming payment..."
                      : `Pay PHP ${formattedTotalToPay} with ${channel.label}`}
                  </button>

                  <p className="text-[10px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
                    You will be asked to authorize this payment in your{" "}
                    {channel.label} app. Keep the app open until the receipt
                    appears.
                  </p>
                </>
              )}

              {/* Online banking flow: BPI, UnionBank */}
              {isBank && (
                <>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Transfer the exact amount to the RentTrack account below,
                    then confirm once your bank shows a successful transaction.
                  </p>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs overflow-hidden">
                    <div className="flex justify-between items-center gap-3 p-3">
                      <span className="text-slate-500 dark:text-slate-400">
                        Account name
                      </span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        RentTrack Boarding House
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-3 p-3">
                      <span className="text-slate-500 dark:text-slate-400">
                        Account number
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {bankAccount}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(bankAccount, "Account number")
                          }
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title="Copy account number"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between items-center gap-3 p-3">
                      <span className="text-slate-500 dark:text-slate-400">
                        Payment reference
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {invoiceDisplay}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(invoiceDisplay, "Reference number")
                          }
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title="Copy reference number"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between items-center gap-3 p-3">
                      <span className="text-slate-500 dark:text-slate-400">
                        Amount
                      </span>
                      <span className="font-mono font-black text-slate-900 dark:text-slate-100">
                        PHP {formattedTotalToPay}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`p-3 rounded-xl border text-[11px] leading-relaxed ${theme.soft}`}
                  >
                    Include <strong>{invoiceDisplay}</strong> in the transfer
                    remarks so the administrator can match your payment.
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmChannelPayment}
                    disabled={isCompletingPayment}
                    className={`w-full py-3.5 px-4 rounded-xl text-white text-sm font-extrabold shadow-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${theme.button}`}
                  >
                    {isCompletingPayment
                      ? "Confirming transfer..."
                      : "I have completed the bank transfer"}
                  </button>
                </>
              )}

              {/* Card flow */}
              {channelId === "card" && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Card number
                    </label>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        value={cardNumber}
                        onChange={(event) =>
                          setCardNumber(
                            event.target.value
                              .replace(/[^\d]/g, "")
                              .slice(0, 16)
                              .replace(/(.{4})/g, "$1 ")
                              .trim(),
                          )
                        }
                        placeholder="1234 5678 9012 3456"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Name on card
                    </label>
                    <input
                      type="text"
                      autoComplete="cc-name"
                      value={cardName}
                      onChange={(event) => setCardName(event.target.value)}
                      placeholder="JUAN DELA CRUZ"
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Expiry
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        value={cardExpiry}
                        onChange={(event) => {
                          const digits = event.target.value
                            .replace(/[^\d]/g, "")
                            .slice(0, 4);
                          setCardExpiry(
                            digits.length > 2
                              ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                              : digits,
                          );
                        }}
                        placeholder="MM/YY"
                        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        CVV
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        value={cardCvv}
                        onChange={(event) =>
                          setCardCvv(
                            event.target.value.replace(/[^\d]/g, "").slice(0, 4),
                          )
                        }
                        placeholder="123"
                        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSubmitCardPayment}
                    disabled={isCompletingPayment}
                    className={`w-full py-3.5 px-4 rounded-xl text-white text-sm font-extrabold shadow-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${theme.button}`}
                  >
                    {isCompletingPayment
                      ? "Authorizing card..."
                      : `Pay PHP ${formattedTotalToPay} with card`}
                  </button>

                  <p className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Your card details are encrypted and never stored by
                    RentTrack.
                  </p>
                </>
              )}

              {/* QR Ph flow */}
              {channelId === "qrph" && (
                <>
                  <p className="text-xs text-slate-600 dark:text-slate-300 text-center leading-relaxed">
                    Scan this QR Ph code with GCash, Maya, or any Philippine
                    bank app, then confirm below.
                  </p>

                  <div className="flex justify-center">
                    <div className="p-3 rounded-2xl bg-white border-2 border-slate-200 shadow-xs relative inline-flex items-center justify-center">
                      {generatedQrDataUrl ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={generatedQrDataUrl}
                            alt="Official QRPh Payment QR Code"
                            className="w-56 h-56 sm:w-64 sm:h-64 object-contain select-none rounded-lg"
                          />
                          {(!adminQrCode ||
                            adminQrCode.trim().startsWith("000201") ||
                            generatedQrDataUrl !==
                              (resolveReceiptUrl(adminQrCode) ||
                                adminQrCode)) && (
                            <div className="absolute bg-white px-2.5 py-1 rounded-md border border-slate-300 shadow-xs flex items-center justify-center pointer-events-none">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src="/images/logo/qrph-logo.svg"
                                alt="QRPh Logo"
                                className="h-4 sm:h-5 w-auto max-w-[64px] object-contain select-none"
                              />
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center text-slate-400">
                          <QrCode className="w-16 h-16 animate-pulse" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Merchant
                      </p>
                      <p className="font-black text-[#0057E7]">RentTrack</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Amount
                      </p>
                      <p className="font-mono font-black text-slate-900 dark:text-slate-100">
                        PHP {formattedTotalToPay}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadQrPhScreenshot}
                      className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download QR
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmChannelPayment}
                      disabled={isCompletingPayment}
                      className={`py-2.5 px-3 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 ${theme.button}`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {isCompletingPayment
                        ? "Confirming..."
                        : "I have paid"}
                    </button>
                  </div>

                  <p className="text-[10px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
                    Only confirm after your bank or wallet app shows a
                    successful transaction.
                  </p>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCheckoutStep("overview")}
            className="w-full py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold shadow-xs transition-colors cursor-pointer text-center"
          >
            Return to Overview
          </button>
        </motion.div>
      </div>
    );
  }

  // Send a copy of the receipt to the Gmail address entered in the success modal
  const handleSendReceiptEmail = async () => {
    if (!successModalData || isSendingReceipt) return;

    const email = receiptEmail.trim();
    if (!/^[A-Za-z0-9._%+-]+@gmail\.com$/i.test(email)) {
      toast.error("Please enter a valid Gmail address (name@gmail.com).");
      return;
    }

    setIsSendingReceipt(true);
    try {
      const response = await api.post("/tenant/payments/receipt/email", {
        email,
        invoiceNumber: successModalData.invoiceNumber,
        referenceNumber:
          successModalData.referenceNumber || successModalData.referenceNumber,
      });
      setReceiptSent(true);
      toast.success("Receipt sent!", {
        description:
          response?.data?.message ||
          `A copy of your receipt was sent to ${email}.`,
      });
    } catch (error: any) {
      toast.error("Unable to send receipt", {
        description:
          error?.response?.data?.message ||
          "Please check the address and try again.",
      });
    } finally {
      setIsSendingReceipt(false);
    }
  };

  // MY BILLS AND PAYMENTS OVERVIEW
  return (
    <div className="w-full flex-1 flex flex-col space-y-4 sm:space-y-5 font-sans text-slate-900 dark:text-slate-100 min-h-[calc(100vh-6.2rem)] justify-between pb-1">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              <span>My Bills and Payments</span>
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review your active billing statement, pay online via e-wallet,
            online banking, card, or QR Ph, and view your payment history. For
            cash payments, please visit the office.
          </p>
        </div>
      </div>

      {/* Step 5: Background E-Wallet Settlement Status Strip */}
      <AnimatePresence>
        {pendingSettlement?.confirmed && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-500/25 border border-indigo-200 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
                <RefreshCw className="w-4.5 h-4.5 animate-spin" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Syncing {pendingMethodLabel} Payment · PHP{" "}
                  {formatPhp(pendingSettlement.amount)}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {isCompletingPayment
                    ? `Finalizing settlement: setting balance to ₱0, status to Paid, and payment method to ${pendingMethodLabel}...`
                    : `Your ${pendingMethodLabel} payment is clearing. Total balance will update to ₱0 and status to Paid in ${secondsUntilSettled}s.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isCompletingPayment}
              onClick={() =>
                autoSettlePayment(
                  pendingSettlement.billId,
                  pendingSettlement.amount,
                  pendingSettlement.referenceNumber,
                  pendingMethodId,
                )
              }
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-60 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
            >
              {isCompletingPayment ? "Settling..." : "Refresh Status Now"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Financial Telemetry Ribbon (2 Tiles: Current Balance & Payment Due Date) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 shrink-0">
        {/* Remaining Balance */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-4.5 shadow-xs flex items-center justify-between">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current Balance
            </span>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span
                className={`text-2xl sm:text-3xl font-black font-mono leading-tight ${
                  hasActiveBill && currentBill.remainingBalance > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-teal-600 dark:text-teal-400"
                }`}
              >
                ₱{Number(currentBill.remainingBalance || 0).toLocaleString()}
              </span>
              <span
                className={`text-[11px] font-bold uppercase tracking-wide shrink-0 ${
                  pendingSettlement?.confirmed
                    ? "text-amber-600 dark:text-amber-400"
                    : hasActiveBill && currentBill.remainingBalance > 0
                      ? currentBill.status === "Overdue"
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-amber-600 dark:text-amber-400"
                      : "text-teal-600 dark:text-teal-400"
                }`}
              >
                {pendingSettlement?.confirmed
                  ? "Processing"
                  : hasActiveBill
                    ? currentBill.status || "Active"
                    : "No bill"}
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
              {lastPaymentText}
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400 flex items-center justify-center shrink-0 shadow-xs">
            <Wallet className="w-5.5 h-5.5" />
          </div>
        </div>

        {/* Due Date */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-4.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Payment Due Date
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-0.5 leading-tight">
              {hasActiveBill && currentBill.dueDate
                ? formatDate(currentBill.dueDate, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "No bill yet"}
            </div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
              {hasActiveBill ? "Due on 5th of each month" : "No active bill"}
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400 flex items-center justify-center shrink-0 shadow-xs">
            <Calendar className="w-5.5 h-5.5" />
          </div>
        </div>
      </div>

      {/* Main Workspace Split: Statement Breakdown  & Transaction Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 items-stretch">
        {/* Active Statement Breakdown Card */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Statement Period
                </span>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 mt-0.5">
                  {statementPeriodMonth}
                </h2>
                {hasActiveBill && (
                  <p className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {invoiceDisplay}
                  </p>
                )}
              </div>
              <span
                className={`text-xs font-bold uppercase ${
                  !hasActiveBill
                    ? "text-slate-500 dark:text-slate-400"
                    : currentBill.status === "Paid"
                      ? "text-teal-600 dark:text-teal-400"
                      : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {statementPeriodStatus}
              </span>
            </div>

            <div className="my-4 py-2 space-y-3 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Room rent
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                  ₱{(currentBill.breakdown?.rent || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Water bill
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                  ₱{(currentBill.breakdown?.water || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Electricity bill
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                  ₱{(currentBill.breakdown?.electricity || 0).toLocaleString()}
                </span>
              </div>
              {(currentBill.additionalCharges &&
              currentBill.additionalCharges.length > 0
                ? currentBill.additionalCharges
                : (currentBill.breakdown?.other || 0) > 0
                  ? [
                      {
                        label: "Additional Charge",
                        amount: currentBill.breakdown.other,
                      },
                    ]
                  : []
              ).map(
                (charge: { label: string; amount: number }, idx: number) => (
                  <div key={idx} className="flex justify-between items-center">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      {charge.label}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                      ₱{Number(charge.amount || 0).toLocaleString()}
                    </span>
                  </div>
                ),
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center font-bold">
                <span className="text-sm sm:text-base text-slate-900 dark:text-slate-100">
                  Total Amount
                </span>
                <span className="font-mono font-black text-slate-900 dark:text-slate-100 text-base sm:text-lg">
                  ₱{Number(currentBill.totalAmount || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm text-teal-600 dark:text-teal-400 font-semibold">
                <span>Amount Paid</span>
                <span className="font-mono font-bold">
                  ₱{Number(currentBill.amountPaid || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            {/* Remaining Balance */}
            <div className="flex justify-between items-baseline mb-3.5">
              <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                Balance
              </span>
              <span
                className={`text-2xl sm:text-3xl font-black font-mono ${
                  Number(currentBill.remainingBalance || 0) <= 0
                    ? "text-teal-600 dark:text-teal-400"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                ₱{Number(currentBill.remainingBalance || 0).toLocaleString()}
              </span>
            </div>

            {/* In-Person Cash Payment Advisory */}
            <div className="mb-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1 text-xs">
              <div className="flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Paying in Cash?
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Cash payments are accepted in person at the{" "}
                <strong className="text-slate-800 dark:text-slate-300">
                  Admin Office
                </strong>
                . Hand your cash directly to the administrator.
              </p>
            </div>

            {/* Primary Pay Now Button */}
            <button
              type="button"
              onClick={handleStartPayNow}
              disabled={
                !hasActiveBill ||
                currentBill.remainingBalance <= 0 ||
                Boolean(pendingSettlement?.confirmed)
              }
              className={`w-full py-3 rounded-xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 ${
                !hasActiveBill ||
                currentBill.remainingBalance <= 0 ||
                pendingSettlement?.confirmed
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-md cursor-pointer"
              }`}
            >
              {currentBill.remainingBalance <= 0 && hasActiveBill ? (
                <CheckCircle2 className="w-4.5 h-4.5 text-teal-600 dark:text-teal-400" />
              ) : (
                <CreditCard className="w-4.5 h-4.5" />
              )}
              <span>
                {!hasActiveBill
                  ? "No bill yet"
                  : pendingSettlement?.confirmed
                    ? "Processing E-Wallet Payment..."
                    : currentBill.remainingBalance <= 0
                      ? "You dont have an outstanding balance as of the moment "
                      : "Pay using E-Wallet"}
              </span>
            </button>
          </div>
        </div>

        {/* Payment History table */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Clock className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Payment History</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  View your settled payments
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search reference number"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full py-2 pl-9 pr-3 text-xs sm:text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-indigo-500 font-medium"
                />
              </div>
            </div>

            <div className="my-2 overflow-y-auto custom-scrollbar h-[518px] max-h-[518px]">
              {filteredPayments.length > 0 ? (
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="h-[40px] border-b border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sticky top-0 bg-white dark:bg-slate-900 z-10">
                      <th className="py-2 px-3.5 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                        Date
                      </th>
                      <th className="py-2 px-3.5 text-center bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                        Reference No.
                      </th>
                      <th className="py-2 px-3.5 text-center bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                        Method
                      </th>
                      <th className="py-2 px-3.5 text-center bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                        Amount
                      </th>
                      <th className="py-2 px-3.5 text-center bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                    {filteredPayments.map((p: any, i: number) => {
                      const rawMethod =
                        p.payment_method || p.method || "E-Wallet";
                      const displayMethod =
                        normalizePaymentMethodLabel(rawMethod);
                      const refNumber =
                        p.reference_number ||
                        p.referenceNumber ||
                        p.reference_number ||
                        p.referenceNumber ||
                        `REF-${p.id}`;
                      return (
                        <tr
                          key={i}
                          className="h-[53px] hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-1.5 px-3.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                            {formatDate(p.date || p.created_at)}
                          </td>
                          <td className="py-1.5 px-3.5 text-center whitespace-nowrap">
                            <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                              {refNumber}
                            </span>
                          </td>
                          <td className="py-1.5 px-3.5 text-center whitespace-nowrap">
                            <span className="font-bold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
                              {displayMethod}
                            </span>
                          </td>
                          <td className="py-1.5 px-3.5 text-center font-mono font-black text-slate-900 dark:text-slate-100 text-base sm:text-lg whitespace-nowrap">
                            ₱{Number(p.amount || 0).toLocaleString()}
                          </td>
                          <td className="py-1.5 px-3.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setViewingPayment(p)}
                              className="text-indigo-600 dark:text-white hover:text-indigo-800 dark:hover:text-slate-300 hover:underline bg-transparent border-0 outline-none text-xs sm:text-sm font-bold cursor-pointer transition-colors p-0"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="h-[518px] flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
                  <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-semibold">
                    No payment records found
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* VIEW OFFICIAL RECEIPT MODAL */}
      <AnimatePresence>
        {viewingPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-slate-100 max-h-[90vh]"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setViewingPayment(null)}
                className="absolute top-4 right-4 p-2 rounded-full text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer z-10"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Official Receipt Header */}
              <div className="px-6 pt-6 pb-4 border-b border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center text-center bg-slate-50/70 dark:bg-slate-950/50">
                <span className="text-[10px] font-black uppercase tracking-widest text-teal-600 dark:text-teal-400 mb-1.5">
                  Verified Payment Record
                </span>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  Official Receipt
                </h2>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  RentTrack Boarding House Management
                </p>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
                {/* Transaction & Resident Metadata Card */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Reference Number
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300">
                        {viewingPayment.reference_number ||
                          viewingPayment.referenceNumber ||
                          viewingPayment.reference_number ||
                          viewingPayment.referenceNumber ||
                          `REF-${viewingPayment.id}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const val =
                            viewingPayment.reference_number ||
                            viewingPayment.referenceNumber ||
                            viewingPayment.reference_number ||
                            viewingPayment.referenceNumber ||
                            `REF-${viewingPayment.id}`;
                          if (navigator.clipboard) {
                            navigator.clipboard.writeText(val);
                            toast.success("Transaction number copied!");
                          }
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Copy Reference Number"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Invoice Number
                    </span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {viewingPayment.invoice_number ||
                        viewingPayment.bill_invoice_number ||
                        (viewingPayment.bill_id
                          ? `INV-${String(viewingPayment.bill_id).padStart(6, "0")}`
                          : `INV-${String(viewingPayment.id).padStart(6, "0")}`)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Resident Name
                    </span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {viewingPayment.tenant_name ||
                        currentBill?.tenantName ||
                        "Resident"}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Assigned Room
                    </span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {(() => {
                        const rn =
                          viewingPayment.room_number || currentBill?.roomNumber;
                        return rn &&
                          String(rn).trim() !== "" &&
                          String(rn).toLowerCase() !== "null"
                          ? `Room ${rn}`
                          : "Not Assigned";
                      })()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Date Paid
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {formatDate(
                        viewingPayment.date || viewingPayment.created_at,
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Payment Method
                    </span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {normalizePaymentMethodLabel(
                        viewingPayment.payment_method || viewingPayment.method,
                      )}
                    </span>
                  </div>
                </div>

                {/* Statement Period & Itemized Breakdown */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/90 text-sm space-y-3">
                  <div className="flex justify-between items-start pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        Billing Period
                      </span>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 mt-0.5">
                        {viewingPayment.billing_month ||
                          viewingPayment.statement_month ||
                          formatDate(
                            viewingPayment.date || viewingPayment.created_at,
                            { month: "long", year: "numeric" },
                          )}
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold uppercase text-teal-600 dark:text-teal-400">
                      {viewingPayment.status || "Paid"}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs sm:text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        Room Rent
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        ₱
                        {Number(
                          viewingPayment.rent_amount !== undefined &&
                            viewingPayment.rent_amount !== null
                            ? viewingPayment.rent_amount
                            : viewingPayment.amount || 0,
                        ).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        Water Bill
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        ₱
                        {Number(
                          viewingPayment.water_charges || 0,
                        ).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        Electricity Bill
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        ₱
                        {Number(
                          viewingPayment.electricity_charges || 0,
                        ).toLocaleString()}
                      </span>
                    </div>

                    {(Array.isArray(viewingPayment.additional_charges) &&
                    viewingPayment.additional_charges.length > 0
                      ? viewingPayment.additional_charges
                      : (Number(viewingPayment.other_fees) || 0) > 0
                        ? [
                            {
                              label: "Additional Charge",
                              amount: Number(viewingPayment.other_fees) || 0,
                            },
                          ]
                        : []
                    ).map(
                      (
                        charge: { label: string; amount: number },
                        idx: number,
                      ) => (
                        <div
                          key={idx}
                          className="flex justify-between items-center"
                        >
                          <span className="text-slate-600 dark:text-slate-400 font-medium">
                            {charge.label}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            ₱{Number(charge.amount || 0).toLocaleString()}
                          </span>
                        </div>
                      ),
                    )}

                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center font-bold">
                      <span className="text-slate-700 dark:text-slate-300">
                        Total Statement Amount
                      </span>
                      <span className="font-mono font-black text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                        ₱
                        {Number(
                          viewingPayment.bill_total !== undefined &&
                            viewingPayment.bill_total !== null
                            ? viewingPayment.bill_total
                            : Number(viewingPayment.amount || 0),
                        ).toLocaleString()}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-800 flex justify-between items-center text-teal-600 dark:text-teal-400 font-extrabold text-sm sm:text-base">
                      <span>Amount Received (Paid)</span>
                      <span className="font-mono font-black text-base sm:text-lg">
                        ₱
                        {Number(
                          viewingPayment.amount !== undefined &&
                            viewingPayment.amount !== null
                            ? viewingPayment.amount
                            : viewingPayment.bill_amount_paid || 0,
                        ).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
                  This serves as your official electronic payment receipt issued
                  by RentTrack Boarding House Management.
                </p>
              </div>

              {/* Bottom Actions: Download DOCX & Close */}
              <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-col sm:flex-row items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const txNum =
                      viewingPayment.reference_number ||
                      viewingPayment.referenceNumber ||
                      viewingPayment.reference_number ||
                      viewingPayment.referenceNumber ||
                      `REF-${viewingPayment.id}`;
                    const invNum =
                      viewingPayment.invoice_number ||
                      viewingPayment.bill_invoice_number ||
                      (viewingPayment.bill_id
                        ? `INV-${String(viewingPayment.bill_id).padStart(6, "0")}`
                        : `INV-${String(viewingPayment.id).padStart(6, "0")}`);
                    const extraCharges =
                      Array.isArray(viewingPayment.additional_charges) &&
                      viewingPayment.additional_charges.length > 0
                        ? viewingPayment.additional_charges
                        : (Number(viewingPayment.other_fees) || 0) > 0
                          ? [
                              {
                                label: "Additional Charge",
                                amount: Number(viewingPayment.other_fees) || 0,
                              },
                            ]
                          : [];

                    downloadOfficialReceiptDocx({
                      referenceNumber: txNum,
                      invoiceNumber: invNum,
                      datePaid: formatDate(
                        viewingPayment.date || viewingPayment.created_at,
                      ),
                      paymentMethod: normalizePaymentMethodLabel(
                        viewingPayment.payment_method || viewingPayment.method,
                      ),
                      tenantName:
                        viewingPayment.tenant_name ||
                        currentBill?.tenantName ||
                        "Resident",
                      roomNumber: (() => {
                        const rn =
                          viewingPayment.room_number || currentBill?.roomNumber;
                        return rn &&
                          String(rn).trim() !== "" &&
                          String(rn).toLowerCase() !== "null"
                          ? `Room ${rn}`
                          : "Not Assigned";
                      })(),
                      billingMonth:
                        viewingPayment.billing_month ||
                        viewingPayment.statement_month ||
                        formatDate(
                          viewingPayment.date || viewingPayment.created_at,
                          { month: "long", year: "numeric" },
                        ),
                      status: viewingPayment.status || "Paid",
                      rentAmount: Number(
                        viewingPayment.rent_amount !== undefined &&
                          viewingPayment.rent_amount !== null
                          ? viewingPayment.rent_amount
                          : viewingPayment.amount || 0,
                      ),
                      waterAmount: Number(viewingPayment.water_charges || 0),
                      electricityAmount: Number(
                        viewingPayment.electricity_charges || 0,
                      ),
                      additionalCharges: extraCharges,
                      totalStatementAmount: Number(
                        viewingPayment.bill_total !== undefined &&
                          viewingPayment.bill_total !== null
                          ? viewingPayment.bill_total
                          : Number(viewingPayment.amount || 0),
                      ),
                      amountPaid: Number(
                        viewingPayment.amount !== undefined &&
                          viewingPayment.amount !== null
                          ? viewingPayment.amount
                          : viewingPayment.bill_amount_paid || 0,
                      ),
                    });
                    toast.success("Official Receipt (.docx) downloaded");
                  }}
                  className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download Official Receipt (.docx)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewingPayment(null)}
                  className="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs sm:text-sm border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer text-center"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PAYMENT SUCCESSFUL MESSAGE MODAL                          */}
      <AnimatePresence>
        {successModalData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-slate-100"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setSuccessModalData(null)}
                className="absolute top-4 right-4 p-2 rounded-full text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer z-10"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Top Celebratory Header */}
              <div className="px-6 pt-7 pb-5 flex flex-col items-center text-center">
                <div className="relative mb-3 flex items-center justify-center">
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center ring-8 ${successMethod.ring}`}
                  >
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                </div>

                <span
                  className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${successMethod.badge}`}
                >
                  {successMethod.label} · Payment Verified
                </span>

                <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white mt-2">
                  {successMethod.label} Payment Successful!
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs leading-relaxed">
                  {successMethod.description}
                </p>
              </div>

              {/* Amount Highlight Box */}
              <div className="mx-6 px-4 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 flex flex-col items-center text-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Amount Paid
                </span>
                <p className="text-3xl font-black font-mono text-slate-900 dark:text-white tracking-tight mt-0.5">
                  PHP{" "}
                  {Number(successModalData.amount || 0).toLocaleString(
                    undefined,
                    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                  )}
                </p>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-500/20 mt-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500 dark:bg-teal-400"></span>
                  Status: Paid · ₱0.00 Balance
                </div>
              </div>

              {/* Receipt Details Card */}
              <div className="mx-6 mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 space-y-2.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">
                    Merchant / Payee
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {successModalData.merchant || "RentTrack"}
                  </span>
                </div>
                {successModalData.invoiceNumber && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">
                      Invoice / Account
                    </span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {successModalData.invoiceNumber}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">
                    Reference Number
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300">
                      {successModalData.referenceNumber ||
                        successModalData.referenceNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard) {
                          navigator.clipboard.writeText(
                            successModalData.referenceNumber,
                          );
                          toast.success("Transaction number copied!");
                        }
                      }}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                      title="Copy Reference Number"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">
                    Payment Method
                  </span>
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                    <SuccessMethodIcon
                      className={`w-3.5 h-3.5 ${successMethod.accent}`}
                    />
                    <span>{successMethod.label}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {successMethod.category}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">
                    Date & Time
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {successModalData.paidAt}
                  </span>
                </div>
              </div>

              {/* Optional Email Receipt */}
              <div className="mx-6 mt-4">
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                  <input
                    type="checkbox"
                    checked={sendReceiptChecked}
                    onChange={(event) => {
                      setSendReceiptChecked(event.target.checked);
                      if (!event.target.checked) {
                        setReceiptEmail("");
                        setReceiptSent(false);
                      }
                    }}
                    className="mt-0.5 w-4 h-4 shrink-0 accent-teal-600 dark:accent-teal-400 cursor-pointer"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <Mail className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      Email me a copy of this receipt
                    </span>
                    <span className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      Enter your Gmail address and we will send the official
                      receipt there.
                    </span>
                  </span>
                </label>

                {sendReceiptChecked && (
                  <div className="mt-3 space-y-2">
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
                      <input
                        type="email"
                        inputMode="email"
                        value={receiptEmail}
                        onChange={(event) => {
                          setReceiptEmail(event.target.value);
                          setReceiptSent(false);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") handleSendReceiptEmail();
                        }}
                        placeholder="yourname@gmail.com"
                        autoComplete="email"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-teal-500 dark:focus:border-teal-400/70 focus:ring-2 focus:ring-teal-500/20 dark:focus:ring-teal-400/20 transition-colors"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSendReceiptEmail}
                      disabled={isSendingReceipt || !receiptEmail.trim()}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer text-center flex items-center justify-center gap-2"
                    >
                      {isSendingReceipt
                        ? "Sending receipt..."
                        : receiptSent
                          ? "Receipt sent ✓"
                          : "Send receipt to Gmail"}
                    </button>
                    {receiptSent && (
                      <p className="text-[11px] text-teal-600 dark:text-teal-400 text-center">
                        Receipt delivered to {receiptEmail.trim()}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Action */}
              <div className="p-6 pt-5">
                <button
                  type="button"
                  onClick={() => setSuccessModalData(null)}
                  className="w-full py-3.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-black text-sm shadow-lg shadow-teal-500/20 transition-all cursor-pointer text-center"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
