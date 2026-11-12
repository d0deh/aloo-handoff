import {Socket} from 'node:net';
import {expect,it,vi} from 'vitest';
it('blocks external HTTP and sockets even after mock restoration',async()=>{
 vi.restoreAllMocks();vi.unstubAllGlobals();
 await expect(fetch('https://example.invalid/private')).rejects.toThrow('External network is disabled in unit tests');
 for(const host of ['example.invalid','127.0.0.1.example.invalid','192.0.2.1']){
  const socket=new Socket();
  expect(()=>socket.connect({host,port:443})).toThrow('External network is disabled in unit tests');
  socket.destroy();
 }
});
