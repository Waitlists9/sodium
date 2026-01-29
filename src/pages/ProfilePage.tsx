import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { Copy, Check, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { FlowGradientBackground } from "@/components/FlowGradientBackground";
import { Button } from "@/components/ui/button";

// Chain display info with icons
const CHAIN_INFO: Record<string, { name: string; symbol: string; color: string }> = {
  bitcoin: { name: "Bitcoin", symbol: "BTC", color: "#F7931A" },
  ethereum: { name: "Ethereum", symbol: "ETH", color: "#627EEA" },
  tether: { name: "Tether", symbol: "USDT", color: "#26A17B" },
  xrp: { name: "XRP", symbol: "XRP", color: "#23292F" },
  bnb: { name: "BNB", symbol: "BNB", color: "#F3BA2F" },
  usdc: { name: "USD Coin", symbol: "USDC", color: "#2775CA" },
  solana: { name: "Solana", symbol: "SOL", color: "#9945FF" },
  dogecoin: { name: "Dogecoin", symbol: "DOGE", color: "#C2A633" },
  tron: { name: "Tron", symbol: "TRX", color: "#FF0013" },
  cardano: { name: "Cardano", symbol: "ADA", color: "#0033AD" },
  hyperliquid: { name: "Hyperliquid", symbol: "HYPE", color: "#00D4AA" },
  chainlink: { name: "Chainlink", symbol: "LINK", color: "#375BD2" },
  ethena: { name: "Ethena", symbol: "ENA", color: "#8B5CF6" },
  stellar: { name: "Stellar", symbol: "XLM", color: "#14B8E2" },
  bitcoincash: { name: "Bitcoin Cash", symbol: "BCH", color: "#8DC351" },
  sui: { name: "Sui", symbol: "SUI", color: "#4DA2FF" },
  litecoin: { name: "Litecoin", symbol: "LTC", color: "#BFBBBB" },
  avalanche: { name: "Avalanche", symbol: "AVAX", color: "#E84142" },
  polkadot: { name: "Polkadot", symbol: "DOT", color: "#E6007A" },
  polygon: { name: "Polygon", symbol: "MATIC", color: "#8247E5" },
  near: { name: "NEAR Protocol", symbol: "NEAR", color: "#00C08B" },
  arbitrum: { name: "Arbitrum", symbol: "ARB", color: "#28A0F0" },
  optimism: { name: "Optimism", symbol: "OP", color: "#FF0420" },
  cosmos: { name: "Cosmos", symbol: "ATOM", color: "#2E3148" },
  monero: { name: "Monero", symbol: "XMR", color: "#FF6600" },
};

// Custom icon URLs for coins not in CryptoIcons CDN
const CUSTOM_ICONS: Record<string, string> = {
  op: "https://cryptologos.cc/logos/optimism-ethereum-op-logo.png",
  arb: "https://cryptologos.cc/logos/arbitrum-arb-logo.png",
  near: "https://cryptologos.cc/logos/near-protocol-near-logo.png",
  sui: "https://cryptologos.cc/logos/sui-sui-logo.png",
  ena: "https://assets.coingecko.com/coins/images/36530/standard/ethena.png",
  hype: "https://app.hyperliquid.xyz/icons/HYPE.svg",
};

// Get crypto icon URL - check custom icons first, then CDN
const getCryptoIconUrl = (symbol: string) => {
  const lowerSymbol = symbol.toLowerCase();
  if (CUSTOM_ICONS[lowerSymbol]) {
    return CUSTOM_ICONS[lowerSymbol];
  }
  return `https://cdn.jsdelivr.net/gh/atomiclabs/cryptocurrency-icons@1a63530be6e374711a8554f31b17e4cb92c25fa5/128/color/${lowerSymbol}.png`;
};

interface Wallet {
  chain: string;
  address: string;
}

interface Profile {
  id: string;
  username: string;
  wallets: Wallet[];
  createdAt: string;
}

export default function ProfilePage() {
  const { username: rawUsername } = useParams<{ username: string }>();
  // Remove @ prefix if present
  const username = rawUsername?.startsWith("@") ? rawUsername.slice(1) : rawUsername;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedChain, setCopiedChain] = useState<string | null>(null);
  const [selectedChain, setSelectedChain] = useState<string | null>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!username) return;

      try {
        setLoading(true);
        const data = await api.get<{ profile: Profile | null }>(`/api/profiles/${username}`);
        setProfile(data.profile);
        if (data.profile?.wallets.length) {
          setSelectedChain(data.profile.wallets[0].chain);
        }
      } catch (err) {
        setError("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [username]);

  const copyAddress = async (chain: string, address: string) => {
    await navigator.clipboard.writeText(address);
    setCopiedChain(chain);
    setTimeout(() => setCopiedChain(null), 2000);
  };

  const selectedWallet = profile?.wallets.find((w) => w.chain === selectedChain);

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden">
        <FlowGradientBackground />
        <div className="relative z-10">
          <Loader2 className="h-8 w-8 animate-spin text-white" />
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden">
        <FlowGradientBackground />
        <div className="relative z-10 text-center px-6">
          <h1 className="font-syne text-4xl font-bold text-white mb-4">User not found</h1>
          <p className="text-white/60">@{username} hasn't claimed their username yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden">
      <FlowGradientBackground />

      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-lg w-full">
        {/* Username header */}
        <h1 className="font-syne text-4xl sm:text-5xl font-bold text-white mb-2">
          @{profile.username}
        </h1>
        <p className="text-white/60 mb-8">Select a cryptocurrency to send</p>

        {/* Chain selector */}
        <div className="w-full bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 p-4 mb-6">
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            {profile.wallets.map((wallet) => {
              const info = CHAIN_INFO[wallet.chain] || { name: wallet.chain, symbol: wallet.chain.toUpperCase(), color: "#888" };
              const isSelected = selectedChain === wallet.chain;
              const iconUrl = getCryptoIconUrl(info.symbol);

              return (
                <button
                  key={wallet.chain}
                  onClick={() => setSelectedChain(wallet.chain)}
                  className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                    isSelected
                      ? "bg-white/20 border border-white/30"
                      : "bg-white/5 border border-transparent hover:bg-white/10"
                  }`}
                >
                  <img
                    src={iconUrl}
                    alt={info.symbol}
                    className="w-8 h-8 rounded-full mb-2"
                    onError={(e) => {
                      // Fallback to colored circle with text if icon fails to load
                      const target = e.target as HTMLImageElement;
                      target.style.display = "none";
                      target.nextElementSibling?.classList.remove("hidden");
                    }}
                  />
                  <div
                    className="w-8 h-8 rounded-full mb-2 items-center justify-center text-xs font-bold text-white hidden"
                    style={{ backgroundColor: info.color }}
                  >
                    {info.symbol.slice(0, 2)}
                  </div>
                  <span className="text-xs text-white/80">{info.symbol}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected address display */}
        {selectedWallet && (
          <div className="w-full bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <img
                  src={getCryptoIconUrl(CHAIN_INFO[selectedWallet.chain]?.symbol || selectedWallet.chain)}
                  alt={selectedWallet.chain}
                  className="w-5 h-5 rounded-full"
                />
                <span className="text-white/60 text-sm">
                  {CHAIN_INFO[selectedWallet.chain]?.name || selectedWallet.chain} Address
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyAddress(selectedWallet.chain, selectedWallet.address)}
                className="text-white hover:bg-white/10"
              >
                {copiedChain === selectedWallet.chain ? (
                  <>
                    <Check className="h-4 w-4 mr-1" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-1" />
                    Copy
                  </>
                )}
              </Button>
            </div>
            <p className="font-mono text-sm text-white break-all bg-black/30 rounded-lg p-4">
              {selectedWallet.address}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
