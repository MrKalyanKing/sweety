import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { Config } from '../config/env.js';
import { AppError } from '../shared/errors/app-error.js';
export const authenticate=(config:Config):RequestHandler=>(req,res,next)=>{
 try{
  const token=req.header('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if(!token)throw Error();
  const p=jwt.verify(token,config.JWT_ACCESS_SECRET,{algorithms:['HS256'],issuer:'sweety',audience:'sweety-api'});
  if(typeof p==='string'||p.type!=='access'||p.role!=='patient'||typeof p.sub!=='string')throw Error();
  res.locals.userId=p.sub;next();
 }catch{next(new AppError(401,'Authentication required.'));}
};
