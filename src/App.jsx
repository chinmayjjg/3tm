import React, { useEffect, useState } from 'react'
import { ethers } from 'ethers'
import { formatEther, isAddress } from './utils.js'

export default function App(){
  const [provider, setProvider] = useState(null)
  const [signer, setSigner] = useState(null)
  const [account, setAccount] = useState(null)
  const [balance, setBalance] = useState(null)
  const [network, setNetwork] = useState(null)
  const [status, setStatus] = useState('')

  // ERC-20 state
  const [tokenAddr, setTokenAddr] = useState('')
  const [tokenBalance, setTokenBalance] = useState(null)
  const [ercTo, setErcTo] = useState('')
  const [ercAmount, setErcAmount] = useState('0')

  useEffect(()=>{
    const eth = window.ethereum
    if(eth && eth.request){
      const lib = new ethers.BrowserProvider(window.ethereum, 'any')
      setProvider(lib)
      eth.on && eth.on('accountsChanged', handleAccountsChanged)
      eth.on && eth.on('chainChanged', handleChainChanged)
      return ()=>{
        eth.removeListener && eth.removeListener('accountsChanged', handleAccountsChanged)
        eth.removeListener && eth.removeListener('chainChanged', handleChainChanged)
      }
    }
  },[])

  async function handleAccountsChanged(accs){
    if(accs && accs.length>0){
      setAccount(accs[0])
      const lib = new ethers.BrowserProvider(window.ethereum, 'any')
      setProvider(lib)
      const s = await lib.getSigner()
      setSigner(s)
      const bal = await lib.getBalance(accs[0])
      setBalance(formatEther(bal))
      const net = await lib.getNetwork()
      setNetwork(net)
    } else {
      setAccount(null)
      setBalance(null)
      setSigner(null)
    }
  }

  async function handleChainChanged(){
    if(!provider) return
    const net = await provider.getNetwork()
    setNetwork(net)
    if(account){
      const bal = await provider.getBalance(account)
      setBalance(formatEther(bal))
    }
  }

  async function connect(){
    if(!window.ethereum) return setStatus('No injected wallet found. Install MetaMask.')
    try{
      setStatus('Requesting accounts...')
      const accs = await window.ethereum.request({ method: 'eth_requestAccounts' })
      await handleAccountsChanged(accs)
      setStatus('Connected')
    }catch(e){
      console.error(e)
      setStatus('Connection failed or rejected')
    }
  }

  function disconnect(){
    setAccount(null)
    setSigner(null)
    setProvider(null)
    setBalance(null)
    setStatus('Disconnected')
  }

  // send ETH
  async function sendEth(e){
    e && e.preventDefault()
    if(!signer) return setStatus('Connect wallet first')
    try{
      setStatus('Sending ETH...')
      const tx = await signer.sendTransaction({ to: ercTo, value: ethers.parseEther(ercAmount) })
      setStatus('Transaction sent: '+tx.hash)
      await tx.wait()
      setStatus('Transaction confirmed')
      const bal = await provider.getBalance(account)
      setBalance(formatEther(bal))
    }catch(err){
      console.error(err)
      setStatus('ETH send failed')
    }
  }

  // ERC20 helpers: read balance and send
  const ERC20_ABI = [
    'function name() view returns (string)',
    'function symbol() view returns (string)',
    'function decimals() view returns (uint8)',
    'function balanceOf(address) view returns (uint256)',
    'function transfer(address to, uint256 amount) returns (bool)'
  ]

  async function fetchTokenBalance(){
    if(!provider) return setStatus('Connect wallet or provide fallback RPC in .env')
    if(!isAddress(tokenAddr)) return setStatus('Invalid token address')
    try{
      setStatus('Fetching token balance...')
      const rpcProvider = provider
      const contract = new ethers.Contract(tokenAddr, ERC20_ABI, rpcProvider)
      const dec = await contract.decimals()
      const raw = await contract.balanceOf(account)
      const human = Number(ethers.formatUnits(raw, dec))
      setTokenBalance({ raw: raw.toString(), human, decimals: dec })
      setStatus('Token balance fetched')
    }catch(err){
      console.error(err)
      setStatus('Failed to fetch token balance')
    }
  }

  async function sendToken(e){
    e && e.preventDefault()
    if(!signer) return setStatus('Connect wallet first')
    if(!isAddress(tokenAddr) || !isAddress(ercTo)) return setStatus('Invalid token or recipient address')
    try{
      setStatus('Sending token...')
      const contract = new ethers.Contract(tokenAddr, ERC20_ABI, signer)
      const dec = await contract.decimals()
      const amt = ethers.parseUnits(ercAmount, dec)
      const tx = await contract.transfer(ercTo, amt)
      setStatus('Token tx sent: '+tx.hash)
      await tx.wait()
      setStatus('Token transfer confirmed')
      await fetchTokenBalance()
    }catch(err){
      console.error(err)
      setStatus('Token transfer failed')
    }
  }

  return (
    <div style={{fontFamily:'Arial, Helvetica, sans-serif', padding:20}}>
      <div style={{maxWidth:900, margin:'0 auto', background:'#fff', padding:20, borderRadius:8, boxShadow:'0 6px 18px rgba(0,0,0,0.08)'}}>
        <header style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <h1>3tm</h1>
          <div>
            {account ? (
              <div>
                <span style={{marginRight:10}}>{account.slice(0,6)}...{account.slice(-4)}</span>
                <button onClick={disconnect}>Disconnect</button>
              </div>
            ) : (
              <button onClick={connect}>Connect Wallet</button>
            )}
          </div>
        </header>

        <section style={{display:'flex', gap:20, marginTop:20}}>
          <div style={{flex:1}}>
            <h3>Account</h3>
            <div>Address: <div style={{fontFamily:'monospace'}}>{account || 'Not connected'}</div></div>
            <div>Network: {network ? `${network.name} (${network.chainId})` : '—'}</div>
            <div>ETH Balance: {balance !== null ? balance+' ETH' : '—'}</div>
          </div>

          <div style={{flex:1}}>
            <h3>Send ETH (quick)</h3>
            <form onSubmit={sendEth}>
              <div><label>To</label><br/><input value={ercTo} onChange={e=>setErcTo(e.target.value)} style={{width:'100%'}} /></div>
              <div><label>Amount (ETH)</label><br/><input value={ercAmount} onChange={e=>setErcAmount(e.target.value)} style={{width:'100%'}} /></div>
              <div style={{marginTop:8}}><button type="submit">Send ETH</button></div>
            </form>
          </div>
        </section>

        <section style={{marginTop:20}}>
          <h3>ERC-20 Token (balance & transfer)</h3>
          <div style={{display:'flex', gap:10}}>
            <input placeholder="Token contract address" value={tokenAddr} onChange={e=>setTokenAddr(e.target.value)} style={{flex:1}} />
            <button onClick={fetchTokenBalance}>Get Balance</button>
          </div>
          <div style={{marginTop:10}}>
            {tokenBalance ? (<div>Balance: {tokenBalance.human} (decimals: {tokenBalance.decimals})</div>) : (<div>No token loaded</div>)}
          </div>

          <form onSubmit={sendToken} style={{marginTop:10}}>
            <div><label>Recipient</label><br/><input value={ercTo} onChange={e=>setErcTo(e.target.value)} style={{width:'100%'}} /></div>
            <div><label>Amount (token units)</label><br/><input value={ercAmount} onChange={e=>setErcAmount(e.target.value)} style={{width:'100%'}} /></div>
            <div style={{marginTop:8}}><button type="submit">Send Token</button></div>
          </form>
        </section>

        <footer style={{marginTop:20, color:'#666'}}>
          <div>Status: {status}</div>
          <div style={{marginTop:6}}>Notes: Test on a testnet. Do not use mainnet while testing unless intentional.</div>
        </footer>
      </div>
    </div>
  )
}
