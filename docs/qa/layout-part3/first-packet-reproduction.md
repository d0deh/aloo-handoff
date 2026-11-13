# First pending packet

Before Part3, a production-worklet fixture reproduced lost80 ms speech (1280 samples at 16 kHz) in both fresh and reused Hold directions. The worklet retained those samples and emitted them intact when explicitly flushed; release instead disabled its capture generation before the first100 ms packet. A truly silent control passed.

The fix flushes before deciding silence, then preserves the 250 ms release deadline. Fourteen new cases exercise exact sample delivery, silence without minting, replacement FIFO, duplicate releases, delayed acknowledgement, Pause/End/Resume and stale/current flush failures. All98 core tests pass in the integrated checkout. A delayed acknowledgement can still exceed250 ms; BrowserAudio bounds its flush at one second. The fix does not add another250 ms after a late acknowledgement.

This is synthetic worklet/controller evidence. Native live first300 ms results are recorded separately in [layout-live](../../layout-live.md).
