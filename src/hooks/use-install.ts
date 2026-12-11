import { createContext, useContext } from "react";

/** The Home Screen guide, provided by the app's frame for Home and Settings to open. */
export type InstallGuideControl = {
  /** True once Bookaah is on this phone's Home Screen, or they've said it is. */
  done: boolean;
  open: () => void;
};

export const InstallContext = createContext<InstallGuideControl>({ done: true, open: () => {} });

export const useInstallGuide = () => useContext(InstallContext);
