import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
import type {SocketTransport} from '../src/providers/types';

type WireSocket=EventEmitter&{readyState:number;bufferedAmount:number;send(data:string,callback:(error?:Error)=>void):void;terminate():void};
const WebSocket=createRequire(import.meta.url)('next/dist/compiled/ws') as {
 new(url:string,options:{headers?:Record<string,string>;maxPayload:number;perMessageDeflate:boolean;followRedirects:boolean}):WireSocket;
 OPEN:number;
};
export const MAX_SOCKET_BYTES=4*1024*1024;
type Handlers=Parameters<SocketTransport['connect']>[1];
export type NodeSocketOptions={
 connectTimeoutMs?:number;
 /** Raw parsed provider events. The harness must redact before recording. */
 onMessage?:(data:unknown)=>void;
 /** Raw remote close diagnostics; redact before recording, like onMessage. */
 onClose?:(event:{code:number;reason:string})=>void;
 /** Only fixed transport codes; never provider messages, URLs or headers. */
 onError?:(code:string)=>void;
 transformOutgoing?:(data:unknown)=>unknown;
};
type Connection={socket:WireSocket;handlers:Handlers;reject:(reason:Error)=>void;pending:boolean;timer?:ReturnType<typeof setTimeout>};

/** Node harness adapter. The browser/native-independent provider contracts stay unchanged. */
export class NodeSocketTransport implements SocketTransport {
 private active?:Connection;
 constructor(private readonly options:NodeSocketOptions={}){}
 connect(url:string,handlers:Handlers,options?:{headers:Record<string,string>}):Promise<void>{
  this.close();
  return new Promise<void>((resolve,reject)=>{
   let socket:WireSocket;
   try{socket=new WebSocket(url,{headers:options?.headers,maxPayload:MAX_SOCKET_BYTES,perMessageDeflate:false,followRedirects:false});}
   catch{this.notifyError('connection_failed',handlers);reject(new Error('connection_failed'));return;}
   const state:Connection={socket,handlers,reject,pending:true};this.active=state;
   const configured=this.options.connectTimeoutMs??10000;
   const timeout=Number.isFinite(configured)?Math.max(1,Math.min(configured,10000)):10000;
   state.timer=setTimeout(()=>this.fail(state,'connection_timeout'),timeout);
   socket.on('open',()=>{
    if(this.active!==state){socket.terminate();return;}
    if(state.timer)clearTimeout(state.timer);state.timer=undefined;state.pending=false;resolve();
   });
   socket.on('message',(raw:Buffer|ArrayBuffer|Buffer[])=>{
    if(this.active!==state)return;
    let data:unknown;
    try{
     const bytes=Array.isArray(raw)?Buffer.concat(raw):Buffer.isBuffer(raw)?raw:Buffer.from(raw);
     if(bytes.byteLength>MAX_SOCKET_BYTES)throw new Error('invalid_response');
     data=JSON.parse(bytes.toString('utf8'));
    }catch{this.fail(state,'invalid_response');return;}
    try{this.options.onMessage?.(data);}catch{/* Diagnostics must never break transport cleanup. */}
    if(this.active===state){try{handlers.message(data);}catch{this.fail(state,'invalid_response');}}
   });
   socket.on('error',(error:{code?:string})=>this.fail(state,error.code==='WS_ERR_UNSUPPORTED_MESSAGE_LENGTH'?'invalid_response':'connection_lost'));
   socket.on('close',(code:number,reason:Buffer)=>{
    if(this.active!==state)return;
    try{this.options.onClose?.({code,reason:reason.subarray(0,123).toString('utf8')});}catch{/* Diagnostics are optional. */}
    this.fail(state,'connection_lost');
   });
  });
 }
 send(data:unknown):void{
  const state=this.active;
  if(!state||state.socket.readyState!==WebSocket.OPEN)throw new Error('connection_lost');
  let json:string;
  try{
   const outgoing=this.options.transformOutgoing?this.options.transformOutgoing(data):data;
   const encoded=JSON.stringify(outgoing);
   if(encoded===undefined)throw new Error('invalid_request');
   json=encoded;
  }catch{this.fail(state,'invalid_request');throw new Error('invalid_request');}
  if(this.active!==state)throw new Error('connection_lost');
  if(state.socket.bufferedAmount+Buffer.byteLength(json)>MAX_SOCKET_BYTES){this.fail(state,'output_backpressure');throw new Error('output_backpressure');}
  try{state.socket.send(json,error=>{if(error)this.fail(state,'connection_lost');});}
  catch{this.fail(state,'connection_lost');throw new Error('connection_lost');}
 }
 close():void{
  const state=this.active;if(!state)return;
  this.active=undefined;
  if(state.pending){state.pending=false;state.reject(new Error('session_stopped'));}
  this.dispose(state);
 }
 private fail(state:Connection,code:string){
  if(this.active!==state)return;
  this.active=undefined;
  if(state.pending){state.pending=false;state.reject(new Error(code));}
  this.dispose(state);this.notifyError(code,state.handlers);
 }
 private dispose(state:Connection){
  if(state.timer)clearTimeout(state.timer);state.timer=undefined;
  state.socket.removeAllListeners();
  // Aborting an HTTP upgrade emits an asynchronous error in ws. Consume it
  // after detaching user callbacks; explicit close must never report a failure.
  state.socket.on('error',()=>{});
  state.socket.terminate();
 }
 private notifyError(code:string,handlers:Handlers){
  try{this.options.onError?.(code);}catch{/* Diagnostics are optional. */}
  handlers.error(code);
 }
}
