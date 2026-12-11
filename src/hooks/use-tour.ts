import { createContext, useContext } from "react";

/** Starts the welcome tour again. The app's frame provides it; Settings uses it. */
export const TourContext = createContext<() => void>(() => {});

export const useStartTour = () => useContext(TourContext);
