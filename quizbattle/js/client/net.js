(function (QB) {
  'use strict';

  /**
   * Transport = the only thing that knows HOW messages travel.
   * MockTransport talks to an in-page GameServer with fake latency and JSON copies
   * (so we never share object references by accident). To go online, write a
   * WebSocketTransport with the same four methods and pass it to Net.init().
   */
  class MockTransport {
    constructor(server, latencyMs) {
      this.server = server;
      this.latency = latencyMs;
      this.clientId = QB.Util.uid('c');
      this.onMessage = () => {};
    }
    connect() {
      this.server.connect(this.clientId, (msg) => {
        const copy = JSON.stringify(msg);
        setTimeout(() => this.onMessage(JSON.parse(copy)), this.latency);
      });
    }
    send(msg) {
      const copy = JSON.stringify(msg);
      setTimeout(() => this.server.handle(this.clientId, JSON.parse(copy)), this.latency);
    }
    close() {
      this.server.disconnect(this.clientId);
    }
  }

  class NetClient extends QB.Emitter {
    init(transport) {
      this.transport = transport;
      transport.onMessage = (msg) => this.emit(msg.type, msg.data);
      transport.connect();
      window.addEventListener('beforeunload', () => transport.close());
    }
    send(type, data = {}) {
      this.transport.send({ type, data });
    }
  }

  QB.MockTransport = MockTransport;
  QB.Net = new NetClient();
})(window.QB = window.QB || {});
