import { ethers } from 'ethers'
export function formatEther(bn){
  try{ return ethers.formatEther(bn) }catch(e){ return String(bn) }
}
export function isAddress(a){ try{ return ethers.isAddress(a) }catch(e){ return false } }
