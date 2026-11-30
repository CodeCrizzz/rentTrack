"use client";

import { useEffect, useState, useMemo } from "react";
import api from "@/lib/api";
import {
  Building2,
  Users,
  Wrench,
  CheckCircle2,
  DoorOpen,
  Search,
  Calendar,
  ArrowRight,
  X,
  User,
  VolumeX,
  UserCheck,
  Flame,
  Ban,
  Sparkles,
  FileText,
} from "lucide-react";
import { toast } from "sonner";

const BOARDING_HOUSE_RULES = [
  {
    icon: Calendar,
    title: "Monthly Rent & Utility Due Date",
    description:
      "Monthly rent, water (₱300), and electricity (₱700) bills must be settled on or before the 5th of each month. Statements are generated 7 days prior.",
  },
  {
    icon: VolumeX,
    title: "Quiet Hours & Curfew",
    description:
      "Observe quiet hours from 10:00 PM to 6:00 AM. Keep hallways and shared spaces free from loud noise.",
  },
  {
    icon: UserCheck,
    title: "Visitor & Guest Policy",
    description:
      "Visitors are allowed in common areas until 9:00 PM only. Overnight stay of non-registered guests is prohibited.",
  },
  {
    icon: Sparkles,
    title: "Cleanliness & Waste Disposal",
    description:
      "Keep your room, bedspace, and common areas clean. Segregate and dispose of garbage daily.",
  },
  {
    icon: Flame,
    title: "Electrical & Fire Safety",
    description:
      "Unplug electronics before leaving the room. High-wattage cooking appliances, open flames, and wiring tampering are prohibited.",
  },
  {
    icon: Ban,
    title: "Smoking, Alcohol & Pets",
    description:
      "No smoking, vaping, alcoholic drinking, illegal substances, or pets inside the boarding house premises.",
  },
];

const getAttachmentUrl = (path: string | null | undefined) => {
  if (!path) return null;
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("blob:") ||
    path.startsWith("data:")
  )
    return path;
  const host =
    typeof window !== "undefined" ? window.location.hostname : "localhost";
  return `http://${host}:5000${path.startsWith("/") ? path : `/${path}`}`;
};

const formatRequestNumber = (id: any, reqNum?: string | null) => {
  if (reqNum) return reqNum;
  if (typeof id === "string" && id.startsWith("RT")) return id;
  if (!id) return "";
  return "RT-" + String(id).padStart(6, "0");
};

const formatFloorLabel = (floor: string | number | null | undefined) => {
  if (!floor) return "Floor 1";
  const str = String(floor).trim();
  return str.toLowerCase().includes("floor") ? str : `Floor ${str}`;
};

const getGenderTextColor = (gender?: string | null) => {
  const g = (gender || "").toLowerCase();
  if (g.includes("male") && !g.includes("female")) {
    return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70";
  }
  if (g.includes("female")) {
    return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70";
  }
  return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700";
};

export default function TenantRooms() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [assignedRoomData, setAssignedRoomData] = useState<any>(null);
  const [tenantGender, setTenantGender] = useState<string | null>(null);
  const [isAssigned, setIsAssigned] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [rentalFilter, setRentalFilter] = useState("All");
  const [rightTab, setRightTab] = useState<"maintenance" | "rules">("maintenance");

  // Modal states
  const [selectedRoom, setSelectedRoom] = useState<any>(null);
  const [selectedMaintenance, setSelectedMaintenance] = useState<any>(null);
  const [selectedBoardmate, setSelectedBoardmate] = useState<any>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchRooms = async () => {
    try {
      const { data } = await api.get("/tenant/rooms");
      if (data.isAssigned) {
        setIsAssigned(true);
        setAssignedRoomData(data);
      } else {
        setIsAssigned(false);
        setRooms(data.rooms || []);
        if (data.tenantGender) {
          setTenantGender(data.tenantGender);
        }
      }
    } catch (error) {
      console.error("Error fetching rooms:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const storedUser =
      typeof window !== "undefined" ? localStorage.getItem("user") : null;
    if (storedUser) {
      try {
        const u = JSON.parse(storedUser);
        if (u.gender) setTenantGender(u.gender);
      } catch (e) {}
    }
    fetchRooms();
    const handleRefresh = () => {
      fetchRooms();
    };
    window.addEventListener("renttrack-refresh-data", handleRefresh);
    window.addEventListener("renttrack_refresh_all", handleRefresh);
    return () => {
      window.removeEventListener("renttrack-refresh-data", handleRefresh);
      window.removeEventListener("renttrack_refresh_all", handleRefresh);
    };
  }, []);

  const handleChooseRoom = async () => {
    if (!selectedRoom) return;
    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const { data } = await api.post("/tenant/rooms/choose", {
        room_id: selectedRoom.id,
      });
      toast.success(
        data.message ||
          `Successfully assigned to Room ${selectedRoom.room_number}!`,
      );
      setSelectedRoom(null);
      await fetchRooms();
    } catch (error: any) {
      const msg = error.response?.data?.message || "Failed to select room";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const uniqueRentalModels = useMemo(
    () => ["All", "Whole Room", "Per Bed / Bedspace"],
    [],
  );

  const filteredRooms = useMemo(() => {
    const normGender = (tenantGender || "").trim().toLowerCase();
    const isMale = normGender === "male" || normGender === "m";
    const isFemale = normGender === "female" || normGender === "f";
    return rooms.filter((r) => {
      const rGender = (r.gender || "").trim().toLowerCase();
      if (isMale) {
        if (!rGender.includes("male") || rGender.includes("female")) {
          return false;
        }
      } else if (isFemale) {
        if (!rGender.includes("female")) {
          return false;
        }
      }

      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        r.room_number?.toLowerCase().includes(q) ||
        (r.floor && String(r.floor).toLowerCase().includes(q));
      const matchesRental =
        rentalFilter === "All" || r.rental_type === rentalFilter;
      return matchesQuery && matchesRental;
    });
  }, [rooms, searchQuery, rentalFilter, tenantGender]);

  // SKELETON LOADER
  if (isLoading) {
    return (
      <div className="w-full space-y-5 font-sans text-slate-900 dark:text-zinc-100 animate-pulse">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-zinc-800">
          <div className="space-y-2">
            <div className="h-7 w-44 bg-slate-200 dark:bg-zinc-800 rounded-md" />
            <div className="h-4 w-72 bg-slate-200 dark:bg-zinc-800 rounded" />
          </div>
          <div className="h-8 w-36 bg-slate-200 dark:bg-zinc-800 rounded-md" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-card border border-slate-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="h-4 w-32 bg-slate-200 dark:bg-zinc-800 rounded" />
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-6 bg-slate-100 dark:bg-zinc-800/60 rounded"
                />
              ))}
            </div>
            <div className="bg-card border border-slate-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
              <div className="h-4 w-28 bg-slate-200 dark:bg-zinc-800 rounded" />
              {[...Array(2)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-slate-100 dark:bg-zinc-800/60 rounded-lg"
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 bg-card border border-slate-200 dark:border-zinc-800 rounded-xl p-5 space-y-3 min-h-[380px]">
            <div className="h-8 w-64 bg-slate-200 dark:bg-zinc-800 rounded-lg" />
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-14 bg-slate-100 dark:bg-zinc-800/60 rounded-lg"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ASSIGNED ROOM VIEW (Asymmetric Two-Column Layout)
  if (isAssigned && assignedRoomData) {
    const {
      room = {},
      roommates = [],
      maintenance_history = [],
    } = assignedRoomData;
    const actualRoommates = roommates || [];
    const capacity = Math.max(1, Number(room.capacity || 1));
    const occupants = Math.max(0, Number(room.current_occupants ?? actualRoommates.length));
    const openBeds = Math.max(0, capacity - occupants);
    const floorText = formatFloorLabel(room.floor);

    return (
      <div className="w-full flex-1 flex flex-col gap-5 font-sans text-slate-900 dark:text-zinc-100 pb-4">
        {/* Clean Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-zinc-800">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Room {room.room_number || "Assigned"}
              </h1>
              {room.gender && (
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${getGenderTextColor(
                    room.gender,
                  )}`}
                >
                  {room.gender}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              {floorText} · {room.rental_type || "Whole Room"} ·{" "}
              {openBeds === 0
                ? "Full occupancy"
                : `${openBeds} vacant bed${openBeds !== 1 ? "s" : ""}`}
            </p>
          </div>

          <div className="sm:text-right">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 block">
              Monthly Rate
            </span>
            <div className="flex items-baseline sm:justify-end gap-1.5">
              <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                ₱{Number(room.price || 0).toLocaleString()}
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                / due 5th
              </span>
            </div>
          </div>
        </div>

        {/* 2-Column Asymmetric Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT RAIL (4 cols): Unit Details + Co-Occupants */}
          <div className="lg:col-span-4 space-y-5">
            {/* Unit Specifications Table */}
            <section className="bg-card border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                  <span>Unit Specifications</span>
                </h2>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {room.status || "Occupied"}
                </span>
              </div>

              <dl className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
                <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Location</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {floorText}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Rental Type</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {room.rental_type || "Whole Room"}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Bed Slots</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>
                      {occupants}/{capacity} occupied
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {Array.from({ length: capacity }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`w-2 h-2 rounded-xs ${
                            idx < occupants
                              ? "bg-slate-800 dark:bg-zinc-200"
                              : "bg-slate-200 dark:bg-zinc-700"
                          }`}
                        />
                      ))}
                    </span>
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Fixed Utilities</dt>
                  <dd className="font-mono text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    ₱300 Water · ₱700 Power
                  </dd>
                </div>
              </dl>
            </section>

            {/* House Rules & Regulations Trigger Button */}
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-card hover:bg-slate-50 dark:hover:bg-zinc-900/60 transition-all flex items-center justify-between text-left group shadow-2xs cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    House Rules &amp; Regulations
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Review curfew, visitors, quiet hours &amp; policies
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            {/* Co-Occupants Roster */}
            <section className="bg-card border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                  <span>Room Roster</span>
                </h2>
                <span className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                  {actualRoommates.length} occupant{actualRoommates.length !== 1 ? "s" : ""}
                </span>
              </div>

              {actualRoommates.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {actualRoommates.map((mate: any, i: number) => (
                    <li
                      key={i}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            mate.is_me
                              ? "bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950"
                              : "bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300"
                          }`}
                        >
                          {mate.name?.charAt(0)?.toUpperCase() || "R"}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {mate.name}
                            </span>
                            {mate.is_me && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono truncate">
                            {mate.date_moved_in
                              ? `Moved in ${new Date(
                                  mate.date_moved_in,
                                ).toLocaleDateString()}`
                              : "Active Resident"}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedBoardmate(mate)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 cursor-pointer"
                      >
                        Profile
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-6 text-center text-sm text-slate-500 dark:text-zinc-400">
                  No other residents assigned to this unit.
                </div>
              )}
            </section>
          </div>

          {/* RIGHT WORKSPACE (8 cols): Tabbed Maintenance Log & House Rules */}
          <div className="lg:col-span-8 bg-card border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            {/* Clean Segmented Tab Bar */}
            <div className="px-4 pt-3 border-b border-slate-200 dark:border-zinc-800 flex items-center gap-6">
              <button
                type="button"
                onClick={() => setRightTab("maintenance")}
                className={`pb-3 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                  rightTab === "maintenance"
                    ? "border-slate-900 dark:border-white text-slate-900 dark:text-white"
                    : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>Maintenance History</span>
                <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                  {maintenance_history.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRightTab("rules")}
                className={`pb-3 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                  rightTab === "rules"
                    ? "border-slate-900 dark:border-white text-slate-900 dark:text-white"
                    : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>House Rules &amp; Policies</span>
              </button>
            </div>

            {/* Tab 1: Room Maintenance Log */}
            {rightTab === "maintenance" && (
              <div>
                {maintenance_history.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 max-h-[520px] overflow-y-auto custom-scrollbar">
                    {maintenance_history.map((reqItem: any, idx: number) => {
                      const statusLower = (reqItem.status || "").toLowerCase();
                      const statusStyle =
                        statusLower === "resolved"
                          ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60"
                          : statusLower === "in progress"
                            ? "text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800/60"
                            : statusLower === "cancelled"
                              ? "text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/60"
                              : "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60";

                      return (
                        <div
                          key={reqItem.id || idx}
                          onClick={() => setSelectedMaintenance(reqItem)}
                          className="px-4 sm:px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="font-mono text-xs font-bold text-slate-500 dark:text-zinc-400">
                                {formatRequestNumber(
                                  reqItem.id,
                                  reqItem.request_number,
                                )}
                              </span>
                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {reqItem.title}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              {reqItem.category || "General"} · Submitted{" "}
                              {new Date(reqItem.created_at).toLocaleDateString()}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${statusStyle}`}
                            >
                              {reqItem.status || "Pending"}
                            </span>
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-12 text-center">
                    <CheckCircle2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                      No maintenance requests yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                      Any repair tickets submitted for Room {room.room_number} will appear here.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Boarding House Rules & Policies */}
            {rightTab === "rules" && (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {BOARDING_HOUSE_RULES.map((rule, idx) => {
                  const Icon = rule.icon;
                  return (
                    <div
                      key={idx}
                      className="px-4 sm:px-5 py-3.5 flex items-start gap-3.5"
                    >
                      <Icon className="w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {idx + 1}. {rule.title}
                        </h3>
                        <p className="text-xs sm:text-[13px] text-slate-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                          {rule.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Maintenance Detail Modal */}
        {selectedMaintenance && (
          <>
            <div
              className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-xs z-50"
              onClick={() => setSelectedMaintenance(null)}
            />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div className="w-full max-w-lg bg-card rounded-2xl shadow-xl border border-slate-200 dark:border-zinc-800 overflow-hidden pointer-events-auto flex flex-col max-h-[85vh]">
                <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50/50 dark:bg-zinc-900/40">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Wrench className="w-4.5 h-4.5 text-slate-500 dark:text-zinc-400" />
                    <span>
                      Request{" "}
                      {formatRequestNumber(
                        selectedMaintenance.id,
                        selectedMaintenance.request_number,
                      )}
                    </span>
                  </h2>
                  <button
                    onClick={() => setSelectedMaintenance(null)}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        {selectedMaintenance.title}
                      </h3>
                      <span
                        className={`text-xs font-bold uppercase ${
                          selectedMaintenance.status === "Resolved"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : selectedMaintenance.status === "In Progress"
                              ? "text-indigo-600 dark:text-indigo-400"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {selectedMaintenance.status}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Submitted on{" "}
                      {new Date(
                        selectedMaintenance.created_at,
                      ).toLocaleDateString()}
                      {selectedMaintenance.category
                        ? ` · ${selectedMaintenance.category}`
                        : ""}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/80 text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {selectedMaintenance.description ||
                      "No description provided."}
                  </div>

                  {(selectedMaintenance.attachment_url ||
                    selectedMaintenance.image_url) && (
                    <div className="mt-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block mb-1.5">
                        Damage Proof Photo
                      </span>
                      <a
                        href={
                          getAttachmentUrl(
                            selectedMaintenance.attachment_url ||
                              selectedMaintenance.image_url,
                          ) || "#"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-black/5 dark:bg-black/20 hover:opacity-95 transition-opacity"
                      >
                        <img
                          src={
                            getAttachmentUrl(
                              selectedMaintenance.attachment_url ||
                                selectedMaintenance.image_url,
                            ) || ""
                          }
                          alt="Damage proof"
                          className="w-full max-h-52 object-contain bg-slate-100 dark:bg-zinc-900"
                        />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Boardmate Profile Modal */}
        {selectedBoardmate && (
          <>
            <div
              className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-xs z-50"
              onClick={() => setSelectedBoardmate(null)}
            />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div className="w-full max-w-md bg-card rounded-2xl shadow-xl border border-slate-200 dark:border-zinc-800 overflow-hidden pointer-events-auto flex flex-col max-h-[85vh]">
                <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50/50 dark:bg-zinc-900/40">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <User className="w-4.5 h-4.5 text-slate-500 dark:text-zinc-400" />
                    <span>Boardmate Profile</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSelectedBoardmate(null)}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-base shrink-0 ${
                        selectedBoardmate.is_me
                          ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-xs"
                          : "bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300"
                      }`}
                    >
                      {selectedBoardmate.name?.charAt(0) || "R"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                          {selectedBoardmate.name}
                        </h3>
                        {selectedBoardmate.is_me && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700/60 shrink-0">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                        Room {room.room_number} Occupant
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/80 divide-y divide-slate-100 dark:divide-zinc-800/80 text-xs sm:text-sm">
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-zinc-400 font-medium">
                        Status
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedBoardmate.status || "Active"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-zinc-400 font-medium">
                        Gender
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedBoardmate.gender || "Not Specified"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-zinc-400 font-medium shrink-0">
                        Email
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                        {selectedBoardmate.email || "Not Provided"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-zinc-400 font-medium shrink-0">
                        Contact
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                        {selectedBoardmate.phone || "Not Provided"}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-zinc-400 font-medium shrink-0">
                        Moved In
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {selectedBoardmate.date_moved_in
                          ? new Date(
                              selectedBoardmate.date_moved_in,
                            ).toLocaleDateString()
                          : "Active Resident"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* House Rules & Regulations Pop-up Modal */}
        {showRulesModal && (
          <>
            <div
              className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-xs z-50"
              onClick={() => setShowRulesModal(false)}
            />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div className="w-full max-w-2xl bg-card rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden pointer-events-auto flex flex-col max-h-[85vh]">
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50/50 dark:bg-zinc-900/40 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        House Rules &amp; Regulations
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Boarding house guidelines &amp; community policies
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRulesModal(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto custom-scrollbar space-y-3 divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {BOARDING_HOUSE_RULES.map((rule, idx) => {
                    const Icon = rule.icon;
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-3.5 ${idx !== 0 ? "pt-3.5" : ""}`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {idx + 1}. {rule.title}
                          </h3>
                          <p className="text-xs sm:text-[13px] text-slate-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                            {rule.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 flex items-center justify-between gap-3 shrink-0">
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Compliance is strictly observed for all registered tenants.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowRulesModal(false)}
                    className="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 transition-colors cursor-pointer"
                  >
                    Understood
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // AVAILABLE ROOMS SELECTION VIEW (Compact, Natural-Height Directory Grid)
  return (
    <div className="w-full flex-1 flex flex-col gap-5 font-sans text-slate-900 dark:text-zinc-100 pb-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Select Your Room
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            {filteredRooms.length} unit{filteredRooms.length !== 1 ? "s" : ""} shown
            {tenantGender && tenantGender !== "Not Specified"
              ? ` · Filtered for ${tenantGender} residents`
              : ""}
          </p>
        </div>

        {/* Search & Filter Inline */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-900 p-1">
            {uniqueRentalModels.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setRentalFilter(m)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  rentalFilter === m
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search room or floor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full py-2 pl-9 pr-3 text-sm rounded-lg bg-card border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white outline-none focus:border-slate-400 dark:focus:border-zinc-600"
            />
          </div>
        </div>
      </div>

      {/* Rooms Grid (Natural Height, No Empty Stretching) */}
      {filteredRooms.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {filteredRooms.map((room: any) => {
            const capacity = Math.max(1, Number(room.capacity || 1));
            const occupants = Math.max(0, Number(room.current_occupants || 0));
            const freeBeds =
              room.available_slots !== undefined
                ? Number(room.available_slots)
                : Math.max(0, capacity - occupants);
            const isFull = freeBeds <= 0 || room.status === "Maintenance";
            const floorText = formatFloorLabel(room.floor);

            return (
              <div
                key={room.id}
                className={`rounded-xl bg-card border border-slate-200 dark:border-zinc-800 overflow-hidden transition-colors ${
                  isFull
                    ? "opacity-65"
                    : "hover:border-slate-400 dark:hover:border-zinc-600"
                }`}
              >
                {/* Top Info */}
                <div className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black text-slate-900 dark:text-white">
                        Room {room.room_number}
                      </h2>
                      {room.gender && (
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getGenderTextColor(
                            room.gender,
                          )}`}
                        >
                          {room.gender}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                      {floorText} · {room.rental_type || "Whole Room"}
                    </p>
                  </div>

                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      isFull
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {room.status === "Maintenance"
                      ? "Maintenance"
                      : isFull
                        ? "Full"
                        : `${freeBeds} bed${freeBeds !== 1 ? "s" : ""} free`}
                  </span>
                </div>

                {/* Specs Strip */}
                <div className="px-4 py-3 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50/50 dark:bg-zinc-900/30 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400 block">
                      Monthly Rent
                    </span>
                    <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                      ₱{Number(room.price || 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400 block">
                      Occupancy
                    </span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200">
                      {occupants}/{capacity} beds
                    </span>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="p-3 border-t border-slate-100 dark:border-zinc-800/80">
                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => setSelectedRoom(room)}
                    className={`w-full py-2 px-3 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                      isFull
                        ? "bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-not-allowed"
                        : "bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 cursor-pointer"
                    }`}
                  >
                    <span>
                      {room.status === "Maintenance"
                        ? "Under Maintenance"
                        : isFull
                          ? "Room Full"
                          : `Select Room ${room.room_number}`}
                    </span>
                    {!isFull && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-14 text-center text-slate-500 dark:text-zinc-400 bg-card rounded-xl border border-slate-200 dark:border-zinc-800">
          <DoorOpen className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
            No rooms match your filter
          </p>
        </div>
      )}

      {/* Confirmation Modal */}
      {selectedRoom && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-xs z-50"
            onClick={() => !isSubmitting && setSelectedRoom(null)}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <div className="w-full max-w-md bg-card rounded-2xl shadow-xl border border-slate-200 dark:border-zinc-800 overflow-hidden pointer-events-auto flex flex-col">
              <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50/50 dark:bg-zinc-900/40">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4.5 h-4.5 text-slate-500 dark:text-zinc-400" />
                  <span>Confirm Room Assignment</span>
                </h2>
                <button
                  onClick={() => !isSubmitting && setSelectedRoom(null)}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                {errorMsg && (
                  <div className="p-3 rounded-lg bg-rose-50 text-rose-600 text-xs sm:text-sm font-semibold border border-rose-200">
                    {errorMsg}
                  </div>
                )}
                <p className="text-sm text-slate-600 dark:text-zinc-400">
                  You are about to select{" "}
                  <strong className="text-slate-900 dark:text-white">
                    Room {selectedRoom.room_number}
                  </strong>
                  . You will be assigned to this room and your profile will be
                  activated.
                </p>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800 space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400 font-semibold">
                      Rental Mode:
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {selectedRoom.rental_type || "Whole Room"}
                    </span>
                  </div>
                  {selectedRoom.gender && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-zinc-400 font-semibold">
                        Gender Designation:
                      </span>
                      <span
                        className={`font-bold px-2 py-0.5 rounded text-xs border ${getGenderTextColor(
                          selectedRoom.gender,
                        )}`}
                      >
                        {selectedRoom.gender}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400 font-semibold">
                      Monthly Rate:
                    </span>
                    <span className="font-bold font-mono text-slate-900 dark:text-white">
                      ₱{Number(selectedRoom.price).toLocaleString()} / mo
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400 font-semibold">
                      Room Capacity:
                    </span>
                    <span className="font-bold font-mono text-slate-900 dark:text-white">
                      {selectedRoom.capacity} Beds
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleChooseRoom}
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-lg text-sm font-bold bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting
                    ? "Confirming Room..."
                    : "Confirm Room Assignment"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
