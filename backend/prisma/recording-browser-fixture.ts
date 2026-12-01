import "reflect-metadata";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID, randomBytes } from "node:crypto";
import { parse } from "dotenv";
import { PrismaClient } from "@prisma/client";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { passwordHash } from "../src/modules/auth/admin-auth.service";
const env=parse(readFileSync(resolve('.env')));const target=env.TEST_DATABASE_URL!;
if(!new URL(target).pathname.endsWith('_test') || target===env.DATABASE_URL) throw Error('Test database only');
const db=new PrismaClient({datasources:{db:{url:target}}});
async function main(){
 process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9199';
 const auth=getAuth(initializeApp({projectId:'demo-interviewos-recording'},'recording-fixture'));
 const suffix=randomUUID(), email=`recording-${suffix}@example.test`, password=`Fixture-${randomBytes(18).toString('hex')}Aa7!`;
 await auth.createUser({email,password,emailVerified:true,displayName:'Fictional FE Recording Verification'});
 const login=await fetch('http://127.0.0.1:9199/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fictional-emulator-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 const {idToken}=await login.json() as {idToken:string}; if(!idToken)throw Error('emulator login failed');
 async function api(path:string,body?:unknown){const r=await fetch('http://127.0.0.1:4100/api/v1'+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${idToken}`,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const j=await r.json() as {data:Record<string,string>;error?:{code:string}};if(!r.ok)throw Error(j.error?.code??'API_FAILED');return j.data;}
 await api('/auth/me');const assignment=await api('/interviews/initial',{roleCode:'FE-CLOSER'});
 const hrEmail=`reviewer-${suffix}@example.test`;
 await db.user.create({data:{firebaseUid:`fictional-reviewer-${suffix}`,email:hrEmail,displayName:'Fictional Recording Reviewer',roles:{create:{role:{connect:{code:'HR_MANAGER'}}}},adminCredential:{create:{email:hrEmail,passwordHash:await passwordHash(password),mustChangePassword:false}}}});
 const file=resolve('../infrastructure/recording-lab/runtime/browser-fixture.json');
 writeFileSync(file,JSON.stringify({email,password,hrEmail,sessionId:assignment.interviewId}));
 console.log(JSON.stringify({fixture:'created in isolated test database',sessionId:assignment.interviewId,credentials:'ignored runtime file',existingAccountsChanged:false}));
}
main().catch(e=>{console.error(e instanceof Error && /^[A-Z_]+$/.test(e.message)?e.message:'Fixture setup failed; credentials suppressed');process.exitCode=1;}).finally(()=>db.$disconnect());
