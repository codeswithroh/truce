"use client";

import { useEffect, useState } from "react";
import { useQuery } from "./use-query";

const localSeconds = () => Math.floor(Date.now() / 1000);

export function useClock() {
  const { data: offset = 0 } = useQuery("clock", async (gateway) => (await gateway.now()) - localSeconds());
  const [now, setNow] = useState(localSeconds);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(localSeconds()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now + offset;
}
