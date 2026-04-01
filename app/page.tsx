"use client";

import { FormEvent, useEffect, useState } from "react";

type CalendarEvent = {
  id: string;
  date: string;
  title: string;
};

type AuthUser = {
  id: string;
  email: string;
  name: string;
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDisplayDate(dateStr: string) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function Home() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isClient, setIsClient] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [authError, setAuthError] = useState("");
  const [authPending, setAuthPending] = useState(false);

  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    mode: "view" | "add";
    dateStr: string | null;
  }>({
    isOpen: false,
    mode: "view",
    dateStr: null,
  });

  const [newEventTitle, setNewEventTitle] = useState("");

  const loadEvents = async () => {
    try {
      const res = await fetch("/api/events");

      if (res.status === 401) {
        setUser(null);
        setEvents([]);
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to fetch events");
      }

      const data = await res.json();
      setEvents(data);
    } catch (error) {
      console.error("Failed to fetch events from database:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsClient(true);

    const restoreSession = async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          setUser(null);
          setEvents([]);
          return;
        }

        const data = await res.json();
        setUser(data.user);
        await loadEvents();
      } catch (error) {
        console.error("Failed to restore session:", error);
        setUser(null);
        setEvents([]);
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  const handlePrevMonth = () =>
    setCurrentDate(
      new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1)
    );
  const handleNextMonth = () =>
    setCurrentDate(
      new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1)
    );

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();

  const blanks = Array.from({ length: firstDay }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const openDayView = (day: number) => {
    const mo = String(currentMonth + 1).padStart(2, "0");
    const da = String(day).padStart(2, "0");
    setModalState({
      isOpen: true,
      mode: "view",
      dateStr: `${currentYear}-${mo}-${da}`,
    });
  };

  const openAddMode = () => {
    setNewEventTitle("");
    setModalState((prev) => ({ ...prev, mode: "add" }));
  };

  const handleAuthSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthPending(true);
    setAuthError("");

    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email: authForm.email, password: authForm.password }
          : authForm;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setAuthError(data.error ?? "Authentication failed.");
        return;
      }

      setUser(data.user);
      setAuthForm({ name: "", email: "", password: "" });
      setEvents([]);
      setModalState({ isOpen: false, mode: "view", dateStr: null });
      setIsLoading(true);
      await loadEvents();
    } catch (error) {
      console.error("Authentication failed:", error);
      setAuthError("Something went wrong. Please try again.");
    } finally {
      setAuthPending(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      console.error("Logout failed:", error);
    }

    setUser(null);
    setEvents([]);
    setAuthError("");
    setModalState({ isOpen: false, mode: "view", dateStr: null });
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim() || !modalState.dateStr) return;

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newEventTitle,
          date: modalState.dateStr,
        }),
      });

      if (res.status === 401) {
        setUser(null);
        setEvents([]);
        return;
      }

      if (res.ok) {
        const createdEvent = await res.json();
        setEvents((prev) => [...prev, createdEvent]);
      }
    } catch (err) {
      console.error("Failed to save event to database", err);
    }

    setModalState((prev) => ({ ...prev, mode: "view" }));
  };

  const handleDeleteEvent = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setEvents((prev) => prev.filter((ev) => ev.id !== id));

    try {
      const response = await fetch(`/api/events/${id}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error("Failed to delete event");
      }
    } catch (err) {
      console.error("Failed to delete from database", err);
      loadEvents();
    }
  };

  if (!isClient) {
    return <main className="min-h-screen bg-white" />;
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,#f1f1f1,transparent_35%),linear-gradient(135deg,#fcfcfc_0%,#f4f4f4_45%,#fff_100%)] text-[#1a1a1a] px-4 py-8 sm:px-8 sm:py-16">
        <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
          <section className="space-y-6 text-center lg:space-y-8 lg:text-left">
            <div className="space-y-4 sm:space-y-5">
              <h1 className="max-w-3xl text-4xl font-light tracking-[-0.06em] text-[#1d1d1d] sm:text-7xl">
                Chicalendar
              </h1>
              <p className="mx-auto max-w-xl text-base leading-7 text-gray-500 sm:text-xl sm:leading-8 lg:mx-0">
                Arrange your everyday tasks and keep your personal calendar in
                one simple place.
              </p>
            </div>
          </section>

          <section className="rounded-[2rem] border border-white/80 bg-white/85 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.08)] backdrop-blur sm:p-10">
            <div className="mb-6 flex gap-2 rounded-full bg-[#f3f3f3] p-1 sm:mb-8 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                className={`flex-1 rounded-full px-3 py-3 text-sm font-medium transition-colors sm:px-4 ${
                  authMode === "login"
                    ? "bg-white text-black shadow-sm"
                    : "text-gray-500"
                }`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setAuthError("");
                }}
                className={`flex-1 rounded-full px-3 py-3 text-sm font-medium transition-colors sm:px-4 ${
                  authMode === "signup"
                    ? "bg-white text-black shadow-sm"
                    : "text-gray-500"
                }`}
              >
                Sign up
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4 sm:space-y-5">
              {authMode === "signup" && (
                <label className="block">
                  <span className="mb-2 block text-xs font-semibold text-gray-500">
                    Name
                  </span>
                  <input
                    required
                    value={authForm.name}
                    onChange={(e) =>
                      setAuthForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full rounded-2xl border border-gray-200 bg-[#fafafa] px-5 py-4 text-base outline-none transition focus:border-gray-400"
                    placeholder="Aarav"
                  />
                </label>
              )}

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-gray-500">
                  Email
                </span>
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(e) =>
                    setAuthForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-gray-200 bg-[#fafafa] px-5 py-4 text-base outline-none transition focus:border-gray-400"
                  placeholder="hello@example.com"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-gray-500">
                  Password
                </span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={authForm.password}
                  onChange={(e) =>
                    setAuthForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-gray-200 bg-[#fafafa] px-5 py-4 text-base outline-none transition focus:border-gray-400"
                  placeholder="At least 8 characters"
                />
              </label>

              {authError && (
                <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authPending}
                className="w-full rounded-full bg-[#1f1a17] px-6 py-4 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                {authPending
                  ? "Please wait..."
                  : authMode === "login"
                    ? "Log in"
                    : "Create account"}
              </button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  const selectedDayEvents = modalState.dateStr
    ? events.filter((event) => event.date === modalState.dateStr)
    : [];

  return (
    <main className="min-h-screen bg-white text-[#1a1a1a] p-3 sm:p-12 lg:p-24 selection:bg-gray-200 selection:text-gray-900">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-10 flex flex-col gap-6 px-1 sm:mb-24 sm:px-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-4xl font-light tracking-tighter sm:text-7xl">
              {MONTH_NAMES[currentMonth]}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xl font-light text-gray-400 sm:gap-3 sm:text-3xl">
              {currentYear}
              {isLoading && (
                <span className="animate-pulse rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm text-gray-400">
                  Syncing your events...
                </span>
              )}
            </p>
            <p className="mt-4 text-sm text-gray-500">{user.name}</p>
          </div>

          <div className="flex items-center justify-between gap-3 sm:flex-wrap sm:justify-start sm:gap-4">
            <div className="flex items-center gap-3 rounded-full border border-gray-100 px-2 py-1.5 sm:gap-6 sm:px-3 sm:py-2">
              <button
                onClick={handlePrevMonth}
                className="text-gray-300 transition-colors hover:text-black"
                aria-label="Previous month"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-7 w-7 sm:h-10 sm:w-10"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>
              <button
                onClick={handleNextMonth}
                className="text-gray-300 transition-colors hover:text-black"
                aria-label="Next month"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-7 w-7 sm:h-10 sm:w-10"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
            </div>

            <button
              onClick={handleLogout}
              className="rounded-full border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-500 transition hover:border-black hover:text-black sm:px-5 sm:py-3"
            >
              Log out
            </button>
          </div>
        </div>

        <div className="mb-3 grid grid-cols-7 gap-1 px-1 sm:mb-4 sm:gap-4 sm:px-4">
          {DAYS_OF_WEEK.map((day) => (
            <div
              key={day}
              className="text-center text-[10px] font-light uppercase tracking-[0.2em] text-gray-400 sm:text-left sm:text-sm sm:tracking-widest"
            >
              <span className="sm:hidden">{day.slice(0, 1)}</span>
              <span className="hidden sm:inline">{day}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-x-1 gap-y-6 px-1 pb-12 sm:gap-x-4 sm:gap-y-16 sm:px-4 sm:pb-20">
          {blanks.map((i) => (
            <div
              key={`blank-${i}`}
              className="min-h-[84px] sm:min-h-[220px]"
            />
          ))}

          {days.map((day) => {
            const mo = String(currentMonth + 1).padStart(2, "0");
            const da = String(day).padStart(2, "0");
            const dateStr = `${currentYear}-${mo}-${da}`;
            const dayEvents = events.filter((event) => event.date === dateStr);

            const realToday = new Date();
            const isToday =
              realToday.getDate() === day &&
              realToday.getMonth() === currentMonth &&
              realToday.getFullYear() === currentYear;

            return (
              <div
                key={day}
                onClick={() => openDayView(day)}
                className="group relative flex min-h-[84px] cursor-pointer flex-col rounded-2xl px-1 py-1 transition-colors hover:bg-gray-50 sm:min-h-[220px] sm:px-0 sm:py-0 sm:hover:bg-transparent"
              >
                <div className="mb-2 flex items-center justify-center gap-1.5 sm:mb-4 sm:justify-start sm:gap-3">
                  <span
                    className={`text-lg transition-colors sm:text-3xl ${
                      isToday
                        ? "font-semibold text-black sm:font-bold"
                        : "font-light text-gray-300 group-hover:text-gray-800"
                    }`}
                  >
                    {day}
                  </span>
                  <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-widest text-gray-400 opacity-0 transition-opacity group-hover:opacity-100 sm:inline">
                    View
                  </span>
                </div>

                <div className="flex flex-col gap-1 sm:gap-1.5">
                  {dayEvents.map((event) => (
                    <div
                      key={event.id}
                      className="group/item flex w-full items-start justify-between"
                    >
                      <div className="flex max-w-full items-start gap-1 sm:max-w-[85%] sm:gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#1a1a1a] sm:mt-2 sm:h-1.5 sm:w-1.5" />
                        <span className="line-clamp-2 text-[11px] leading-tight text-gray-600 sm:text-lg">
                          {event.title}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {modalState.isOpen && modalState.dateStr && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-end justify-center bg-white/95 p-0 backdrop-blur-md duration-300 sm:items-center sm:p-6">
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-white px-5 py-6 shadow-[0_-10px_40px_rgba(0,0,0,0.08)] sm:max-h-none sm:max-w-xl sm:rounded-[2rem] sm:px-8 sm:py-8">
            <div className="mb-8 flex items-center justify-between border-b border-gray-100 pb-6 sm:mb-12 sm:pb-8">
              <div>
                <h2 className="mb-2 text-3xl font-light text-[#1a1a1a] sm:text-4xl">
                  {modalState.mode === "view" ? "Agenda" : "New Event"}
                </h2>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-gray-400 sm:text-sm sm:tracking-widest">
                  {formatDisplayDate(modalState.dateStr)}
                </p>
              </div>
              <button
                onClick={() =>
                  setModalState({ isOpen: false, mode: "view", dateStr: null })
                }
                className="text-gray-400 transition-colors duration-300 hover:rotate-90 hover:text-black"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-8 w-8"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {modalState.mode === "view" ? (
              <div className="flex min-h-[180px] flex-col sm:min-h-[200px]">
                {selectedDayEvents.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center pb-8">
                    <p className="text-2xl text-gray-300 sm:text-3xl">
                      Nothing planned yet...
                    </p>
                  </div>
                ) : (
                  <div className="mb-4 flex max-h-[50vh] flex-1 flex-col gap-4 overflow-y-auto pr-1 sm:gap-6 sm:pr-4">
                    {selectedDayEvents.map((event) => (
                      <div
                        key={event.id}
                        className="group flex items-start justify-between"
                      >
                        <div className="flex items-start gap-3 sm:gap-4">
                          <span className="mt-3 h-2 w-2 shrink-0 rounded-full bg-[#1a1a1a] sm:mt-3.5" />
                          <span className="text-2xl leading-snug text-gray-800 sm:text-4xl">
                            {event.title}
                          </span>
                        </div>
                        <button
                          onClick={(e) => handleDeleteEvent(e, event.id)}
                          className="mt-1 p-2 text-gray-300 opacity-0 transition-colors group-hover:opacity-100 hover:text-gray-700"
                          title="Remove"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={1.5}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-6 flex justify-end border-t border-gray-100 pt-5 sm:mt-8 sm:pt-6">
                  <button
                    onClick={openAddMode}
                    className="flex items-center gap-2 text-base font-medium text-black transition-colors hover:text-gray-500 sm:text-lg"
                  >
                    <span>+</span> Add Event
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleAddEvent}
                className="animate-in slide-in-from-right-4 duration-300"
              >
                <div className="mb-2">
                  <textarea
                    autoFocus
                    placeholder="Write it down..."
                    className="h-28 w-full resize-none overflow-hidden border-none bg-transparent text-3xl leading-tight text-gray-800 outline-none placeholder:text-gray-300 sm:h-32 sm:text-5xl"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                  />
                </div>

                <div className="mt-8 flex items-center justify-end gap-5 border-t border-gray-100 pt-6 sm:mt-12 sm:gap-8 sm:pt-8">
                  <button
                    type="button"
                    onClick={() =>
                      setModalState((prev) => ({ ...prev, mode: "view" }))
                    }
                    className="text-base font-medium text-gray-400 transition-colors hover:text-black sm:text-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newEventTitle.trim()}
                    className="text-base font-medium text-black transition-colors hover:text-gray-500 disabled:cursor-not-allowed disabled:opacity-30 sm:text-lg"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
