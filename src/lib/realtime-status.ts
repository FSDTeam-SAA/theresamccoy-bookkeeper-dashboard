"use client";

import { createContext, useContext } from "react";

export const RealtimeContext = createContext(false);

/** True while the socket is connected (false without a provider). */
export const useRealtimeConnected = () => useContext(RealtimeContext);
