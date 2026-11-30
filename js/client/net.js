import { Util, Emitter } from '../shared/util.js';

/**
 * Transport = the only thing that knows HOW messages travel.
 * MockTransport talks to an in-page GameServer with simulated latency and JSON copies
 * (preventing accidental shared-reference mutations). To go online, pass a
 * WebSocketTransport with the same four methods to Net.init().
 */
export class MockTransport {
  constructor(server, latencyMs) {
    this.server = server;
    this.latency = latencyMs;
    this.clientId = Util.uid('c');
    this.onMessage = () => {};
    this.closed = false;
  }

  connect() {
    this.closed = false;
    this.server.connect(this.clientId, (msg) => {
      const copy = JSON.stringify(msg);
      setTimeout(() => {
        if (!this.closed) this.onMessage(JSON.parse(copy));
      }, this.latency);
    });
  }

  send(msg) {
    if (this.closed) return;
    const copy = JSON.stringify(msg);
    setTimeout(() => {
      if (!this.closed) this.server.handle(this.clientId, JSON.parse(copy));
    }, this.latency);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.server.disconnect(this.clientId);
  }
}

export class NetClient extends Emitter {
  constructor() {
    super();
    this.transport = null;
  }

  init(transport) {
    if (this.transport) this.transport.close();
    this.transport = transport;
    transport.onMessage = (msg) => this.emit(msg.type, msg.data);
    transport.connect();
    window.addEventListener('beforeunload', () => transport.close(), { once: true });
  }

  send(type, data = {}) {
    if (this.transport) this.transport.send({ type, data });
  }
}

export const Net = new NetClient();
