import type { EIP1193Provider } from "viem";

export interface WalletOption {
  id: string;
  name: string;
  icon: string;
  provider: EIP1193Provider;
}

interface Announcement extends Event {
  detail: { info: { rdns: string; name: string; icon: string }; provider: EIP1193Provider };
}

export const watchWallets = (onFound: (wallet: WalletOption) => void) => {
  const announce = (event: Event) => {
    const { info, provider } = (event as Announcement).detail;
    onFound({ id: info.rdns, name: info.name, icon: info.icon, provider });
  };
  window.addEventListener("eip6963:announceProvider", announce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  return () => window.removeEventListener("eip6963:announceProvider", announce);
};
