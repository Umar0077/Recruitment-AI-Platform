"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/lib/auth/auth-provider";
import { api } from "@/lib/api/endpoints";
import { Button } from "@/components/ui/button";
import { errorText } from "@/components/api/query-state";

/** Persistent operation history survives closing the confirmation dialog or refreshing. */
export function DeletionOperations() {
 const {profile}=useAuth();
 const enabled=!!profile?.permissions.includes('candidates:delete')||!!profile?.roles.includes('SUPER_ADMIN');
 const qc=useQueryClient(); const [error,setError]=useState('');
 const jobs=useQuery({queryKey:['user-deletions'],queryFn:()=>api.users.deletionJobs(),enabled,refetchInterval:5000});
 if(!enabled)return null;
 return <details className="rounded-xl border border-subtle p-4"><summary className="cursor-pointer font-semibold">Permanent deletion operations</summary>
 <p className="py-2 text-sm">Track queued cleanup and retry an incomplete operation. Completion means Firebase, configured storage and database cleanup were verified.</p>
 {(error||jobs.error)&&<p role="alert">{error||errorText(jobs.error)}</p>}
 {jobs.isLoading&&<p>Loading operations…</p>}
 {jobs.data?.length===0&&<p>No deletion operations.</p>}
 <ul className="space-y-3">{jobs.data?.map(job=><li key={job.operationId} className="border-t border-subtle py-2 text-sm"><p>{job.state.replaceAll('_',' ')} · {job.operationId}</p><p>Attempts: {job.attempts} · Firebase {job.firebaseDeleted?'verified':'pending'} · Storage {job.storageDeleted?'verified':'pending'}</p>{job.failureCode&&<p>{job.failureCode}</p>}{job.state==='PARTIALLY_FAILED'&&<Button onClick={()=>void api.users.retryDeletion(job.operationId).then(()=>qc.invalidateQueries({queryKey:['user-deletions']})).catch(e=>setError(errorText(e)))}>Retry cleanup</Button>}</li>)}</ul></details>;
}
