import {afterEach,expect,it,vi} from 'vitest';
import {createRequire} from 'node:module';
import {EventEmitter,once} from 'node:events';
import {createServer,type IncomingMessage,type Server} from 'node:http';
import type {AddressInfo,Socket} from 'node:net';
import type {Duplex} from 'node:stream';
import {MAX_SOCKET_BYTES,NodeSocketTransport} from '../scripts/node-socket';

type Peer=EventEmitter&{send(data:string|Buffer):void;close(code?:number,reason?:string):void;terminate():void};
type LocalServer=EventEmitter&{clients:Set<Peer>;address():AddressInfo;close(callback:()=>void):void};
const {WebSocketServer}=createRequire(import.meta.url)('next/dist/compiled/ws') as {WebSocketServer:new(options:{host:string;port:number})=>LocalServer};
const cleanup:Array<()=>Promise<void>|void>=[];
afterEach(async()=>{for(const close of cleanup.reverse())await close();cleanup.length=0;});
function transport(options:ConstructorParameters<typeof NodeSocketTransport>[0]={}){const value=new NodeSocketTransport(options);cleanup.push(()=>value.close());return value;}
async function fixture(){
 const server=new WebSocketServer({host:'127.0.0.1',port:0});
 await once(server,'listening');
 cleanup.push(async()=>{for(const peer of server.clients)peer.terminate();await new Promise<void>(resolve=>server.close(resolve));});
 return {server,url:`ws://127.0.0.1:${server.address().port}`};
}
async function httpFixture(upgrade:(request:IncomingMessage,socket:Duplex)=>void){
 const server:Server=createServer();const sockets=new Set<Socket>();
 server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});
 server.on('upgrade',(request,socket)=>{socket.on('end',()=>socket.destroy());socket.resume();upgrade(request,socket);});server.listen(0,'127.0.0.1');await once(server,'listening');
 cleanup.push(async()=>{for(const socket of sockets)socket.destroy();await new Promise<void>(resolve=>server.close(()=>resolve()));});
 return {server,sockets,url:`ws://127.0.0.1:${(server.address() as AddressInfo).port}`};
}
it('uses real local WebSockets for authorization, JSON events, setup transforms and clean close',async()=>{
 const {server,url}=await fixture();let authorization:string|undefined;
 const received:unknown[]=[];server.on('connection',(peer:Peer,req:IncomingMessage)=>{
  authorization=req.headers.authorization;
  peer.on('message',(raw:Buffer)=>{received.push(JSON.parse(raw.toString()));peer.send(JSON.stringify({setupComplete:{}}));});
 });
 const diagnostic=vi.fn(),onMessage=vi.fn(),onError=vi.fn();
 const socket=transport({onMessage:diagnostic,transformOutgoing:data=>({...(data as object),fixture:true})});
 await socket.connect(url,{message:onMessage,error:onError},{headers:{Authorization:'Bearer fixture-only'}});
 socket.send({setup:{model:'fixture'}});
 await vi.waitFor(()=>expect(onMessage).toHaveBeenCalledWith({setupComplete:{}}));
 expect(authorization).toBe('Bearer fixture-only');expect(received).toEqual([{setup:{model:'fixture'},fixture:true}]);
 expect(diagnostic).toHaveBeenCalledWith({setupComplete:{}});
 socket.close();await vi.waitFor(()=>expect(server.clients.size).toBe(0));expect(onError).not.toHaveBeenCalled();
 expect(()=>socket.send({})).toThrow('connection_lost');
});
it('fails malformed JSON once without exposing its contents',async()=>{
 const {server,url}=await fixture();let peer!:Peer;server.on('connection',value=>{peer=value;});
 const onMessage=vi.fn(),onError=vi.fn(),diagnostic=vi.fn();const socket=transport({onError:diagnostic});
 await socket.connect(url,{message:onMessage,error:onError});peer.send('private-fixture-token not-json');
 await vi.waitFor(()=>expect(onError).toHaveBeenCalledOnce());
 expect(onError).toHaveBeenCalledWith('invalid_response');expect(diagnostic).toHaveBeenCalledWith('invalid_response');
 expect(onMessage).not.toHaveBeenCalled();await vi.waitFor(()=>expect(server.clients.size).toBe(0));
});
it('bounds incoming payloads and emits a safe code',async()=>{
 const {server,url}=await fixture();let peer!:Peer;server.on('connection',value=>{peer=value;});
 const onError=vi.fn();const socket=transport();await socket.connect(url,{message:vi.fn(),error:onError});
 peer.send(Buffer.alloc(MAX_SOCKET_BYTES+1,32));
 await vi.waitFor(()=>expect(onError).toHaveBeenCalledWith('invalid_response'));
 await vi.waitFor(()=>expect(server.clients.size).toBe(0));expect(onError).toHaveBeenCalledOnce();
});
it('sanitizes rejected upgrade URLs and rejects a stalled connection by its deadline',async()=>{
 const denied=await httpFixture((_req,socket)=>socket.end('HTTP/1.1 401 Unauthorized\r\nContent-Length: 0\r\n\r\n'));
 const error=vi.fn();const socket=transport({connectTimeoutMs:100});
 await expect(socket.connect(`${denied.url}/?access_token=fixture-secret`,{message:vi.fn(),error})).rejects.toThrow('connection_lost');
 expect(error.mock.calls).toEqual([['connection_lost']]);
 const stalled=await httpFixture(()=>{});const timeout=vi.fn();
 await expect(socket.connect(stalled.url,{message:vi.fn(),error:timeout})).rejects.toThrow('connection_timeout');
 expect(timeout.mock.calls).toEqual([['connection_timeout']]);await vi.waitFor(()=>expect(stalled.sockets.size).toBe(0));
});
it('cancels a pending upgrade and reconnects without old callbacks firing',async()=>{
 let connected!:()=>void;const upgrade=new Promise<void>(resolve=>{connected=resolve;});
 const stalled=await httpFixture(()=>connected());const oldError=vi.fn(),oldMessage=vi.fn();const socket=transport({connectTimeoutMs:1000});
 const pending=socket.connect(stalled.url,{message:oldMessage,error:oldError});const cancelled=expect(pending).rejects.toThrow('session_stopped');
 await upgrade;
 const {server,url}=await fixture();server.on('connection',(peer:Peer)=>peer.send(JSON.stringify({generation:'new'})));
 const message=vi.fn();await socket.connect(url,{message,error:vi.fn()});await cancelled;
 await vi.waitFor(()=>expect(message).toHaveBeenCalledWith({generation:'new'}));
 await vi.waitFor(()=>expect(stalled.sockets.size).toBe(0));expect(oldError).not.toHaveBeenCalled();expect(oldMessage).not.toHaveBeenCalled();
 socket.close();
});
it('handles invalid URLs, outgoing JSON and backpressure without leaking input',async()=>{
 const error=vi.fn();const socket=transport();
 await expect(socket.connect('not-a-url-fixture-secret',{message:vi.fn(),error})).rejects.toThrow('connection_failed');
 expect(error).toHaveBeenCalledWith('connection_failed');
 const {url}=await fixture();await socket.connect(url,{message:vi.fn(),error});
 const circular:Record<string,unknown>={};circular.self=circular;
 expect(()=>socket.send(circular)).toThrow('invalid_request');
 await socket.connect(url,{message:vi.fn(),error});
 expect(()=>socket.send({payload:'a'.repeat(MAX_SOCKET_BYTES)})).toThrow('output_backpressure');
});
it('ignores observer failures and reports unexpected remote closure once',async()=>{
 const {server,url}=await fixture();let peer!:Peer;server.on('connection',value=>{peer=value;});
 const error=vi.fn(),message=vi.fn();const socket=transport({onMessage:()=>{throw new Error('observer failure');},onError:()=>{throw new Error('observer failure');}});
 await socket.connect(url,{message,error});peer.send(JSON.stringify({ok:true}));
 await vi.waitFor(()=>expect(message).toHaveBeenCalledWith({ok:true}));peer.close();
 await vi.waitFor(()=>expect(error).toHaveBeenCalledOnce());expect(error).toHaveBeenCalledWith('connection_lost');
});
it('separates raw remote-close diagnostics from sanitized provider errors',async()=>{
 const {server,url}=await fixture();let peer!:Peer;server.on('connection',value=>{peer=value;});
 const closed=vi.fn(),error=vi.fn();const socket=transport({onClose:event=>{closed(event);throw new Error('observer failure');}});
 await socket.connect(url,{message:vi.fn(),error});
 peer.close(1008,'unknown setup field; token=fixture-secret');
 await vi.waitFor(()=>expect(error).toHaveBeenCalledOnce());
 expect(closed).toHaveBeenCalledExactlyOnceWith({code:1008,reason:'unknown setup field; token=fixture-secret'});
 expect(error.mock.calls).toEqual([['connection_lost']]);
 await socket.connect(url,{message:vi.fn(),error});socket.close();
 await vi.waitFor(()=>expect(server.clients.size).toBe(0));expect(closed).toHaveBeenCalledOnce();
});
