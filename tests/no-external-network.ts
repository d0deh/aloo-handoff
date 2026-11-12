import {Socket} from 'node:net';

// Unit tests may use loopback fixtures. Any external HTTP/socket is a test bug.
// Plain wrappers intentionally survive vi.restoreAllMocks/unstubAllGlobals.
const isLoopback=(host:unknown)=>typeof host==='string'&&['localhost','127.0.0.1','::1','[::1]'].includes(host.toLowerCase());
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(!isLoopback(url.hostname))throw new Error('External network is disabled in unit tests');
 return originalFetch(input,init);
};
const originalConnect=Socket.prototype.connect;
Socket.prototype.connect=function(this:Socket,...args:unknown[]){
 const first=Array.isArray(args[0])?args[0][0]:args[0];
 const options=first&&typeof first==='object'?first as {host?:string;hostname?:string}:undefined;
 const host=options?.host??options?.hostname??(typeof args[1]==='string'?args[1]:'localhost');
 if(!isLoopback(host))throw new Error('External network is disabled in unit tests');
 return Reflect.apply(originalConnect,this,args);
} as typeof Socket.prototype.connect;
