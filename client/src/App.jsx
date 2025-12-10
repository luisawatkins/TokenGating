import { useState, useEffect } from 'react'
import { useAccount, useConnect, useDisconnect, useSignMessage } from 'wagmi'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Crown, 
  Wallet, 
  Shield, 
  Sparkles, 
  Lock, 
  Unlock, 
  CheckCircle2, 
  XCircle, 
  Loader2,
  Star,
  Zap,
  Gift,
  ExternalLink
} from 'lucide-react'

const API_URL = '/api'

function App() {
  const { address, isConnected, chain } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  const { signMessageAsync } = useSignMessage()

  const [vipStatus, setVipStatus] = useState(null)
  const [attestation, setAttestation] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [hasAccess, setHasAccess] = useState(false)

  // Load attestation from localStorage on mount
  useEffect(() => {
    if (address) {
      const stored = localStorage.getItem(`attestation_${address.toLowerCase()}`)
      if (stored) {
        try {
          const parsed = JSON.parse(stored)
          // Check if not expired
          if (parsed.expiresAt * 1000 > Date.now()) {
            setAttestation(parsed)
            setHasAccess(true)
          } else {
            localStorage.removeItem(`attestation_${address.toLowerCase()}`)
          }
        } catch (e) {
          console.error('Failed to parse stored attestation')
        }
      }
      checkVIPStatus()
    } else {
      setVipStatus(null)
      setAttestation(null)
      setHasAccess(false)
    }
  }, [address])

  const checkVIPStatus = async () => {
    if (!address) return
    try {
      const res = await fetch(`${API_URL}/vip-status/${address}`)
      const data = await res.json()
      setVipStatus(data)
    } catch (e) {
      console.error('Failed to check VIP status:', e)
    }
  }

  const requestAttestation = async () => {
    if (!address) return
    
    setLoading(true)
    setError(null)

    try {
      // Sign a message to prove ownership
      const message = `Request VIP Access Attestation\nAddress: ${address}\nTimestamp: ${Date.now()}`
      const signature = await signMessageAsync({ message })

      // Request attestation from server
      const res = await fetch(`${API_URL}/request-attestation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, signature, message })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to get attestation')
      }

      // Store attestation
      setAttestation(data.attestation)
      setHasAccess(true)
      localStorage.setItem(
        `attestation_${address.toLowerCase()}`,
        JSON.stringify(data.attestation)
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const verifyStoredAttestation = async () => {
    if (!attestation) return

    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/verify-attestation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attestation })
      })

      const data = await res.json()
      if (!data.valid) {
        setHasAccess(false)
        setAttestation(null)
        localStorage.removeItem(`attestation_${address.toLowerCase()}`)
        setError(data.reason || 'Attestation is no longer valid')
      }
    } catch (e) {
      console.error('Verification failed:', e)
    } finally {
      setLoading(false)
    }
  }

  const formatTimeRemaining = (expiresAt) => {
    const remaining = expiresAt * 1000 - Date.now()
    if (remaining <= 0) return 'Expired'
    const hours = Math.floor(remaining / (1000 * 60 * 60))
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60))
    return `${hours}h ${minutes}m`
  }

  return (
    <div className="min-h-screen bg-grid noise-overlay">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-1/4 w-96 h-96 bg-rsk-500/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 -right-1/4 w-96 h-96 bg-vip-gold/10 rounded-full blur-[120px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3"
          >
            <Crown className="w-8 h-8 text-vip-gold" />
            <span className="text-xl font-bold gradient-text">VIP Access</span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            {isConnected ? (
              <div className="flex items-center gap-4">
                <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-lg glass">
                  <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-sm text-gray-300">
                    {chain?.name || 'Unknown Network'}
                  </span>
                </div>
                <button
                  onClick={() => disconnect()}
                  className="btn-secondary flex items-center gap-2"
                >
                  <Wallet className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {address?.slice(0, 6)}...{address?.slice(-4)}
                  </span>
                  <span className="sm:hidden">Disconnect</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => connect({ connector: connectors[0] })}
                className="btn-primary flex items-center gap-2"
              >
                <Wallet className="w-4 h-4" />
                Connect Wallet
              </button>
            )}
          </motion.div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <motion.section 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="inline-block mb-6"
          >
            <Crown className="w-20 h-20 text-vip-gold mx-auto" />
          </motion.div>
          <h1 className="text-4xl sm:text-6xl font-bold mb-6">
            <span className="gradient-text">Token Gated</span>
            <br />
            <span className="text-white">VIP Experience</span>
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            Unlock exclusive content with Rootstock Attestations. 
            Hold a VIP NFT to claim your off-chain credential and access premium features.
          </p>
        </motion.section>

        {/* Status Cards */}
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          {/* Wallet Status Card */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="card"
          >
            <div className="flex items-center gap-3 mb-4">
              <Wallet className="w-6 h-6 text-rsk-500" />
              <h2 className="text-xl font-semibold">Wallet Status</h2>
            </div>
            
            {isConnected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-green-400">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Connected</span>
                </div>
                <div className="text-sm text-gray-400 font-mono break-all">
                  {address}
                </div>
                {vipStatus && (
                  <div className={`flex items-center gap-2 ${vipStatus.isVIP ? 'text-vip-gold' : 'text-gray-400'}`}>
                    {vipStatus.isVIP ? (
                      <>
                        <Star className="w-5 h-5" />
                        <span>VIP NFT Holder ({vipStatus.balance} NFT{vipStatus.balance > 1 ? 's' : ''})</span>
                        {vipStatus.demoMode && (
                          <span className="text-xs px-2 py-0.5 bg-yellow-500/20 text-yellow-400 rounded">Demo</span>
                        )}
                      </>
                    ) : (
                      <>
                        <XCircle className="w-5 h-5" />
                        <span>No VIP NFT found</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-gray-400">
                <p>Connect your wallet to check VIP status and claim attestations.</p>
              </div>
            )}
          </motion.div>

          {/* Attestation Status Card */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className={`card ${hasAccess ? 'card-vip' : ''}`}
          >
            <div className="flex items-center gap-3 mb-4">
              <Shield className="w-6 h-6 text-vip-gold" />
              <h2 className="text-xl font-semibold">Attestation Status</h2>
            </div>

            {hasAccess && attestation ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-vip-gold">
                  <Unlock className="w-5 h-5" />
                  <span className="vip-badge font-bold">VIP ACCESS GRANTED</span>
                </div>
                <div className="text-sm space-y-1">
                  <p className="text-gray-400">
                    Expires in: <span className="text-white">{formatTimeRemaining(attestation.expiresAt)}</span>
                  </p>
                  <p className="text-gray-500 font-mono text-xs truncate">
                    ID: {attestation.id?.slice(0, 20)}...
                  </p>
                </div>
                <button
                  onClick={verifyStoredAttestation}
                  disabled={loading}
                  className="btn-secondary text-sm flex items-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  Verify Attestation
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-gray-400">
                  <Lock className="w-5 h-5" />
                  <span>No active attestation</span>
                </div>
                {isConnected && vipStatus?.isVIP && (
                  <button
                    onClick={requestAttestation}
                    disabled={loading}
                    className="btn-primary w-full flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Requesting...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        Claim VIP Attestation
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </div>

        {/* Error Display */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-8 p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-3"
            >
              <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-red-300">{error}</p>
              <button
                onClick={() => setError(null)}
                className="ml-auto text-red-400 hover:text-red-300"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* VIP Content Section */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-center gap-3 mb-6">
            <Crown className="w-6 h-6 text-vip-gold" />
            <h2 className="text-2xl font-bold">VIP Section</h2>
          </div>

          {hasAccess ? (
            <VIPContent />
          ) : (
            <LockedContent isConnected={isConnected} hasNFT={vipStatus?.isVIP} />
          )}
        </motion.section>

        {/* How It Works Section */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-16"
        >
          <h2 className="text-2xl font-bold mb-8 text-center">How It Works</h2>
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              {
                icon: Wallet,
                title: '1. Connect Wallet',
                description: 'Connect your wallet that holds a VIP NFT'
              },
              {
                icon: Shield,
                title: '2. Claim Attestation',
                description: 'Request an off-chain credential that proves your VIP status'
              },
              {
                icon: Unlock,
                title: '3. Access Content',
                description: 'Your attestation grants access without on-chain checks'
              }
            ].map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 + i * 0.1 }}
                className="card text-center"
              >
                <step.icon className="w-10 h-10 text-rsk-500 mx-auto mb-4" />
                <h3 className="font-semibold mb-2">{step.title}</h3>
                <p className="text-sm text-gray-400">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 mt-20">
        <div className="max-w-6xl mx-auto px-6 py-8 text-center text-gray-500 text-sm">
          <p>Built with Rootstock Attestation Service (RAS)</p>
          <div className="flex items-center justify-center gap-4 mt-4">
            <a
              href="https://dev.rootstock.io"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-rsk-500 transition"
            >
              Rootstock Docs <ExternalLink className="w-3 h-3" />
            </a>
            <span>•</span>
            <a
              href="https://attest.org/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-rsk-500 transition"
            >
              EAS Docs <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

// VIP Content Component - shown when user has valid attestation
function VIPContent() {
  const features = [
    {
      icon: Star,
      title: 'Exclusive Updates',
      description: 'Get early access to new features and announcements before anyone else.'
    },
    {
      icon: Zap,
      title: 'Priority Support',
      description: 'Jump the queue with dedicated VIP support channels.'
    },
    {
      icon: Gift,
      title: 'Special Rewards',
      description: 'Earn bonus rewards and participate in VIP-only airdrops.'
    }
  ]

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="card-vip p-8 glow-gold"
    >
      <div className="text-center mb-8">
        <motion.div
          initial={{ rotate: 0 }}
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
        >
          <Crown className="w-16 h-16 text-vip-gold mx-auto mb-4" />
        </motion.div>
        <h3 className="text-2xl font-bold vip-badge mb-2">Welcome, VIP Member!</h3>
        <p className="text-gray-300">
          You have exclusive access to premium content and features.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-6">
        {features.map((feature, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-black/20 rounded-xl p-6 text-center"
          >
            <feature.icon className="w-8 h-8 text-vip-gold mx-auto mb-3" />
            <h4 className="font-semibold mb-2">{feature.title}</h4>
            <p className="text-sm text-gray-400">{feature.description}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-8 p-4 bg-black/30 rounded-lg">
        <h4 className="font-semibold mb-2 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-vip-gold" />
          VIP Announcement
        </h4>
        <p className="text-gray-300 text-sm">
          🎉 Congratulations! Your VIP attestation is verified and active. 
          This credential is stored locally and can be verified without any blockchain transactions, 
          saving gas and protecting your privacy.
        </p>
      </div>
    </motion.div>
  )
}

// Locked Content Component - shown when user doesn't have access
function LockedContent({ isConnected, hasNFT }) {
  return (
    <div className="card relative overflow-hidden">
      {/* Blur overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-sm z-10 flex items-center justify-center">
        <div className="text-center p-6">
          <Lock className="w-12 h-12 text-gray-500 mx-auto mb-4" />
          <h3 className="text-xl font-semibold mb-2">VIP Access Required</h3>
          <p className="text-gray-400 max-w-md">
            {!isConnected 
              ? 'Connect your wallet to check if you have VIP access.'
              : !hasNFT 
                ? 'You need to hold a VIP NFT to access this content.'
                : 'Claim your VIP attestation to unlock exclusive content.'}
          </p>
        </div>
      </div>

      {/* Fake content behind blur */}
      <div className="opacity-30 pointer-events-none">
        <div className="grid sm:grid-cols-3 gap-6 p-8">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-700/50 rounded-xl p-6 h-40" />
          ))}
        </div>
        <div className="p-4 bg-gray-700/30 rounded-lg mx-8 mb-8 h-20" />
      </div>
    </div>
  )
}

export default App

