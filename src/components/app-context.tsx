"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type UserRole = "farmer" | "buyer";

export interface FarmLocation {
  latitude: number;
  longitude: number;
}

// Default center: Bhopal / Sehore belt in Madhya Pradesh
export const DEFAULT_MP_LOCATION: FarmLocation = {
  latitude: 23.2599,
  longitude: 77.4126,
};

const ROLE_STORAGE_KEY = "kisansaathi_role";
const LOCATION_STORAGE_KEY = "kisansaathi_location";

interface AppContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  location: FarmLocation;
  setLocation: (loc: FarmLocation) => void;
  hydrated: boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>("farmer");
  const [location, setLocationState] =
    useState<FarmLocation>(DEFAULT_MP_LOCATION);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedRole = window.localStorage.getItem(ROLE_STORAGE_KEY);
      if (savedRole === "farmer" || savedRole === "buyer") {
        setRoleState(savedRole);
      }

      const savedLoc = window.localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc) as Partial<FarmLocation>;
        if (
          typeof parsed.latitude === "number" &&
          typeof parsed.longitude === "number" &&
          Number.isFinite(parsed.latitude) &&
          Number.isFinite(parsed.longitude)
        ) {
          setLocationState({
            latitude: parsed.latitude,
            longitude: parsed.longitude,
          });
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const setRole = (nextRole: UserRole) => {
    setRoleState(nextRole);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // Ignore storage write errors
    }
  };

  const setLocation = (nextLoc: FarmLocation) => {
    const rounded: FarmLocation = {
      latitude: Number(nextLoc.latitude.toFixed(5)),
      longitude: Number(nextLoc.longitude.toFixed(5)),
    };
    setLocationState(rounded);
    try {
      window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(rounded));
    } catch {
      // Ignore storage write errors
    }
  };

  return (
    <AppContext.Provider
      value={{ role, setRole, location, setLocation, hydrated }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
