import { randomUUID,createHash } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Config } from '../../../config/env.js';
import type { Database } from '../../../database/db.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { User } from '../entities/user.js';
import * as model from '../models/auth-model.js';
export const REFRESH_MS=7*24*60*60*1000;
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export function authService(db:Database,config:Config){
 const access=(user:User)=>jwt.sign({type:'access',role:user.role},config.JWT_ACCESS_SECRET,{algorithm:'HS256',subject:user.id,issuer:'sweety',audience:'sweety-api',expiresIn:'15m'});
 const refresh=(user:User,sid:string)=>jwt.sign({type:'refresh',sid},config.JWT_REFRESH_SECRET,{algorithm:'HS256',subject:user.id,jwtid:randomUUID(),issuer:'sweety',audience:'sweety-refresh',expiresIn:'7d'});
 function verifyRefresh(token:string){
  try {
   const c=jwt.verify(token,config.JWT_REFRESH_SECRET,{algorithms:['HS256'],issuer:'sweety',audience:'sweety-refresh'});
   if(typeof c==='string'||c.type!=='refresh'||typeof c.sid!=='string'||typeof c.sub!=='string')throw Error();
   return {sid:c.sid,userId:c.sub};
  }catch{throw new AppError(401,'Session expired. Log in again.');}
 }
 const result=(user:User,refreshToken:string)=>({user:{id:user.id,name:user.name,email:user.email,role:user.role},accessToken:access(user),refreshToken});
 return {
  async register(input:{name:string;email:string;password:string}){
   const user:User={id:randomUUID(),name:input.name,email:input.email,role:'patient'},sid=randomUUID();
   const token=refresh(user,sid);
   const created=await model.registerWithSession(db,user,await bcrypt.hash(input.password,12),sid,hash(token),new Date(Date.now()+REFRESH_MS));
   return result(created,token);
  },
  async login(input:{email:string;password:string}){
   const user=await model.findByEmail(db,input.email);
   // Dummy bcrypt hash equalizes the verification cost for unknown users.
   const valid=await bcrypt.compare(input.password,user?.password_hash??'$2b$12$C6UzMDM.H6dfI/f/IKcEeO9.PBYL9sx7Ixr4Lb2K0c72b8m7bPj7e');
   if(!user||!valid)throw new AppError(401,'Invalid email or password.');
   const sid=randomUUID(),token=refresh(user,sid);
   await model.createSession(db,sid,user.id,hash(token),new Date(Date.now()+REFRESH_MS));
   return result(user,token);
  },
  async rotate(token:string){
   const c=verifyRefresh(token),user=await model.findUser(db,c.userId);
   if(!user)throw new AppError(401,'Session expired. Log in again.');
   const fresh=refresh(user,c.sid);
   if(!await model.rotateSession(db,c.sid,c.userId,hash(token),hash(fresh),new Date(Date.now()+REFRESH_MS)))throw new AppError(401,'Session expired. Log in again.');
   return result(user,fresh);
  },
  async logout(token:string|undefined){ if(!token)return;let c;try{c=verifyRefresh(token);}catch{return;}await model.revokeSession(db,c.sid,hash(token)); },
  async user(id:string){const u=await model.findUser(db,id);if(!u)throw new AppError(401,'User not found.');return u;}
 };
}
