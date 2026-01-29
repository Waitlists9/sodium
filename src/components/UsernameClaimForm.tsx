import { useState, useEffect } from "react";
import { ArrowRight, Loader2, Check, Edit2 } from "lucide-react";
import { useAccount, useConnect, useDisconnect, useConnectorClient } from "wagmi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

interface WalletEntry {
  chain: string;
  address: string;
}

interface UsernameClaimFormProps {
  onSubmit?: (username: string) => void;
}

// Production domain
const SITE_DOMAIN = "https://sodium.cash";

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

// Phantom wallet icon
const PHANTOM_ICON_URL = "https://pbs.twimg.com/profile_images/1973036509449121792/ePaMAzyA.jpg";

// Supported chains - updated list with popular cryptocurrencies
const SUPPORTED_CHAINS = [
  { id: "bitcoin", name: "Bitcoin", symbol: "BTC", evmCompatible: false },
  { id: "ethereum", name: "Ethereum", symbol: "ETH", evmCompatible: true },
  { id: "tether", name: "Tether", symbol: "USDT", evmCompatible: true },
  { id: "xrp", name: "XRP", symbol: "XRP", evmCompatible: false },
  { id: "bnb", name: "BNB", symbol: "BNB", evmCompatible: true },
  { id: "usdc", name: "USD Coin", symbol: "USDC", evmCompatible: true },
  { id: "solana", name: "Solana", symbol: "SOL", evmCompatible: false },
  { id: "dogecoin", name: "Dogecoin", symbol: "DOGE", evmCompatible: false },
  { id: "tron", name: "Tron", symbol: "TRX", evmCompatible: false },
  { id: "cardano", name: "Cardano", symbol: "ADA", evmCompatible: false },
  { id: "hyperliquid", name: "Hyperliquid", symbol: "HYPE", evmCompatible: true },
  { id: "chainlink", name: "Chainlink", symbol: "LINK", evmCompatible: true },
  { id: "ethena", name: "Ethena", symbol: "ENA", evmCompatible: true },
  { id: "stellar", name: "Stellar", symbol: "XLM", evmCompatible: false },
  { id: "bitcoincash", name: "Bitcoin Cash", symbol: "BCH", evmCompatible: false },
  { id: "sui", name: "Sui", symbol: "SUI", evmCompatible: false },
  { id: "litecoin", name: "Litecoin", symbol: "LTC", evmCompatible: false },
  { id: "avalanche", name: "Avalanche", symbol: "AVAX", evmCompatible: true },
  { id: "polkadot", name: "Polkadot", symbol: "DOT", evmCompatible: false },
  { id: "polygon", name: "Polygon", symbol: "MATIC", evmCompatible: true },
  { id: "near", name: "NEAR Protocol", symbol: "NEAR", evmCompatible: false },
  { id: "arbitrum", name: "Arbitrum", symbol: "ARB", evmCompatible: true },
  { id: "optimism", name: "Optimism", symbol: "OP", evmCompatible: true },
  { id: "cosmos", name: "Cosmos", symbol: "ATOM", evmCompatible: false },
  { id: "monero", name: "Monero", symbol: "XMR", evmCompatible: false },
];

export function UsernameClaimForm({ onSubmit }: UsernameClaimFormProps) {
  const [step, setStep] = useState<"username" | "wallets" | "success">("username");
  const [username, setUsername] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [wallets, setWallets] = useState<WalletEntry[]>([]);
  const [editingChain, setEditingChain] = useState<string | null>(null);
  const [editAddress, setEditAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  // Wagmi hooks for EVM wallet connection
  const { address: evmAddress, isConnected, connector } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();

  // Detect if Phantom wallet is connected
  const isPhantomWallet = connector?.name?.toLowerCase().includes("phantom") ||
    (typeof window !== "undefined" && (window as unknown as { phantom?: { ethereum?: { isPhantom?: boolean } } }).phantom?.ethereum?.isPhantom);

  // Auto-populate wallets when EVM wallet connects
  useEffect(() => {
    if (evmAddress && step === "wallets" && wallets.length === 0) {
      populateWalletsFromEVM(evmAddress);
    }
  }, [evmAddress, step]);

  // Populate all wallets - EVM chains get the connected address, others are empty
  const populateWalletsFromEVM = (address: string) => {
    const newWallets: WalletEntry[] = SUPPORTED_CHAINS.map((chain) => ({
      chain: chain.id,
      address: chain.evmCompatible ? address : "",
    }));
    setWallets(newWallets);
  };

  // Check username availability
  const checkUsername = async () => {
    if (username.length < 3) return;

    setIsChecking(true);
    setError(null);
    try {
      const result = await api.get<{ available: boolean }>(`/api/profiles/check/${username}`);
      setIsAvailable(result.available);
      if (result.available) {
        setStep("wallets");
        // Auto-populate if already connected
        if (evmAddress) {
          populateWalletsFromEVM(evmAddress);
        } else {
          // Initialize empty wallets for all chains
          setWallets(SUPPORTED_CHAINS.map((chain) => ({ chain: chain.id, address: "" })));
        }
      }
    } catch {
      setError("Failed to check username");
    } finally {
      setIsChecking(false);
    }
  };

  // Connect EVM wallet and auto-populate
  const connectEVMWallet = async () => {
    const injected = connectors.find((c) => c.id === "injected");
    if (injected) {
      connect({ connector: injected });
    }
  };

  // Update a wallet address
  const updateWallet = (chainId: string, address: string) => {
    setWallets(wallets.map((w) => (w.chain === chainId ? { ...w, address } : w)));
  };

  // Start editing a wallet
  const startEditing = (chainId: string) => {
    const wallet = wallets.find((w) => w.chain === chainId);
    setEditingChain(chainId);
    setEditAddress(wallet?.address || "");
  };

  // Save edited wallet
  const saveEdit = () => {
    if (editingChain) {
      updateWallet(editingChain, editAddress.trim());
      setEditingChain(null);
      setEditAddress("");
    }
  };

  // Cancel editing
  const cancelEdit = () => {
    setEditingChain(null);
    setEditAddress("");
  };

  // Submit claim - only include wallets with addresses
  const submitClaim = async () => {
    const filledWallets = wallets.filter((w) => w.address.trim() !== "");

    if (filledWallets.length === 0) {
      setError("Add at least one wallet address");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await api.post("/api/profiles/claim", { username, wallets: filledWallets });
      setStep("success");
      onSubmit?.(username);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to claim username";
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Count filled wallets
  const filledCount = wallets.filter((w) => w.address.trim() !== "").length;

  // Username input step
  if (step === "username") {
    return (
      <div className="w-full max-w-md flex flex-col items-center">
        {/* Headline - only shown on username step */}
        <h1 className="font-syne text-4xl sm:text-5xl md:text-6xl font-bold leading-tight tracking-tight text-white text-center mb-10">
          Send cryptocurrency with just
          <br />
          a username
        </h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            checkUsername();
          }}
          className="w-full"
        >
          <div className="relative flex items-center">
            <Input
              type="text"
              placeholder="Enter your username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                setIsAvailable(null);
              }}
              className="h-14 pl-5 pr-14 text-lg bg-black/50 border-white/20 backdrop-blur-xl rounded-full placeholder:text-white/40 text-white focus-visible:ring-white/30 focus-visible:border-white/40"
              maxLength={20}
              minLength={3}
            />
            <Button
              type="submit"
              size="icon"
              disabled={username.length < 3 || isChecking}
              className="absolute right-2 h-10 w-10 rounded-full bg-white hover:bg-white/90 text-black transition-all duration-200 disabled:opacity-30"
            >
              {isChecking ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
            </Button>
          </div>
        </form>

        {isAvailable === false && (
          <p className="mt-3 text-sm text-red-400 text-center">Username is already taken</p>
        )}
        {error && <p className="mt-3 text-sm text-red-400 text-center">{error}</p>}
      </div>
    );
  }

  // Wallet setup step
  if (step === "wallets") {
    return (
      <div className="w-full max-w-md">
        <div className="bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 p-6">
          <h2 className="text-xl font-bold text-white mb-1">@{username}</h2>
          <p className="text-white/60 text-sm mb-4">Connect wallet to auto-fill EVM addresses</p>

          {/* Connect EVM wallet */}
          <div className="mb-6">
            {isConnected ? (
              <div className="flex items-center justify-between bg-white/10 rounded-lg p-3">
                <div className="flex items-center gap-2">
                  {isPhantomWallet ? (
                    <img src={PHANTOM_ICON_URL} alt="Phantom" className="h-5 w-5" />
                  ) : (
                    <div className="h-5 w-5 rounded-full bg-green-400 flex items-center justify-center">
                      <Check className="h-3 w-3 text-black" />
                    </div>
                  )}
                  <span className="text-sm text-white font-mono">
                    {evmAddress?.slice(0, 6)}...{evmAddress?.slice(-4)}
                  </span>
                  <span className="text-xs text-green-400">
                    {isPhantomWallet ? "Phantom" : "Connected"}
                  </span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => disconnect()} className="text-white/60 hover:bg-white/10 text-xs">
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button
                onClick={connectEVMWallet}
                variant="outline"
                className="w-full border-white/20 text-white hover:bg-white/10"
              >
                <img src={PHANTOM_ICON_URL} alt="Wallet" className="h-4 w-4 mr-2" />
                Connect Wallet (Auto-fill EVM chains)
              </Button>
            )}
          </div>

          {/* Wallet addresses list */}
          <div className="space-y-2 mb-6 max-h-64 overflow-y-auto">
            <div className="flex items-center justify-between">
              <p className="text-xs text-white/60 uppercase tracking-wider">Wallet Addresses</p>
              <p className="text-xs text-white/40">{filledCount}/{SUPPORTED_CHAINS.length} filled</p>
            </div>
            {wallets.map((wallet) => {
              const chain = SUPPORTED_CHAINS.find((c) => c.id === wallet.chain);
              const isEditing = editingChain === wallet.chain;
              const hasAddress = wallet.address.trim() !== "";
              const iconUrl = getCryptoIconUrl(chain?.symbol || "");

              return (
                <div key={wallet.chain} className={`rounded-lg p-3 ${hasAddress ? "bg-white/5" : "bg-white/[0.02] border border-dashed border-white/10"}`}>
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <img src={iconUrl} alt={chain?.symbol} className="w-5 h-5 rounded-full" />
                        <span className="text-xs font-medium text-white/80 w-12">{chain?.symbol}</span>
                        <Input
                          type="text"
                          value={editAddress}
                          onChange={(e) => setEditAddress(e.target.value)}
                          placeholder={`Enter ${chain?.name} address`}
                          className="h-8 text-xs bg-black/30 border-white/20 text-white placeholder:text-white/30"
                          autoFocus
                        />
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="ghost" onClick={cancelEdit} className="text-white/60 hover:bg-white/10 text-xs h-7">
                          Cancel
                        </Button>
                        <Button size="sm" onClick={saveEdit} className="bg-white hover:bg-white/90 text-black text-xs h-7">
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <img src={iconUrl} alt={chain?.symbol} className="w-5 h-5 rounded-full shrink-0" />
                        <span className="text-xs font-medium text-white/80 w-12 shrink-0">{chain?.symbol}</span>
                        {hasAddress ? (
                          <span className="text-xs text-white/50 font-mono truncate">
                            {wallet.address.slice(0, 10)}...{wallet.address.slice(-6)}
                          </span>
                        ) : (
                          <span className="text-xs text-white/30 italic">Not set</span>
                        )}
                        {chain?.evmCompatible && hasAddress && (
                          <span className="text-[10px] text-green-400/60 bg-green-400/10 px-1.5 py-0.5 rounded">EVM</span>
                        )}
                      </div>
                      <button
                        onClick={() => startEditing(wallet.chain)}
                        className="text-white/40 hover:text-white p-1"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

          {/* Submit button */}
          <Button
            onClick={submitClaim}
            disabled={filledCount === 0 || isSubmitting}
            className="w-full bg-white hover:bg-white/90 text-black font-medium"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Claim @{username}
          </Button>
        </div>
      </div>
    );
  }

  // Success step
  return (
    <div className="w-full max-w-md">
      <div className="bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 p-6 text-center">
        <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <Check className="h-8 w-8 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">You're all set!</h2>
        <p className="text-white/60 mb-6">
          Share your payment link with anyone:
        </p>
        <div className="bg-black/30 rounded-lg p-4 mb-6">
          <p className="font-mono text-white break-all">
            {SITE_DOMAIN}/@{username}
          </p>
        </div>
        <Button
          onClick={() => {
            navigator.clipboard.writeText(`${SITE_DOMAIN}/@${username}`);
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 2000);
          }}
          className="w-full bg-white hover:bg-white/90 text-black font-medium"
        >
          {linkCopied ? "Copied!" : "Copy Link"}
        </Button>
      </div>
    </div>
  );
}
