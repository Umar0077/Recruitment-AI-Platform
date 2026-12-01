"use client";
import { PasswordInput } from "@/components/ui/password-input";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/overlays";
import { api } from "@/lib/api/endpoints";
import type { UserDeletionPreview, UserDeletionOperation } from "@/lib/api/types";
import { errorText } from "@/components/api/query-state";

export function UserDeletionDialog({userId,open,onOpenChange,onCompleted}:{userId:string|null;open:boolean;onOpenChange:(open:boolean)=>void;onCompleted?:()=>void}) {
 const qc=useQueryClient();
 const [preview,setPreview]=useState<UserDeletionPreview|null>(null),[operation,setOperation]=useState<UserDeletionOperation|null>(null);
 const [confirmation,setConfirmation]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{if(!open||!userId)return;let active=true;setPreview(null);setOperation(null);setConfirmation('');setPassword('');setError('');setBusy(true);
 api.users.deletionPreview(userId).then(p=>{if(active)setPreview(p)}).catch(e=>{if(active)setError(errorText(e))}).finally(()=>{if(active)setBusy(false)});return()=>{active=false};},[open,userId,attempt]);
 useEffect(()=>{if(!open||!operation||operation.state==='COMPLETED'||operation.state==='PARTIALLY_FAILED')return;let active=true;const timer=setInterval(()=>{void api.users.deletionStatus(operation.operationId).then(next=>{if(!active)return;setOperation(next);if(next.state==='COMPLETED'){void qc.invalidateQueries();onCompleted?.();}}).catch(e=>{if(active)setError(errorText(e));});},2000);return()=>{active=false;clearInterval(timer)};},[open,operation,qc,onCompleted]);
 const submit=async()=>{if(!userId||!preview?.previewToken||confirmation!=='DELETE'||busy)return;setBusy(true);setError('');try{const result=await api.users.remove(userId,{confirm:true,confirmation,previewToken:preview.previewToken,password:password||undefined});setPassword('');setOperation(result);void qc.invalidateQueries({queryKey:["user-deletions"]});if(result.state==='COMPLETED')onCompleted?.();}catch(e){setError(errorText(e));}finally{setBusy(false)}};
 return <Dialog open={open} onOpenChange={value=>{if(!busy){if(!value&&operation)void qc.invalidateQueries();onOpenChange(value)}}}><DialogContent title="Permanently Delete User" description="Review the account and associated data. This operation cannot be undone." size="md">
 {error&&<p role="alert" className="text-sm text-danger">{error}</p>}
 {!preview&&!operation&&<Button disabled={busy} onClick={()=>setAttempt(n=>n+1)}>{busy?'Loading deletion impact…':'Retry preview'}</Button>}
 {preview&&!operation&&<div className="space-y-4 text-sm"><div className="rounded-xl border border-subtle p-4"><p className="font-semibold">{preview.user.displayName??preview.candidate?.fullName??'User'}</p><p>{preview.user.email??'No email'}</p><p>{preview.user.roles.join(', ')}</p><p>{preview.user.isFirebaseBacked?'Linked Firebase identity will be removed.':'Local account credentials and sessions will be removed.'}</p></div>
 <dl className="grid grid-cols-2 gap-3">{Object.entries(preview.counts).map(([label,count])=><div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
 <p>All applicable applications, interviews, answers, consent records, recordings, AI reports and associated personal data will be permanently removed. Shared question sets and other users remain.</p>
 <p className="text-xs text-fg-muted">{preview.backupNotice}</p>
 {preview.blockers.map(message=><p role="alert" key={message}>{message}</p>)}
 {preview.canDirectDelete&&<><label className="block">Type DELETE to confirm<input className="input mt-2 w-full rounded-xl border border-subtle p-3" value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off" disabled={busy}/></label>
 {preview.requiresPassword&&<label className="block">Your current administrator password<PasswordInput className="input mt-2 w-full rounded-xl border border-subtle p-3" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" disabled={busy}/></label>}</>}
 </div>}
 {operation&&<div role="status" className="space-y-3 py-4"><p className="font-semibold">{operation.state==='COMPLETED'?'Permanent deletion verified':operation.state==='PARTIALLY_FAILED'?'Deletion incomplete — action required':'Deletion in progress — access revoked'}</p><p>{operation.state.replaceAll('_',' ')}</p><p className="text-xs">Operation {operation.operationId}</p><p>Firebase: {operation.firebaseDeleted?'verified':'pending'} · Storage: {operation.storageDeleted?'verified':'pending'}</p>{operation.failureCode&&<p>Cleanup pending: {operation.failureCode}</p>}
 {operation.state==='PARTIALLY_FAILED'&&<Button onClick={()=>void api.users.retryDeletion(operation.operationId).then(setOperation).catch(e=>setError(errorText(e)))}>Retry cleanup</Button>}</div>}
 <DialogFooter><Button variant="secondary" disabled={busy} onClick={()=>{if(operation)void qc.invalidateQueries();onOpenChange(false)}}>{operation?'Close':'Cancel'}</Button>{preview?.canDirectDelete&&!operation&&<Button variant="danger" loading={busy} disabled={confirmation!=='DELETE'||busy||(preview.requiresPassword&&!password)} onClick={()=>void submit()}>Permanently Delete User</Button>}</DialogFooter>
 </DialogContent></Dialog>;
}
