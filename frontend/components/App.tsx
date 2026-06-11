"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, isAddress, keccak256, toBytes } from "viem";
import { ConnectButton } from "./ConnectButton";
import { TopUpPanel } from "./TopUpPanel";
const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const FONT = '"Arial Narrow", "Roboto Condensed", sans-serif';
const fmt = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const usd = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ZH = ("0x" + "0".repeat(64)) as `0x${string}`;
const ABI = [
  { name: "issue", type: "function", stateMutability: "payable", inputs: [{ name: "label", type: "string" }, { name: "codeHash", type: "bytes32" }], outputs: [{ type: "uint256" }] },
  { name: "redeem", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "code", type: "string" }], outputs: [] },
  { name: "get", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "issuer", type: "address" }, { name: "label", type: "string" }, { name: "value", type: "uint256" }, { name: "codeHash", type: "bytes32" }, { name: "redeemed", type: "bool" }, { name: "holder", type: "address" }] }] },
  { name: "getIssuer", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
function Row({ id, busy, write }: { id: bigint; busy: boolean; write: (fn: string, args: any[]) => void }) {
  const { data: v } = useReadContract({ address: ADDR, abi: ABI, functionName: "get", args: [id] });
  const [code, setCode] = useState("");
  if (!v) return null;
  return (<div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-2 hover:border-cyan-500/40 transition-colors"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-md bg-cyan-500/15 grid place-items-center text-lg shrink-0">🎫</div><div className="flex-1 min-w-0"><div className="font-semibold truncate">{v.label || `#${id}`}</div><div className="text-[11px] text-gray-500">${usd(v.value)} · {fmt(v.issuer)}</div></div>{v.redeemed && <span className="text-[11px] text-gray-500 shrink-0">Used ✓</span>}</div>
    {!v.redeemed && <div className="flex gap-2 pt-1"><input value={code} onChange={e => setCode(e.target.value)} placeholder="Secret code" className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" /><button onClick={() => write("redeem", [id, code])} disabled={busy || !code} className="px-4 py-2 bg-cyan-500 text-white font-bold rounded-xl hover:opacity-90 disabled:opacity-40 text-sm">{busy ? "…" : "Redeem"}</button></div>}</div>);
}
export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<string>("browse");
  const [form, setForm] = useState({ label: "", value: "", code: "" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if (!isSuccess) return; reset(); setForm({ label: "", value: "", code: "" }); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming; const n = total !== undefined ? Number(total) : 0;
  const write = (fn: string, args: any[]) => writeContract({ address: ADDR, abi: ABI, functionName: fn as any, args });
  return (<div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#0a0a0a]/80 border-b border-gray-800/80 px-5 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-md bg-gradient-to-br from-cyan-500 to-cyan-700 grid place-items-center text-xl shadow-lg shadow-cyan-500/30">🎫</span><div className="leading-tight"><div className="text-[15px] font-bold text-cyan-100" style={{ fontFamily: FONT }}>Arc Pass</div><div className="text-[10px] text-gray-500" style={{ fontFamily: FONT }}>Prepaid passes</div></div></div>
        <ConnectButton />
      </header>
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-10 space-y-7">
        <div className="text-center space-y-2"><h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-cyan-400" style={{ fontFamily: FONT }}>Prepaid passes</h1><p className="text-gray-400 text-sm">Issue prepaid passes redeemable by code; top up your balance.</p></div>
        <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1 w-fit mx-auto">{([["browse","Passes"],["topup","Top up"],["new","Issue"]] as const).map(([t, label]) => <button key={t} onClick={() => setTab(t as any)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-gradient-to-r from-cyan-500 to-cyan-600 text-white shadow-lg shadow-cyan-500/20" : "text-gray-400 hover:text-gray-200"}`}>{label}</button>)}</div>
        {busy && <div className="text-center text-sm text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet…" : "Processing…"}</div>}
        {tab === "browse" && (n > 0 ? <div className="space-y-3">{Array.from({ length: n }, (_, i) => BigInt(n - 1 - i)).map(id => <Row key={id.toString()} id={id} busy={busy} write={write} />)}</div> : <div className="text-center text-sm text-gray-500 py-10">Nothing yet 🎫</div>)}
        {tab === "new" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} placeholder="Pass / voucher name" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />
          <div className="relative"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-lg">$</span><input value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} type="number" placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-8 pr-4 py-3 text-lg font-semibold focus:outline-none focus:border-cyan-500" /></div>
          <input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} placeholder="Secret code" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />
          <button onClick={() => write("issue", [form.label, form.code ? keccak256(toBytes(form.code)) : ZH])} disabled={!isConnected || busy || !(Number(form.value) > 0) || !form.code} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-600 text-white hover:opacity-90 disabled:opacity-40">{busy ? "…" : "Issue 🎫"}</button>
        </div>}
        {tab === "topup" && <TopUpPanel heading="Top up balance" color="cyan" />}
      </main>
      <footer className="border-t border-gray-800 py-5 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}